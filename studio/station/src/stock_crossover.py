"""Draw new plate seams in the documented major-crossover local footprint."""

from __future__ import annotations

import argparse
import json
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WIDTH, HEIGHT = 2048, 2048
FIRST, LAST = 315.0, 493.0
HALF = 76.0
BRIDGE = np.array(
    [
        [315, 46],
        [348, 48.4],
        [372, 52.1],
        [411, 57.2],
        [429, 59.4],
        [455, 62.4],
        [485, 67.8],
        [493, 70],
    ],
    float,
)
NEUTRAL = (255, 128, 0)


def xy(point: tuple[float, float], top: bool) -> tuple[float, float]:
    x, z = point
    return (x - FIRST) / (LAST - FIRST) * (WIDTH - 1), (int(not top) + (z + HALF) / (2 * HALF)) * (
        HEIGHT / 2 - 1
    ) + int(not top)


def region(draw, points, fill, top):
    draw.polygon([xy(p, top) for p in points], fill=fill)


def line(draw, points, fill, top, width=0.45):
    draw.line(
        [xy(p, top) for p in points],
        fill=fill,
        width=max(1, round(width * WIDTH / (LAST - FIRST))),
        joint="curve",
    )


def field(image, top):
    """Feather the paint inside the old bridge perimeter and clear the saddles."""
    d = ImageDraw.Draw(image)
    xs = np.linspace(318, 490, 55)
    ws = np.interp(xs, BRIDGE[:, 0], BRIDGE[:, 1]) * 0.90
    polygon = list(zip(xs, ws, strict=True)) + list(zip(xs[::-1], -ws[::-1], strict=True))
    region(d, polygon, 205, top)


def framed(color, relief, points, top, shade=220):
    """A shallow plate border with a restrained shadow and paired edge."""
    dc, dh = ImageDraw.Draw(color), ImageDraw.Draw(relief)
    region(dc, points, shade, top)
    closed = [*points, points[0]]
    line(dc, closed, 150, top, 0.55)
    line(dh, closed, 105, top, 0.42)
    # Keep the line break brighter on the inside, independent of scene lighting.


def dorsal(color, relief):
    dc, dh = ImageDraw.Draw(color), ImageDraw.Draw(relief)
    # Match the physical access covers. Their outer edges and slats are now
    # part of the mesh, so keep only a small inset line and the strip bed.
    layout = json.loads(Path(__file__).with_name("exterior-crossover-roof.json").read_text())
    for i, plate in enumerate(layout["panels"]):
        x = plate["center"]
        taper = layout["panel_taper"]
        a = plate["length"] / 2 - taper - 1.5
        b = plate["width"] / 2 - taper - 1.5
        points = [(x - a, -b), (x + a, -b), (x + a, b), (x - a, b)]
        region(dc, points, (232, 238, 231, 235, 229)[i], True)
        closed = [*points, points[0]]
        line(dc, closed, 188, True, 0.42)
        line(dh, closed, 114, True, 0.42)
        half = ((plate["count"] - 1) * layout["slat_pitch"] + layout["slat_length"]) / 2
        w = layout["slat_width"] / 2 + 0.7
        z = plate["strip"]
        region(
            dc,
            [
                (x - half - 0.7, z - w),
                (x + half + 0.7, z - w),
                (x + half + 0.7, z + w),
                (x - half - 0.7, z + w),
            ],
            203,
            True,
        )
    for sign in (-1, 1):
        # Angled flanking fields flow into the photographed shoulder.
        points = [
            (326, sign * 29),
            (351, sign * 29),
            (378, sign * 32),
            (414, sign * 34),
            (452, sign * 42),
            (484, sign * 54),
            (490, sign * 61),
            (465, sign * 57),
            (429, sign * 48),
            (394, sign * 43),
            (354, sign * 39),
            (327, sign * 37),
        ]
        framed(color, relief, points, True, 236)
        line(
            dc,
            [
                (330, sign * 41),
                (355, sign * 43),
                (397, sign * 47),
                (441, sign * 52),
                (485, sign * 62),
            ],
            190,
            True,
            0.5,
        )
        line(
            dh,
            [
                (330, sign * 41),
                (355, sign * 43),
                (397, sign * 47),
                (441, sign * 52),
                (485, sign * 62),
            ],
            112,
            True,
            0.4,
        )
        for x, z in [(349, 42), (393, 46), (438, 53), (476, 61)]:
            line(dc, [(x, z * sign), (x + 1, (z + 4) * sign)], 162, True, 0.6)


def ventral(color, relief):
    dc, dh = ImageDraw.Draw(color), ImageDraw.Draw(relief)
    # Four existing physical tray wells and rolled stringers are retained.
    # Hero03 and Julien7 show broad panel fields with shallow segmented lines.
    for i, (a, b) in enumerate([(316, 344), (354, 382), (392, 419), (429, 458)]):

        def w(x):
            return float(np.interp(x, BRIDGE[:, 0], BRIDGE[:, 1])) * 0.32

        for side in (-1, 1):
            p = [
                (a + 3, side * 2.0),
                (b - 3, side * 2.0),
                (b - 3, side * w(b - 3)),
                (a + 3, side * w(a + 3)),
            ]
            framed(color, relief, p, False, [231, 225, 235, 222][i])
        line(dc, [(a - 1, -w(a)), (a - 1, w(a))], 169, False, 0.6)
        line(dh, [(a - 1, -w(a)), (a - 1, w(a))], 110, False, 0.48)
    for side in (-1, 1):
        for i, (a, b) in enumerate([(322, 351), (355, 386), (390, 425), (429, 463), (467, 487)]):
            wa = float(np.interp(a, BRIDGE[:, 0], BRIDGE[:, 1]))
            wb = float(np.interp(b, BRIDGE[:, 0], BRIDGE[:, 1]))
            poly = [
                (a, side * 0.54 * wa),
                (b - 4, side * 0.54 * wb),
                (b, side * 0.69 * wb),
                (b - 2, side * 0.84 * wb),
                (a + 4, side * 0.82 * wa),
                (a, side * 0.66 * wa),
            ]
            framed(color, relief, poly, False, [229, 237, 223, 231, 235][i])
            x = (a + b) / 2
            z = side * 0.73 * (wa + wb) / 2
            line(dc, [(x - 5, z), (x + 6, z)], 162, False, 0.42)
            line(dh, [(x - 5, z), (x + 6, z)], 113, False, 0.36)


def png_bytes() -> bytes:
    r = Image.new("L", (WIDTH, HEIGHT), 255)
    g = Image.new("L", (WIDTH, HEIGHT), 128)
    b = Image.new("L", (WIDTH, HEIGHT), 0)
    field(b, True)
    field(b, False)
    b = b.filter(ImageFilter.GaussianBlur(10))
    dorsal(r, g)
    ventral(r, g)
    # Clear all pigment and relief where the authored mask has no support.
    rr = np.asarray(r).astype(np.float32)
    gg = np.asarray(g).astype(np.float32)
    mask = np.asarray(b) / 205
    rr = (255 + (rr - 255) * mask).round().clip(0, 255).astype(np.uint8)
    gg = (128 + (gg - 128) * mask).round().clip(0, 255).astype(np.uint8)
    atlas = Image.merge("RGB", (Image.fromarray(rr), Image.fromarray(gg), b))
    stream = BytesIO()
    atlas.save(stream, format="PNG", optimize=True)
    return stream.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    with parser.parse_args().output.open("xb") as stream:
        stream.write(png_bytes())


if __name__ == "__main__":
    main()
