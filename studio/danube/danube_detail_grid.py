"""Unroll the actual wing loft. The lettering needs a second strip on starboard."""

from __future__ import annotations

from itertools import accumulate, pairwise
from math import hypot

from danube_folds import ROWS

SIZE = (1536, 1024)
DENSITY = 152.0
SPLIT = 5.346
OFFSET = 237
UV = "Swept paint"
MATERIAL = "Danube 07 / " + UV
X = tuple(r.x for r in ROWS)
S = tuple(accumulate((hypot(b.x - a.x, b.z - a.z) for a, b in pairwise(ROWS)), initial=0.0))
REGISTRY = (4.3975, 6.4725, 0.592, 0.410)


def arc(span: float) -> float:
    if not X[0] - 1e-5 < span < X[-1] + 1e-5:
        raise ValueError("Position is outside the wing")
    for i, (xa, xb) in enumerate(pairwise(X)):
        if span <= xb + 1e-6:
            return S[i] + (S[i + 1] - S[i]) * ((span - xa) / (xb - xa))
    return S[-1]


def span_at_z(height: float) -> float:
    for a, b in pairwise(ROWS):
        if a.x >= SPLIT and b.z <= height <= a.z:
            return a.x + (b.x - a.x) * (height - a.z) / (b.z - a.z)
    raise ValueError("Lettering height is off the side of the wing")


def pixel(aft: float, span: float) -> tuple[float, float]:
    return (48.0 + DENSITY * (aft + 0.13), 17.0 + DENSITY * arc(span))


def uv(aft: float, span: float, alternative: bool) -> tuple[float, float]:
    x, y = pixel(aft, span)
    return x / SIZE[0], 1.0 - (y + (OFFSET if alternative else 0)) / SIZE[1]
