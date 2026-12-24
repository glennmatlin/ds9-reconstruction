"""Inboard crossover wall field for the signed east and west flanks.

The red channel scales the plate pigment with 224 as unity. Green stores
height and blue controls the titanium enamel over the existing oxide. The
dark stamped marks carry no emission. Use Pillow and NumPy with a new output path to rebuild the texture.
"""

from __future__ import annotations

import argparse
import hashlib
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import numpy as np

MAP = "exterior116_link.png"
SHA = "9e00086a9f5af66f33be777c323012915cfaab43f7daaabd48803cb5076b6c27"
SIZE = (1920, 768)
RELIEF = 0.19
ATTR = "Crossover inboard wall coordinates"
MARKER = "Crossover / inboard wall field"
# Radius knots are the actual bevel edge at the grade breaks, not the
# control polygon before beveling. Native lateral y = negative browser z.
RADII = (121.0, 150.868454, 214.0, 231.824402)
WIDTHS = (29.718338, 30.596823, 39.170242, 41.590839)
ROW = 5.45
# First center, count, step. A is the -Y flank.
# Some inboard marks are only partly visible in the reference.
GROUPS = {
    -1: (
        ((139.1, 1, 3.65), (153.85, 5, 3.65), (190.8, 3, 3.65)),
        ((136, 2, 3.65), (150.8, 3, 3.65), (184.15, 3, 3.65), (206.5, 5, 3.65)),
    ),
    1: (
        ((138.1, 3, 3.75), (157.0, 3, 3.75), (188.1, 5, 3.75)),
        ((149.9, 3, 3.75), (164.75, 5, 3.75), (207.65, 3, 3.75)),
    ),
}


def centers(side: int) -> tuple[tuple[float, float], ...]:
    return tuple(
        (first + i * pitch, h)
        for h, row in zip((ROW, -ROW), GROUPS[side], strict=True)
        for first, count, pitch in row
        for i in range(count)
    )


def coordinates(triangles: np.ndarray) -> np.ndarray:
    """Require a whole, vertical pressure wall triangle before assigning any weight."""
    import numpy as np

    x, y, z = triangles.transpose(2, 0, 1)
    h = z - np.interp(x, (121, 214, 293, 544), (20.5, 35, 35, 0))
    edge = np.interp(x, RADII, WIDTHS)
    match = (
        (x >= 121 - 0.001)
        & (x <= RADII[-1] + 0.001)
        & (abs(h) <= 9.501)
        & (abs(abs(y) - edge) < 0.001)
    )
    active = match.all(axis=1) & ((y < 0).all(axis=1) | (y > 0).all(axis=1))
    uv = np.zeros(triangles.shape, dtype=np.float32)
    uv[active, :, 0] = (x[active] - 117) / 120
    uv[active, :, 1] = np.where(y[active] < 0, 0.25, 0.75) + h[active] / 48
    uv[active, :, 2] = 1
    return uv


def _panels(draw, side: int, scale: int) -> None:
    def points(path):
        return [(round((x - 117) * scale), round((12 - h) * scale)) for x, h in path]

    def line(*path, width=0.22, color=(108, 67, 88)):
        draw.line(points(path), fill=color, width=round(scale * width), joint="curve")

    def fill(path, color):
        draw.polygon(points(path), fill=color)

    # A half-step under the upper bank and a staggered lower joint.
    if side < 0:
        fill([(142.5, 0), (162, 0), (162, 7.9), (142.5, 7.9)], (218, 132, 164))
        fill([(163.0, 1.75), (182, 1.75), (182, 9.5), (163.0, 9.5)], (233, 131, 186))
        fill(
            [(162, 0), (182, 0), (182, -5.2), (172, -5.2), (172, -9.5), (162, -9.5)],
            (230, 126, 172),
        )
        fill([(202, 0), (224, 0), (224, -9.5), (202, -9.5)], (218, 130, 145))
        line((130, 7.85), (162, 7.85))
        line((142.5, -9.5), (142.5, 7.85))
        line((162, 9.5), (162, 0), (163, -9.5))
        line((171.2, 9.5), (162, 1.8), (202, 1.8), (202, 9.5), width=0.31)
        line((182, 1.8), (182, 9.5))
        line((182, 8), (202, 8))
        line((189, 8), (189, 9.5), width=0.16)
        line((202, 4.6), (224, 4.6))
        line((162.54, -5.2), (172, -5.2), (172, 0))
        line((182, 0), (182, -9.5))
        line((202, 0), (202, -9.5))
        line((222, -9.5), (222, -6.7), (227, -6.7))
    else:
        fill([(147.8, 1.4), (162.4, 1.4), (162.4, 9.5), (147.8, 9.5)], (231, 132, 187))
        fill(
            [
                (162.4, 0),
                (170, 0),
                (170, 4.5),
                (185, 4.5),
                (185, 8.1),
                (208.5, 8.1),
                (208.5, 1.4),
                (162.4, 1.4),
            ],
            (219, 129, 151),
        )
        fill([(143, 0), (166.5, 0), (166.5, -9.5), (143, -9.5)], (237, 132, 193))
        fill(
            [(166, 0), (195, 0), (195, -4.55), (187, -4.55), (187, -9.5), (166, -9.5)],
            (210, 126, 146),
        )
        line(
            (133, 1.4),
            (208.5, 1.4),
            (208.5, 8.1),
            (178, 8.1),
            (178, 4.55),
            (166.2, 4.55),
            (166.2, 9.5),
            width=0.30,
        )
        line((147.8, 1.4), (147.8, 9.5))
        line((162.4, 9.5), (162.4, 0), (166.5, 0), (166.5, -9.5))
        line((142, -9.5), (142, -6.2), (136, -6.2))
        line((182, -9.5), (182, -4.55), (191, -4.55), (191, 0))
        line((203, 0), (203, -9.5))
        line((210, 0), (210, 9.5))
    line((121, 0), (231, 0), width=0.41, color=(72, 47, 44))


def _stamps(draw, side: int, scale: int) -> None:
    for x, h in centers(side):
        for radius, color in (
            (0.71, (234, 155, 158)),
            (0.58, (101, 96, 75)),
            (0.44, (43, 38, 10)),
        ):
            u, v = (x - 117) * scale, (12 - h) * scale
            r = radius * scale
            draw.ellipse((u - r, v - r, u + r, v + r), fill=color)


def build(path: Path) -> str:
    import numpy as np
    from PIL import Image, ImageDraw

    scale = 32
    bands = []
    for side in (1, -1):
        band = Image.new("RGB", (120 * scale, 24 * scale), (223, 128, 155))
        draw = ImageDraw.Draw(band)
        _panels(draw, side, scale)
        _stamps(draw, side, scale)
        data = np.array(band, dtype=float)
        # Fade inside the core and before the ring return. Project the field
        # only on the existing 19 m high vertical wall.
        x = 117 + (np.arange(data.shape[1]) + 0.5) / scale
        alpha = np.interp(x, (126, 135, 222, 223.5), (0, 1, 1, 0))[None, :, None]
        neutral = np.array([224, 128, 0])
        bands.append(np.rint(neutral + (data - neutral) * alpha).astype(np.uint8))
    with path.open("xb") as out:
        Image.fromarray(np.concatenate(bands)).resize(SIZE, Image.Resampling.LANCZOS).save(
            out, format="PNG", compress_level=9
        )
    return hashlib.sha256(path.read_bytes()).hexdigest()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    build(parser.parse_args().path)
