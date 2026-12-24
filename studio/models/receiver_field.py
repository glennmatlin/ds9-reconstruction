"""Draw the short interruptions and turned edge on the closed receiver plate.

The two grayscale fields are linear. R/224 scales only the machined pigment.
G = 128 is level and B records the seven interruption footprints for inspection.
Keep the outer face and separate throat lip at their original finish.
"""

from __future__ import annotations

import argparse
import math
import struct
import zlib
from pathlib import Path

FILE = "exterior118_receiver.png"
SIZE = 512
SPAN = 14.0
DEPTH = 0.12
RADIUS = 4.54
INNER = 4.37
OUTER = 4.98
ANGLES = tuple(range(-90, 91, 30))
NEUTRAL = (224, 128, 0)


def _ease(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def pixel(u: float, h: float, *, pigment: float = 176.0) -> tuple[int, int, int]:
    """Use metres on the existing tangent and height axes. Zero degrees points up."""
    r = math.hypot(u, h)
    if not INNER < r < OUTER or h < -0.22:
        return NEUTRAL
    angle = math.atan2(abs(u), h)
    pitch = math.pi / 6
    nearest = min(3, round(angle / pitch)) * pitch
    radial = abs(r - RADIUS) / 0.17
    tangent = RADIUS * abs(angle - nearest) / 0.21
    d = (radial**3 + tangent**3) ** (1 / 3)
    mask = _ease((1 - d) / 0.28)
    # Add shallow relief above the seal.
    # Taper at 3 and 9 o'clock. Keep the broad outer disk at stock height.
    crown = _ease((r - 4.60) / 0.11) - _ease((r - 4.71) / 0.13)
    seat = _ease((r - 4.74) / 0.10) - _ease((r - 4.84) / 0.12)
    turn = (25 * crown - 9 * seat) * _ease(h / 0.52)
    rim = 4 * mask * (1 - mask)
    level = 128 + turn * (1 - mask) - 36 * mask + 11 * rim
    return round(224 - pigment * mask), round(level), round(255 * mask)


def rgb_rows(pigment: float = 176.0) -> bytes:
    """RGB8 pixels in PNG scanline order (top to bottom)."""
    if not 0 <= pigment <= 224:
        raise ValueError("Pigment reduction must be between 0 and 224")
    axis = [SPAN * ((i + 0.5) / SIZE - 0.5) for i in range(SIZE)]
    return bytes(
        channel for y in reversed(axis) for x in axis for channel in pixel(x, y, pigment=pigment)
    )


def png(data: bytes) -> bytes:
    """Encode unfiltered RGB8 pixels with the standard-library PNG container."""
    stride = 3 * SIZE
    if len(data) != stride * SIZE:
        raise ValueError("Incorrect RGB field size")

    def chunk(kind: bytes, content: bytes) -> bytes:
        packed = kind + content
        return struct.pack(">I", len(content)) + packed + struct.pack(">I", zlib.crc32(packed))

    scan = b"".join(b"\x00" + data[i : i + stride] for i in range(0, len(data), stride))
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(scan, 9))
        + chunk(b"IEND", b"")
    )


def build(path: Path, pigment: float = 176.0) -> None:
    with path.open("xb") as handle:
        handle.write(png(rgb_rows(pigment)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--pigment", type=float, default=176.0)
    args = parser.parse_args()
    build(args.output, args.pigment)
