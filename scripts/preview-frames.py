#!/usr/bin/env python3
"""Preview final-size full, near and text layers without rendering the scenery.

python3 -u scripts/preview-frames.py gi-dehya gi-candace --only 01,02

Read assets-local/{specs,edition12-raw}. Under edition12-preview/<id>/,
card_NN.json records Vision input coordinates, fitted coordinates and the final
crop in entry. UV origin is top left. Bounds are [left, top, right, bottom)
in print pixels. Annotate on full.webp, normalizing by 840 and 1176.
Use --fit-cache assets-local/edition12-preview in the print step to share
the verified lossless image and mask before contour corrections.
"""

import argparse
import fcntl
import gc
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

import process_shadowbox_v3 as layers


LOCAL = layers.REPO_ROOT / "assets-local"
WIDTH, HEIGHT = layers.TARGET_W, layers.TARGET_H


class PreviewEngines(layers.LocalShadowboxEngines):
    """Use the production ONNX sessions and methods, without PyTorch or depth."""

    def __init__(self, tmp, threads):
        cv2.setNumThreads(1)
        for var in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "OPENBLAS_NUM_THREADS"):
            os.environ[var] = str(threads)
        import onnxruntime as ort
        from huggingface_hub import hf_hub_download
        from rembg import new_session
        from rembg.sessions.dis_anime import DisSession

        if DisSession.resolve_existing("isnet-anime.onnx") is None:
            raise FileNotFoundError("The local isnet-anime model is missing")
        lama = hf_hub_download(repo_id="Carve/LaMa-ONNX", filename="lama_fp32.onnx", local_files_only=True)
        self.vision_bin = tmp / "vision_mask"
        subprocess.run(["swiftc", "-O", str(layers.SWIFT_SCRIPT), "-o", str(self.vision_bin)], check=True)
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = threads
        opts.inter_op_num_threads = 1
        opts.enable_cpu_mem_arena = False
        opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
        opts.add_session_config_entry("session.inter_op.allow_spinning", "0")
        self.rembg_session = new_session("isnet-anime", sess_opts=opts)
        self.lama_sess = ort.InferenceSession(lama, sess_options=opts, providers=["CPUExecutionProvider"])
        self.lama_in_names = [i.name for i in self.lama_sess.get_inputs()]
        self.lama_out_name = self.lama_sess.get_outputs()[0].name

def resolve_face(alpha, fitted, spec, card):
    """Mirror render_card's face fallback, protection center and crop limits."""
    ys, xs = np.where(alpha > 0.5)
    if len(ys) < 100 or len(ys) == alpha.size:
        raise ValueError(f"Invalid foreground mask for {spec['packId']}/{card['slot']}")
    meta = fitted.copy()
    if not meta.get("faceDetected"):
        lo, hi = card.get("headBandFrac", spec.get("headBandFrac", [0.10, 0.27]))
        top, bottom = ys.min(), ys.max()
        band = (ys >= top + (bottom - top) * lo) & (ys <= top + (bottom - top) * hi)
        if np.any(band):
            meta["cx"] = float(np.median(xs[band]) / WIDTH)
            meta["cy"] = float(np.median(ys[band]) / HEIGHT)
        meta["span"] = 0.40
    cx = float(np.clip(meta["cx"], 0.30, 0.70))
    cy = float(np.clip(meta["cy"], 0.14, 0.42))
    span = float(np.clip(meta.get("span", 0.40), 0.34, 0.44))
    if cy < 0.21:
        span = min(span, 0.34)
    margin = span * 0.5 + 0.03
    crop = card.get("closeupCrop", {
        "cx": round(min(max(cx, margin), 1.0 - margin), 4),
        "cy": round(min(max(cy, margin), 1.0 - margin), 4),
        "span": round(span, 4),
    })
    if "closeupCrop" in card:
        cx, cy = crop["cx"], crop["cy"]
    return {
        "faceDetected": bool(meta.get("faceDetected")),
        "faceCenter": {"cx": cx, "cy": cy},
        "closeupCrop": crop,
        "heroBounds": [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1],
        "coverage": {"hero": round(len(ys) / alpha.size, 4)},
    }


def preview(spec, card, raw, output, pipeline, engine, tmp):
    start = time.perf_counter()
    prefix = f"card_{card['slot']}"
    files = [output / f"{prefix}_{name}.webp" for name in ("full", "near", "text")]
    record = output / f"{prefix}.json"
    key = layers.source_key(spec, card, raw, pipeline)
    if layers.retrieve_record(record, key, files):
        return "verified"

    options = spec | card
    rgb, alpha, info, status = layers.prepare_artwork(spec, card, raw, engine, tmp, output.parent)
    alpha = layers.refine_hero(alpha, card)
    entry = {
        "packId": spec["packId"], "slot": card["slot"], "titleCn": card["titleCn"],
        "titleEn": card["titleEn"], "source": raw.name, "fit": options.get("fit", "crop"),
        **info, **resolve_face(alpha, info["fittedVision"], spec, card),
    }
    near = np.dstack([rgb, np.round(alpha * 255.0).astype(np.uint8)])
    ink = layers.render_luxury_glass_typography(
        code=card["code"], title_cn=card["titleCn"], title_en=card["titleEn"],
        faction=spec["faction"], rarity=card["rarity"], accent_hex=card["accent"],
    )
    entry["inkOverlapPixels"] = int(((np.asarray(ink)[..., 3] >= 140) & (alpha > 0.5)).sum())
    with tempfile.TemporaryDirectory(dir=output) as stage:
        for path, image, quality in zip(files, (Image.fromarray(rgb), Image.fromarray(near), ink), (93, 93, 94)):
            with image:
                image.save(Path(stage) / path.name, format="WEBP", quality=quality, method=5)
        if key != layers.source_key(spec, card, raw, pipeline):
            raise ValueError(f"Original changed while previewing {raw}. Run again.")
        for path in files:
            (Path(stage) / path.name).replace(path)
    state = {"input": key, "entry": entry, "files": {p.name: layers.digest(p) for p in files}}
    layers.write_atomic(record, json.dumps(state, ensure_ascii=False, indent=2))
    face = entry["faceCenter"]
    print(f"  {spec['packId']}/{card['slot']} {status} {time.perf_counter()-start:.2f}s "
          f"hero={entry['coverage']['hero']:.1%} bounds={entry['heroBounds']} "
          f"face=({face['cx']:.3f},{face['cy']:.3f},det={entry['faceDetected']}) "
          f"ink overlap={entry['inkOverlapPixels']}")
    return status


def run(args):
    start = time.perf_counter()
    if args.cpu_threads < 1:
        raise ValueError("--cpu-threads must be positive")
    slots = {s.strip().zfill(2) for s in args.only.split(",") if s.strip()}
    pipeline = "".join(layers.digest(path) for path in (Path(__file__), Path(layers.__file__), layers.SWIFT_SCRIPT))
    totals = {"new fit": 0, "reused fit": 0, "verified": 0, "missing": 0}
    cv2.setNumThreads(1)
    with tempfile.TemporaryDirectory() as scratch:
        tmp = Path(scratch)

        @lru_cache(maxsize=1)
        def engine():
            print(f"Loading Vision + isnet-anime + LaMa for bleed ({args.cpu_threads} CPU threads)")
            return PreviewEngines(tmp, args.cpu_threads)

        for pid in dict.fromkeys(args.ids):
            if not re.fullmatch(r"[a-z][a-z0-9_-]*", pid):
                raise ValueError(f"Invalid pack id: {pid}")
            spec = json.loads((LOCAL / "specs" / f"{pid}.json").read_text(encoding="utf-8"))
            layers.validate_spec(spec, slots)
            if spec["packId"] != pid:
                raise ValueError(f"Incorrect pack id in {pid}.json")
            raw_dir = LOCAL / "edition12-raw" / pid
            output = LOCAL / "edition12-preview" / pid
            output.mkdir(parents=True, exist_ok=True)
            with (output / ".preview.lock").open("ab") as lock:
                fcntl.flock(lock, fcntl.LOCK_EX)
                for card in spec["cards"]:
                    slot = card["slot"]
                    if slots and slot not in slots:
                        continue
                    try:
                        raw = layers.find_raw_image(raw_dir, slot, card.get("file"))
                    except FileNotFoundError:
                        totals["missing"] += 1
                        continue
                    if not raw.resolve().is_relative_to(raw_dir.resolve()):
                        raise ValueError(f"Original outside pack directory: {raw}")
                    status = preview(spec, card, raw, output, pipeline, engine, tmp)
                    totals[status] += 1
                    if status != "verified":
                        gc.collect()
    print(f"Previews {totals} in {time.perf_counter()-start:.2f}s")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("ids", nargs="+", help="Pack ids from assets-local/specs")
    parser.add_argument("--only", default="", help="Comma-separated slots, e.g. 01,02")
    parser.add_argument("--cpu-threads", type=int, default=2)
    try:
        run(parser.parse_args())
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError) as exc:
        sys.exit(f"Preview failed: {exc}")
