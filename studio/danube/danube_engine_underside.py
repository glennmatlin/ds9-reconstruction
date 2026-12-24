"""Shallow vent banks and the two small witnesses at the outboard end seam."""

from __future__ import annotations

from itertools import pairwise
from math import cos, sin, tau

from danube_engine_shell import AXIS, CENTRE, SIDES
from danube_folds import Form, Point

# Photo 3 brackets the lengths. The paired secondary views inform the width,
# taper and approximate louvre counts. The brown studio mount is separate.
BANKS = (
    (0.60, 2.75, 0.596, 0.606, 12),
    (3.30, 4.85, 0.600, 0.600, 9),
    (8.00, 10.45, 0.607, 0.444, 13),
)


def section(side: int, s: float, w: float, lift: float) -> list[Point]:
    """A narrow guard with a straight planar wall inside the opening."""
    rim = -1.35 + lift
    wall = [
        (w - 0.050, -1.255),
        (w - 0.021, -1.262),
        (w, -1.302 + lift),
        (w - 0.005, rim + 0.013),
        (w - 0.018, rim + 0.002),
        (w - 0.037, rim),
        (w - 0.061, rim),
        (w - 0.076, rim + 0.009),
        (w - 0.087, rim + 0.046),
        (w - 0.105, rim + 0.051),
        (w - 0.105, rim + 0.004),
    ]
    return [(side * (CENTRE + x), -s, z) for x, z in [*wall, *[(-u, v) for u, v in reversed(wall)]]]


def banks() -> Form:
    """Run just two vertices per fold through the opening. The guard stays continuous."""
    form = Form()
    for side in SIDES:
        for start, end, fore, aft, count in BANKS:
            a, b = start + 0.082, end - 0.082
            rows = [
                (start, 0.035, 0.020),
                (start + 0.023, 0.012, 0.009),
                (start + 0.049, 0.0, 0.0),
                (a, 0.0, 0.0),
                (b, 0.0, 0.0),
                (end - 0.049, 0.0, 0.0),
                (end - 0.023, 0.012, 0.009),
                (end, 0.035, 0.020),
            ]
            rings = []
            for s, cut, lift in rows:
                w = fore + (aft - fore) * (s - start) / (end - start)
                rings.append(section(side, s, w - cut, lift))
            base = len(form.points)
            face = len(form.faces)
            form.strip(rings, 0)
            # Replace the throat and two inner cheeks of the long centre
            # span. The other 19 faces retain their two original end loops.
            size = len(rings[0])
            i, j = base + 3 * size, base + 4 * size
            index = face + 3 * size + 9
            louvre = [(i + 10, i + 11)]
            steps = ((0.08, 0.011), (0.16, 0.030), (0.26, 0.033), (0.67, 0.006), (0.77, 0.0))
            for k in range(count):
                for t, h in steps:
                    s = a + (b - a) * (k + t) / count
                    half = fore + (aft - fore) * (s - start) / (end - start) - 0.105
                    q = len(form.points)
                    louvre.append((q, q + 1))
                    form.points.extend(
                        [(side * (CENTRE + dx), -s, -1.346 + h) for dx in (half, -half)]
                    )
            louvre.append((j + 10, j + 11))
            form.faces[index] = (i + 9, *[r[0] for r in louvre], j + 9)
            form.faces[index + 2] = (i + 12, *[r[1] for r in louvre], j + 12)
            form.faces[index + 1] = (*louvre[0], *reversed(louvre[1]))
            for k, (p, q) in enumerate(pairwise(louvre[1:])):
                form.faces.append((*p, *reversed(q)))
                form.styles.append(1 if k % len(steps) in (0, 1) else 0)
    return form


def studs() -> Form:
    """Small pale recesses, one pair at the outboard edge of each tail."""
    form = Form()
    for side in SIDES:
        for z in (-0.203, 0.203):
            rings = []
            for s, r in (
                (11.461, 0.049),
                (11.474, 0.049),
                (11.484, 0.041),
                (11.485, 0.032),
                (11.481, 0.026),
                (11.477, 0.024),
            ):
                rings.append(
                    [
                        (
                            side * (CENTRE + 0.478 + r * cos(tau * j / 16)),
                            -s,
                            AXIS + z + r * sin(tau * j / 16),
                        )
                        for j in range(16)
                    ]
                )
            form.strip(rings, 0)
            form.styles[-1] = 1
    return form
