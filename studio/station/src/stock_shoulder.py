"""Author shallow shoulder closure impressions in the existing metric ring frame."""

from __future__ import annotations

import argparse
import math
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw

WIDTH, HEIGHT = 4096, 512
NEUTRAL = (224, 128, 0)
STRAP_SPAN = 30 * math.pi * 281.4 / 180
PROFILE_LENGTH = math.hypot(6, 3.7) + math.hypot(3.67, 3.835)
SCALE = 2
ATLAS = "exterior-habitat-shoulder.png"


def artwork(dorsal: bool) -> Image.Image:
    """Each half covers the two observed strap intervals with authored variations."""
    image = Image.new("RGB", (WIDTH * SCALE, HEIGHT * SCALE), NEUTRAL)
    draw = ImageDraw.Draw(image)

    def point(x: float, y: float) -> tuple[float, float]:
        return x / (2 * STRAP_SPAN) * WIDTH * SCALE, (1 - y / PROFILE_LENGTH) * HEIGHT * SCALE

    def outline_polygon(x: float, y: float, w: float, h: float, skew: float = 0.3):
        return [
            point(x - w / 2 + skew, y - h / 2),
            point(x + w / 2 - skew, y - h / 2),
            point(x + w / 2, y + h / 2),
            point(x - w / 2, y + h / 2),
        ]

    def cover(x: float, y: float, w: float, h: float, gray: int) -> None:
        outer = outline_polygon(x, y, w, h)
        draw.polygon(outer, fill=(148, 80, 0))
        draw.polygon(outline_polygon(x, y, w - 0.44, h - 0.34), fill=(gray, 220, 0))
        draw.line(
            [point(x - w / 2 + 0.45, y - h / 2 + 0.28), point(x + w / 2 - 0.45, y - h / 2 + 0.28)],
            fill=(244, 208, 0),
            width=max(1, round(0.12 * WIDTH * SCALE / (2 * STRAP_SPAN))),
        )

    def ellipse(x: float, y: float, w: float, h: float, color: tuple[int, int, int]) -> None:
        draw.ellipse([point(x - w / 2, y + h / 2), point(x + w / 2, y - h / 2)], fill=color)

    def recessed(x: float, y: float) -> None:
        ellipse(x, y, 2.0, 1.58, (142, 84, 0))
        ellipse(x, y, 1.53, 1.17, (233, 188, 0))
        ellipse(x, y, 1.11, 0.87, (89, 51, 0))
        ellipse(x + 0.08, y - 0.12, 0.46, 0.31, (157, 81, 0))

    for side, shift in enumerate((0.0, STRAP_SPAN)):
        if dorsal:
            # Distinct lower lane: three closure covers and an oval, then
            # another oval and two unequal covers beside the opposite strap.
            group = [(12, 9.6), (23, 8.6), (34, 10.8), (112, 11.8), (128, 13.5)]
            if side:
                group = [(13, 12.2), (29, 9.3), (40, 9.4), (105, 8.9), (120, 12.4)]
            for i, (x, w) in enumerate(group):
                cover(shift + x, 7.5 + 0.14 * (i % 2), w, 2.4, 191 if i % 2 else 205)
            for x in [45, 101] if side == 0 else [54, 91]:
                ellipse(shift + x, 7.5, 5.5, 2.0, (154, 86, 0))
                ellipse(shift + x, 7.5, 4.8, 1.48, (205, 211, 0))
                ellipse(shift + x, 7.5, 3.2, 0.80, (178, 191, 0))
            # Recess-like paired marks. Their optical state
            # remains controlled by existing circuits and apertures.
            for x in [75, 136] if side == 0 else [62, 110]:
                recessed(shift + x - 1.85, 2.55)
                recessed(shift + x + 1.85, 2.55)
        else:
            # On the underside, broad segmented return panels and brief
            # flush slot surrounds, with a quiet uninterrupted center.
            divisions = [16, 32, 65, 82, 114, 132] if side == 0 else [18, 35, 67, 84, 116, 130]
            for x in divisions:
                draw.polygon(
                    [
                        point(shift + x - 0.18, 0.8),
                        point(shift + x + 0.18, 0.8),
                        point(shift + x + 0.18, PROFILE_LENGTH - 0.72),
                        point(shift + x - 0.18, PROFILE_LENGTH - 0.72),
                    ],
                    fill=(166, 76, 0),
                )
            for x, w in (
                [(17, 7.0), (88, 8.2), (106, 7.8)] if side == 0 else [(31, 6.8), (103, 9.7)]
            ):
                cover(shift + x, 5.5, w, 1.35, 185)
                draw.polygon(outline_polygon(shift + x, 5.5, w - 0.8, 0.46, 0.1), fill=(97, 72, 0))
    return image.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)


def png_bytes() -> bytes:
    result = Image.new("RGB", (WIDTH, HEIGHT * 2), NEUTRAL)
    result.paste(artwork(True), (0, 0))
    result.paste(artwork(False), (0, HEIGHT))
    output = BytesIO()
    result.save(output, format="PNG", optimize=True)
    return output.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    with parser.parse_args().output.open("xb") as stream:
        stream.write(png_bytes())


if __name__ == "__main__":
    main()
