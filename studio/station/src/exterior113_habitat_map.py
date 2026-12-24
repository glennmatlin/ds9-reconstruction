"""Draw the upper Habitat shoulder in metres in the existing 60-degree UV tile.

Use Pillow to generate the PNG or replay it with --check.
R is pigment relative to 224. G drives the existing 0.28 m bump. B is unused.
"""

from __future__ import annotations

import argparse
import hashlib
import math
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from PIL import ImageDraw

SOURCE = Path(__file__).with_name("exterior-habitat-shoulder.png")
SOURCE_SHA = "a5572d35622b9e24d9aa2ea9b5b69bd02b5cd112189f08f93ca284cc9548f9a4"
TARGET = Path(__file__).with_name("exterior113_habitat_shoulder.png")
TARGET_SHA = "d3baeb87d05395aca414cdb545c4163e857795fc9a475a2a72b297d3765c3020"
WIDTH, HEIGHT = 4096, 512
SCALE = 2
PITCH = math.pi * 281.4 / 180
ARC = math.hypot(6, 3.7) + math.hypot(3.67, 3.835)
TOP, BOTTOM = 5.3, 9.7
NEUTRAL = (224, 128, 0)
Color = tuple[int, int, int]


@dataclass(frozen=True)
class Group:
    band: int
    sign: int
    start: float
    end: float
    oval: float
    ribs: tuple[tuple[float, float, float], ...]
    vent: bool = False

    def u(self, distance: float) -> float:
        return (self.band + 5 + self.sign * distance / PITCH) / 60

    def point(self, x: float, s: float) -> tuple[float, float]:
        return self.u(x) * WIDTH * SCALE, (1 - s / ARC) * HEIGHT * SCALE


# Long groups occupy the region between 15 and 45 degrees; the gallery has
# shorter mirrored groups toward the fin, and an end grille at the pad.
SHORT = ((17.7, 13.6, -0.85), (20.5, 27.1, -1.25))
GROUPS = (
    Group(15, -1, 8.5, 30.0, 36.0, SHORT),
    Group(15, 1, 9.0, 39.5, 45.0, ((19, 19.6, 0), (24.5, 27.5, 0.6), (29, 34, 0.75)), True),
    Group(45, -1, 9.0, 40.5, 46.0, ((20.0, 16.8, -0.9), (28, 27, -0.6))),
    Group(45, 1, 8.5, 30.0, 36.0, SHORT),
)


def _ribs(draw: ImageDraw.ImageDraw, group: Group) -> None:
    for inner, outer, curve in group.ribs:
        path = []
        for k in range(33):
            t = k / 32
            x = inner + t * (outer - inner) + 4 * curve * t * (1 - t)
            path.append((x, TOP + 0.45 + t * (BOTTOM - TOP - 0.9)))
        for half, color in (
            (0.64, (155, 85, 0)),
            (0.47, (219, 171, 0)),
            (0.29, (242, 213, 0)),
        ):
            left = [group.point(x - half, s) for x, s in path]
            right = [group.point(x + half, s) for x, s in reversed(path)]
            draw.polygon(left + right, fill=color)


def _group(draw: ImageDraw.ImageDraw, group: Group) -> None:
    def plate(left: float, right: float, top: float, bottom: float, fill: Color) -> None:
        draw.polygon(
            [
                group.point(x, y)
                for x, y in (
                    (left + 0.35, top),
                    (right - 0.35, top),
                    (right, bottom),
                    (left, bottom),
                )
            ],
            fill=fill,
        )

    for inset, color in (
        (0.0, (149, 80, 0)),
        (0.18, (232, 198, 0)),
        (0.52, (158, 98, 0)),
        (0.72, (185, 124, 0)),
    ):
        plate(group.start + inset, group.end - inset, TOP + inset, BOTTOM - inset, color)
    _ribs(draw, group)
    if group.vent:
        for k in range(5):
            y = TOP + 0.84 + 0.57 * k
            plate(10.2, 18.1, y, y + 0.28, (158, 84, 0))
            plate(10.2, 18.1, y + 0.28, y + 0.45, (211, 163, 0))


def _closures(draw: ImageDraw.ImageDraw, group: Group) -> None:
    def stamp(x: float, y: float, w: float, h: float, color: Color) -> None:
        a, b = group.point(x - group.sign * w / 2, y + h / 2)
        c, d = group.point(x + group.sign * w / 2, y - h / 2)
        draw.ellipse((a, b, c, d), fill=color)

    stamp(group.oval, 7.5, 5.5, 2.4, (154, 86, 0))
    stamp(group.oval, 7.5, 4.8, 1.92, (215, 211, 0))
    stamp(group.oval, 7.5, 3.8, 1.30, (178, 154, 0))
    for x in (15.65, 19.35):
        stamp(x, 2.55, 2.0, 1.58, (142, 84, 0))
        stamp(x, 2.55, 1.53, 1.17, (233, 188, 0))
        stamp(x, 2.55, 1.11, 0.87, (89, 51, 0))


def generate() -> bytes:
    from PIL import Image, ImageDraw

    data = SOURCE.read_bytes()
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA:
        raise ValueError("Unexpected original shoulder map")
    dorsal = Image.new("RGB", (WIDTH * SCALE, HEIGHT * SCALE), NEUTRAL)
    draw = ImageDraw.Draw(dorsal)
    for group in GROUPS:
        _group(draw, group)
        _closures(draw, group)
    output = BytesIO()
    with Image.open(BytesIO(data)) as result:
        result.paste(dorsal.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS), (0, 0))
        result.save(output, format="PNG", optimize=True)
    return output.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    if parser.parse_args().check:
        if TARGET.read_bytes() != generate():
            parser.error("The shoulder field differs from its measured layout")
    else:
        png = generate()
        with TARGET.open("xb") as destination:
            destination.write(png)
