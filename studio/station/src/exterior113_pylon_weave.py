"""Repeat a two-metre square of woven wire across the three service channels.

The red channel blends soot with satin wire. Green gives the over-under profile
and blue gives roughness. The mesh carries the larger folds and the dividers.
"""

from __future__ import annotations

import hashlib
from math import cos, pi, sqrt
from pathlib import Path
from struct import pack
from zlib import compress, crc32

IMAGE = "exterior113_pylon_weave.png"
TARGET = Path(__file__).with_name(IMAGE)
SIDE = 192
REPEAT = 2.0
SHA256 = "debf80397c9040c19405b9a1666b661a01462ca30827d89145ff10afe162a1e1"


def sample(u: float, v: float) -> tuple[int, int, int]:
    a, b = 6 * (u + v), 6 * (u - v)
    cross = cos(pi * a) * cos(pi * b)

    def wire(x: float, lift: float) -> float:
        r = (x - round(x)) / 0.27
        if abs(r) >= 1:
            return 0.0
        return 0.30 + 0.48 * sqrt(1 - r * r) + 0.21 * lift

    height = max(wire(a, cross), wire(b, -cross))
    return round(245 * height), round(255 * height), round(155 - 56 * height)


def _chunk(tag: bytes, data: bytes) -> bytes:
    return pack(">I", len(data)) + tag + data + pack(">I", crc32(tag + data))


def encode() -> bytes:
    """Supersample the wire boundaries in the unwrapped local frame."""
    rows = bytearray()
    for j in range(SIDE):
        rows.append(0)
        for i in range(SIDE):
            samples = [
                sample((i + x) / SIDE, 1 - (j + y) / SIDE)
                for x in (0.25, 0.75)
                for y in (0.25, 0.75)
            ]
            rows.extend(round(sum(c) / 4) for c in zip(*samples, strict=True))
    header = pack(">IIBBBBB", SIDE, SIDE, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _chunk(b"IHDR", header)
        + _chunk(b"IDAT", compress(bytes(rows), 9))
        + _chunk(b"IEND", b"")
    )


def check(data: bytes) -> None:
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError("Unexpected service screen weave")


if __name__ == "__main__":
    with TARGET.open("xb") as file:
        file.write(encode())
