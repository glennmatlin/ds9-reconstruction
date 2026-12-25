"""Build the lower core's new solids from the section tables. Metres, Z up."""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from math import cos, pi, radians, sin

import numpy as np
from lower_core_sections import (
    COLUMN_FOOT,
    COLUMN_RADIUS,
    RIM_PLATE,
    RINGS,
    SAUCER_SIDE,
    SAUCER_TOP,
    SECTORS,
    STAGE,
    STEPS,
    THIRDS,
    UNDERSIDE,
    UNDERSIDE_JOINT,
    WINDOW_LINES,
    Point,
    interpolate,
    saucer_height,
)

Point3 = tuple[float, float, float]
Shape = tuple[list, list]


@dataclass
class Solid:
    """Loose closed pieces that share one mesh object."""

    vertices: list[tuple[float, ...]] = field(default_factory=list)
    faces: list[list[int]] = field(default_factory=list)
    materials: list[int] = field(default_factory=list)

    def add(self, shape: Shape, material: int = 0) -> None:
        vertices, faces = shape
        base = len(self.vertices)
        self.vertices += [tuple(map(float, v)) for v in vertices]
        self.faces += [[base + i for i in f] for f in faces]
        self.materials += [material] * len(faces)


def polar(angle: float, r: float, z: float) -> Point3:
    t = radians(angle)
    return (r * cos(t), r * sin(t), z)


def outward(angle: float) -> Point3:
    return polar(angle, 1, 0)


def revolve(section: Sequence[Point], angles: Iterable[float], full: bool = True) -> Shape:
    """Turn a closed section about the axis. A partial turn gets end caps."""
    angles = list(angles)
    n, m = len(section), len(angles)
    vertices = [polar(a, r, z) for a in angles for r, z in section]
    faces = []
    for i in range(m if full else m - 1):
        a, b = i * n, (i + 1) % m * n
        faces += [[a + j, b + j, b + (j + 1) % n, a + (j + 1) % n] for j in range(n)]
    if not full:
        faces += [list(range(n)), [(m - 1) * n + j for j in range(n)]]
    return vertices, faces


def turn(steps: int) -> np.ndarray:
    return np.arange(steps) * 360 / steps


def ribbon(line: Sequence[Point], angle: float, wide: float, rise: float, sink: float) -> Shape:
    """Lay a flat strip down the hull, part proud of the surface and part buried."""
    points = np.array(line, float)
    along = np.diff(points, axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    normals = np.c_[-along[:, 1], along[:, 0]]
    miters = np.vstack([normals[:1], normals]) + np.vstack([normals, normals[-1:]])
    miters /= np.linalg.norm(miters, axis=1)[:, None]
    t = radians(angle)
    out = np.array([cos(t), sin(t), 0])
    side = np.array([-sin(t), cos(t), 0]) * wide / 2
    vertices = []
    for (r, z), (nr, nz) in zip(points, miters, strict=True):
        for up in (rise, -sink):
            p = out * (r + nr * up) + np.array([0, 0, z + nz * up])
            vertices += [p - side, p + side]
    faces = []
    for b in range(0, 4 * len(points) - 4, 4):
        faces += [
            [b, b + 1, b + 5, b + 4],
            [b + 2, b + 6, b + 7, b + 3],
            [b, b + 4, b + 6, b + 2],
            [b + 1, b + 3, b + 7, b + 5],
        ]
    e = 4 * len(points) - 4
    return vertices, [*faces, [0, 2, 3, 1], [e, e + 1, e + 3, e + 2]]


def plug(
    center: Point3,
    normal: Point3,
    radius: float,
    rise: float,
    sink: float,
    inner: float = 0,
    steps: int = 18,
) -> Shape:
    """Set a disc into the hull, or a collar when an inner radius is given."""
    c, n = np.array(center), np.array(normal) / np.linalg.norm(normal)
    u = np.cross(n, [0, 0, 1.0])
    u /= np.linalg.norm(u)
    v = np.cross(n, u)

    def loop(r: float, up: float) -> list:
        turns = np.linspace(0, 2 * pi, steps, endpoint=False)
        return [c + n * up + r * (cos(t) * u + sin(t) * v) for t in turns]

    def band(a: int, b: int) -> list:
        pairs = [(i, (i + 1) % steps) for i in range(steps)]
        return [[a * steps + i, a * steps + j, b * steps + j, b * steps + i] for i, j in pairs]

    outer = loop(radius, rise) + loop(radius, -sink)
    if not inner:
        return outer, [*band(0, 1), list(range(steps)), list(range(steps, 2 * steps))]
    hollow = loop(inner, -sink) + loop(inner, rise)
    return outer + hollow, band(0, 1) + band(1, 2) + band(2, 3) + band(3, 0)


def ease(path: Sequence[np.ndarray], radius: float = 1.0, steps: int = 4) -> list[np.ndarray]:
    """Round the corners of a pipe run."""
    points = [np.array(p, float) for p in path]
    eased = [points[0]]
    for a, b, c in zip(points, points[1:], points[2:], strict=False):
        p = b + (a - b) / np.linalg.norm(a - b) * radius
        q = b + (c - b) / np.linalg.norm(c - b) * radius
        for t in np.linspace(0, 1, steps + 1):
            eased.append((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q)
    return [*eased, points[-1]]


def tube(path: Sequence[np.ndarray], radius: float, steps: int = 12) -> Shape:
    points = np.array(path, float)
    tangents = np.gradient(points, axis=0)
    tangents /= np.linalg.norm(tangents, axis=1)[:, None]
    u, vertices = np.cross(tangents[0], [0.3, 0.2, 1]), []
    for p, t in zip(points, tangents, strict=True):
        u = u - t * (u @ t)
        u /= np.linalg.norm(u)
        w = np.cross(t, u)
        turns = np.linspace(0, 2 * pi, steps, endpoint=False)
        vertices += [p + radius * (cos(k) * u + sin(k) * w) for k in turns]
    faces = []
    for a in range(0, (len(points) - 1) * steps, steps):
        pairs = [(j, (j + 1) % steps) for j in range(steps)]
        faces += [[a + j, a + k, a + steps + k, a + steps + j] for j, k in pairs]
    last = (len(points) - 1) * steps
    return vertices, [*faces, list(range(steps)), [last + j for j in range(steps)]]


def hoop(r: float, z: float, wide: float = 0.3) -> Shape:
    """Draw a dark line right round the hull."""
    top, foot, face, back = z + wide / 2, z - wide / 2, r + 0.05, r - 0.5
    return revolve([(face, top), (face, foot), (back, foot), (back, top)], np.arange(240) * 1.5)


def panel(
    r: float,
    top: float,
    foot: float,
    start: float,
    end: float,
    *,
    depth: float = 0.6,
    rise: float = 0.05,
    steps: int = 8,
) -> Shape:
    """Lay a curved plate over part of an upright wall."""
    section = [(r + rise, top), (r + rise, foot), (r - depth, foot), (r - depth, top)]
    return revolve(section, np.linspace(start, end, steps), False)


@dataclass
class Parts:
    """One entry per material family of small parts."""

    seams: Solid = field(default_factory=Solid)
    collars: Solid = field(default_factory=Solid)
    lights: Solid = field(default_factory=Solid)
    pipes: Solid = field(default_factory=Solid)
    slats: Solid = field(default_factory=Solid)
    plates: Solid = field(default_factory=Solid)
    bars: Solid = field(default_factory=Solid)
    feet: Solid = field(default_factory=Solid)


# Slots of the collar object's material list.
COLLAR, METAL, DARK = range(3)


def add_hoops(parts: Parts) -> None:
    parts.seams.add(hoop(89.4, -22.3))
    parts.seams.add(hoop(88.7, -29.6))
    for r, z, *_ in WINDOW_LINES:
        parts.seams.add(hoop(r, z, 0.16))
    parts.seams.add(hoop(26.2, -79.6))


def add_hull_seams(parts: Parts, middle: float) -> None:
    band = ((89.45, -22.5), (89.45, -23.2), (88.9, -29.3))
    first = next(i for i, p in enumerate(STEPS) if p[1] < -29.7)
    for line in (STEPS[2:7], band, STEPS[first:-1], STAGE[:-1]):
        parts.seams.add(ribbon(line, middle, 0.26, 0.05, 0.5))


def add_braces(parts: Parts, column: float, middle: float) -> None:
    """Paired bars down the stage and short rails beside each column head."""
    path = ((56.8, -49.2), (52.1, -58.9), (50.6, -60), (47, -60))
    for side in (-2.15, 2.15):
        parts.bars.add(ribbon(path, middle + side, 1.25, 0.7, 0.7))
    rail = [(61.55, -48.6), (61.55, -50.4), (60.85, -50.4), (60.85, -48.6)]
    for ends in ((column - 10.6, column - 4.6), (column + 4.6, column + 10.6)):
        parts.bars.add(revolve(rail, ends, False))


def add_louvre(parts: Parts, middle: float) -> None:
    start, end, r = middle - 13.2, middle + 13.2, 26.75
    parts.slats.add(panel(r, -74.3, -79.2, start, end, depth=1.2, rise=0, steps=12))
    parts.seams.add(panel(r, -74.7, -78.8, start + 0.8, end - 0.8, depth=0.5, rise=0.04, steps=12))
    for angle in np.linspace(start + 2, end - 2, 8):
        parts.slats.add(ribbon(((r, -74.7), (r, -78.8)), angle, 0.95, 0.3, 0.5))


def add_hub_pads(parts: Parts, middle: float) -> None:
    section = [(18.05, -93.6), (18.95, -95.6), (18, -95.8), (17.3, -93.8)]
    for angle, wide in ((middle - 17, 9), (middle + 6, 17)):
        turns = np.linspace(angle - wide / 2, angle + wide / 2, 6)
        parts.slats.add(revolve(section, turns, False))


def add_channel(parts: Parts, column: float, middle: float) -> None:
    """Twin grooves across the saucer top, a slot in the rim and a seam below."""
    top = ((20.6, saucer_height(20.6)), *SAUCER_TOP[2:], SAUCER_SIDE[0], (71.1, -123))
    for side in (-0.75, 0.75):
        parts.seams.add(ribbon(top, middle + side, 0.28, 0.05, 0.5))
    parts.seams.add(panel(71.1, -123.1, -124.5, middle - 1.03, middle + 1.03, rise=0.06, steps=3))
    below = ((71.1, -127.7), *SAUCER_SIDE[1:], UNDERSIDE_JOINT, *UNDERSIDE[1:])
    parts.seams.add(ribbon(below, column + 54, 0.28, 0.06, 0.5))


def add_rim_plates(parts: Parts, middle: float) -> None:
    """Six riveted plates to a sector, with an open gap at every channel."""
    for i in range(6):
        start = middle + (1.05 if i == 0 else 10 * i + 0.14)
        end = middle + (58.95 if i == 5 else 10 * i + 9.86)
        parts.plates.add(revolve(RIM_PLATE, np.linspace(start, end, 7), False))
        for angle in (start + 1.1, end - 1.1):
            for z in (-120.1, -125.6):
                seat = polar(angle, 72.5, z), outward(angle)
                parts.collars.add(plug(*seat, 0.5, 0.09, 0.3, steps=14), METAL)
                parts.collars.add(plug(*seat, 0.28, 0.13, 0.3, steps=10), DARK)


def add_ribbed_wedges(parts: Parts, middle: float) -> None:
    first, last, pitch, ribs = 23, 58, 5, 7
    rib = ((0, 0.12), (pitch - 1.2, 1), (pitch - 0.6, 1), (pitch - 0.4, 0.12))
    crest = [(first + i * pitch + step, up) for i in range(ribs) for step, up in rib]
    section = [
        (first, saucer_height(first) - 0.5),
        *((r, saucer_height(r) + up) for r, up in crest),
        (last, saucer_height(last) - 0.5),
        (40, saucer_height(40) - 0.5),
    ]
    inner, outer = saucer_height(58), saucer_height(58.7)
    edge = [(58, inner + 0.08), (58.7, outer + 0.08), (58.7, outer - 0.5), (58, inner - 0.5)]
    side = [(r, saucer_height(r)) for r in (22.4, 30, 40, 50, 58.7)]
    for start, end in ((middle - 22, middle - 4), (middle + 4, middle + 22)):
        turns = np.linspace(start, end, 11)
        parts.slats.add(revolve(section, turns, False))
        parts.seams.add(ribbon(side, start - 0.55, 0.5, 0.08, 0.5))
        parts.seams.add(ribbon(side, end + 0.55, 0.5, 0.08, 0.5))
        parts.seams.add(revolve(edge, turns, False))


def add_mantle_foot(parts: Parts) -> None:
    """Carry the mantle's ribs and window rows down. The window spacing is assumed."""
    path = (
        (95.7, 5.6), (94.4, 3), (91.4, -3), (89.6, -6.6), (88.6, -7.8), (85, -9.1), (80, -10.3),
        (77.4, -12), (76.6, -13.6),
    )  # fmt: skip
    rows = (
        (1, (3, 4.6, 6.2, 10.4, 12, 15.4, 17)),
        (-2.6, (3.4, 5, 8.4, 10, 13.2, 14.8, 16.4)),
    )
    for bay in range(10, 370, 20):
        parts.bars.add(ribbon(path, bay, 1.9, 0.75, 0.5))
        for z, offsets in rows:
            r = interpolate(z, ((-3, 91.4), (3, 94.4)))
            for offset in offsets:
                angle = bay + offset
                normal = polar(angle, 0.89, -0.45)
                light = plug(polar(angle, r, z), normal, 0.4, 0.08, 0.4, steps=12)
                parts.lights.add(light, (bay // 20 + int(offset)) % 4)


def add_neck_bolts(parts: Parts) -> None:
    for angle in range(0, 360, 18):
        bolt = plug(polar(angle, 12.7, -91.4), outward(angle), 0.5, 0.4, 0.4, steps=14)
        parts.collars.add(bolt, METAL)


def add_band_details(parts: Parts, hatch: float) -> None:
    """A round hatch over a column with a six by two grid of panes either side."""
    seat = polar(hatch, 89.2, -25.8), outward(hatch)
    parts.collars.add(plug(*seat, 2.5, 0.75, 0.6, steps=40), METAL)
    parts.collars.add(plug(*seat, 0.85, 0.8, 0.5, steps=24), DARK)
    for start, end in ((-21.6, -12), (12.7, 22.3)):
        for offset in np.linspace(start, end, 7):
            line = ((89.45, -23), (88.92, -29.2))
            parts.seams.add(ribbon(line, hatch + offset, 0.24, 0.05, 0.5))
        for z in (-23, -26.3, -29.2):
            r = interpolate(z, ((-29.3, 88.9), (-23.2, 89.45)))
            bar = panel(r, z + 0.12, z - 0.12, hatch + start, hatch + end, depth=0.5)
            parts.seams.add(bar)


def add_windows(parts: Parts) -> None:
    count = 0
    for third in THIRDS:
        add_band_details(parts, third + 300)
        for r, z, ports, dots in WINDOW_LINES:
            for angle in ports:
                seat = polar(third + angle, r, z), outward(third + angle)
                parts.collars.add(plug(*seat, 0.92, 0.16, 0.5, 0.62), COLLAR)
                parts.lights.add(plug(*seat, 0.64, 0.1, 0.5), count % 4)
                count += 1
            for angle in dots:
                seat = polar(third + angle, r, z), outward(third + angle)
                parts.collars.add(plug(*seat, 0.3, 0.07, 0.4, steps=10), DARK)


def add_column_fittings(parts: Parts) -> None:
    """A flared foot, one straight pipe and one stepped pipe for each column."""
    straight = ((5.2, -49), (5.2, -113))
    stepped = (
        (4.3, -49), (4.3, -58.2), (6, -60.6), (6, -72), (4.5, -75), (4.5, -85.4), (6.1, -88.8),
        (6.1, -113),
    )  # fmt: skip
    for column in SECTORS:
        t = radians(column)
        out, across = np.array([cos(t), sin(t), 0]), np.array([-sin(t), cos(t), 0])
        for side, path in ((1, straight), (-1, stepped)):
            line = [
                out * (COLUMN_RADIUS - side * 1.6) + across * side * offset + np.array([0, 0, z])
                for offset, z in path
            ]
            parts.pipes.add(tube(ease(line) if len(line) > 2 else line, 0.55))
        vertices, faces = revolve(COLUMN_FOOT, turn(36))
        x, y, _ = polar(column, COLUMN_RADIUS, 0)
        parts.feet.add(([(a + x, b + y, z) for a, b, z in vertices], faces))


def build() -> dict[str, Solid]:
    """Return every new object of the lower core by name."""
    solids = {name: Solid() for name in RINGS}
    for name, (section, steps) in RINGS.items():
        solids[name].add(revolve(section, turn(steps)))
    parts = Parts()
    add_hoops(parts)
    for column in SECTORS:
        middle = column + 30
        add_hull_seams(parts, middle)
        add_braces(parts, column, middle)
        add_louvre(parts, middle)
        add_hub_pads(parts, middle)
        add_channel(parts, column, middle)
        add_rim_plates(parts, middle)
        add_ribbed_wedges(parts, middle)
    add_mantle_foot(parts)
    add_neck_bolts(parts)
    add_windows(parts)
    add_column_fittings(parts)
    return solids | {
        "Column feet": parts.feet,
        "Saucer rim plates": parts.plates,
        "Lower core braces and rails": parts.bars,
        "Lower core pipework": parts.pipes,
        "Lower core seams": parts.seams,
        "Lower core window collars": parts.collars,
        "Lower core window lights": parts.lights,
        "Saucer slats and louvres": parts.slats,
    }
