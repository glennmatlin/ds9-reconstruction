"""Measured two-sided crossing panel, in the native long-arm frame."""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass, field
from itertools import pairwise
from math import cos, pi, sin

METAL, PALE, DARK, FIELD = (
    "Titanium",
    "Pale alloy",
    "Oxidized metal",
    "Crossing / relief",
)
CENTERS = ((272, -21), (282.75, -21), (234.5, -19), (277.5, 10), (213, 4), (213, 13.25))
NAMES = (
    "Screen A",
    "Screen B",
    "Large socket",
    "Small socket",
    "Closure A",
    "Closure B",
)
# x, half span, ventral face, central back, shoulder back. The back
# spans the ring and terminates in direct seats on both arm castings.
PROFILE = (
    (203, 24, 14.44, 14.77, 14.77),
    (205, 25.5, 14.20, 15, 15.22),
    (209, 26, 15.15, 15.74, 16.05),
    (211, 26.25, 15.15, 16, 16.45),
    (214, 26.5, 15.15, 16.43, 16.88),
    (216, 26.7, 15.15, 16.43, 17.26),
    (222, 27.3, 15.15, 16.43, 17.26),
    (224, 27.5, 15.15, 16.43, 16.53),
    (245, 29.6, 12.525, 13.46, 13.46),
    (275, 32.6, 12.525, 13.46, 13.46),
    (277, 32.8, 12.525, 14.1, 14.1),
    (279, 33, 12.525, 14.90, 14.90),
    (281, 33.2, 12.525, 16.4, 16.4),
    (283, 33.4, 12.525, 17.86, 17.86),
    (285, 33.6, 12.525, 18.38, 18.38),
    (291, 34.2, 12.525, 18.38, 18.38),
    (293, 34.4, 12.735, 17.92, 17.92),
    (305, 35.6, 13.995, 14.87, 14.87),
    (306.5, 35, 14.48, 14.73, 14.73),
)


def front(x: float) -> float:
    for (a, _, za, *_), (b, _, zb, *_) in pairwise(PROFILE):
        if a <= x <= b:
            return za + (x - a) * (zb - za) / (b - a)
    raise ValueError(x)


@dataclass
class Part:
    name: str
    xyz: list[tuple[float, float, float]] = field(default_factory=list)
    faces: list[tuple[int, int, int]] = field(default_factory=list)
    tags: list[str] = field(default_factory=list)

    def tri(self, a: int, b: int, c: int, m: str) -> None:
        self.faces.append((a, b, c))
        self.tags.append(m)

    def quad(self, a: int, b: int, c: int, d: int, m: str) -> None:
        self.tri(a, b, c, m)
        self.tri(a, c, d, m)


def casting() -> Part:
    part = Part("Casting")
    n = 8
    for i, (x, w, z, back, seat) in enumerate(PROFILE):
        bevel = min(0.37, (back - z) * 0.37)
        row = (-w, 1.38 - w, -10, -7, 7, 10, w - 1.38, w)
        for j, y in enumerate(row):
            outer = j in (0, n - 1)
            part.xyz.append((x, y, z + bevel * outer))
            part.xyz.append(
                (x, y, back - bevel * 0.55 if outer else seat if abs(y) >= 10 else back)
            )
            a = len(part.xyz) - 2
            if j:
                if i == 0:
                    part.quad(a - 2, a - 1, a + 1, a, METAL)
                if i == len(PROFILE) - 1:
                    part.quad(a - 2, a, a + 1, a - 1, METAL)
            if not i:
                continue
            b = a - 2 * n
            if j == 0:
                part.quad(b, a, a + 1, b + 1, METAL)
            if j == n - 1:
                part.quad(b, b + 1, a + 1, a, METAL)
            if j:
                part.quad(b - 2, b, a, a - 2, FIELD)
                part.quad(b - 1, a - 1, a + 1, b + 1, METAL)
    return part


# Each profile starts inside its seat, returns on the visible rim and
# closes with a blind floor. Positive depth faces away from the hull.
GRILLE = (
    (0, -0.115, METAL),
    (0.22, 0.19, METAL),
    (0.52, 0.54, PALE),
    (0.82, 0.54, METAL),
    (1.05, 0.12, DARK),
    (1.19, 0.085, DARK),
)
LARGE = (
    (5.35, -0.13, METAL),
    (5.12, 0.26, METAL),
    (4.75, 0.66, DARK),
    (4.24, 0.68, METAL),
    (3.94, 0.29, DARK),
    (3.53, 0.29, DARK),
    (3.26, 1.05, PALE),
    (2.99, 1.19, METAL),
    (2.57, 1.19, PALE),
    (2.28, 0.47, DARK),
    (1.6, 0.47, DARK),
    (1.35, 0.62, METAL),
)
SMALL = (
    (3.96, -0.13, METAL),
    (3.72, 0.34, DARK),
    (3.35, 0.49, METAL),
    (2.9, 0.49, METAL),
    (2.67, 0.25, DARK),
    (2.13, 0.25, DARK),
    (1.89, 0.92, METAL),
    (1.68, 1.02, PALE),
    (1.35, 1.02, DARK),
    (1.19, 0.56, DARK),
)
FLUSH = (
    (3.42, -0.13, METAL),
    (3.21, 0.16, METAL),
    (2.96, 0.25, METAL),
    (2.72, 0.25, DARK),
    (2.51, 0.07, DARK),
)


def contour(rad: float, rect: bool) -> Iterator[tuple[float, float]]:
    if rect:
        for k in range(4):
            for j in range(5):
                angle = (k + j / 4) * pi / 2
                yield (
                    (1 if k in (0, 3) else -1) * 2.38 + (2 - rad) * cos(angle),
                    (1 if k in (0, 1) else -1) * 5.95 + (2 - rad) * sin(angle),
                )
    else:
        for i in range(32):
            yield rad * cos(i * pi / 16), rad * sin(i * pi / 16)


def fitting(idx: int) -> Part:
    x, y = CENTERS[idx]
    p = Part(NAMES[idx])
    rect = idx < 2
    sections = (GRILLE, GRILLE, LARGE, SMALL, FLUSH, FLUSH)[idx]
    n = k = 0
    for j, (rad, d, m) in enumerate(sections):
        k = len(p.xyz)
        p.xyz.extend((x + u, y + v, front(x + u) - d) for u, v in contour(rad, rect))
        n = len(p.xyz) - k
        if j:
            for i in range(n):
                a, b = k + i, k + (i + 1) % n
                p.quad(a, b, b - n, a - n, m)
    # Center fan avoids degenerate edges on the screens' straight sides.
    for start, d, sign, m in (
        (0, sections[0][1], 1, METAL),
        (k, sections[-1][1], -1, FIELD if rect else DARK),
    ):
        c = len(p.xyz)
        p.xyz.append((x, y, front(x) - d))
        for i in range(n):
            p.tri(c, start + i, start + (i + sign) % n, m)
    return p


def parts() -> list[Part]:
    return [casting(), *(fitting(i) for i in range(6))]
