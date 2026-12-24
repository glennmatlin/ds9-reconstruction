"""Author the crossing joint and diamond screen masks from local metre coordinates.

The red channel scales alloy pigment (204 = 1). Green gives surface relief
(128 = neutral). The blue channel is unused. Rebuild with Pillow and NumPy, passing an empty directory. The optional compact atlas includes
the socket and screen rims carried by separate solids in the master.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import exterior115_crossover_profile as profile

SIZE = (1536, 1024)
FILE = "exterior115_crossover.png"
SHA = "d64139df85ba4aa5daa77831c8ca197770e6c8dea0070a49032a49b53eeaac63"
UV = "Crossing field"
RANGE = 0.36


def uv(x: float, y: float) -> tuple[float, float]:
    return (x - 201) / 108, (y + 36) / 72


def _seams(draw, scale: float) -> None:
    def pixels(pts):
        return [(round(scale * (x - 201)), round(scale * (36 - y))) for x, y in pts]

    def score(*pts, fine=False):
        draw.line(
            pixels(pts),
            fill=(134, 94, 128) if fine else (96, 59, 128),
            width=round((0.135 if fine else 0.245) * scale),
            joint="curve",
        )

    # Right arm, near return and paired diagonal plate divisions.
    patch = [(210, -17.9), (224, -25.4), (224, -1.8), (210, -3.4)]
    draw.polygon(pixels(patch), fill=(239, 133, 128))
    score(*patch, patch[0])
    score((203, -4.2), (210, -3.4))
    score((224, -28), (224, 28))
    score((224, -24.6), (241, -27.2), (264, -29.8), (293, -31.5))
    score((224, -11.25), (241, -11.75), (264, -11.75), (293, -11.35))
    for x, y in ((241, -27.2), (252.5, -28.5), (264, -29.8)):
        score((x, y), (x, -11.75))
    score((241, -11.75), (264, -29.8), fine=True)
    score((224, 5.6), (272, 5.6), (293, 5.8))
    score((224, 25.4), (270, 29.8), (293, 31.3))
    for x in (240, 251, 262):
        score((x, 5.6), (x, 25.4 + 0.096 * (x - 224)))
    score((240, 5.6), (262, 29), fine=True)
    score((271, 5.6), (271, 29.9))
    score(
        (274.2, 14.8),
        (274.2, 20.6),
        (286.5, 20.6),
        (286.5, 10.2),
        (282.1, 10.2),
        fine=True,
    )
    score((293, -35), (293, 35))
    for side in (-1, 1):
        score((294, side * 16), (303, side * 16), fine=True)
        score((207, side * 23.2), (224, side * 25.4), fine=True)
        score((293, side * 31.4), (304, side * 32.7), fine=True)
    score((274.2, 14.8), (279, 14.8), fine=True)


def _fittings(data, scale: float, compact: bool) -> None:
    import numpy as np

    # The photographs resolve the crossing diagonals, but the absolute
    # mesh pitch and the depth of each blind fitting are inferred.
    for i, (cx, cy) in enumerate(profile.CENTERS):
        left, right = round(scale * (cx - 207)), round(scale * (cx - 195))
        top, bottom = round(scale * (27 - cy)), round(scale * (45 - cy))
        cut = data[top:bottom, left:right]
        x = (np.arange(left, right)[None, :] + 0.5) / scale + 201 - cx
        y = 36 - (np.arange(top, bottom)[:, None] + 0.5) / scale - cy
        if i < 2:
            inset = 2 - np.hypot(np.maximum(abs(x) - 2.38, 0), np.maximum(abs(y) - 5.95, 0))
            for d, r, g in (
                (0.0, 171, 134),
                (0.22, 215, 164),
                (0.52, 235, 205),
                (0.82, 101, 99),
                (1.05, 68, 66),
            ):
                if compact:
                    cut[inset >= d, :2] = r, g
            wires = np.minimum(
                abs((x / 0.94 + y / 1.67 + 0.5) % 1 - 0.5),
                abs((x / 0.94 - y / 1.67 + 0.5) % 1 - 0.5),
            )
            screen = inset >= 1.19 if compact else inset >= 1.04
            cut[screen, :2] = (48, 64)
            cut[screen & (wires < 0.102), :2] = (146, 104)
        elif compact:
            section = (profile.LARGE, profile.SMALL, profile.FLUSH, profile.FLUSH)[i - 2]
            radius = np.hypot(x, y)
            for j, (r, depth, _) in enumerate(section):
                m = section[j + 1][2] if j + 1 < len(section) else profile.DARK
                red = {profile.METAL: 174, profile.PALE: 225, profile.DARK: 70}[m]
                cut[radius <= r, :2] = red, round(128 + 93 * max(0, depth))
            cut[radius < section[-1][0], :2] = (58, 85)


def build(folder: Path, compact: bool) -> None:
    import numpy as np
    from PIL import Image, ImageDraw

    name = "exterior115_crossover_compact.png" if compact else FILE
    scale = 2 * SIZE[0] / 108
    image = Image.new("RGB", (SIZE[0] * 2, SIZE[1] * 2), (204, 128, 128))
    _seams(ImageDraw.Draw(image), scale)
    data = np.array(image)
    _fittings(data, scale, compact)
    field = Image.fromarray(data).resize(SIZE, Image.Resampling.LANCZOS)
    folder.mkdir(parents=True, exist_ok=True)
    with (folder / name).open("xb") as out:
        field.save(out, format="PNG", compress_level=9)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--compact", action="store_true")
    options = parser.parse_args()
    build(options.folder, options.compact)
