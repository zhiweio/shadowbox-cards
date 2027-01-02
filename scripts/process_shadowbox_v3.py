#!/usr/bin/env python3
"""
Self-Contained 5-Plane 3D Shadowbox Card Processor (V3 Pipeline)
================================================================
Runs locally on macOS with Apple Vision, rembg, Depth Anything V2 and LaMa.
Converts raw vertical portrait artworks
into 7 synchronized WebP channels per card + 7-panel QA strips + ready-to-paste TypeScript entries.

Outputs per card (840x1176, exact 1:1.4 shader print ratio):
  - card_<slot>[_<vtag>]_full.webp    : Full cropped original RGB (card cover & fallback)
  - card_<slot>[_<vtag>]_far.webp     : L1 far sky/backdrop (LaMa-ONNX inpainting)
  - card_<slot>[_<vtag>]_mid.webp     : L2 midground depth RGBA (Depth-Anything-V2 split)
  - card_<slot>[_<vtag>]_near.webp    : L3 hero character RGBA (Apple Vision + rembg isnet-anime)
  - card_<slot>[_<vtag>]_fore.webp    : L4 extreme near outer-corner floating motifs RGBA (counter-parallax)
  - card_<slot>[_<vtag>]_lineart.webp : Face-protected DoG + Sobel 24K gold foil contour mask
  - card_<slot>[_<vtag>]_text.webp    : L5 zero-parallax 2x supersampled Songti + Bodoni + Avenir glass typography

Usage:
  python3 scripts/process_shadowbox_v3.py --spec assets-local/specs/<packId>.json
  python3 scripts/process_shadowbox_v3.py --spec assets-local/specs/<packId>.json --only 04,05 --version-tag v2
  python3 scripts/process_shadowbox_v3.py --spec assets-local/specs/*.json --version-tag v3 --available --resume
"""

from __future__ import annotations

import argparse
import fcntl
import gc
import hashlib
import json
import os
import re
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any
from zipfile import BadZipFile

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
SWIFT_SCRIPT = Path(__file__).resolve().parent / "vision_mask.swift"
DEFAULT_RAW_ROOT = REPO_ROOT / "assets-local" / "v3-shadowbox-raw"
DEFAULT_OUT_ROOT = REPO_ROOT / "assets-local" / "v3-shadowbox"
DEFAULT_QA_ROOT = REPO_ROOT / "assets-local" / "qa"

TARGET_W = 840
TARGET_H = 1176  # exact 1 : 1.4 shader card aspect
CHANNELS = ("full", "far", "mid", "near", "fore", "lineart", "text")
FIT_FIELDS = ("fit", "artHeight", "topCropDivisor", "heroMask", "heroBottom", "edgeSpread")

FOIL_TINT_BY_RARITY = {"R": 0.45, "SR": 0.65, "SSR": 2.85, "UR": 3.85, "CHASE": 4.75}
FOIL_WEIGHT_BY_RARITY = {"R": 0.65, "SR": 0.72, "SSR": 0.86, "UR": 0.94, "CHASE": 1.04}


def rgb_to_hex(rgb: np.ndarray) -> str:
    r, g, b = [int(np.clip(round(v), 0, 255)) for v in rgb]
    return f"#{r:02x}{g:02x}{b:02x}"


def hex_to_rgb(hex_str: str) -> tuple[int, int, int]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def find_raw_image(raw_dir: Path, slot: str, explicit_file: str | None = None) -> Path:
    if explicit_file:
        p = Path(explicit_file)
        if not p.is_absolute():
            p = raw_dir / p
        if p.exists():
            return p
        raise FileNotFoundError(f"Explicit raw file not found: {p}")
    candidates = [
        f"V3-{slot}.png",
        f"V3-{slot}.jpg",
        f"V3-{slot}.jpeg",
        f"V3-{slot}.webp",
        f"{slot}.png",
        f"{slot}.jpg",
        f"{slot}.webp",
    ]
    for name in candidates:
        p = raw_dir / name
        if p.exists():
            return p
    raise FileNotFoundError(f"No raw artwork found in {raw_dir} for slot {slot} (tried {candidates})")


def crop_to_card_aspect(bgr: np.ndarray, top_crop_divisor: float = 3.4) -> np.ndarray:
    """Crops 2:3 (gpt-image 1024x1536) or 3:4 (1536x2048/1752x2336) cleanly to 840x1176 (5:7)."""
    h, w = bgr.shape[:2]
    target_ratio = TARGET_W / TARGET_H
    src_ratio = w / h
    if src_ratio > target_ratio:
        # Wider than 5:7 (e.g. 3:4 = 0.75) -> symmetric horizontal trim (~2.4% per side)
        new_w = int(round(h * target_ratio))
        x0 = (w - new_w) // 2
        cropped = bgr[:, x0 : x0 + new_w]
    else:
        # Taller than 5:7 (e.g. gpt-image 2:3 = 0.6667) -> preserve headroom using top_crop_divisor
        new_h = int(round(w / target_ratio))
        y0 = max(0, int(round((h - new_h) / max(top_crop_divisor, 1.0))))
        cropped = bgr[y0 : y0 + new_h, :]
    return cv2.resize(cropped, (TARGET_W, TARGET_H), interpolation=cv2.INTER_AREA)


class LocalShadowboxEngines:
    """Loads Apple Vision + rembg isnet-anime + Depth-Anything-V2 (MPS) + LaMa-ONNX once."""

    def __init__(self, tmp_dir: Path, cpu_threads: int = 2):
        cv2.setNumThreads(1)
        for var in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "OPENBLAS_NUM_THREADS"):
            os.environ[var] = str(cpu_threads)
        os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
        import onnxruntime as ort
        import torch
        from huggingface_hub import hf_hub_download
        from rembg import new_session
        from transformers import AutoImageProcessor, AutoModelForDepthEstimation

        torch.set_num_threads(cpu_threads)
        if torch.get_num_interop_threads() > 1:
            torch.set_num_interop_threads(1)
        self.device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
        print(f"Initializing local Shadowbox ML engines on {self.device} ({cpu_threads} CPU threads)...")

        self.vision_bin = tmp_dir / "vision_mask"
        subprocess.run(["swiftc", "-O", str(SWIFT_SCRIPT), "-o", str(self.vision_bin)], check=True)

        depth_id = "depth-anything/Depth-Anything-V2-Small-hf"
        try:
            self.depth_proc = AutoImageProcessor.from_pretrained(depth_id, local_files_only=True)
            self.depth_model = AutoModelForDepthEstimation.from_pretrained(
                depth_id, local_files_only=True
            ).to(self.device)
        except Exception:
            self.depth_proc = AutoImageProcessor.from_pretrained(depth_id)
            self.depth_model = AutoModelForDepthEstimation.from_pretrained(depth_id).to(self.device)
        self.depth_model.eval()

        # Sequential models can release their large feature maps between calls.
        onnx_options = ort.SessionOptions()
        onnx_options.intra_op_num_threads = cpu_threads
        onnx_options.inter_op_num_threads = 1
        onnx_options.enable_cpu_mem_arena = False
        onnx_options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        onnx_options.add_session_config_entry("session.inter_op.allow_spinning", "0")
        self.rembg_session = new_session("isnet-anime", sess_opts=onnx_options)

        try:
            lama_path = hf_hub_download(
                repo_id="Carve/LaMa-ONNX", filename="lama_fp32.onnx", local_files_only=True
            )
        except Exception:
            lama_path = hf_hub_download(repo_id="Carve/LaMa-ONNX", filename="lama_fp32.onnx")
        self.lama_sess = ort.InferenceSession(lama_path, sess_options=onnx_options, providers=["CPUExecutionProvider"])
        self.lama_in_names = [i.name for i in self.lama_sess.get_inputs()]
        self.lama_out_name = self.lama_sess.get_outputs()[0].name
        print("All 4 local engines ready (Apple Vision + isnet-anime + Depth-Anything-V2 + LaMa-ONNX)!")

    def release_buffers(self) -> None:
        import torch

        gc.collect()
        if self.device.type == "mps":
            torch.mps.empty_cache()

    def predict_depth(self, rgb_u8: np.ndarray) -> np.ndarray:
        import torch

        with torch.inference_mode():
            inputs = self.depth_proc(images=Image.fromarray(rgb_u8), return_tensors="pt")
            inputs = {k: v.to(self.device) for k, v in inputs.items()}
            pred = self.depth_model(**inputs).predicted_depth
            depth = torch.nn.functional.interpolate(
                pred.unsqueeze(1),
                size=(rgb_u8.shape[0], rgb_u8.shape[1]),
                mode="bicubic",
                align_corners=False,
            ).squeeze().cpu().numpy()
        lo, hi = np.percentile(depth, (1.5, 98.5))
        depth -= lo
        depth /= max(hi - lo, 1e-6)
        return np.clip(depth, 0.0, 1.0, out=depth)

    def extract_hero_mask(self, bgr: np.ndarray, tmp_dir: Path, tag: str, options: dict) -> tuple[np.ndarray, dict]:
        from rembg import remove

        cropped_tmp = tmp_dir / f"{tag}_crop.png"
        mask_tmp = tmp_dir / f"{tag}_vis.png"
        cv2.imwrite(str(cropped_tmp), bgr)

        res = subprocess.run(
            [str(self.vision_bin), str(cropped_tmp), str(mask_tmp)],
            capture_output=True,
            text=True,
            check=True,
        )
        meta = json.loads(res.stdout.strip().splitlines()[-1])
        self.vision = {"size": [bgr.shape[1], bgr.shape[0]], **meta}
        mode = options.get("heroMask", "balanced")
        if mode != "vision":
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            matte = remove(Image.fromarray(rgb), session=self.rembg_session, only_mask=True)
            anime_a = np.asarray(matte, dtype=np.float32) / 255.0
            ani_clean = np.clip((anime_a - 0.32) / 0.54, 0.0, 1.0)
        if meta.get("hasMask", True) and mode != "anime":
            vis_gray = cv2.imread(str(mask_tmp), cv2.IMREAD_GRAYSCALE)
            if vis_gray is None:
                raise RuntimeError(f"Apple Vision did not produce a mask for {tag}")
            if vis_gray.shape[:2] != bgr.shape[:2]:
                vis_gray = cv2.resize(vis_gray, (bgr.shape[1], bgr.shape[0]), interpolation=cv2.INTER_LINEAR)
            vis_clean = np.clip((vis_gray.astype(np.float32) / 255.0 - 0.14) / 0.76, 0.0, 1.0)
            if mode == "vision":
                fused = vis_clean
            elif mode == "union":
                fused = np.maximum(vis_clean, ani_clean)
            else:
                # Preserve fine hair strands, but avoid turning reflections beneath the feet into limbs.
                support = cv2.dilate(vis_clean, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
                fused = np.maximum(vis_clean, ani_clean * support)
                top = bgr.shape[0] // 3
                fused[:top] = np.maximum(fused[:top], np.clip((anime_a[:top] - 0.72) / 0.23, 0, 1))
                body = slice(top, round(bgr.shape[0] * 0.82))
                fused[body] = np.maximum(fused[body], np.clip((anime_a[body] - 0.91) / 0.08, 0, 1))
        elif mode == "vision":
            raise ValueError(f"No Vision subject for {tag}. Try heroMask=anime.")
        else:
            fused = ani_clean

        h, w = fused.shape
        fused[round(h * options.get("heroBottom", 1.0)):] = 0
        bin_m = (fused > 0.30).astype(np.uint8)
        num_lbl, labels, stats, centroids = cv2.connectedComponentsWithStats(bin_m, connectivity=8)
        if num_lbl > 1:
            largest_id = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
            largest_area = int(stats[largest_id, cv2.CC_STAT_AREA])
            cx, cy = centroids[:, 0] / w, centroids[:, 1] / h
            keep = ((stats[:, cv2.CC_STAT_AREA] >= max(1200, int(largest_area * 0.04)))
                    & (cx >= 0.14) & (cx <= 0.86) & (cy >= 0.06) & (cy <= 0.94))
            keep[0], keep[largest_id] = False, True
            fused *= cv2.dilate(keep.astype(np.uint8)[labels], cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (23, 23)))

        fused = cv2.GaussianBlur(fused, (3, 3), 0.50)
        cropped_tmp.unlink(missing_ok=True)
        mask_tmp.unlink(missing_ok=True)
        return fused, meta

    def inpaint_lama(self, rgb_u8: np.ndarray, mask_u8: np.ndarray) -> np.ndarray:
        h, w = rgb_u8.shape[:2]
        im_512 = cv2.resize(rgb_u8, (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
        m_512 = (cv2.resize(mask_u8, (512, 512), interpolation=cv2.INTER_NEAREST) > 127).astype(np.float32)
        im_in = np.transpose(im_512, (2, 0, 1))[None, ...]
        m_in = m_512[None, None, ...]
        pred = self.lama_sess.run(
            [self.lama_out_name],
            {self.lama_in_names[0]: im_in, self.lama_in_names[1]: m_in},
        )[0][0]
        pred_hwc = np.transpose(pred, (1, 2, 0))
        if float(pred_hwc.max()) <= 1.5:
            pred_hwc = pred_hwc * 255.0
        pred_u8 = np.clip(pred_hwc, 0, 255).astype(np.uint8)
        inpainted_full = cv2.resize(pred_u8, (w, h), interpolation=cv2.INTER_CUBIC)
        soft_m = cv2.GaussianBlur((mask_u8 > 127).astype(np.float32), (11, 11), 2.5)[..., None]
        blended = rgb_u8.astype(np.float32) * (1.0 - soft_m) + inpainted_full.astype(np.float32) * soft_m
        return np.clip(blended, 0, 255).astype(np.uint8)


def margin_axis(length: int, before: int, after: int, start: float, end: float) -> np.ndarray:
    """Extend only the two approved strips. Preserve every central pixel."""
    axis = np.arange(-before, length + after, dtype=np.float32)
    for sign, distance, fraction, extra in (
        (1, axis, start, before), (-1, length - 1 - axis, end, after)
    ):
        if not extra:
            continue
        width = (length - 1) * fraction
        t = np.clip((width - distance) / (width + extra), 0, 1)
        # A unit slope at the inner seam. A positive slope even for wide bleed.
        power = min(2.0, 1.0 + 0.5 * width / extra)
        axis += sign * extra * t ** power
    return axis


def fit_artwork(
    bgr: np.ndarray, engines: LocalShadowboxEngines, tmp_dir: Path, tag: str, options: dict[str, Any],
) -> tuple[np.ndarray, np.ndarray, dict]:
    if options.get("fit", "crop") == "crop":
        bgr = crop_to_card_aspect(bgr, float(options.get("topCropDivisor", 3.4)))
        alpha, face = engines.extract_hero_mask(bgr, tmp_dir, tag, options)
        return cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), alpha, face

    auto = options["fit"] == "auto"
    height = 1.0 if auto else float(options.get("artHeight", 0.85))
    scale = min(TARGET_H * height / bgr.shape[0], TARGET_W / bgr.shape[1])
    w, h = round(bgr.shape[1] * scale), round(bgr.shape[0] * scale)
    art = cv2.resize(bgr, (w, h), interpolation=cv2.INTER_AREA)
    alpha, face = engines.extract_hero_mask(art, tmp_dir, tag, options)
    rows = np.flatnonzero((alpha > 0.3).any(axis=1))
    if not len(rows):
        raise ValueError(f"No subject detected in {tag}")
    top = (TARGET_H - h) // 2
    if auto:
        # Keep the subject inside the two glass rules (y=87 and y=1051) with eight pixels to spare.
        y0, y1 = int(rows[0]), int(rows[-1]) + 1
        factor = min(1, 948 / (y1 - y0), 1043 / y1, (TARGET_H - 95) / (h - y0))
        w, h = round(w * factor), round(h * factor)
        art = cv2.resize(bgr, (w, h), interpolation=cv2.INTER_AREA)
        alpha = cv2.resize(alpha, (w, h), interpolation=cv2.INTER_AREA)
        lo = max(0, 95 - round(y0 * factor))
        hi = min(TARGET_H - h, 1043 - round(y1 * factor))
        top = min(hi, max(lo, (TARGET_H - h) // 2))
    columns = np.flatnonzero((alpha > 0.08).any(axis=0))
    left = (TARGET_W - w) // 2
    # Anchor a train or prop that already runs off one side of the painting.
    if columns[0] == 0 and columns[-1] < w - 1:
        left = 0
    elif columns[-1] == w - 1 and columns[0] > 0:
        left = TARGET_W - w
    right, bottom = TARGET_W - w - left, TARGET_H - h - top
    face["cx"] = (left + w * face["cx"]) / TARGET_W
    face["cy"] = (top + h * face["cy"]) / TARGET_H

    # For an edge-crossing prop, the artist may mark expendable strips of
    # scenery for continuous bleed. Never run the mapping through the face.
    margins = options.get("edgeSpread", {})
    if margins:
        a, b, c, d = [margins.get(edge, 0) for edge in ("left", "right", "top", "bottom")]
        l, r, t, u = left if a else 0, right if b else 0, top if c else 0, bottom if d else 0
        x = margin_axis(w, l, r, a, b)
        y = margin_axis(h, t, u, c, d)
        if face.get("faceDetected") and "closeupCrop" not in options:
            cx = face["cx"] * TARGET_W - left
            cy = face["cy"] * TARGET_H - top
            if (l and cx < a * w or r and cx > (1 - b) * w or
                    t and cy < c * h or u and cy > (1 - d) * h):
                raise ValueError(f"{tag}: edgeSpread crosses the detected face")
        grid_x, grid_y = np.meshgrid(x, y)
        art = cv2.remap(art, grid_x, grid_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        alpha = cv2.remap(alpha, grid_x, grid_y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        left, right, top, bottom = left - l, right - r, top - t, bottom - u
        w += l + r
        h += t + u
        columns = np.flatnonzero((alpha > 0.08).any(axis=0))

    # Spread a portion of the bleed over background pixels only. The central subject
    # and its mask remain at exactly the same coordinates, without edge reflection.
    widths = [max(0, int(columns[0]) - 8), max(0, w - 1 - int(columns[-1]) - 8)]
    start = min(left, round(widths[0] * 0.55))
    end = min(right, round(widths[1] * 0.55))
    if start or end:
        x = np.arange(-start, w + end, dtype=np.float32)
        for distance, width, extra, direction in ((x, widths[0], start, 1), (w - 1 - x, widths[1], end, -1)):
            if extra:
                t = np.clip((width - distance) / (width + extra), 0, 1)
                x += direction * extra * t * t * (2 - t)
        grid_x = np.broadcast_to(x, (h, len(x)))
        grid_y = np.broadcast_to(np.arange(h, dtype=np.float32)[:, None], grid_x.shape)
        art = cv2.remap(art, grid_x, grid_y, cv2.INTER_CUBIC)
        alpha = cv2.remap(alpha, grid_x, grid_y, cv2.INTER_LINEAR)
        left -= start
        right -= end

    border = (top, bottom, left, right)
    if not any(border):
        return cv2.cvtColor(art, cv2.COLOR_BGR2RGB), alpha, face
    source = cv2.copyMakeBorder(cv2.cvtColor(art, cv2.COLOR_BGR2RGB), *border, cv2.BORDER_REPLICATE)
    alpha = cv2.copyMakeBorder(alpha, *border, cv2.BORDER_CONSTANT)
    inside = cv2.copyMakeBorder(np.ones(art.shape[:2], np.uint8), *border, cv2.BORDER_CONSTANT)
    distance = cv2.distanceTransform(inside, cv2.DIST_L1, 3)
    guard = cv2.dilate((alpha > 0.08).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    mask = ((distance <= 6) | ((guard == 1) & (distance <= 52))).astype(np.uint8) * 255
    bleed = engines.inpaint_lama(source, mask)
    blend = np.maximum(np.clip((distance - 1) / 11, 0, 1), guard * inside)[..., None]
    rgb = np.round(source * blend + bleed * (1.0 - blend)).astype(np.uint8)
    return rgb, alpha, face


def contour_mask(shape: tuple[int, int], polygons: list) -> np.ndarray:
    """Rasterize independent, normalized polygons in final print coordinates."""
    height, width = shape
    mask = np.zeros(shape, np.uint8)
    for polygon in polygons:
        points = np.rint(np.asarray(polygon) * (width * 16, height * 16)).astype(np.int32)
        cv2.fillPoly(mask, [points], 255, lineType=cv2.LINE_AA, shift=4)
    return cv2.GaussianBlur(mask.astype(np.float32) / 255, (5, 5), 0.65)


def refine_hero(alpha: np.ndarray, card: dict) -> np.ndarray:
    if card.get("heroExclude"):
        alpha = np.minimum(alpha, 1 - contour_mask(alpha.shape, card["heroExclude"]))
    if card.get("heroInclude"):
        alpha = np.maximum(alpha, contour_mask(alpha.shape, card["heroInclude"]))
    return alpha


def foreground_mask(
    rgb: np.ndarray, hero: np.ndarray, cx: float, cy: float, card: dict, engines: LocalShadowboxEngines
) -> np.ndarray:
    if not card.get("replaceFore"):
        automatic = extract_extreme_foreground_l4(rgb, hero, engines.predict_depth(rgb), cx, cy)
        if not card.get("foreContours"):
            return automatic

    selected = contour_mask(hero.shape, card["foreContours"])
    h, w = hero.shape
    guard = cv2.dilate((hero > 0.08).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    cv2.ellipse(guard, (round(w * cx), round(h * cy)), (round(w * 0.22), round(h * 0.18)), 0, 0, 360, 1, -1)
    selected[guard > 0] = 0
    if not (selected > 0.18).any():
        raise ValueError(f"Card {card['slot']}: foreContours is empty after protecting the face and subject")
    return selected if card.get("replaceFore") else np.maximum(automatic, selected)


def extract_extreme_foreground_l4(
    rgb_u8: np.ndarray,
    hero_alpha: np.ndarray,
    depth: np.ndarray,
    face_cx: float,
    face_cy: float,
) -> np.ndarray:
    h, w = rgb_u8.shape[:2]
    nx = np.arange(w, dtype=np.float32)[None, :] / w
    ny = np.arange(h, dtype=np.float32)[:, None] / h

    dx_c = (nx - 0.5) * 2.0
    dy_c = (ny - 0.48) * 2.0
    radial = np.sqrt(dx_c * dx_c * 1.15 + dy_c * dy_c * 0.92)
    outer_frame_w = np.clip((radial - 0.62) / 0.34, 0.0, 1.0)
    corner_w = np.clip((np.abs(dx_c) * 0.72 + np.abs(dy_c) * 0.72 - 0.78) / 0.35, 0.0, 1.0)
    spatial_w = np.maximum(outer_frame_w, corner_w)
    del radial, outer_frame_w, corner_w

    hero_dil = cv2.dilate((hero_alpha > 0.20).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    not_hero = (hero_dil == 0).astype(np.float32)
    face_dist = np.sqrt(((nx - face_cx) / 0.22) ** 2 + ((ny - face_cy) / 0.18) ** 2)
    not_face = np.clip((face_dist - 1.0) / 0.35, 0.0, 1.0)

    rgb_f = rgb_u8.astype(np.float32) / 255.0
    smooth_bg = cv2.GaussianBlur(rgb_f, (0, 0), sigmaX=24.0)
    color_pop = np.linalg.norm(rgb_f - smooth_bg, axis=2)
    pop_norm = np.clip((color_pop - 0.11) / 0.26, 0.0, 1.0)
    del rgb_f, smooth_bg, color_pop

    hsv = cv2.cvtColor(rgb_u8, cv2.COLOR_RGB2HSV).astype(np.float32) / 255.0
    chroma_spark = np.maximum(hsv[..., 1] * hsv[..., 2], np.clip((hsv[..., 2] - 0.78) / 0.22, 0.0, 1.0))

    out_depths = depth[not_hero > 0.5]
    if len(out_depths) > 500:
        d_thresh, d_high = np.percentile(out_depths, (80.0, 96.0)).tolist()
        depth_near = np.clip((depth - d_thresh) / max(d_high - d_thresh, 0.08), 0.0, 1.0)
    else:
        depth_near = np.zeros_like(depth)

    score = (
        spatial_w
        * not_hero
        * not_face
        * np.clip(pop_norm * 0.72 + depth_near * 0.58 + chroma_spark * pop_norm * 0.45, 0.0, 1.0)
    )

    raw_bin = (score > 0.33).astype(np.uint8)
    raw_bin = cv2.morphologyEx(raw_bin, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    raw_bin = cv2.morphologyEx(raw_bin, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))

    _, labels, stats, _ = cv2.connectedComponentsWithStats(raw_bin, connectivity=8)
    areas = stats[:, cv2.CC_STAT_AREA]
    keep = (areas >= 75) & (areas <= int(h * w * 0.105))
    keep[0] = False
    clean_mask = keep.astype(np.float32)[labels]
    clean_mask = cv2.GaussianBlur(clean_mask, (5, 5), 1.0)
    return np.clip(clean_mask * (1.0 - hero_alpha), 0.0, 1.0)


def extract_face_protected_gold_lineart(
    rgb_u8: np.ndarray, hero_alpha: np.ndarray, face_cx: float, face_cy: float
) -> np.ndarray:
    h, w = rgb_u8.shape[:2]
    gray = cv2.cvtColor(rgb_u8, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255.0
    g_fine = cv2.GaussianBlur(gray, (0, 0), 0.75)
    g_broad = cv2.GaussianBlur(gray, (0, 0), 2.2)
    dark_ink = np.clip((g_broad - g_fine - 0.025) / 0.14, 0.0, 1.0)

    gx = cv2.Sobel(g_fine, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(g_fine, cv2.CV_32F, 0, 1, ksize=3)
    sobel_norm = np.clip((np.hypot(gx, gy) - 0.16) / 0.52, 0.0, 1.0)

    contour = np.clip(dark_ink * 0.78 + sobel_norm * 0.48, 0.0, 1.0)
    contour *= np.clip((hero_alpha - 0.15) / 0.75, 0.0, 1.0)

    xx = np.arange(w, dtype=np.float32)[None, :]
    yy = np.arange(h, dtype=np.float32)[:, None]
    face_r = np.sqrt((((xx / w) - face_cx) / 0.115) ** 2 + (((yy / h) - face_cy) / 0.092) ** 2)
    face_protect = np.clip((face_r - 0.78) / 0.45, 0.0, 1.0)
    contour *= 0.12 + 0.88 * face_protect

    contour = cv2.GaussianBlur(contour, (3, 3), 0.55)
    return np.clip(contour * 255.0, 0, 255).astype(np.uint8)


def render_luxury_glass_typography(
    code: str,
    title_cn: str,
    title_en: str,
    faction: str,
    rarity: str,
    accent_hex: str,
    typography_theme: str = "dark",
) -> Image.Image:
    if typography_theme not in {"dark", "editorial-light"}:
        raise ValueError(f"Unsupported typography_theme: {typography_theme!r}")
    is_light = typography_theme == "editorial-light"

    sw, sh = TARGET_W * 2, TARGET_H * 2
    img = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))

    songti_path = "/System/Library/Fonts/Supplemental/Songti.ttc"
    bodoni_path = "/System/Library/Fonts/Supplemental/Bodoni 72 Smallcaps Book.ttf"
    avenir_path = "/System/Library/Fonts/Avenir Next.ttc"

    def fitted_font(path: str, index: int, text: str, size: int, min_size: int, max_width: int):
        while size >= min_size:
            font = ImageFont.truetype(path, size=size, index=index)
            left, _, right, _ = font.getbbox(text)
            if right - left <= max_width:
                return font
            size = min(size - 1, int(size * max_width / (right - left)))
        raise ValueError(f"Shorten the label to fit the print area: {text!r}")

    gold = (246, 224, 168, 248)
    gold_dim = (232, 200, 132, 175)
    cream = (255, 250, 238, 252)
    acc_r, acc_g, acc_b = hex_to_rgb(accent_hex)
    is_chase = rarity == "CHASE"

    scrim = np.zeros((sh, sw, 4), dtype=np.uint8)
    if is_light:
        top_h = int(sh * 0.105)
        bot_h = int(sh * 0.155)
        for y in range(top_h):
            scrim[y, :, 0:3] = (250, 248, 244)
            scrim[y, :, 3] = int(round((1.0 - y / top_h) ** 1.7 * 132))
        for i in range(bot_h):
            y = sh - 1 - i
            scrim[y, :, 0:3] = (250, 248, 244)
            scrim[y, :, 3] = int(round((1.0 - i / bot_h) ** 1.55 * 188))
    else:
        top_h = int(sh * 0.115)
        bot_h = int(sh * 0.165)
        for y in range(top_h):
            scrim[y, :, 0:3] = (8, 12, 22)
            scrim[y, :, 3] = int(round((1.0 - y / top_h) ** 1.7 * 135))
        for i in range(bot_h):
            y = sh - 1 - i
            scrim[y, :, 0:3] = (8, 12, 22)
            scrim[y, :, 3] = int(round((1.0 - i / bot_h) ** 1.55 * 178))
    img = Image.alpha_composite(img, Image.fromarray(scrim))
    draw = ImageDraw.Draw(img)

    pad_x = 112
    rule_line_fill = (178, 146, 86, 185) if is_light else gold_dim
    rule_cap_fill = (166, 130, 68, 235) if is_light else gold
    for y_pos in (174, sh - 250):
        draw.line([(pad_x + 18, y_pos), (sw - pad_x - 18, y_pos)], fill=rule_line_fill, width=2)
        for dx in (pad_x + 6, sw - pad_x - 6):
            r = 6
            draw.polygon([(dx, y_pos - r), (dx + r, y_pos), (dx, y_pos + r), (dx - r, y_pos)], fill=rule_cap_fill)

    pill_txt = f"{rarity}  ·  {code}"
    f_badge = fitted_font(avenir_path, 2, pill_txt, 26, 22, 480)
    bbox = draw.textbbox((0, 0), pill_txt, font=f_badge)
    pw, ph = (bbox[2] - bbox[0]) + 34, 44
    px0, py0 = pad_x, 100
    if is_light:
        pill_fill = (acc_r, acc_g, acc_b, 238)
        pill_outline = (255, 250, 240, 230)
        pill_text_fill = (255, 255, 255, 255)
    else:
        pill_fill = (acc_r, acc_g, acc_b, 230) if is_chase else (14, 20, 34, 195)
        pill_outline = (255, 236, 178, 235) if is_chase else gold_dim
        pill_text_fill = (255, 255, 255, 255) if is_chase else gold
    draw.rounded_rectangle([px0, py0, px0 + pw, py0 + ph], radius=22, fill=pill_fill, outline=pill_outline, width=2)
    draw.text(
        (px0 + pw * 0.5, py0 + ph * 0.5),
        pill_txt,
        font=f_badge,
        fill=pill_text_fill,
        anchor="mm",
    )

    f_micro = fitted_font(avenir_path, 2, faction, 30, 22, sw - pad_x * 2 - pw - 32)
    draw.text(
        (sw - pad_x, py0 + ph * 0.5),
        faction,
        font=f_micro,
        fill=(28, 36, 54, 235) if is_light else gold,
        anchor="rm",
        stroke_width=2,
        stroke_fill=(252, 250, 246, 210) if is_light else (8, 12, 22, 180),
    )

    spaced_cn = " ".join(title_cn)
    cn_size = 96 if len(title_cn) <= 5 else (82 if len(title_cn) <= 7 else 70)
    f_cn_fit = fitted_font(songti_path, 6, spaced_cn, cn_size, 48, sw - 2 * pad_x - 10)
    draw.text(
        (sw * 0.5, sh - 178),
        spaced_cn,
        font=f_cn_fit,
        fill=(20, 26, 40, 250) if is_light else cream,
        anchor="mm",
        stroke_width=4 if is_light else 5,
        stroke_fill=(252, 250, 246, 230) if is_light else (6, 10, 18, 232),
    )

    tracked_en = "  ".join(title_en.upper().split())
    f_en = fitted_font(bodoni_path, 0, tracked_en, 38, 25, sw - 2 * pad_x - 6)
    draw.text(
        (sw * 0.5, sh - 96),
        tracked_en,
        font=f_en,
        fill=(92, 74, 44, 242) if is_light else ((255, 226, 146, 250) if is_chase else gold),
        anchor="mm",
        stroke_width=2 if is_light else 3,
        stroke_fill=(252, 250, 246, 220) if is_light else (6, 10, 18, 220),
    )

    return img.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)


def extract_palette_from_far(far_rgb: np.ndarray) -> dict[str, str]:
    h = far_rgb.shape[0]
    rgb = far_rgb.astype(np.float32)
    c_top = np.median(rgb[: int(h * 0.28)].reshape(-1, 3), axis=0)
    c_mid = np.median(rgb[int(h * 0.32) : int(h * 0.68)].reshape(-1, 3), axis=0)
    c_bot = np.median(rgb[int(h * 0.72) :].reshape(-1, 3), axis=0)
    c_ink = np.clip(c_bot * 0.40, 8, 44)
    return {
        "bgTop": rgb_to_hex(c_top),
        "bgMid": rgb_to_hex(c_mid),
        "bgBottom": rgb_to_hex(c_bot),
        "ink": rgb_to_hex(c_ink),
    }


def save_qa_strip(out_dir: Path, prefix: str, out_jpg: Path) -> None:
    names = [
        ("Original Full", f"{prefix}_full.webp", False),
        ("L1 Far (LaMa)", f"{prefix}_far.webp", False),
        ("L2 Mid (RGBA)", f"{prefix}_mid.webp", True),
        ("L3 Hero (RGBA)", f"{prefix}_near.webp", True),
        ("L4 Fore (RGBA)", f"{prefix}_fore.webp", True),
        ("24K Lineart", f"{prefix}_lineart.webp", False),
        ("L5 Glass Text", f"{prefix}_text.webp", True),
    ]
    tw, th, pad, hdr = 220, 308, 12, 34
    sheet = Image.new("RGB", (pad + len(names) * (tw + pad), pad + hdr + th + pad), (14, 18, 28))
    draw = ImageDraw.Draw(sheet)

    y_idx, x_idx = np.indices((th, tw))
    chk_b = ((x_idx // 10) + (y_idx // 10)) % 2
    chk_arr = np.where(chk_b[..., None] == 0, np.array([22, 27, 40], np.uint8), np.array([36, 44, 62], np.uint8))
    chk = Image.fromarray(chk_arr).convert("RGBA")

    for i, (label, fn, is_rgba) in enumerate(names):
        with Image.open(out_dir / fn) as source:
            im = source.resize((tw, th), Image.Resampling.LANCZOS)
        shown = Image.alpha_composite(chk.copy(), im.convert("RGBA")).convert("RGB") if is_rgba else im.convert("RGB")
        x, y = pad + i * (tw + pad), pad + hdr
        sheet.paste(shown, (x, y))
        draw.text((x + 4, pad + 8), label, fill=(238, 244, 255))

    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_jpg, quality=92)


def emit_ts_snippet(spec: dict[str, Any], entries: list[dict[str, Any]]) -> str:
    pid = spec["packId"]
    pref = pid.upper().replace("-", "_")
    positions = {card["slot"]: n for n, card in enumerate(spec["cards"], 1)}
    total = len(positions)
    lines = [
        f"// Auto-generated by scripts/process_shadowbox_v3.py for pack `{pid}`",
        f"export const {pref}_PACK_THEME: PackThemeConfig = {{",
        f"  coverCardIndex: {len(entries) - 1},",
        f"  coverEditions: {list(reversed(range(len(entries))))},",
        f"  seriesCode: {json.dumps(spec.get('seriesCode', spec['series']))},",
        f"  accentRose: {json.dumps(spec['accent'])},",
        "  inkColor: '#0b1b21',",
        f"  slabSeriesLabel: {json.dumps(spec.get('slabSeriesLabel', spec['series']))},",
        f"  sealBadge: {json.dumps(spec.get('sealBadge', pref[:7]))},",
        f"  hankoChar: {json.dumps(spec.get('hankoChar', '典'), ensure_ascii=False)},",
        f"  cnSeriesLabel: {json.dumps(spec.get('cnSeriesLabel', spec['seriesCn']), ensure_ascii=False)},",
        f"  defaultRipVfx: {json.dumps(spec.get('defaultRipVfx', 'crystal'))},",
        "};",
        "",
        f"export const {pref}_ELEVEN_DECK: ParallaxCardItem[] = [",
    ]
    card_by_slot = {card["slot"]: card for card in spec["cards"]}
    for m in entries:
        slot_id = m["slot"]
        slot_num = int(slot_id)
        is_chase = m["rarity"] == "CHASE"
        card_spec = card_by_slot.get(slot_id, {})
        parallax_depth = m.get("parallaxDepth", card_spec.get("parallaxDepth", spec.get("parallaxDepth", 2.25)))
        typography_theme = m.get("typographyTheme", card_spec.get("typographyTheme", spec.get("typographyTheme", "dark")))
        sp = m["sampledPalette"]
        crop = m["closeupCrop"]
        tint = FOIL_TINT_BY_RARITY.get(m["rarity"], 1.5)
        fw = 0.86 if typography_theme == "editorial-light" else FOIL_WEIGHT_BY_RARITY.get(m["rarity"], 0.85)
        series_lbl = f"SECRET CHASE · {slot_id}/{total:02d}" if is_chase else f"{spec['series']} · {slot_id}/{total:02d}"
        lines.extend([
            "  {",
            f"    id: {json.dumps(f'{pid}-v3-{slot_id}')},",
            f"    number: {slot_num},",
            f"    code: {json.dumps(m['code'])},",
            f"    title: {json.dumps(m['titleCn'] + ' · ' + m['titleEn'].title(), ensure_ascii=False)},",
            f"    subtitle: {json.dumps(m.get('subtitle', ''), ensure_ascii=False)},",
            f"    series: {json.dumps(series_lbl)},",
            f"    rarity: {json.dumps(m['rarity'])},",
        ])
        if is_chase:
            lines.append("    isChase: true,")
        lines.extend([
            f"    coverImageSrc: {json.dumps(m['fullSrc'])},",
            f"    backgroundImageSrc: {json.dumps(m['farSrc'])},",
            f"    midgroundImageSrc: {json.dumps(m['midSrc'])},",
            f"    foregroundImageSrc: {json.dumps(m['nearSrc'])},",
            f"    extremeForegroundImageSrc: {json.dumps(m['foreSrc'])},",
            f"    lineartImageSrc: {json.dumps(m['lineartSrc'])},",
            f"    typographyImageSrc: {json.dumps(m['textSrc'])},",
            f"    parallaxDepth: {parallax_depth},",
            "    foregroundFit: 'exact',",
            f"    fxProfile: {json.dumps(m.get('fxProfile', 'ash-spire' if is_chase else 'sky-motes'))},",
            f"    foilFinish: {json.dumps(m.get('foilFinish', 'chase-engraved' if is_chase else 'starlight'))},",
            f"    closeupCrop: {{ cx: {crop['cx']}, cy: {crop['cy']}, span: {crop['span']} }},",
            "    palette: {",
            f"      bgTop: {json.dumps(sp['bgTop'])},",
            f"      bgMid: {json.dumps(sp['bgMid'])},",
            f"      bgBottom: {json.dumps(sp['bgBottom'])},",
            f"      accent: {json.dumps(m['accent'])},",
            f"      accentSecondary: {json.dumps(m['accentSecondary'])},",
            f"      ink: {json.dumps(sp['ink'])},",
            f"      foilTint: {tint},",
            f"      foilWeight: {fw},",
            "    },",
            "  },",
        ])
    lines.append("];\n")
    return "\n".join(lines)


def prepare_artwork(spec, card, raw: Path, engine, tmp: Path, cache_root: Path | None):
    """Share the lossless fit between preview and print, before manual contours."""
    options = spec | card
    key = source_key({}, {k: options[k] for k in FIT_FIELDS if k in options}, raw,
                     digest(Path(__file__)) + digest(SWIFT_SCRIPT))
    if cache_root is not None:
        cache = cache_root / spec["packId"] / f"card_{card['slot']}.npz"
        cache.parent.mkdir(parents=True, exist_ok=True)
        checksum = cache.with_suffix(".sha256")
        try:
            if checksum.read_text().strip() == digest(cache):
                with np.load(cache, allow_pickle=False) as data:
                    if data["key"].item() == key:
                        return data["rgb"], data["alpha"], json.loads(data["meta"].item()), "reused fit"
        except (KeyError, ValueError, OSError, EOFError, BadZipFile):
            pass
    bgr = cv2.imread(str(raw), cv2.IMREAD_COLOR)
    if bgr is None or bgr.shape[0] < TARGET_H or bgr.shape[1] < TARGET_W or bgr.shape[0] <= bgr.shape[1]:
        raise ValueError(f"Expected a readable portrait at least {TARGET_W} × {TARGET_H}: {raw}")
    models = engine()
    rgb, alpha, fitted = fit_artwork(bgr, models, tmp, f"{spec['packId']}_{card['slot']}", options)
    info = {
        "rawSize": [bgr.shape[1], bgr.shape[0]], "printSize": [TARGET_W, TARGET_H],
        "vision": getattr(models, "vision", None), "fittedVision": fitted,
    }
    if cache_root is not None:
        with tempfile.TemporaryDirectory(dir=cache.parent) as stage:
            path = Path(stage) / cache.name
            np.savez_compressed(path, key=key, meta=json.dumps(info), rgb=rgb, alpha=alpha)
            signature = digest(path)
            path.replace(cache)
            write_atomic(checksum, signature)
    return rgb, alpha, info, "new fit"


def render_card(
    spec: dict, card: dict, raw: Path, prefix: str, engines: LocalShadowboxEngines, tmp_dir: Path,
    out_dir: Path, qa_dir: Path,
) -> dict:
    t0 = time.perf_counter()
    pack_id, slot = spec["packId"], card["slot"]
    head_band = tuple(card.get("headBandFrac", spec.get("headBandFrac", [0.10, 0.27])))
    rgb, hero_alpha, info, _ = prepare_artwork(
        spec, card, raw, lambda: engines, tmp_dir, vars(engines).get("fit_cache")
    )
    vmeta = info["fittedVision"].copy()
    hero_alpha = refine_hero(hero_alpha, card)
    ys, xs = np.where(hero_alpha > 0.5)
    if len(ys) < 100 or len(ys) == hero_alpha.size:
        raise ValueError(f"Invalid foreground mask for {raw}")
    if not vmeta.get("faceDetected"):
        y_min, y_max = ys.min(), ys.max()
        hb = (ys >= y_min + (y_max - y_min) * head_band[0]) & (ys <= y_min + (y_max - y_min) * head_band[1])
        if np.any(hb):
            vmeta["cx"] = float(np.median(xs[hb]) / TARGET_W)
            vmeta["cy"] = float(np.median(ys[hb]) / TARGET_H)
        vmeta["span"] = 0.40

    raw_cx = float(np.clip(vmeta["cx"], 0.30, 0.70))
    raw_cy = float(np.clip(vmeta["cy"], 0.14, 0.42))
    raw_span = float(np.clip(vmeta.get("span", 0.40), 0.34, 0.44))
    if raw_cy < 0.21:
        raw_span = min(raw_span, 0.34)
    safe_margin = raw_span * 0.5 + 0.03
    closeup = {
        "cx": round(min(max(raw_cx, safe_margin), 1.0 - safe_margin), 4),
        "cy": round(min(max(raw_cy, safe_margin), 1.0 - safe_margin), 4),
        "span": round(raw_span, 4),
    }

    if "closeupCrop" in card:
        closeup = card["closeupCrop"]
        raw_cx, raw_cy = closeup["cx"], closeup["cy"]

    del xs, ys
    fore_alpha = foreground_mask(rgb, hero_alpha, raw_cx, raw_cy, card, engines)

    remove_bin = ((hero_alpha > 0.14) | (fore_alpha > 0.18)).astype(np.uint8) * 255
    remove_mask = cv2.dilate(remove_bin, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)), iterations=1)
    bg_clean = engines.inpaint_lama(rgb, remove_mask)
    del remove_bin, remove_mask

    depth_bg = engines.predict_depth(bg_clean)
    d_mid_lo, d_mid_hi = np.percentile(depth_bg, (56.0, 82.0)).tolist()
    mid_alpha = cv2.GaussianBlur(
        np.clip((depth_bg - d_mid_lo) / max(d_mid_hi - d_mid_lo, 0.10), 0.0, 1.0), (9, 9), 2.2
    )

    mid_core = (mid_alpha > 0.55).astype(np.uint8) * 255
    del depth_bg
    mid_ratio = float((mid_core > 0).mean())
    if 0.04 < mid_ratio < 0.55:
        far_rgb = engines.inpaint_lama(
            bg_clean, cv2.dilate(mid_core, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
        )
    else:
        far_rgb = bg_clean

    typography_theme = card.get("typographyTheme", spec.get("typographyTheme", "dark"))
    parallax_depth = card.get("parallaxDepth", spec.get("parallaxDepth"))
    lineart_u8 = extract_face_protected_gold_lineart(rgb, hero_alpha, raw_cx, raw_cy)
    text_pil = render_luxury_glass_typography(
        code=card["code"],
        title_cn=card["titleCn"],
        title_en=card["titleEn"],
        faction=spec["faction"],
        rarity=card["rarity"],
        accent_hex=card["accent"],
        typography_theme=typography_theme,
    )

    def rgba(base: np.ndarray, alpha: np.ndarray) -> Image.Image:
        return Image.fromarray(np.dstack([base, np.round(alpha * 255.0).astype(np.uint8)]))

    with tempfile.TemporaryDirectory(dir=out_dir) as staging:
        stage = Path(staging)

        def save(name: str, image: Image.Image, quality: int) -> None:
            with image:
                image.save(stage / f"{prefix}_{name}.webp", format="WEBP", quality=quality, method=5)

        save("full", Image.fromarray(rgb), 93)
        save("far", Image.fromarray(far_rgb), 90)
        save("mid", rgba(bg_clean, mid_alpha), 90)
        save("near", rgba(rgb, hero_alpha), 93)
        save("fore", rgba(rgb, fore_alpha), 92)
        save("lineart", Image.fromarray(lineart_u8).convert("RGB"), 90)
        save("text", text_pil, 94)
        del bg_clean, rgb, lineart_u8, text_pil
        qa_file = qa_dir / f"qa_{prefix}.jpg"
        save_qa_strip(stage, prefix, qa_file)
        for layer in stage.iterdir():
            layer.replace(out_dir / layer.name)

    hero_cov = float((hero_alpha > 0.5).mean())
    mid_cov = float((mid_alpha > 0.3).mean())
    fore_cov = float((fore_alpha > 0.3).mean())
    print(
        f"  [{pack_id} {prefix}] {time.perf_counter()-t0:.2f}s | "
        f"hero={hero_cov*100:.1f}% mid={mid_cov*100:.1f}% fore={fore_cov*100:.1f}% | "
        f"face=({raw_cx:.3f},{raw_cy:.3f},det={vmeta.get('faceDetected')})"
    )

    base_url = f"/assets/v3-shadowbox/{pack_id}/{prefix}"
    row = {
        "packId": pack_id,
        "slot": slot,
        "code": card["code"],
        "titleCn": card["titleCn"],
        "titleEn": card["titleEn"],
        "subtitle": card.get("subtitle", ""),
        "rarity": card["rarity"],
        "accent": card["accent"],
        "accentSecondary": card["accentSecondary"],
        "fxProfile": card.get("fxProfile", "ash-spire" if card["rarity"] == "CHASE" else "sky-motes"),
        "foilFinish": card.get("foilFinish", "chase-engraved" if card["rarity"] == "CHASE" else "starlight"),
        "fullSrc": f"{base_url}_full.webp",
        "farSrc": f"{base_url}_far.webp",
        "midSrc": f"{base_url}_mid.webp",
        "nearSrc": f"{base_url}_near.webp",
        "foreSrc": f"{base_url}_fore.webp",
        "lineartSrc": f"{base_url}_lineart.webp",
        "textSrc": f"{base_url}_text.webp",
        "closeupCrop": closeup,
        "faceDetected": bool(vmeta.get("faceDetected")),
        "coverage": {"hero": round(hero_cov, 4), "mid": round(mid_cov, 4), "fore": round(fore_cov, 4)},
        "sampledPalette": extract_palette_from_far(far_rgb),
    }
    if parallax_depth is not None:
        row["parallaxDepth"] = float(parallax_depth)
    if typography_theme != "dark":
        row["typographyTheme"] = typography_theme
    return row


def write_atomic(path: Path, content: str) -> None:
    with tempfile.NamedTemporaryFile("w", dir=path.parent, encoding="utf-8", delete=False) as f:
        f.write(content)
    Path(f.name).replace(path)


def digest(path: Path) -> str:
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def source_key(spec: dict, card: dict, raw: Path, pipeline: str) -> str:
    header = {k: v for k, v in spec.items() if k != "cards"}
    meta = json.dumps([header, card, digest(raw), pipeline], sort_keys=True)
    return hashlib.sha256(meta.encode()).hexdigest()


def retrieve_record(sidecar: Path, key: str, artifacts: list[Path]) -> dict | None:
    try:
        record = json.loads(sidecar.read_text(encoding="utf-8"))
        if record["input"] == key and all(digest(p) == record["files"][p.name] for p in artifacts):
            return record["entry"]
    except (FileNotFoundError, ValueError, KeyError, TypeError):
        pass
    return None


def validate_contours(options: dict, field: str, label: str) -> None:
    polygons = options[field]
    error = f"{label}: {field} must hold polygons with at least 3 [x, y] points in [0, 1] and positive area"
    if not isinstance(polygons, list) or not polygons:
        raise ValueError(error)
    for points in polygons:
        if not isinstance(points, list) or len(points) < 3:
            raise ValueError(error)
        for point in points:
            if (not isinstance(point, list) or len(point) != 2
                    or not all(type(c) in (float, int) and 0 <= c <= 1 for c in point)):
                raise ValueError(error)
        if cv2.contourArea(np.asarray(points, np.float32)) == 0:
            raise ValueError(error)


def validate_spec(spec: dict, only: set[str]) -> None:
    pack_id = spec["packId"]
    if not re.fullmatch(r"[a-z][a-z0-9_-]*", pack_id):
        raise ValueError(f"Invalid packId: {pack_id}")
    for key in ("series", "seriesCn", "accent", "faction"):
        if not spec.get(key):
            raise ValueError(f"{pack_id}: missing {key}")
    contour_keys = ("heroInclude", "heroExclude", "foreContours")
    if any(field in spec for field in (*contour_keys, "replaceFore")):
        raise ValueError(f"{pack_id}: annotate contours on individual cards only")
    seen = set()
    for card in spec["cards"]:
        slot = card["slot"]
        if not re.fullmatch(r"(?:0[1-9]|[1-9][0-9]|[1-9][0-9]{2})", slot) or slot in seen:
            raise ValueError(f"{pack_id}: invalid or duplicate slot {slot!r}")
        seen.add(slot)
        for key in ("code", "titleCn", "titleEn", "rarity", "accent", "accentSecondary"):
            if not card.get(key):
                raise ValueError(f"{pack_id}/{slot}: missing {key}")
        if card["rarity"] not in {"R", "SR", "SSR", "CHASE"}:
            raise ValueError(f"{pack_id}/{slot}: invalid card rarity")
        options = spec | card
        if options.get("fit", "crop") not in {"crop", "bleed", "auto"} or not 0.5 <= float(options.get("artHeight", 0.85)) <= 1:
            raise ValueError(f"{pack_id}/{slot}: use fit=crop, bleed or auto and artHeight between 0.5 and 1")
        if options.get("heroMask", "balanced") not in {"balanced", "vision", "anime", "union"}:
            raise ValueError(f"{pack_id}/{slot}: invalid heroMask")
        if not 0 < options.get("heroBottom", 1.0) <= 1:
            raise ValueError(f"{pack_id}/{slot}: heroBottom must be in (0, 1]")
        if options.get("typographyTheme", "dark") not in {"dark", "editorial-light"}:
            raise ValueError(f"{pack_id}/{slot}: invalid typographyTheme")
        if "parallaxDepth" in options:
            depth = options["parallaxDepth"]
            if type(depth) not in (int, float) or not 0.5 <= float(depth) <= 4.0:
                raise ValueError(f"{pack_id}/{slot}: parallaxDepth must be in [0.5, 4.0]")
        if "edgeSpread" in options:
            margins = options["edgeSpread"]
            if (options.get("fit", "crop") == "crop" or not isinstance(margins, dict) or not margins
                    or not set(margins) <= {"left", "right", "top", "bottom"}
                    or any(type(value) not in (int, float) or not 0 < value <= 0.35 for value in margins.values())):
                raise ValueError(f"{pack_id}/{slot}: choose edgeSpread strips in (0, 0.35] on auto or bleed")
        for field in contour_keys:
            if field in card:
                validate_contours(card, field, f"{pack_id}/{slot}")
        if not isinstance(card.get("replaceFore", False), bool) or (card.get("replaceFore") and not card.get("foreContours")):
            raise ValueError(f"{pack_id}/{slot}: replaceFore must be boolean and requires foreContours when true")
        if "closeupCrop" in card:
            crop = card["closeupCrop"]
            if not all(0 < crop[key] <= 1 for key in ("cx", "cy", "span")):
                raise ValueError(f"{pack_id}/{slot}: invalid closeupCrop")
    if not seen or only - seen:
        raise ValueError(f"{pack_id}: empty pack or unknown --only slots: {sorted(only - seen)}")


def run_batch(args: argparse.Namespace) -> None:
    started = time.perf_counter()
    cpu_threads = getattr(args, "cpu_threads", 2)
    if cpu_threads < 1:
        raise ValueError("--cpu-threads must be positive")
    only = {s.strip().zfill(2) for s in args.only.split(",") if s.strip()}
    if args.version_tag and not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", args.version_tag):
        raise ValueError(f"Invalid version tag: {args.version_tag!r}")
    suffix = f"_{args.version_tag}" if args.version_tag else ""
    specs = [json.loads(path.read_text(encoding="utf-8")) for path in args.spec]
    for spec in specs:
        validate_spec(spec, only)
    if len(set(s["packId"] for s in specs)) != len(specs):
        raise ValueError("Duplicate packId in --spec list")
    pipeline = digest(Path(__file__)) + digest(SWIFT_SCRIPT)
    engines = None
    built = reused = missing = 0
    with tempfile.TemporaryDirectory() as tmp:
        for spec in specs:
            pid = spec["packId"]
            out_dir, qa_dir = args.out_root / pid, args.qa_root / pid
            manifest = out_dir / "pack_manifest.json"
            snippet = out_dir / "catalog_snippet.ts"
            if not args.verify:
                out_dir.mkdir(parents=True, exist_ok=True)
                qa_dir.mkdir(parents=True, exist_ok=True)
            # Scope the lock to the pack. Independent packs can run in parallel.
            with (out_dir / ".layers.lock").open("rb" if args.verify else "ab") as lock:
                fcntl.flock(lock, fcntl.LOCK_SH if args.verify else fcntl.LOCK_EX)
                old = json.loads(manifest.read_text(encoding="utf-8")) if manifest.exists() else []
                entries = {entry["slot"]: entry for entry in old}
                slots = [card["slot"] for card in spec["cards"]]
                if len(entries) != len(old) or any(e["packId"] != pid or e["slot"] not in slots for e in old):
                    raise ValueError(f"{manifest} conflicts with the spec. Use a separate --out-root.")
                for card in spec["cards"]:
                    slot = card["slot"]
                    if only and slot not in only:
                        continue
                    try:
                        raw = find_raw_image(args.raw_root / pid, slot, card.get("file"))
                    except FileNotFoundError:
                        if not args.available:
                            raise
                        missing += 1
                        continue
                    prefix = f"card_{slot}{suffix}"
                    key = source_key(spec, card, raw, pipeline)
                    artifacts = [out_dir / f"{prefix}_{channel}.webp" for channel in CHANNELS]
                    artifacts.append(qa_dir / f"qa_{prefix}.jpg")
                    sidecar = qa_dir / f"qa_{prefix}.json"
                    record = retrieve_record(sidecar, key, artifacts) if args.resume or args.verify else None
                    if args.verify and (not record or entries.get(slot) != record):
                        raise ValueError(f"{pid}/{slot}: stale or incomplete output. Rebuild with --resume.")
                    if record:
                        reused += 1
                    else:
                        if engines is None:
                            engines = LocalShadowboxEngines(Path(tmp), cpu_threads)
                            engines.fit_cache = getattr(args, "fit_cache", None)
                        record = render_card(spec, card, raw, prefix, engines, Path(tmp), out_dir, qa_dir)
                        engines.release_buffers()
                        state = {"input": key, "entry": record, "files": {p.name: digest(p) for p in artifacts}}
                        write_atomic(sidecar, json.dumps(state, ensure_ascii=False, indent=2))
                        built += 1
                    entries[slot] = record
                    # Commit each completed slot so a later interruption never loses earlier work.
                    if not args.verify:
                        rows = [entries[k] for k in slots if k in entries]
                        write_atomic(snippet, emit_ts_snippet(spec, rows))
                        write_atomic(manifest, json.dumps(rows, ensure_ascii=False, indent=2))
                if args.verify and snippet.read_text(encoding="utf-8") != emit_ts_snippet(spec, old):
                    raise ValueError(f"{snippet} differs from the manifest")
    print(f"Built {built} cards ({built*7} WebP files), verified {reused}, missing originals {missing}, "
          f"elapsed {time.perf_counter()-started:.1f}s")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build 5-Plane Shadowbox WebP layers from pack JSON specs.")
    parser.add_argument("--spec", required=True, action="extend", nargs="+", type=Path, help="One or more pack specs")
    parser.add_argument("--raw-root", type=Path, default=DEFAULT_RAW_ROOT, help="Root containing <packId>/V3-NN.png")
    parser.add_argument("--out-root", type=Path, default=DEFAULT_OUT_ROOT, help="WebP + pack manifest root")
    parser.add_argument("--qa-root", type=Path, default=DEFAULT_QA_ROOT, help="QA strips + local checkpoint root")
    parser.add_argument("--fit-cache", type=Path, help="Optional lossless cache shared with preview-frames.py")
    parser.add_argument("--only", default="", help="Comma-separated slots, e.g. 04,05")
    parser.add_argument("--version-tag", default="", help="Immutable filename suffix, e.g. v2")
    parser.add_argument("--cpu-threads", type=int, default=2, help="CPU threads per inference engine (default 2)")
    parser.add_argument("--resume", action="store_true", help="Reuse only unchanged, verified cards")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--available", action="store_true", help="Process available originals, count missing ones")
    mode.add_argument("--verify", action="store_true", help="Check source, output, QA and manifest hashes without ML")
    args = parser.parse_args()
    try:
        run_batch(args)
    except (ValueError, OSError, KeyError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
