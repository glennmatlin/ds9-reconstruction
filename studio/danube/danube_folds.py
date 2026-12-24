"""Section table and closed skins for the two Danube wing castings.

Positive x is the half span, z is above the cockpit deck. F and A are distances
aft of midships, so the leading and trailing points have Y = -F and -A.
The drawing fixes the direction of the faces. The small edge breaks are inferred.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from math import hypot
from typing import NamedTuple

Point = tuple[float, float, float]
Interval = tuple[float, float]


class Row(NamedTuple):
    x: float
    z: float
    fore: float
    aft: float
    under_x: float
    under_z: float

    def point(self, side: int, aft: float, inset: float) -> Point:
        return (side * mix(self.x, self.under_x, inset), -aft, mix(self.z, self.under_z, inset))


# The upper rear edge runs forward as it goes outboard. At the elbow its
# direction reverses. Keep the entire sweep in one skin, down to the rail.
ROOT = 2.73
SHOULDER = 3.78
KNEE = 4.95
HEEL = 5.32
SECTIONS = (
    Row(2.295, 2.692, -0.108, 7.535, 2.265, 2.204),
    Row(2.546, 2.720, 0.027, 7.677, 2.484, 2.235),
    Row(ROOT, 2.720, 0.054, 7.696, 2.602, 2.219),
    Row(2.810, 2.686, 0.236, 7.687, 2.663, 2.200),
    Row(2.890, 2.651, 0.367, 7.662, 2.723, 2.171),
    Row(3.036, 2.589, 0.459, 7.586, 2.849, 2.116),
    Row(3.184, 2.5254, 0.498, 7.493, 2.990, 2.061),
    Row(SHOULDER, 2.270, 0.584, 7.047, 3.544, 1.832),
    Row(KNEE, 1.510, 0.839, 6.155, 4.648, 1.107),
    Row(HEEL, 1.078, 0.921, 6.068, 4.924, 0.793),
    Row(5.352, 1.018, 0.926, 6.106, 4.949, 0.764),
    Row(5.405, 0.918, 0.934, 6.351, 4.985, 0.706),
    Row(5.520, 0.701, 0.951, 7.297, 5.078, 0.541),
    Row(5.664, 0.429, 0.972, 8.309, 5.221, 0.332),
    Row(5.744, 0.278, 0.984, 8.787, 5.297, 0.195),
    Row(5.812, 0.150, 0.994, 9.055, 5.360, 0.093),
    Row(5.851, 0.070, 1.000, 9.191, 5.396, 0.027),
    Row(5.880, 0.002, 1.004, 9.272, 5.421, -0.014),
    Row(5.898, -0.063, 1.006, 9.317, 5.437, -0.062),
    Row(5.903, -0.140, 1.007, 9.335, 5.442, -0.140),
)
BREAKS = {ROOT: 0.044, SHOULDER: 0.043, KNEE: 0.041, HEEL: 0.026, 5.880: 0.012}


def mix(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def blend(a: Row, b: Row, t: float) -> Row:
    return Row(*(mix(v, w, t) for v, w in zip(a, b, strict=True)))


def edge_breaks() -> tuple[Row, ...]:
    rows: list[Row] = []
    for i, row in enumerate(SECTIONS):
        cut = BREAKS.get(row.x)
        if not cut:
            rows.append(row)
            continue
        prev, after = SECTIONS[i - 1], SECTIONS[i + 1]
        a = blend(row, prev, cut / (row.x - prev.x))
        b = blend(row, after, cut / (after.x - row.x))
        for t in (0.0, 0.25, 0.5, 0.75, 1.0):
            rows.append(blend(blend(a, row, t), blend(row, b, t), t))
    return tuple(rows)


ROWS = edge_breaks()


def profile(x: float) -> Row:
    for a, b in zip(ROWS, ROWS[1:], strict=False):
        if a.x <= x <= b.x:
            return blend(a, b, (x - a.x) / (b.x - a.x))
    raise ValueError(f"Outside wing section, x={x}")


@dataclass
class Form:
    points: list[Point] = field(default_factory=list)
    faces: list[tuple[int, ...]] = field(default_factory=list)
    styles: list[int] = field(default_factory=list)

    def strip(self, rings: list[list[Point]], style: int, outer: int | None = None) -> None:
        """Close an ordered stack of cross sections. Each section is a loop."""
        if len(rings) < 2 or len(rings[0]) < 3:
            raise ValueError("A closed loft needs two or more polygon rings")
        n = len(rings[0])
        first = len(self.points)
        for i, ring in enumerate(rings):
            if len(ring) != n:
                raise ValueError("Section count changed during loft")
            base = len(self.points)
            self.points.extend(ring)
            if not i:
                continue
            for j in range(n):
                a, b = base + j, base + (j + 1) % n
                self.faces.append((a - n, b - n, b, a))
                self.styles.append(outer if j == 0 and outer is not None else style)
        self.faces.extend(
            (tuple(range(first, first + n)), tuple(range(len(self.points) - n, len(self.points))))
        )
        self.styles.extend([style, style])


def section_loop(row: Row, side: int) -> list[Point]:
    # Fore and aft rolls turn into the underside. Keep a planar face between them.
    f, a = row.fore, row.aft
    return [
        row.point(side, y, t)
        for y, t in (
            (f + 0.095, 0),
            (a - 0.086, 0),
            (a - 0.040, 0.019),
            (a - 0.010, 0.071),
            (a, 0.152),
            (a, 0.821),
            (a - 0.014, 0.914),
            (a - 0.052, 0.976),
            (a - 0.110, 1),
            (f + 0.122, 1),
            (f + 0.060, 0.975),
            (f + 0.015, 0.896),
            (f, 0.805),
            (f, 0.174),
            (f + 0.011, 0.094),
            (f + 0.046, 0.026),
        )
    ]


def continuous_skin(side: int) -> Form:
    shape = Form()
    shape.strip([section_loop(r, side) for r in ROWS], 0, 1)
    return shape


def rail_pads() -> Form:
    """Stand the wing above the engine jacket on a shared chamfered plate."""
    form = Form()
    for sign in (-1, 1):
        rings = []
        for level, offset in (
            (-0.242, 0.018),
            (-0.211, 0.0),
            (-0.152, 0.0),
            (-0.132, 0.015),
            (-0.119, 0.041),
        ):
            inside, outside = 5.135 + offset, 6.296 - offset
            a, b = 0.425 + offset, 10.316 - offset
            rim = (
                (inside, a + 0.125),
                (inside + 0.045, a + 0.042),
                (inside + 0.14, a),
                (outside - 0.14, a),
                (outside - 0.045, a + 0.042),
                (outside, a + 0.125),
                (outside, b - 1.14),
                (outside - 0.053, b - 0.208),
                (outside - 0.091, b - 0.075),
                (outside - 0.214, b),
                (inside + 0.212, b),
                (inside + 0.088, b - 0.075),
                (inside + 0.038, b - 0.208),
                (inside, b - 1.14),
            )
            rings.append([(sign * x, -y, level) for x, y in rim])
        form.strip(rings, 0)
    return form


def outside(r: Row, side: int, y: float, rise: float) -> Point:
    return r.point(side, y, -rise / hypot(r.under_x - r.x, r.under_z - r.z))


def leading(r: Row, side: int, thickness: float, rise: float) -> Point:
    return r.point(side, r.fore - rise, thickness)


def pad(
    shape: Form,
    side: int,
    across: Interval,
    length: Interval,
    bottom: float,
    top: float,
    slot: int,
    face: Callable[[Row, int, float, float], Point] = outside,
) -> None:
    """Fold a solid pad around the carrier, with narrow bevels and seated edges."""
    x0, x1 = across
    a, b = length
    bevel = min(0.016, (b - a) * 0.14, (x1 - x0) * 0.12, (top - bottom) * 0.40)
    if bevel <= 0:
        raise ValueError("Empty pad dimensions")
    xs = sorted({x0, x0 + bevel, x1 - bevel, x1, *(r.x for r in ROWS if x0 < r.x < x1)})
    rings = []
    for x in xs:
        row = profile(x)
        crest = top - max(0.0, bevel - min(x - x0, x1 - x))
        contour = (
            (a + bevel, crest),
            (b - bevel, crest),
            (b, crest - bevel * 0.70),
            (b, bottom),
            (a, bottom),
            (a, crest - bevel * 0.70),
        )
        rings.append([face(row, side, y, h) for y, h in contour])
    shape.strip(rings, slot)
