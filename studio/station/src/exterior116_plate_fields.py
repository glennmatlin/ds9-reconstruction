"""Pigment islands for the upper access covers and their left apron.

The existing two signed atlases have opposite lateral axes. The opposite end of the same arm has different engravings.
Build both RGB gain maps with Pillow before packing.
"""

from __future__ import annotations

import json
from pathlib import Path

BASE = Path(__file__).resolve().parent
SHEET = BASE / "exterior116_plate.png"
FOOT = BASE / "exterior116_plate_foot.png"
SIZES = {SHEET: (1024, 1664), FOOT: (1920, 1024)}
DIGESTS = {
    SHEET: "c5a99e57ac27d0323f6813848b6fbd3e7ef7c212419e1173d39c7a2a6204dcdd",
    FOOT: "457d8b6e60a316254b9871ea9833bfa078f976361269257ad0100faf7fd5acc6",
}
Point = tuple[float, float]
Tone = tuple[int, int, int]
Island = tuple[Tone, tuple[Point, ...]]
NEUTRAL = (128, 128, 128)


def plates() -> list[Island]:
    """Trace the existing cut lines in the actual signed transverse plane."""
    patterns = json.loads((BASE / "s1-pylon-lids.json").read_text())
    left = patterns["upperPort"][0]
    right, next_right = patterns["upperStarboard"]
    port = left["border"]
    lower, upper, _ = left["joints"][1]
    starboard = right["border"]
    corner = right["joints"][0][1]
    second = next_right["border"]

    def port_side(*points: Point) -> tuple[Point, ...]:
        return tuple((-u, v) for u, v in points)

    return [
        # The small five-sided patch ends on the nick in the outboard corner.
        ((111, 110, 110), port_side(port[6], lower, upper, *port[3:6])),
        ((184, 185, 185), port_side(lower, *port[1:4], upper)),
        ((121, 120, 119), port_side(port[0], port[1], port[6])),
        # Port has a narrow pale toe below the cross-cut and a broken stripe above it.
        (
            (199, 204, 211),
            (
                (-22.3, 30.3),
                (-25, 31.7),
                (-24.9, 34.3),
                (-23.79, 46.09),
                (-22.15, 46.09),
            ),
        ),
        (
            (104, 105, 109),
            ((-25.18, 34.95), (-25.57, 35.1), (-24.51, 45.99), (-24.06, 45.99)),
        ),
        (
            (105, 107, 110),
            ((-25.65, 46.3), (-26.73, 46.3), (-24.18, 70.14), (-23.10, 70.25)),
        ),
        (
            (151, 155, 161),
            ((-23.7, 46.3), (-22.85, 46.3), (-21.55, 61.4), (-22.27, 61.46)),
        ),
        (
            (149, 151, 155),
            ((-22.21, 62.25), (-21.46, 62.25), (-20.86, 70.45), (-21.41, 70.5)),
        ),
        # Only the inner wedge is pale on the opposite plate. Leave its bottom rail.
        ((116, 115, 114), (corner, *starboard[1:6])),
        ((166, 170, 175), (starboard[7], corner, *starboard[5:7])),
        (
            (109, 112, 116),
            ((24.15, 40.75), (24.98, 41.1), (23.48, 69.58), (22.58, 69.68)),
        ),
        (
            (146, 149, 154),
            ((25.3, 42.3), (25.82, 42.48), (24.76, 63.55), (24.19, 63.95)),
        ),
        ((143, 145, 148), (*second[:3], second[-1])),
    ]


def bands() -> list[Island]:
    """Use the measured apron divisions and leave the inset casting uncovered."""
    return [
        (
            (177, 183, 192),
            ((-112, 22.85), (-86.18, 22.85), (-86.18, 39.52), (-112, 37.26)),
        ),
        (
            (104, 105, 108),
            ((-87.72, 22.85), (-86.19, 22.85), (-86.19, 39.51), (-87.72, 39.38)),
        ),
        (
            (111, 109, 107),
            ((-85.85, 22.85), (-79.6, 22.85), (-79.6, 40.1), (-85.85, 39.55)),
        ),
        (
            (139, 141, 143),
            ((-79.6, 22.85), (-76.17, 22.85), (-76.17, 40.4), (-79.6, 40.1)),
        ),
        (
            (168, 174, 181),
            (
                (-75.85, 22.85),
                (-65.2, 22.85),
                (-65.2, 29.3),
                (-73.8, 29.3),
                (-73.8, 40.6),
                (-75.85, 40.46),
            ),
        ),
        (
            (101, 101, 102),
            ((-64.82, 22.85), (-63.19, 22.85), (-63.19, 29.3), (-64.82, 29.3)),
        ),
        (
            (142, 144, 147),
            ((-63.19, 22.85), (-61.04, 22.85), (-61.04, 29.3), (-63.19, 29.3)),
        ),
        (
            (116, 115, 114),
            ((-61.04, 22.85), (-57.18, 22.85), (-57.18, 29.3), (-61.04, 29.3)),
        ),
    ]


def encode(target: Path) -> bytes:
    """Supersample each signed pigment boundary on the original atlas grid."""
    from io import BytesIO

    from PIL import Image, ImageDraw

    width, height = SIZES[target]
    sign = -1 if target == SHEET else 1
    fills = plates() if target == SHEET else bands()
    scale = 4
    result = Image.new("RGB", (width * scale, height * scale), NEUTRAL)
    draw = ImageDraw.Draw(result)
    for color, path in fills:
        points = [
            (
                round((width / 2 + sign * u * 8) * scale),
                round((height / 2 - z * 8) * scale),
            )
            for u, z in path
        ]
        draw.polygon(points, color)
    out = BytesIO()
    result.resize((width, height), Image.Resampling.BOX).save(out, "PNG", compress_level=9)
    return out.getvalue()


if __name__ == "__main__":
    for path in SIZES:
        with path.open("xb") as output:
            output.write(encode(path))
