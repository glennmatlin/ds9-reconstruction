"""Center the measured rib banks on the original five access covers.

The unpowered upper miniature gives 16.8-17.7 cycles per visible strip.
The 18th center, tapered sides and hidden fifth repeat are inferred.
Rebuild the two packed masks with Pillow and an
empty output directory. The lower half and the blue mask remain stock.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

COUNT = 18
PITCH = 1.29
LENGTH = 0.78
WIDTH = 7.5
TAPER = 0.055
MARKER = "Crossover / measured dorsal ribs"
EXTRA = "Interleaved roof ribs"
MAP = "exterior113_bridge.png"
SHA256 = "cfdab64938b9d8efb557d215b055b2d658484894500a66dde8e963d1379f25f5"
BASE = Path(__file__).resolve().parent
STOCK = "67af5a4db47eeff9e8536cfbbbfb071f4d15d78a665ac97c198de84a6c3e0793"
PANELS = json.loads((BASE / "exterior-crossover-roof.json").read_text())["panels"]


def stations(center: float) -> tuple[float, ...]:
    return tuple(center + (i - (COUNT - 1) / 2) * PITCH for i in range(COUNT))


def _dorsal(channels: list, compact: bool) -> None:
    from PIL import ImageDraw

    red, green = (ImageDraw.Draw(c) for c in channels[:2])

    def at(x: float, z: float) -> tuple[float, float]:
        return ((x - 315) / 178 * 2047, (z + 76) / 152 * 1023)

    def score(points: list[tuple[float, float]], pigment: int = 118, depth: int = 61) -> None:
        path = [at(*p) for p in points]
        red.line(path, fill=pigment, width=5, joint="curve")
        green.line(path, fill=depth, width=4, joint="curve")

    for i, p in enumerate(PANELS):
        x = p["center"]
        a, b = p["length"] / 2 - 0.7, p["width"] / 2 - 0.7
        patch = [at(x - a, -b), at(x + a, b)]
        red.rectangle(patch, fill=(232, 238, 231, 235, 229)[i])
        green.rectangle(patch, fill=128)
        # The scribed returns stop against each rib bed. The stepped joint
        # changes direction from one cover to the next in the upper view.
        for side in (-1, 1):
            stop = (-1, 1, -1, 1, -1)[i] * side
            tip = x + (1.2, -0.7, 2.4, -2.3, 0.9)[i] * side
            shoulder = side * (b - 6.8)
            edge = side * (b - 0.15)
            score(
                [
                    (tip, edge),
                    (tip, shoulder),
                    (tip + stop * 4.8, shoulder),
                    (tip + stop * 4.8, side * 4.4),
                ]
            )
            notch = x - stop * (7.7 if i % 2 else 9.1)
            if side == (-1 if i % 2 else 1):
                score(
                    [
                        (notch, side * 4.4),
                        (notch, side * 10.3),
                        (notch + stop * 4, side * 10.3),
                        (notch + stop * 4, side * 4.4),
                    ],
                    151,
                    84,
                )
        end = (COUNT - 1) * PITCH / 2 + LENGTH / 2 + 0.4
        bed = [at(x - end, -4.4), at(x + end, 4.4)]
        red.rectangle(bed, fill=202, outline=120, width=3)
        green.rectangle(bed, fill=128, outline=66, width=3)
        if compact:
            # A paired browser bar spans two real ribs. Cut the internal
            # joint in relief, except where both uprights remain separate.
            for j, first in enumerate(stations(x)[::2]):
                if i == 2 and j == 0:
                    continue
                mid = first + PITCH / 2
                score([(mid, -WIDTH / 2), (mid, WIDTH / 2)], 108, 22)

    # The long shoulder has a stepped inset on the near side.
    # Infer the opposite side, keeping the outermost flange and lip intact.
    for sign in (-1, 1):
        outline = [
            (329, 32),
            (353, 32),
            (380, 35),
            (392, 38),
            (414, 39),
            (450, 46),
            (461, 51),
            (448, 49),
            (411, 43),
            (390, 41.5),
            (374, 38),
            (338, 35),
        ]
        path = [(u, sign * v) for u, v in outline]
        red.polygon([at(*q) for q in path], fill=196)
        score(path + [path[0]], 133, 74)


def bake(destination: Path, compact: bool) -> None:
    from PIL import Image

    source = BASE / "s1-crossover-plates.png"
    if hashlib.sha256(source.read_bytes()).hexdigest() != STOCK:
        raise ValueError("The stock crossover field changed")
    with Image.open(source) as image:
        channels = list(image.split())
        _dorsal(channels, compact)
        out = Image.merge("RGB", channels)
        lower = (0, 1024, 2048, 2048)
        assert out.crop(lower).tobytes() == image.crop(lower).tobytes()
        assert out.getchannel("B").tobytes() == image.getchannel("B").tobytes()
    name = "compact.png" if compact else MAP
    with (destination / name).open("xb") as target:
        out.save(target, format="PNG", optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    bake(args.folder, False)
    bake(args.folder, True)
