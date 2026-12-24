"""Closed castings for the primary-port triangular guides. All lengths are metres."""

from __future__ import annotations

import itertools
import math
from collections.abc import Sequence
from dataclasses import dataclass, field

BASE = 675.68
EYE = 1.92
SLOTS = (25.86, 26.12, 27.37, 27.62, 28.87, 29.12, 30.37, 30.82)
LIP = (1.53, 2.00, 2.047, 2.074, 2.08)
ROLL = (0, 0, 0.011, 0.041, 0.079)
DARK, BODY, EDGE = range(3)
Point = tuple[float, float, float]
Node = tuple[int, int]
Cell = tuple[Node, Node, Node, Node]


def altitude(u: float) -> float:
    # The lower left row fixes the guide rise.
    return (33.55 - u) * 0.402


def location(u: float, h: float, d: float, bearing: int, side: int) -> tuple[float, float, float]:
    # Positive transverse distance is camera right in the frontal photograph.
    x, y = math.sqrt((BASE + d) ** 2 - u * u), u * side
    a = math.radians(bearing)
    return x * math.cos(a) + y * math.sin(a), y * math.cos(a) - x * math.sin(a), EYE + h


@dataclass
class Part:
    xyz: list[Point] = field(default_factory=list)
    faces: list[tuple[int, int, int]] = field(default_factory=list)
    slots: list[int] = field(default_factory=list)

    def add(self, p: Point) -> int:
        self.xyz.append(p)
        return len(self.xyz) - 1

    def face(self, loop: Sequence[int], metal: int) -> None:
        for j in range(2, len(loop)):
            self.faces.append((loop[0], loop[j - 1], loop[j]))
            self.slots.append(metal)

    def orient(self, reverse: bool) -> Part:
        if reverse:
            self.faces = [(i, k, j) for i, j, k in self.faces]
        return self


def web(bearing: int, side: int, vertical: int) -> Part:
    """Leave three open cells between two integral feet and the original guide rails."""
    part = Part()

    def layer(d: float, inset: float) -> dict[Node, int]:
        u = [x + (inset if i % 2 == 0 else -inset) for i, x in enumerate(SLOTS)]
        v = [-0.635 + inset, -0.38 - inset, 0.38 + inset, 0.635 - inset]
        return {
            (i, j): part.add(location(x, vertical * (altitude(x) + y), d, bearing, side))
            for i, x in enumerate(u)
            for j, y in enumerate(v)
            if d > 1 or i in (0, 1, 6, 7)
        }

    rings = [layer(d, delta) for d, delta in zip(LIP, ROLL, strict=True)]
    feet = layer(0.48, 0)

    def cells(index: Sequence[int]) -> tuple[list[Cell], list[tuple[Node, Node]]]:
        faces = []
        corners = set()
        for i in index:
            for j in range(3):
                if i % 2 and j == 1:
                    continue
                face = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))
                for a, b in zip(face, (*face[1:], face[0]), strict=True):
                    if (b, a) in corners:
                        corners.remove((b, a))
                    else:
                        corners.add((a, b))
                faces.append(face)
        return faces, sorted(corners)

    skin, edges = cells(range(7))
    footprint, skirts = cells([0, 6])
    for face in skin:
        part.face([rings[-1][i] for i in face], BODY)
        back = feet if face in footprint else rings[0]
        part.face([back[i] for i in reversed(face)], DARK)
    for i, j in skirts:
        part.face([feet[i], feet[j], rings[0][j], rings[0][i]], DARK)
    for k, (start, end) in enumerate(itertools.pairwise(rings)):
        for i, j in edges:
            slot = DARK if k == 0 else (EDGE if k == 2 else BODY)
            part.face([start[i], start[j], end[j], end[i]], slot)
    return part.orient(side * vertical < 0)


def pivot(bearing: int, side: int) -> Part:
    """Taper the sleeve over the existing horizontal pin. Keep the nose exposed."""
    profile = (
        (30.42, 1.35, 0.80, DARK),
        (30.46, 1.35, 0.89, BODY),
        (30.53, 1.35, 0.945, BODY),
        (30.61, 1.35, 0.96, EDGE),
        (30.85, 1.35, 0.96, BODY),
        (30.94, 1.35, 0.945, BODY),
        (31.01, 1.35, 0.89, DARK),
        (31.04, 1.35, 0.83, DARK),
        (31.16, 1.34, 0.82, BODY),
        (33.60, 1.15, 0.515, BODY),
        (33.82, 1.13, 0.495, BODY),
        (33.91, 1.12, 0.480, BODY),
        (33.98, 1.11, 0.451, DARK),
    )
    part = Part()
    n = 24
    rings = []
    for u, d, r, _ in profile:
        rings.append(
            [
                part.add(location(u, r * math.cos(t), d + r * math.sin(t), bearing, side))
                for t in (math.tau * (i + 0.5) / n for i in range(n))
            ]
        )
    for k, (a, b) in enumerate(itertools.pairwise(rings)):
        for i in range(n):
            j = (i + 1) % n
            part.face([a[i], a[j], b[j], b[i]], profile[k][3])
    for i, sign in ((0, -1), (-1, 1)):
        u, d, _, _ = profile[i]
        center = part.add(location(u, 0, d, bearing, side))
        for j in range(n):
            part.face((center, rings[i][j], rings[i][(j + sign) % n]), DARK)
    return part.orient(side < 0)


def cluster(bearing: int, side: int) -> dict[str, Part]:
    return {
        "Upper": web(bearing, side, 1),
        "Lower": web(bearing, side, -1),
        "Ferrule": pivot(bearing, side),
    }
