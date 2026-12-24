"""Shape the four existing lids on each side of the rack in pylon-local metres."""

from __future__ import annotations

from math import copysign

# The two faces at each cut meet near the rack and open toward the apron.
# Each row gives transverse limits, then the inner and outer height of each lip.
JOINTS = (
    (18.5, 43.5, 74.05, 73.00, 74.35, 76.40),
    (16.5, 30.0, 100.05, 99.25, 100.35, 101.65),
    (16.0, 23.0, 127.05, 126.70, 127.35, 127.85),
)


def _fraction(value: float, start: float, end: float) -> float:
    return min(1.0, max(0.0, (value - start) / (end - start)))


def joint(index: int, y: float) -> tuple[float, float]:
    start, end, a, b, c, d = JOINTS[index]
    t = _fraction(y, start, end)
    return a + (b - a) * t, c + (d - c) * t


def _large(y: float, z: float) -> tuple[float, float]:
    if z < 74.2:
        # The inboard end and the widest shoulder already touch their seats.
        # Bring the raised diagonal and the outer tip down independently.
        inset = 25.42 + 2.0 * (z - 29.42) - y
        toe = _fraction(inset, 9, 0) * _fraction(abs(z - 38), 7, 0)
        tip = _fraction(z, 54, 68) * _fraction(y, 20, 46)
        # A deeper toe cut flattens the other three engraved border patterns.
        lift = -toe - 1.4 * tip
        dz = _fraction(z, 71, 73.58) * (joint(0, y)[0] - 73.58)
    else:
        # The outer edge passes into the cladding at 84 and 96 metres.
        outer = 43.42 - 0.39 * (z - 76.42)
        lift = 0.9 * _fraction(y, outer - 3, outer) * _fraction(abs(z - 90), 14, 6)
        dz = _fraction(z, 78, 76.42) * (joint(0, y)[1] - 76.42)
        dz += _fraction(z, 98.25, 99.58) * (joint(1, y)[0] - 99.58)
    return lift - 0.23 * dz, dz


def _small(y: float, z: float) -> tuple[float, float]:
    if z < 127.2:
        lo = _fraction(z, 114, 105.25)
        hi = _fraction(z, 115, 123.75)
        dz = lo * (joint(1, y)[1] - 104.9) + hi * (joint(2, y)[0] - 124.1)
        relief = 1.45 * _fraction(y, 19.0 - 0.09 * (z - 105), 26.0 - 0.16 * (z - 105))
        return -relief - 0.29 * dz, dz
    dz = _fraction(z, 145, 132.25) * (joint(2, y)[1] - 131.9)
    relief = 1.6 * _fraction(y, 16 - 0.10 * (z - 132), 21 - 0.12 * (z - 132))
    return -relief * _fraction(z, 163.36, 152) - 0.32 * dz, dz


def fit(x: float, y: float, z: float) -> tuple[float, float, float]:
    height = abs(z)
    if not 29.41 <= height <= 163.37 or not 12.3 < abs(y) < 57.6:
        raise ValueError(f"Unexpected access lid location {(x, y, z)}")
    adjust = _large if height < 100.2 else _small
    dx, dz = adjust(abs(y), height)
    return x + dx, y, copysign(height + dz, z)
