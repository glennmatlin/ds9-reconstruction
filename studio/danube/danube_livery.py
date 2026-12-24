"""Vector centerlines for the hull registration stencil."""

from __future__ import annotations

import numpy as np

REGISTRY = "NCC-72452"
VESSEL = "U.S.S. RIO GRANDE"
SIZE = (2048, 256)

STROKES = {
    "N": "19 11 99 91",
    "C": "93 92 81 21 12 18 29 89 98 97",
    "-": "25 85",
    "7": "11 91 39",
    "2": "12 21 81 92 94 85 25 16 19 99",
    "4": "81 89 / 61 16 96",
    "5": "91 11 15 25 34 84 95 98 89 19",
    "U": "11 18 29 89 98 91",
    "S": "92 81 21 12 14 25 85 96 98 89 29 18",
    ".": "58 59",
    "R": "19 11 81 92 94 85 15 / 55 99",
    "I": "51 59",
    "O": "21 81 92 98 89 29 18 12 21",
    "G": "92 81 21 12 18 29 89 98 95 65",
    "A": "19 14 41 61 94 99 / 16 96",
    "D": "11 71 93 97 79 19 11",
    "E": "91 11 19 99 / 15 85",
}


def _glyph(letter: str, width: int) -> np.ndarray:
    x = (np.arange(width) + 0.5) * (10 / width)
    y = (np.arange(128)[:, None] + 0.5) * (10 / 128)
    if letter in ".I":
        x = 5 + 0.45 * (x - 5)
    distance = np.full((128, width), 20.0)
    for stroke in STROKES.get(letter, "").split(" / "):
        pts = [divmod(int(p), 10) for p in stroke.split()]
        for (a, b), (c, d) in zip(pts, pts[1:], strict=False):
            dx, dy = c - a, d - b
            t = np.clip(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy), 0, 1)
            distance = np.minimum(distance, np.hypot(x - a - t * dx, y - b - t * dy))
    return np.clip((0.96 - distance) * 12 + 0.5, 0, 1)


def stencil_pixels() -> np.ndarray:
    """Red holds the registry, green the name, blue the two nose indices."""
    pixels = np.zeros((SIZE[1], SIZE[0], 4), dtype=np.float32)
    pixels[:, :, 3] = 1
    for channel, line in enumerate((REGISTRY, VESSEL)):
        widths = [0.45 if letter in ". I" else 1.0 for letter in line]
        unit = 1792 / (sum(widths) + (len(line) - 1) * 0.18)
        pos = 128.0
        for letter, width in zip(line, widths, strict=True):
            start, end = round(pos), round(pos + unit * width)
            pixels[64:192, start:end, channel] = _glyph(letter, end - start)
            pos += unit * (width + 0.18)
    for x in (104, 1744):
        pixels[18:40, x : x + 200, 2] = 1
    return pixels[::-1].copy()
