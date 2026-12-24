"""Make the short outer returns from the original 30 degree Habitat drawing.

The plate repeat, three courses and group starts match habitat-plate-map.js.
Use the existing green height byte as an upper bound. A narrow joint can
stay lower than the bevel and every pressure glazing shader keeps its old map.
The output stores only the positive height removed, in original byte units.
"""

from __future__ import annotations

import argparse
import hashlib
import math
from pathlib import Path

SOURCE = "exterior-habitat-plates.png"
SOURCE_SHA = "845bd3e7ef3d4d70eb23a6a741a6379b2ae39580abc2c79d0682abe89f854fea"
MAP = "exterior117_panes.png"
SHA = "a2e02b2613f5c49dc6d7ab1000f9044a8b151a5a8ff3a02751d69b631a4d6283"
SIZE = (2048, 384)
PITCH = 4.08
# Lower and upper Z followed by (start, number of lenses) in plate metres.
COURSES = (
    (
        -8.94,
        -4.16,
        (
            (5, 2),
            (14, 2),
            (28, 2),
            (45.45, 3),
            (60, 1),
            (76.6, 3),
            (103.6, 2),
            (114, 4),
            (131.4, 3),
        ),
    ),
    (
        -4.16,
        1.02,
        (
            (5.2, 2),
            (25.4, 1),
            (44, 1),
            (54.85, 1),
            (62.1, 3),
            (79.2, 2),
            (87.9, 1),
            (98.2, 4),
            (117, 2),
            (133.4, 2),
        ),
    ),
    (
        1.02,
        5.42,
        (
            (23.2, 1),
            (43.7, 3),
            (58.8, 3),
            (80.7, 2),
            (95.4, 1),
            (104.2, 1),
            (112.95, 4),
            (140.6, 1),
        ),
    ),
)


def reduction(height: bytes) -> bytes:
    """Calculate a bevel on each group, leaving its internal joints in place."""
    width, rows = SIZE
    dx, dz = 150 / width, 26.4 / rows
    delta = bytearray(len(height))
    for bottom, top, groups in COURSES:
        for start, n in groups:
            end = start + n * PITCH
            for i in range(int(start / dx), math.ceil(end / dx)):
                x = (i + 0.5) * dx
                # Both materials switch to an independent strap at 15 +/- 0.8 degrees.
                # Keep extra room for the bilinear footprint at both edges.
                fade = min(1.0, max(0.0, (abs(x - 100) - 4.2) / 0.60))
                for j in range(int((bottom + 13.2) / dz), math.ceil((top + 13.2) / dz)):
                    z = (j + 0.5) * dz - 13.2
                    inset = min(x - start, end - x, z - bottom - 0.085, top - z - 0.085)
                    if not 0 < inset < 0.82:
                        continue
                    k = (rows - 1 - j) * width + i
                    ceiling = math.floor(50.5 + 252 * inset)
                    delta[k] = math.floor(0.5 + max(0, height[k] - ceiling) * fade)
    return bytes(delta)


def build(source: Path, path: Path) -> None:
    from PIL import Image

    if hashlib.sha256(source.read_bytes()).hexdigest() != SOURCE_SHA:
        raise ValueError("Changed Habitat plate source")
    with Image.open(source) as raw:
        if raw.mode != "RGB" or raw.size != SIZE:
            raise ValueError("Unexpected Habitat plate drawing")
        delta = reduction(raw.getchannel("G").tobytes())
    with path.open("xb") as output:
        Image.frombytes("L", SIZE, delta).save(output, format="PNG", compress_level=9)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    build(Path(__file__).with_name(SOURCE), parser.parse_args().output)
