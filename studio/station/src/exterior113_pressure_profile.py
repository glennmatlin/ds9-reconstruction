"""Local metres along the outboard rack."""

from __future__ import annotations

LOW, HIGH = 107.625, 141.375
# Untouched native center stations bracket the five rows where the old radial
# taper entered and exited its fixed boundary at different transverse positions.
START_X, END_X = 653.559326, 645.102905
# Height, transverse center and shoulder stations, inferred shoulder rise.
ROWS = (
    (113.250, 1.207212, 1.931539, 0.14),
    (118.875, 1.182339, 1.891742, 0.18),
    (124.500, 1.160206, 1.856330, 0.24),
    (130.125, 1.140861, 1.825377, 0.38),
    (135.750, 1.124347, 1.798956, 0.80),
)


def radius(y: float, z: float) -> float:
    """Keep the paired rows straight in projection, easing out into the upper groove."""
    for height, center, shoulder, rise in ROWS:
        if abs(z) == height:
            x = START_X + (END_X - START_X) * (height - LOW) / (HIGH - LOW)
            if abs(abs(y) - center) < 0.0001:
                return x
            if abs(abs(y) - shoulder) < 0.0001:
                return x + rise
    raise ValueError(f"Unexpected titanium rack station {(y, z)}")
