"""Develop the seven crests between two retained diagonal braces."""

from __future__ import annotations

import math
from dataclasses import dataclass, field

# The pointed-end wedge rotation around the station is
# ambiguous. Repeat only at the three four-grille bays with the same hand.
SECTIONS = (3, 7, 11)
POSTS = (23.07, 24.47, 25.87)
BODY, CREST, SHOULDER = range(3)
PITCH = 1.22
PEAK = 3.50
TROUGH = 3.22
Point = tuple[float, float, float]
Face = tuple[int, int, int]


def datum(section: int) -> float:
    if section not in SECTIONS:
        raise ValueError(f"Unmatched ventral stack section {section}")
    return math.radians(30 * (section + 1) - 14.02)


def point(section: int, x: float, y: float, depth: float) -> Point:
    """Measure x along the R700 arc, y down the bevel and depth along -Z."""
    angle = datum(section) - x / 700
    radius = 709.10 - y / math.hypot(1, 15.75 / 23)
    z = -21.9 + (radius - 688) * 15.75 / 23 + 4.18 - depth
    return radius * math.cos(angle), -radius * math.sin(angle), z


def rows() -> list[tuple[float, float]]:
    """The turn in the backing at 4.04-4.21 m clears both horizontal rails."""
    result = [(4.04, TROUGH), (4.21, TROUGH)]
    for i in range(7):
        y = 1.10 + PITCH * i
        result.extend(
            [
                (y - 0.46, TROUGH),
                (y - 0.15, PEAK),
                (y + 0.15, PEAK),
                (y + (0.44 if i < 6 else 0.40), TROUGH),
            ]
        )
    return sorted(result)


@dataclass
class Stack:
    points: list[Point] = field(default_factory=list)
    faces: list[Face] = field(default_factory=list)
    slots: list[int] = field(default_factory=list)

    def quad(self, a: int, b: int, c: int, d: int, slot: int = BODY) -> None:
        self.faces.extend([(a, b, c), (a, c, d)])
        self.slots.extend([slot, slot])


def _ends(section: int, y: float) -> tuple[float, float]:
    """Keep the standing sightlines to the different equipment under each stack."""
    u = (y - 0.64) / 8.18
    # The cover at x19.92 needs a straight left cheek on 7. The cross-bank
    # at x28.11 limits the opposite cheek on 3 to just past the last post.
    left = 20.94 + 0.64 * u if section == 7 else 16.60 + 4.98 * u
    stop, slope = {3: (26.36, 1.78), 7: (32.35, 0.69), 11: (32.35, 1.08)}[section]
    return left, max(stop, 34.90 - slope * (y - 0.64))


def stack(section: int) -> Stack:
    datum(section)
    result = Stack()
    last = TROUGH
    for y, height in rows():
        left, right = _ends(section, y)
        # Stop just inside the three exposed post tops beyond the rails.
        back = 3.09 if y < 4.21 else 2.174
        start = len(result.points)
        for x, depth in ((left, height), (right, height), (right, back), (left, back)):
            result.points.append(point(section, x, y, depth))
        if not start:
            result.quad(0, 1, 2, 3)
        else:
            role = CREST if last == height == PEAK else SHOULDER if PEAK in (height, last) else BODY
            for i in range(4):
                a, b = start + i, start + (i + 1) % 4
                result.quad(b - 4, a - 4, a, b, role if i == 0 else BODY)
        last = height
    end = len(result.points)
    result.quad(end - 1, end - 2, end - 3, end - 4)
    return result
