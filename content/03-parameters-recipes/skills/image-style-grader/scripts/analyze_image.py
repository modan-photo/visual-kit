#!/usr/bin/env python3
"""Deterministic image analysis helper for the `image-style-grader` skill.

Usage:
    python scripts/analyze_image.py <image_path> [--squint] [--squint-out <path>]

Outputs JSON to stdout with:
    - dimensions, aspect ratio and closest standard photographic/cinema ratio
    - key EXIF camera/exposure fields
    - luminance mean, std, highlight/shadow clipping ratios and tonal percentiles
    - 5-color dominant Hex palette
    - optional Gaussian-blurred squint-test image path (when --squint is passed)

Dependencies:
    Pillow (required), numpy (optional, accelerates luminance statistics).
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any

try:
    from PIL import ExifTags, Image, ImageFilter
except ImportError:
    payload = {
        "error": "missing_dependency",
        "message": "Pillow is required to run analyze_image.py.",
        "install_hint": "pip install pillow numpy",
    }
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    print(
        "[analyze_image] Missing Pillow. Install with: pip install pillow numpy",
        file=sys.stderr,
    )
    sys.exit(1)

try:
    import numpy as np  # type: ignore
except ImportError:
    np = None  # Fallback to pure-Python / Pillow statistics


STANDARD_RATIOS = [
    ("1:1", 1.0),
    ("4:5", 4 / 5),
    ("3:4", 3 / 4),
    ("2:3", 2 / 3),
    ("4:3", 4 / 3),
    ("3:2", 3 / 2),
    ("16:9", 16 / 9),
    ("2.39:1", 2.39),
    ("9:16", 9 / 16),
]

EXIF_KEYS = {
    "Make",
    "Model",
    "LensModel",
    "FocalLength",
    "FNumber",
    "ExposureTime",
    "ISOSpeedRatings",
    "PhotographicSensitivity",
    "DateTimeOriginal",
}


def closest_standard_ratio(width: int, height: int) -> str:
    if height <= 0:
        return "unknown"
    ratio = width / height
    best_label, _ = min(STANDARD_RATIOS, key=lambda item: abs(item[1] - ratio))
    return best_label


def sanitize_exif_value(value: Any) -> Any:
    if isinstance(value, bytes):
        return value.decode("utf-8", errors="replace").strip("\x00 ")
    if hasattr(value, "numerator") and hasattr(value, "denominator"):
        denom = getattr(value, "denominator", 1) or 1
        return round(float(value.numerator) / float(denom), 4)
    if isinstance(value, (list, tuple)):
        return [sanitize_exif_value(v) for v in value]
    if isinstance(value, (int, float, str, bool)) or value is None:
        return value
    return str(value)


def extract_exif(img: Image.Image) -> dict[str, Any]:
    result: dict[str, Any] = {}
    try:
        raw_exif = img.getexif()
    except Exception:
        return result
    if not raw_exif:
        return result
    for tag_id, value in raw_exif.items():
        name = ExifTags.TAGS.get(tag_id, str(tag_id))
        if name in EXIF_KEYS:
            result[name] = sanitize_exif_value(value)
    return result


def compute_luminance_stats(rgb_img: Image.Image) -> dict[str, Any]:
    luma_img = rgb_img.convert("L")
    if np is not None:
        arr = np.asarray(luma_img, dtype=np.float32)
        total = max(int(arr.size), 1)
        mean_val = float(arr.mean())
        std_val = float(arr.std())
        highlight_clip = float((arr >= 250).sum()) / total
        shadow_clip = float((arr <= 5).sum()) / total
        p5, p50, p95 = [float(x) for x in np.percentile(arr, [5, 50, 95])]
    else:
        hist = luma_img.histogram()
        total = max(sum(hist), 1)
        mean_val = sum(i * c for i, c in enumerate(hist)) / total
        var = sum(((i - mean_val) ** 2) * c for i, c in enumerate(hist)) / total
        std_val = math.sqrt(max(var, 0.0))
        highlight_clip = sum(hist[250:]) / total
        shadow_clip = sum(hist[:6]) / total

        def percentile(pct: float) -> float:
            target = total * (pct / 100.0)
            acc = 0
            for i, c in enumerate(hist):
                acc += c
                if acc >= target:
                    return float(i)
            return 255.0

        p5, p50, p95 = percentile(5), percentile(50), percentile(95)

    return {
        "mean_0_255": round(mean_val, 2),
        "mean_normalized": round(mean_val / 255.0, 4),
        "std_0_255": round(std_val, 2),
        "highlight_clip_ratio": round(highlight_clip, 4),
        "shadow_clip_ratio": round(shadow_clip, 4),
        "percentiles": {"p5": round(p5, 1), "p50": round(p50, 1), "p95": round(p95, 1)},
        "engine": "numpy" if np is not None else "pillow-histogram",
    }


def extract_dominant_palette(rgb_img: Image.Image, colors: int = 5) -> list[str]:
    sample = rgb_img.copy()
    sample.thumbnail((256, 256))
    quantized = sample.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)
    palette = quantized.getpalette() or []
    counts = quantized.getcolors() or []
    counts.sort(key=lambda item: item[0], reverse=True)

    hex_colors: list[str] = []
    for _, idx in counts[:colors]:
        base = idx * 3
        if base + 2 < len(palette):
            r, g, b = palette[base], palette[base + 1], palette[base + 2]
            hex_colors.append(f"#{r:02x}{g:02x}{b:02x}")
    return hex_colors


def write_squint_image(rgb_img: Image.Image, src: Path, out_arg: str | None) -> str:
    out_path = Path(out_arg) if out_arg else src.with_name(f"{src.stem}_squint.jpg")
    radius = max(4.0, min(rgb_img.size) * 0.025)
    blurred = rgb_img.filter(ImageFilter.GaussianBlur(radius=radius))
    blurred.save(out_path, quality=88)
    return str(out_path)


def analyze(image_path: Path, squint: bool, squint_out: str | None) -> dict[str, Any]:
    with Image.open(image_path) as img:
        width, height = img.size
        exif = extract_exif(img)
        rgb = img.convert("RGB")
        luma = compute_luminance_stats(rgb)
        palette = extract_dominant_palette(rgb, colors=5)
        squint_path = write_squint_image(rgb, image_path, squint_out) if squint else None

    result: dict[str, Any] = {
        "file": str(image_path),
        "dimensions": {
            "width": width,
            "height": height,
            "aspect_ratio": round(width / height, 4) if height else None,
            "closest_standard_ratio": closest_standard_ratio(width, height),
        },
        "exif": exif,
        "luminance": luma,
        "dominant_palette": palette,
    }
    if squint_path:
        result["squint_image"] = squint_path
    return result


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Analyze image exposure, tonal distribution and dominant palette."
    )
    parser.add_argument("image", help="Path to the input image file.")
    parser.add_argument(
        "--squint",
        action="store_true",
        help="Export a Gaussian-blurred squint-test image for luminance massing review.",
    )
    parser.add_argument(
        "--squint-out",
        default=None,
        help="Optional output path for the squint-test image.",
    )
    args = parser.parse_args()

    image_path = Path(args.image)
    if not image_path.is_file():
        print(
            json.dumps(
                {"error": "file_not_found", "message": f"Image not found: {image_path}"},
                ensure_ascii=False,
                indent=2,
            )
        )
        sys.exit(2)

    report = analyze(image_path, squint=args.squint, squint_out=args.squint_out)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
