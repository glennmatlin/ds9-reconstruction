"""Build the service station beneath each lower red well, in grille coordinates."""

from __future__ import annotations

from dataclasses import dataclass, field
from itertools import product
from math import cos, radians, sin, tau

METALS = ("Titanium", "Pale alloy", "Oxidized metal", "Recess", "Pylon / woven screen")
METAL, EDGE, OXIDE, DARK, SCREEN = range(5)
STEP = "Pallet base step"
BASE = "Pallet base cover"
SITES = ((-1, -1), (-1, 1), (1, -1), (1, 1))
C, S = cos(radians(16)), sin(radians(16))
Point = tuple[float, float, float]
UV = tuple[float, float]


def position(side: int, half: int, u: float, v: float, depth: float) -> Point:
    return (573 + C * u - S * v, side * depth, half * (220.56 + S * u + C * v))


@dataclass
class Part:
    name: str
    seat: str
    points: list[Point] = field(default_factory=list)
    faces: list[tuple[int, ...]] = field(default_factory=list)
    slots: list[int] = field(default_factory=list)
    holes: list[UV] = field(default_factory=list)

    def ring(self, xy: list[UV], d: float) -> list[int]:
        start = len(self.points)
        self.points.extend((u, v, d) for u, v in xy)
        return list(range(start, len(self.points)))

    def face(self, indices: list[int], slot: int) -> None:
        self.faces.append(tuple(indices))
        self.slots.append(slot)

    def join(self, a: list[int], b: list[int], slot: int) -> None:
        assert len(a) == len(b)
        for j in range(len(a)):
            self.face([a[j - 1], a[j], b[j], b[j - 1]], slot)


def plate(
    name: str, seat: str, outline: list[UV], low: float, high: float, color: int = METAL
) -> Part:
    part = Part(name, seat)
    cx, cy = (sum(axis) / len(outline) for axis in zip(*outline, strict=True))
    width, height = (max(axis) - min(axis) for axis in zip(*outline, strict=True))
    edge = min(0.13, 0.3 * (high - low))
    lip = [(x + (cx - x) * 2 * edge / width, y + (cy - y) * 2 * edge / height) for x, y in outline]
    a = part.ring(outline, low)
    b = part.ring(outline, high - edge)
    c = part.ring(lip, high)
    part.face(a[::-1], OXIDE)
    part.join(a, b, OXIDE)
    part.join(b, c, EDGE if color == METAL else color)
    part.face(c, color)
    return part


def rect(x: float, y: float, width: float, height: float, chamfer: float) -> list[UV]:
    left, right, bottom, top = (
        x - width / 2,
        x + width / 2,
        y - height / 2,
        y + height / 2,
    )
    h = chamfer
    return [
        (left + h, bottom),
        (right - h, bottom),
        (right, bottom + h),
        (right, top - h),
        (right - h, top),
        (left + h, top),
        (left, top - h),
        (left, bottom + h),
    ]


def _bore(
    part: Part,
    center: UV,
    radius: float,
    rim: list[int],
    back: list[int],
    top: float,
    base: float,
    angle: float,
) -> None:
    # Carry the cut through the body. The separate carrier remains visible inside it.
    part.holes.append(center)
    x, y = center

    def circle(r: float, depth: float) -> list[int]:
        angles = (angle + i * tau / len(rim) for i in range(len(rim)))
        return part.ring([(x + r * cos(a), y + r * sin(a)) for a in angles], depth)

    bevel = radius * 0.23
    mouth = circle(radius + bevel, top)
    inner = circle(radius, top - bevel)
    bottom = circle(radius, base)
    part.join(rim, mouth, METAL)
    part.join(mouth, inner, OXIDE)
    part.join(inner, bottom, DARK)
    part.join(bottom, back, OXIDE)


def socket() -> Part:
    p = Part("Socket", "Socket floor")
    outline = [
        (-3.4 + 2.28 * cos(i * tau / 32), 12.6 + 2.28 * sin(i * tau / 32)) for i in range(32)
    ]
    foot = p.ring(outline, 20.55)
    shoulder = p.ring(outline, 21.04)
    rim = p.ring([(x + 0.06 * (-3.4 - x), y + 0.06 * (12.6 - y)) for x, y in outline], 21.18)
    p.join(foot, shoulder, OXIDE)
    p.join(shoulder, rim, EDGE)
    _bore(p, (-3.4, 12.6), 0.65, rim, foot, 21.18, 20.55, 0)
    return p


def drilled(
    name: str,
    seat: str,
    center: UV,
    counts: tuple[int, int],
    pitch: UV,
    radius: float,
    bottom: float,
    top: float,
) -> Part:
    """Join the top and bottom webs between adjacent counterbores."""
    part = Part(name, seat)
    nx, ny = counts
    dx, dy = pitch
    boundary: dict[tuple[int, int], tuple[int, int]] = {}
    vertices: dict[Point, int] = {}

    def vertex(i: int, j: int, d: float) -> int:
        point = (center[0] + (i - nx) * dx * 0.5, center[1] + (j - ny) * dy * 0.5, d)
        if point not in vertices:
            vertices[point] = len(part.points)
            part.points.append(point)
        return vertices[point]

    for ix, iy in product(range(nx), range(ny)):
        loop = [
            (ix * 2 + i, iy * 2 + j)
            for i, j in [(0, 0), (1, 0), (2, 0), (2, 1), (2, 2), (1, 2), (0, 2), (0, 1)]
        ]
        back = [vertex(i, j, bottom) for i, j in loop]
        rim = [vertex(i, j, top) for i, j in loop]
        xy = (
            center[0] + (ix - (nx - 1) / 2) * dx,
            center[1] + (iy - (ny - 1) / 2) * dy,
        )
        _bore(part, xy, radius, rim, back, top, bottom, -3 * tau / 8)
        for j in range(8):
            a, b = back[j - 1], back[j]
            if (b, a) in boundary:
                del boundary[b, a]
            else:
                boundary[a, b] = rim[j], rim[j - 1]
    for (a, b), (c, d) in boundary.items():
        part.face([a, b, c, d], OXIDE)
    return part


def _end(part: Part, row: list[int]) -> None:
    # A single long cap triangulates through the divider lips on mirrored copies.
    center = len(part.points)
    part.points.append((part.points[row[0]][0], 0, 21.28))
    for i in range(len(row)):
        part.face([center, row[i - 1], row[i]], OXIDE)


def grille() -> Part:
    """Form two raised dividers, rolled side lips and eleven shallow mesh bays."""
    part = Part("Grille", "Carrier")
    # Each row records the face material up to the next change of section.
    profile = [
        (-4.08, 21.54, EDGE),
        (-3.94, 21.69, METAL),
        (-3.71, 21.69, OXIDE),
        (-3.55, 21.27, SCREEN),
    ]
    for center in (-1.19, 1.19):
        profile.extend(
            [
                (center - 0.2, 21.27, OXIDE),
                (center - 0.1, 21.64, EDGE),
                (center + 0.1, 21.64, METAL),
                (center + 0.2, 21.27, SCREEN),
            ]
        )
    profile.extend(
        [
            (3.55, 21.27, OXIDE),
            (3.71, 21.69, METAL),
            (3.94, 21.69, EDGE),
            (4.08, 21.54, OXIDE),
        ]
    )
    columns = [-8.68] + [-8.54 + 20 * i / 22 for i in range(23)] + [11.64, 11.91, 12.05]
    last = []
    for i, x in enumerate(columns):
        row = []
        for y, d, _ in profile:
            if i in (0, 26):
                d = 21.54 if abs(y) == 4.08 else 21.69
            elif d < 21.4:
                d = 21.6 if i in (24, 25) else d + 0.055 * (i % 2)
            row.append(len(part.points))
            part.points.append((x, y, d))
        row.extend(part.ring([(x, 4.08), (x, -4.08)], 20.99))
        if last:
            for j in range(len(row)):
                slot = profile[j][2] if j < len(profile) else OXIDE
                if slot == SCREEN and i in (1, 24, 25, 26):
                    slot = METAL if i > 24 else OXIDE
                k = (j + 1) % len(row)
                part.face([last[j], row[j], row[k], last[k]], slot)
        else:
            _end(part, row)
        last = row
    _end(part, last[::-1])
    return part


def layout() -> list[Part]:
    # The 24.5 m carrier keys through the step into the wider oxidized base on both ends.
    cover = [
        (-8.75, -7.75),
        (9.9, -7.75),
        (9.9, 4.8),
        (5.72, 22.45),
        (5.33, 22.8),
        (-8.66, 22.8),
        (-9.15, 22.31),
        (-9.15, -7.35),
    ]
    parts = [
        plate("Backing", STEP, cover, 19.98, 20.5),
        plate("Carrier", BASE, rect(0, 0, 24.5, 8.5, 0.32), 19.68, 21.10, OXIDE),
        grille(),
        drilled("End strap", "Carrier", (-10.32, 0), (2, 4), (1.6, 2.05), 0.31, 21.01, 21.72),
        plate(
            "Socket floor",
            "Backing",
            rect(-3.4, 12.6, 3.2, 3.2, 0.6),
            20.43,
            20.64,
            DARK,
        ),
        socket(),
        plate(
            "Corner clip",
            "Backing",
            [
                (-8.6, 16.1),
                (-7.76, 16.1),
                (-7.76, 17.74),
                (-6.18, 17.74),
                (-6.18, 18.59),
                (-8.6, 18.59),
            ],
            20.38,
            21.04,
        ),
    ]
    for i in range(3):
        y = 11.8 + 2.65 * i
        seat = f"Tab foot {i + 1}"
        parts.append(plate(seat, "Backing", rect(4.2, y, 4.34, 1.96, 0.23), 20.41, 20.69, OXIDE))
        parts.append(
            drilled(f"Tab {i + 1}", seat, (4.2, y), (3, 1), (1.4, 1.8), 0.315, 20.58, 21.28)
        )
    return parts
