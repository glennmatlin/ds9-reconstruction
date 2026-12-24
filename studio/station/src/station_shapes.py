"""Independent casting shapes in the coordinate frames of the public station."""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from struct import pack, unpack

import exterior113_pylon_parts as grille
import exterior113_pylon_weave as weave
import exterior114_lid_profile as lid
import exterior115_crossover_profile as crossover
import exterior115_guide_profile as guide
import exterior115_hood_profile as hood
import exterior115_stack_profile as stack

GATE_METALS = ("Oxidized metal", "Titanium", "Pale alloy", "Recess")
STACK_METALS = (
    "Tray equipment · worn brass",
    "Tray equipment · dulled buff alloy",
    "Tray equipment · folded ventral shoulder",
)
Point = tuple[float, float, float]
Face = tuple[int, ...]


@dataclass
class Shape:
    name: str
    vertices: list[Point] = field(default_factory=list)
    faces: list[Face] = field(default_factory=list)
    slots: list[int] = field(default_factory=list)
    screen_uv: list[tuple[float, float]] = field(default_factory=list)
    materials: tuple[str, ...] = ()

    def add(self, points: list[Point], faces: list[Face], slots: list[int]) -> None:
        start = len(self.vertices)
        self.vertices.extend(points)
        self.faces.extend(tuple(start + index for index in face) for face in faces)
        self.slots.extend(slots)


def grilles() -> Shape:
    result = Shape("Pylon / service grilles", materials=grille.METALS)
    for side, half in grille.SITES:
        for part in grille.layout():
            faces = [face[::-1] if side * half > 0 else face for face in part.faces]
            points = [grille.position(side, half, *point) for point in part.points]
            result.add(points, faces, part.slots)
            result.screen_uv.extend(
                (part.points[i][0] / weave.REPEAT, part.points[i][1] / weave.REPEAT)
                for face in faces
                for i in face
            )
    return result


def stacks() -> Shape:
    result = Shape("Docking trays · seven-fold ventral stacks", materials=STACK_METALS)
    for section in stack.SECTIONS:
        part = stack.stack(section)
        result.add(part.points, list(part.faces), part.slots)
    return result


def pressings() -> list[Shape]:
    result = []
    for kind, name in ((-1, "Lower"), (1, "Upper"), (2, "Berth")):
        pressing = Shape(f"Grille hood / {name} pressing", materials=GATE_METALS)
        side = -1 if kind == -1 else 1
        for part in (hood.cover(kind), *(hood.stud(x) for x in hood.STUDS)):
            points = [(x, d, h * side) for x, d, h in part.points]
            faces = [(a, c, b) if side == -1 else (a, b, c) for a, b, c in part.faces]
            pressing.add(points, faces, part.materials)
        result.append(pressing)
    return result


def guides() -> list[Shape]:
    return [
        Shape(
            f"Jaw guide {bearing:03d} / {side_name} / {role}",
            part.xyz,
            list(part.faces),
            part.slots,
            materials=GATE_METALS,
        )
        for bearing in (0, 120, 240)
        for side, side_name in ((-1, "Left"), (1, "Right"))
        for role, part in guide.cluster(bearing, side).items()
    ]


def crossings() -> list[Shape]:
    result = []
    for axis in (1, 2, 3):
        for part in crossover.parts():
            tags = list(dict.fromkeys(part.tags))
            result.append(
                Shape(
                    f"Ventral crossing {axis} / {part.name}",
                    part.xyz,
                    list(part.faces),
                    [tags.index(tag) for tag in part.tags],
                    materials=tuple(tags),
                )
            )
    return result


def covers() -> list[Shape]:
    part = lid.casting()
    result = []
    for bearing in (0, 120, 240):
        angle = math.radians(bearing)
        c, s = math.cos(angle), math.sin(angle)
        for side in (-1, 1):
            for level, u, h in lid.CENTRES:
                points = []
                for dx, dy, lift in part.points:
                    tangent = u + dx
                    radius = 675.68 + 1.22 * (tangent - 51) + lift
                    x = math.sqrt(radius * radius - tangent * tangent)
                    # The mounting transform first rounds its local vector to Blender floats.
                    x, y, z = unpack("3f", pack("3f", x, h + dy, side * tangent))
                    points.append((x * c - z * s, -x * s - z * c, y))
                name = f"Shoulder {bearing:03d} / {'Left' if side == 1 else 'Right'} / {level} fluted cover"
                faces = [(c, b, a) if side == 1 else (a, b, c) for a, b, c in part.triangles]
                result.append(Shape(name, points, faces, part.slots, materials=GATE_METALS))
    return result


COMPONENTS = {
    "service-grilles": lambda: [grilles()],
    "ventral-stacks": lambda: [stacks()],
    "grille-hoods": pressings,
    "jaw-guides": guides,
    "ventral-crossings": crossings,
    "fairing-covers": covers,
}
