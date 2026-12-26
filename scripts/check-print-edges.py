#!/usr/bin/env python3
"""Find likely straight bleed seams in finished prints or fitted previews.

python3 scripts/check-print-edges.py gi-dehya nami
python3 scripts/check-print-edges.py --preview gi-dehya

Reads only full.webp. Coordinates are zero-based print pixels. A vertical seam
at x=94 separates columns 93 and 94. The two scores are RGB jump ratios over
the whole line and its strongest 64 px segment, relative to a 9 px neighborhood.
They guide visual review, not automatic rejection. Diffuse blur can go unmarked.
"""

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image


LOCAL = Path(__file__).resolve().parents[1] / "assets-local"


def jump_ratio(line):
    return line / (1 + np.convolve(line, np.ones(9) / 9, "same"))


def inspect_axis(rgb, margin):
    """Scan vertical cuts, using a transposed image for horizontal cuts."""
    delta = np.diff(rgb, axis=1)
    jumps = np.abs(delta).mean(axis=2)
    height, width = jumps.shape
    global_score = jump_ratio(jumps.mean(axis=0))
    # Overlapping windows pick up a severed hand or prop on a busy background.
    bands = jumps[:height // 32 * 32].reshape(-1, 32, width).mean(axis=1)
    windows = (bands[:-1] + bands[1:]) * 0.5
    if height % 32:
        windows = np.vstack((windows, jumps[-64:].mean(axis=0)))
    local_score = np.maximum.reduce([jump_ratio(row) for row in windows])
    candidates = np.flatnonzero((global_score >= 1.30) | (local_score >= 3.55))
    for j in candidates:
        if not 12 <= min(j, width - 1 - j) <= margin:
            continue
        jump = jumps[:, j]
        nearby = jumps[:, j-4:j+5].mean(axis=1)
        strong = (jump >= 6) & (jump > 1.8 * (nearby + 1))
        support = strong & (np.convolve(strong, np.ones(48), "same") >= 23)
        if support.sum() < 24:
            continue

        # An abrupt splice concentrates the contrast in a single column. A
        # painted rule often has a second strong edge or an opposite return.
        peak = jump[support].mean()
        neighbors = jumps[support, j-1:j+2:2].mean(axis=0)
        limit = 0.30 if global_score[j] >= 1.6 else 0.25
        if neighbors.max() > limit * peak:
            continue
        signed = delta[support, j-4:j+5].mean(axis=2)
        reversal = signed * np.sign(signed[:, 4:5])
        if (reversal.min(axis=1) < -0.4 * np.abs(signed[:, 4])).mean() > 0.55:
            continue

        # Extended scenery tends to be smoother on the outside of the join.
        before = jumps[support, j-11:j-2].mean()
        after = jumps[support, j+3:j+12].mean()
        inner, outer = (after, before) if j < width // 2 else (before, after)
        if inner + 1 < 0.95 * (outer + 1):
            continue
        if global_score[j] < 1.30 and outer > 1 and inner + 1 < 1.3 * (outer + 1):
            continue
        points = np.flatnonzero(support)
        groups = np.split(points, np.flatnonzero(np.diff(points) > 24) + 1)
        spans = [f"{group[0]}-{group[-1]}" for group in groups if len(group) >= 20]
        if spans:
            yield j + 1, ",".join(spans), global_score[j], local_score[j]


def inspect(path):
    with Image.open(path) as image:
        if image.size != (840, 1176):
            raise ValueError(f"expected 840x1176, got {image.width}x{image.height}")
        rgb = np.asarray(image.convert("RGB"), dtype=np.float32)
    # Only outer strips can be extended. The interior contains many real architectural lines.
    for axis, along, pixels, margin in (
        ("x", "y", rgb, round(0.24 * rgb.shape[1])),
        ("y", "x", rgb.transpose(1, 0, 2), round(0.18 * rgb.shape[0])),
    ):
        for pos, spans, full, local in inspect_axis(pixels, margin):
            yield f"{axis}={pos} {along}={spans} {full:.2f}/{local:.2f}"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("ids", nargs="+", help="Pack ids; missing slots are skipped")
    parser.add_argument("--preview", action="store_true", help="Read edition12-preview instead of edition12")
    parser.add_argument("--version-tag", default="r12b", help="Version suffix when not using --preview (default r12b)")
    args = parser.parse_args()
    if any(not re.fullmatch(r"[a-z][a-z0-9_-]*", name) for name in args.ids):
        parser.error("Invalid pack id")
    if args.version_tag and not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", args.version_tag):
        parser.error("Invalid version tag")
    folder, suffix = ("edition12-preview", "") if args.preview else ("edition12", f"_{args.version_tag}")
    print(f"{folder}  |  vertical x, horizontal y  |  jump ratio: full/peak64")
    errors = 0
    for name in sorted(set(args.ids)):
        scanned = 0
        flagged = []
        spec_file = LOCAL / "specs" / f"{name}.json"
        if spec_file.exists():
            slots = [int(card["slot"]) for card in json.loads(spec_file.read_text())["cards"]]
        else:
            slots = sorted(
                int(m.group(1))
                for path in (LOCAL / folder / name).glob(f"card_*{suffix}_full.webp")
                if (m := re.fullmatch(rf"card_([0-9]{{2,3}}){re.escape(suffix)}_full\.webp", path.name))
            )
        for slot in slots:
            path = LOCAL / folder / name / f"card_{slot:02d}{suffix}_full.webp"
            try:
                hits = list(inspect(path))
            except FileNotFoundError:
                continue
            except (ValueError, OSError) as exc:
                print(f"{name}/{slot:02d}: {exc}", file=sys.stderr)
                errors += 1
                continue
            scanned += 1
            if hits:
                flagged.append(f"  {slot:02d}  " + "  |  ".join(hits))
        print(f"{name}  {scanned}/{len(slots)} scanned, {len(flagged)} for review")
        for line in flagged:
            print(line)
    return int(errors > 0)


if __name__ == "__main__":
    sys.exit(main())
