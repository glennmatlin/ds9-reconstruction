"""Local metres at the two stepped covers above the large engraved plates."""

from __future__ import annotations

from math import copysign


def _ramp(value: float, full: float, zero: float) -> float:
    return max(0.0, min(1.0, (zero - value) / (zero - full)))


def _taper(height: float, lip: float, stop: float) -> float:
    # Join the untouched surface with zero slope before its engraved groove.
    t = _ramp(height, lip, stop)
    return t * t * (2.0 - t)


def face(x: float, y: float, z: float) -> tuple[float, float, float]:
    """Carry both lower lips over the exposed chamfer at the original height."""
    u, h = abs(y), abs(z)
    dx = dy = 0.0
    if 100.2 < h < 114.8:
        weight = _taper(h, 101.58, 114.8) * _ramp(u, 26.5, 18.35)
        dy = 3.10 * weight
        dx = 0.37 * weight
    elif 116.2 < h < 127.2:
        # The pressure wall crests just above the engraved cross-cut.
        dx = 0.31 * _ramp(h, 123.3, 116.2) * _ramp(h, 125.1, 126.33) * _ramp(u, 16.8, 18.2)
    elif 127.2 < h < 143.7:
        dy = 2.15 * _taper(h, 127.8, 143.7) * _ramp(u, 20.0, 16.2)
        dx = 0.34 * _ramp(h, 135.0, 142.0) * _ramp(h, 129.15, 128.2) * _ramp(u, 15.95, 17.5)
    elif 146.2 < h < 154.0:
        # The top outer edge meets the etched seating at 149.6 metres.
        dx = 0.085 * _ramp(h, 149.2, 146.2) * _ramp(h, 151.0, 154.0) * _ramp(u, 18.5, 17.5)
    return x + dx, copysign(u + dy, y), z


def flange(back: float, front: float, widening: float) -> float:
    """Keep the cast foot at the old radius and limit the free lip to 1.8 m depth."""
    return back + _ramp(abs(widening), 2.25, 0.0) * max(0.0, front - back - 1.8)
