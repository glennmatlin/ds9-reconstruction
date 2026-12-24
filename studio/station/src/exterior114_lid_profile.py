"""Turn the two port covers on the measured shoulder plane, in metres."""

from __future__ import annotations

from dataclasses import dataclass, field
from math import cos, pi, sqrt

# Horizontal cuts on the lower and upper cap pairs.
CENTRES = (("Upper", 77.25, 4.68), ("Lower", 72.27, -12.90))
PITCH = 0.70
GROOVES = tuple((row - 2.5) * PITCH for row in range(6))
PROJECTION = 0.661
RIM, FACE, INSET = 2.46, 2.23, 2.15
TOP, FLOOR = 0.70, 0.63
DARK, HULL = 0, 1

# The existing dark index plate is a decagon stretched over the slope. Keep its
# ten corners inside the short mounting collar. Above it the lid is circular.
STEPS = (
    (2.00, 2.37, -0.01, DARK),
    (2.00, 2.37, 0.33, DARK),
    (PROJECTION * 2.34, 2.34, 0.42, DARK),
    (PROJECTION * 2.34, 2.34, 0.48, HULL),
    (PROJECTION * RIM, RIM, 0.54, HULL),
    (PROJECTION * RIM, RIM, 0.69, HULL),
    (PROJECTION * 2.38, 2.38, 0.77, HULL),
    (PROJECTION * 2.29, 2.29, 0.77, HULL),
    (PROJECTION * FACE, FACE, TOP, HULL),
)

Point = tuple[float, float, float]
Triangle = tuple[int, int, int]


@dataclass
class Lid:
    # Local coordinates are transverse, up and radial stand-off.
    points: list[Point] = field(default_factory=list)
    triangles: list[Triangle] = field(default_factory=list)
    slots: list[int] = field(default_factory=list)

    def vertex(self, u: float, h: float, depth: float) -> int:
        self.points.append((u, h, depth))
        return len(self.points) - 1

    def face(self, a: int, b: int, c: int, slot: int = HULL) -> None:
        self.triangles.append((a, b, c))
        self.slots.append(slot)

    def quad(self, a: int, b: int, c: int, d: int, slot: int = HULL) -> None:
        self.face(a, b, c, slot)
        self.face(a, c, d, slot)


def profile() -> list[tuple[float, float]]:
    rows = {}
    for i in range(25):
        height = FACE * cos(pi * i / 24)
        if min(abs(height - g) for g in GROOVES) > 0.11:
            rows[height] = TOP
    for g in GROOVES:
        for side in (-1, 1):
            rows[g + side * 0.075] = TOP
            rows[g + side * 0.025] = FLOOR
    return sorted(rows.items())


def casting() -> Lid:
    lid = Lid()
    rows = profile()
    boundary = [(1, i) for i in range(len(rows))] + [(-1, i) for i in range(len(rows) - 2, 0, -1)]
    n = len(boundary)
    foot = lid.vertex(0, 0, STEPS[0][2])
    previous = []
    for w, half, depth, slot in STEPS:
        rim = []
        for side, i in boundary:
            t = rows[i][0] / FACE
            rim.append(lid.vertex(side * w * sqrt(max(0, 1 - t * t)), half * t, depth))
        for i, a in enumerate(rim):
            j = (i + 1) % n
            if previous:
                lid.quad(previous[i], previous[j], rim[j], a, slot)
            else:
                lid.face(foot, rim[j], a, slot)
        previous = rim
    border = previous
    bottom = border[0]
    top = border[len(rows) - 1]
    last = []
    for i, (h, d) in enumerate(rows[1:-1], 1):
        span = sqrt(FACE * FACE - h * h)
        limit = sqrt(max(0, INSET * INSET - h * h))
        # Stop the flute just before the lip and roll it up to the land.
        inner = PROJECTION * max(0.48 * span, limit)
        centre = inner - 0.055 if d == FLOOR else inner
        row = [
            border[-i],
            lid.vertex(-centre, h, d),
            lid.vertex(centre, h, d),
            border[i],
        ]
        for j in range(3):
            if not last:
                lid.face(bottom, row[j + 1], row[j])
            else:
                lid.quad(last[j], last[j + 1], row[j + 1], row[j])
            if i == len(rows) - 2:
                lid.face(row[j], row[j + 1], top)
        last = row
    return lid
