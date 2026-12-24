"""Sections through the folded covers on the 54 four-grille castings.

The tangent increases to the right in the native strip. The flutes are at
the negative end. Depth runs
back from the outer grille plane. All offsets start at the 2.75 m shoulder.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

DARK, HULL, EDGE, SEAM = range(4)
PITCH = 1.2
CRESTS = tuple(-23.33 + i * PITCH for i in range(9))
STUDS = (14.28, 17.98)
SEAT = -0.035
UNDER = 0.236
PLANE = 0.56
WIDTH = 24.92
FRONT, REAR = 0.66, 7.47
BUTTON_STEPS = (
    (1.21, 0.494, DARK),
    (1.21, 0.608, DARK),
    (1.12, 0.664, DARK),
    (1.055, 0.664, EDGE),
    (1.055, 0.757, HULL),
    (0.961, 0.846, EDGE),
    (0.83, 0.846, HULL),
    (0.772, 0.824, HULL),
)

Point = tuple[float, float, float]
Face = tuple[int, int, int]


@dataclass
class Surface:
    points: list[Point] = field(default_factory=list)
    faces: list[Face] = field(default_factory=list)
    materials: list[int] = field(default_factory=list)

    def vertex(self, x: float, d: float, h: float) -> int:
        self.points.append((x, d, h))
        return len(self.points) - 1

    def tri(self, a: int, b: int, c: int, alloy: int) -> None:
        self.faces.append((a, b, c))
        self.materials.append(alloy)

    def quad(self, a: int, b: int, c: int, d: int, alloy: int) -> None:
        self.tri(a, b, c, alloy)
        self.tri(a, c, d, alloy)

    def join(self, outer: list[int], inner: list[int], alloy: int) -> None:
        n = len(outer)
        assert n == len(inner)
        for i in range(n):
            j = (i + 1) % n
            self.quad(outer[i], outer[j], inner[j], inner[i], alloy)


def _slat(x: float, k: float) -> list[Point]:
    # A small skew is visible on the ridges even after rectifying the outer lip.
    falloff = min(1.0, (x + 24.6) / 0.64, (-12.57 - x) / 0.64)
    swing = max(0.0, falloff) * 0.41
    heights = [
        (FRONT, 0.36),
        (0.81, 0.51),
        (1.04, 0.53),
        (1.17, 0.32),
        (1.34, 0.33 + k * 0.12),
        (1.51, 0.34 + k * 0.33),
        (2.06, 0.34 + k * 0.33),
        (3.81, 0.34 + k * 0.33),
        (5.21, 0.34 + k * 0.33),
        (5.41, 0.34 + k * 0.33),
        (5.90, 0.34 + k * 0.33),
        (6.76, 0.34 + k * 0.33),
        (6.96, 0.32),
        (7.13, 0.50),
        (7.29, 0.50),
        (REAR, 0.34),
    ]
    return [(x + (4.1 - d) / 5.3 * swing, d, h) for d, h in heights]


def _channel(x: float, trough: float, extension: float, groove: float) -> list[Point]:
    # At the far end the front lip jogs around the two raised bosses.
    start = 2.15 - 0.73 * extension
    end = 4.24 - 2.38 * extension
    depth = 0.266 * trough
    cut = 0.184 * groove
    heights = [
        (FRONT, 0.36),
        (0.81, 0.51),
        (1.04, PLANE),
        (start - 0.16, PLANE),
        (start - 0.03, PLANE - 0.63 * depth),
        (start, PLANE - depth),
        (end, PLANE - depth),
        (end + 0.13, PLANE - 0.64 * depth),
        (end + 0.30, PLANE),
        (5.33, PLANE),
        (5.54, PLANE - cut),
        (6.17, PLANE - cut),
        (6.32, PLANE),
        (7.13, PLANE),
        (7.29, 0.50),
        (REAR, 0.34),
    ]
    return [(x, d, h) for d, h in heights]


def _sections() -> list[list[Point]]:
    ribs = [_slat(-WIDTH, 0), _slat(-24.65, 0), _slat(-24.29, 0)]
    for x in CRESTS:
        ribs.extend(
            _slat(x + shift, v) for shift, v in ((-0.48, 0), (-0.18, 1), (0.15, 1), (0.44, 0))
        )
    ribs.extend([_slat(-13.02, 0), _slat(-12.71, 0)])
    central = [
        (-12.51, 0, 0, 0),
        (-12.19, 0, 0, 0),
        (-11.84, 1, 0, 1),
        (-1.47, 1, 0, 1),
        (-1.19, 1, 0, 0),
        (8.58, 1, 0, 0),
        (9.08, 0.73, 0.06, 0),
        (9.47, 0.61, 0.13, 0),
        (11.74, 0.61, 1, 0),
        (13.39, 0.61, 1, 0),
        (21.34, 0.61, 1, 0),
        (21.55, 0.72, 1, 0),
        (21.76, 0.81, 0.02, 0.82),
        (22.02, 0.81, 0.02, 0.82),
        (22.21, 0, 0.02, 0),
        (24.46, 0, 0, 0),
        (WIDTH, 0, 0, 0),
    ]
    sections = ribs + [_channel(*row) for row in central]
    for row in (sections[0], sections[-1]):
        row[:] = [(x, d, min(h, 0.34)) for x, d, h in row]
    return sections


def _finish(a: Point, b: Point) -> int:
    x = (a[0] + b[0]) / 2
    d = (a[1] + b[1]) / 2
    if min(a[2], b[2]) < 0.316:
        return SEAM
    if x < -12.65 and 1.1 < d < 7.06:
        return DARK if max(a[2], b[2]) < 0.4 else HULL
    if max(a[2], b[2]) < 0.472:
        return DARK
    if d < 0.93 or d > 7.15:
        return EDGE
    return HULL


def depth(x: float, d: float, kind: int) -> float:
    """Return the back edge under the sloping collar, with its three port cutaways."""
    if kind == -1 or d <= 4.65:
        return d
    inset = 1.23 - 0.018 * max(0.0, abs(x) - 12)
    if kind == 2:
        inset *= min(1.0, max(0.0, -x / 12.5))
    return d - inset * (d - 4.65) / (REAR - 4.65)


def cover(kind: int = -1) -> Surface:
    assert kind in (-1, 1, 2)
    draw = Surface()
    columns = _sections()
    grid = [[draw.vertex(*p) for p in col] for col in columns]
    for i in range(len(grid) - 1):
        for j in range(len(grid[i]) - 1):
            a, b = grid[i][j], grid[i + 1][j]
            c, d = grid[i + 1][j + 1], grid[i][j + 1]
            alloy = _finish(draw.points[a], draw.points[c])
            draw.quad(a, b, c, d, alloy)
    ring = [col[0] for col in grid] + grid[-1][1:]
    ring += [col[-1] for col in grid[-2::-1]] + grid[0][-2:0:-1]
    rim = [draw.points[i] for i in ring]
    # The open pocket under the pressing clears the existing three fixing
    # heads and the short stock fins. Only the perimeter enters the carrier.
    for sx, sy, h, metal in (
        (1.0, 1.0, SEAT, DARK),
        (0.982, 0.913, SEAT, DARK),
        (0.982, 0.913, UNDER, DARK),
    ):
        cy = (FRONT + REAR) / 2
        # The dorsal wall overlaps the tips of the stock fins. Bridge over
        # those tips with an open return instead of cutting through them.
        lower = [
            draw.vertex(
                x * sx,
                cy + (d - cy) * sy,
                max(h, 0.202) if kind == 1 and d == REAR and 13 < x < WIDTH else h,
            )
            for x, d, _ in rim
        ]
        draw.join(lower, ring, metal)
        ring = lower
    center = draw.vertex(0, 4.0, UNDER)
    for i, a in enumerate(ring):
        draw.tri(a, center, ring[(i + 1) % len(ring)], DARK)
    draw.points = [(x, depth(x, d, kind), h) for x, d, h in draw.points]
    return draw


def stud(center: float) -> Surface:
    draw = Surface()
    angles = [2 * math.pi * i / 20 for i in range(20)]
    pivot = draw.vertex(center, 3.86, BUTTON_STEPS[0][1])
    prior = []
    for radius, h, metal in BUTTON_STEPS:
        ring = [
            draw.vertex(center + radius * math.cos(t), 3.86 + radius * math.sin(t), h)
            for t in angles
        ]
        if prior:
            draw.join(prior, ring, metal)
        else:
            for i, a in enumerate(ring):
                draw.tri(a, pivot, ring[(i + 1) % len(ring)], DARK)
        prior = ring
    pivot = draw.vertex(center, 3.86, BUTTON_STEPS[-1][1])
    for i, a in enumerate(prior):
        draw.tri(a, prior[(i + 1) % len(prior)], pivot, HULL)
    return draw
