"""Editable side castings on the Danube pressure shell, in metres aft of the nose."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from math import cos, pi, sin

import bpy
import danube_mesh as glass
import danube_roof as roof
import danube_wing as wing
from danube_folds import Form, Point
from danube_roof_seats import Seat
from danube_roofline import CANT
from danube_sections import SKIN, to_local
from danube_wing_casting import replace_mesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

PREFIX = "Danube 09 / Flank "
COATS = (
    "Danube 08 / Ivory",
    "Danube 08 / Pale edge",
    "Danube 08 / Return",
    "Danube 07 / Satin grille",
    "Danube 07 / Cold return",
    "Danube 07 / Cold rebate",
    "Danube 06 / Blued sill",
    "Danube 07 / Smoked slot",
    "Danube 08 / Grating",
    "Danube 08 / Ochre",
    "Danube 07 / Straw enamel",
    "Danube bow / Inset",
)
IVORY, LIP, INSET, NICKEL, GREY, SLATE, DARK, SLOT, COPPER, AMBER, SAND, FASCIA = range(len(COATS))
Chart = Callable[[float, float, float], Point]
Bounds = tuple[float, float, float, float]


@dataclass
class Casting:
    support: str
    form: Form = field(default_factory=Form)
    count: int = 0

    def loft(self, rings: list[list[Point]], style: int, face: int | None = None) -> None:
        self.form.strip(rings, style)
        if face is not None:
            self.form.styles[-1] = face
        self.count += 1


def _plate(
    part: Casting,
    chart: Chart,
    bounds: Bounds,
    base: float,
    face: float,
    style: int,
    bevel: float,
    *,
    corner: float = 0.0,
    well: int | None = None,
) -> None:
    """A chamfered pad, optionally folding back into a recessed field."""
    u0, u1, v0, v1 = bounds
    radius = max(corner, 1.5 * bevel)
    profile = [(base, 0.0), (face - bevel, 0.0), (face, bevel)]
    if well is not None:
        profile.extend(((face, 2.5 * bevel), (face - bevel, 3.5 * bevel)))
    rings = []
    for height, inset in profile:
        a, b, c, d = u0 + inset, u1 - inset, v0 + inset, v1 - inset
        r = max(radius - 0.55 * inset, 0.5 * bevel)
        if 2 * r >= min(b - a, d - c) or base >= face - bevel:
            raise ValueError("Reversed edge in a side casting")
        # The large aperture ends are rounded. The individual blades and
        # stamped corners have a single straight break.
        n = 4 if corner >= 0.04 else 1
        centers = ((b - r, c + r), (b - r, d - r), (a + r, d - r), (a + r, c + r))
        rim = []
        for i, (u, v) in enumerate(centers):
            for j in range(n + 1):
                angle = (i - 1 + j / n) * pi / 2
                rim.append((u + r * cos(angle), v + r * sin(angle)))
        rings.append([chart(u, v, height) for u, v in rim])
    part.loft(rings, style, well)


def _ledge(ledge: Casting, side: int) -> None:
    # The folded ledge of 03 remains the footing. Leave a channel outside
    # the first 7.90 m of the port side for the sliding hatch and trim.
    sections = (
        # station, outboard face, underside of the footing, top of the shelf
        (7.035, 2.745, -0.207, 0.512),
        (7.076, 2.799, -0.210, 0.572),
        (7.358, 2.869, -0.190, 0.590),
        (7.399, 2.903, -0.182, 0.590),
        (7.755, 3.386, -0.166, 0.590),
        (7.802, 3.416, -0.160, 0.590),
        (7.943, 3.416, -0.158, 0.590),
        (7.988, 3.416, -0.158, 0.590),
        (8.853, 3.416, -0.158, 0.590),
        (8.899, 3.395, -0.160, 0.590),
        (9.065, 3.066, -0.180, 0.590),
        (9.175, 2.818, -0.205, 0.534),
    )
    rings = []
    for s, outer, under, top in sections:
        inner = 2.550 + max(0, s - 7.95) * 0.083 - 0.009
        if side < 0 and s <= 7.943:
            inner = 2.649
        # The cream face terminates above the old flare. Set the supporting
        # fold back under its lip while retaining the lower seat.
        foot = outer - min(0.194, 0.68 * (outer - 2.649))
        contour = (
            (inner, top),
            (outer - 0.036, top),
            (outer - 0.011, top - 0.009),
            (outer, top - 0.033),
            (outer, 0.194),
            (outer - 0.014, 0.169),
            (outer - 0.034, 0.159),
            (foot + 0.013, 0.120),
            (foot, 0.089),
            (foot, under),
            (inner, under + 0.051),
        )
        rings.append([to_local(side * x, s, z) for x, z in contour])
    first = len(ledge.form.styles)
    ledge.loft(rings, IVORY)
    for i in range(first, len(ledge.form.styles) - 2, len(rings[0])):
        ledge.form.styles[i] = INSET
        ledge.form.styles[i + 5 : i + 9] = [LIP, NICKEL, GREY, SLATE]


def _sill(parts: dict[str, Casting], side: int) -> None:
    _ledge(parts["Steps"], side)

    def top(s: float, x: float, h: float) -> Point:
        return to_local(side * x, s, h)

    def outboard(s: float, z: float, x: float) -> Point:
        return to_local(side * x, s, z)

    def diagonal(s: float, z: float, offset: float) -> Point:
        x = 2.903 + (3.386 - 2.903) * (s - 7.399) / 0.356
        return outboard(s, z, x + offset)

    def nose(s: float, z: float, offset: float) -> Point:
        x = 2.799 + 0.070 * (s - 7.076) / 0.282
        return outboard(s, z, x + offset)

    _plate(
        parts["Treads"], top, (7.871, 8.802, 2.951, 3.336), 0.580, 0.619, GREY, 0.009, well=SLATE
    )
    for i in range(10):
        s = 7.923 + 0.086 * i
        _plate(parts["Tread bars"], top, (s, s + 0.049, 2.994, 3.294), 0.602, 0.640, INSET, 0.007)
    _plate(
        parts["Amber stops"],
        top,
        (8.911, 9.119, 2.682, 2.904),
        0.578,
        0.663,
        AMBER,
        0.023,
        corner=0.048,
    )
    _plate(
        parts["Stop bolts"],
        top,
        (8.963, 9.063, 2.743, 2.843),
        0.653,
        0.675,
        SLOT,
        0.007,
        corner=0.029,
    )
    _plate(
        parts["Step ports"],
        outboard,
        (7.844, 8.768, 0.225, 0.473),
        3.402,
        3.449,
        LIP,
        0.012,
        corner=0.093,
        well=SLOT,
    )
    for i in range(6):
        s = 7.953 + i * 0.135
        _plate(
            parts["Port fins"], outboard, (s, s + 0.031, 0.283, 0.415), 3.433, 3.451, COPPER, 0.005
        )
    _plate(
        parts["Step vents"],
        diagonal,
        (7.426, 7.728, 0.245, 0.499),
        -0.013,
        0.037,
        LIP,
        0.009,
        well=GREY,
    )
    _plate(
        parts["Step insets"],
        nose,
        (7.102, 7.342, 0.269, 0.483),
        -0.010,
        0.031,
        LIP,
        0.009,
        well=INSET,
    )
    for i in range(7):
        s = 7.471 + 0.032 * i
        _plate(
            parts["Vent bars"], diagonal, (s, s + 0.019, 0.292, 0.452), 0.023, 0.047, INSET, 0.004
        )


def _waist(parts: dict[str, Casting], side: int, seat: Seat) -> None:
    def neck(s: float, z: float, offset: float) -> Point:
        return to_local(side * (seat.waist(s, z) + offset), s, z)

    # The auction view shows a short comb under the forward return.
    for i in range(6):
        s = 6.867 + 0.078 * i
        _plate(
            parts["Chine ribs"], neck, (s, s + 0.047, -0.356, -0.278), -0.010, 0.053, GREY, 0.007
        )

    # The pale teeth and the blue-grey shoulder project
    # behind them. Leave the sloping return exposed between the two.
    ribs = parts["Neck ribs"]
    # The oblique source shows a narrow alternate dark seam between
    # broad tooth faces. The hidden terminal intervals are interpolated.
    for i in range(12):
        z = -0.153 + 0.229 * i
        _plate(
            ribs,
            neck,
            (9.316, 9.779, z, z + 0.206),
            -0.018,
            0.267,
            INSET,
            0.011,
            corner=0.017,
        )
        ribs.form.styles[-1] = IVORY

    def shoulder(s: float, z: float, rise: float) -> Point:
        return to_local(side * seat.waist(s, z), s - rise, z)

    for bottom, top, coat in ((0.062, 0.425, SLATE), (0.440, 2.284, GREY)):
        _plate(
            parts["Collar returns"],
            shoulder,
            (9.808, 9.866, bottom, top),
            -0.007,
            0.012,
            coat,
            0.003,
        )
    for s in (9.928, 11.124, 11.666):
        _plate(
            parts["Shoulder vents"],
            neck,
            (s, s + 0.444, 0.119, 0.416),
            -0.012,
            0.039,
            INSET,
            0.012,
            corner=0.059,
            well=SLATE,
        )
        for j in range(3):
            z = 0.179 + 0.069 * j
            _plate(
                parts["Shoulder blades"],
                neck,
                (s + 0.061, s + 0.383, z, z + 0.034),
                0.020,
                0.048,
                NICKEL,
                0.006,
            )

    def tongue(s: float, z: float, h: float) -> Point:
        return to_local(side * h, s, z)

    for z in (0.383, 0.877):
        _plate(
            parts["Collar sockets"],
            tongue,
            (10.557, 10.961, z, z + 0.198),
            2.927,
            2.97,
            GREY,
            0.010,
            well=DARK,
        )
        # The casting pinches between the two fasteners. Sweep its visible
        # waist along the socket so the lip stays continuous across the fold.
        cross_sections = []
        for station, span, rise in (
            (10.597, 0.062, 2.989),
            (10.606, 0.071, 2.998),
            (10.664, 0.069, 2.998),
            (10.745, 0.032, 2.988),
            (10.774, 0.032, 2.988),
            (10.855, 0.069, 2.998),
            (10.913, 0.071, 2.998),
            (10.922, 0.062, 2.989),
        ):
            cross_sections.append(
                [
                    tongue(station, z + 0.099 + dz, height)
                    for dz, height in (
                        (-span, 2.953),
                        (-span, rise - 0.008),
                        (-span + 0.008, rise),
                        (span - 0.008, rise),
                        (span, rise - 0.008),
                        (span, 2.953),
                    )
                ]
            )
        parts["Collar catches"].loft(cross_sections, COPPER)
        for s in (10.629, 10.836):
            _plate(
                parts["Catch pins"],
                tongue,
                (s, s + 0.052, z + 0.069, z + 0.129),
                2.992,
                3.009,
                SAND,
                0.004,
                corner=0.019,
            )


def _aft(parts: dict[str, Casting], side: int, seat: Seat) -> None:
    def wall(s: float, z: float, h: float) -> Point:
        return to_local(side * (seat.waist(s, z) + h), s, z)

    # The long field tapers forward beneath the wing. Its exposed lip ends
    # just before the small separate panel beside the first lounge window.
    def tapered(s: float, v: float, h: float) -> Point:
        z = v + (19.10 - s) * 0.335 * (1.826 - v)
        return wall(s, z, h)

    _plate(
        parts["Aft fairings"],
        tapered,
        (17.562, 19.127, 0.858, 1.825),
        -0.017,
        0.045,
        INSET,
        0.014,
        corner=0.046,
        well=LIP,
    )
    _plate(
        parts["Aft casings"],
        wall,
        (19.174, 19.961, 0.837, 1.839),
        -0.016,
        0.069,
        LIP,
        0.022,
        corner=0.077,
        well=INSET,
    )
    _plate(
        parts["Aft recesses"],
        wall,
        (19.384, 19.651, 1.026, 1.653),
        0.036,
        0.084,
        SAND,
        0.016,
        corner=0.042,
        well=SLATE,
    )
    _plate(parts["Aft tongues"], wall, (19.455, 19.575, 1.113, 1.589), 0.064, 0.112, NICKEL, 0.008)


def _bumper_section(
    tree: BVHTree, side: int, station: float, angle: float, bevel: float
) -> list[Point]:
    """Use a rotating section so the last plate follows the installed stern."""
    axis = Vector((side * cos(angle), -sin(angle), 0))
    pivot = Vector(to_local(side * 2.652, station, 0.0))

    def seat(z: float) -> float:
        origin = pivot + Vector((0, 0, z)) + axis
        point, normal, _, _ = tree.ray_cast(origin, -axis, 1)
        if point is None or normal is None or normal.dot(axis) < 0.4:
            raise ValueError(f"Missing bumper seat at {station}, {angle}, {z}")
        return (point - pivot).dot(axis)

    # Match the flat face and rolled lower edge of the existing stern
    # bumper. The pressure wall turns inward partway down the face.
    rim = seat(0.445) - bevel
    section = [
        (0.485, rim + 0.006),
        (0.483, rim + 0.010),
        (0.477, rim + 0.017),
        (0.465, rim + 0.021),
        (0.442, rim + 0.021),
        (0.022, rim + 0.021),
        (-0.011, rim + 0.014),
        (-0.039, rim - 0.001),
        (-0.062, rim - 0.028),
        (-0.071, rim - 0.045),
    ]
    rear = (-0.071, -0.04, 0.0, 0.03, 0.06, 0.09, 0.12, 0.15, 0.18, 0.21, 0.25, 0.38, 0.485)
    section.extend((z, seat(z) - 0.007) for z in rear)
    return [(pivot.x + r * axis.x, pivot.y + r * axis.y, z) for z, r in section]


def _bumper(parts: dict[str, Casting], side: int, tree: BVHTree) -> None:
    # The middle plate sits under the aft pane. The terminal joint lies
    # 15 mm outboard of the widest part of the separate transom casting.
    for label, start, end, spans, coat in (
        ("Bumper rails", 18.520, 21.292, 9, INSET),
        ("Bumper covers", 21.313, 21.968, 3, LIP),
        ("Bumper corners", 21.989, 22.420, 2, FASCIA),
    ):
        part = parts[label]
        path = [(start, 0.0), (start + 0.012, 0.0)]
        path.extend((start + (end - start) * i / spans, 0.0) for i in range(1, spans))
        if label == "Bumper corners":
            path.extend((end, pi * i / 40) for i in range(20))
            path.extend(((end, pi / 2 - 0.020), (end, pi / 2)))
        else:
            path.extend(((end - 0.012, 0.0), (end, 0.0)))
        rings = [
            _bumper_section(tree, side, s, angle, 0.007 if i in (0, len(path) - 1) else 0.0)
            for i, (s, angle) in enumerate(path)
        ]
        first = len(part.form.styles)
        part.loft(rings, coat)
        for i in range(first, len(part.form.styles) - 2, len(rings[0])):
            part.form.styles[i] = SLATE
            part.form.styles[i + 9] = GREY
        part.form.styles[-2:] = [SLATE, SLATE]


def install(root: bpy.types.Object) -> dict[str, dict]:
    supports = {
        "Steps": SKIN,
        "Treads": "Steps",
        "Tread bars": "Treads",
        "Amber stops": "Steps",
        "Stop bolts": "Amber stops",
        "Step ports": "Steps",
        "Port fins": "Step ports",
        "Step vents": "Steps",
        "Step insets": "Steps",
        "Vent bars": "Step vents",
        "Chine ribs": SKIN,
        "Neck ribs": SKIN,
        "Collar returns": SKIN,
        "Shoulder vents": SKIN,
        "Shoulder blades": "Shoulder vents",
        "Collar sockets": CANT,
        "Collar catches": "Collar sockets",
        "Catch pins": "Collar catches",
        "Aft fairings": SKIN,
        "Aft casings": SKIN,
        "Aft recesses": "Aft casings",
        "Aft tongues": "Aft recesses",
        "Bumper rails": SKIN,
        "Bumper covers": SKIN,
        "Bumper corners": SKIN,
    }
    parts = {
        label: Casting(host if host in (SKIN, CANT) else PREFIX + host)
        for label, host in supports.items()
    }
    seat = roof.bearing(root)
    tree = wing._tree(glass._snapshot(bpy.data.objects[SKIN], root))
    for side in (-1, 1):
        _sill(parts, side)
        _waist(parts, side, seat)
        _aft(parts, side, seat)
        _bumper(parts, side, tree)
    result = {}
    for label, part in parts.items():
        name = PREFIX + label
        form = part.form
        slots = sorted(set(form.styles))
        form.styles = [slots.index(i) for i in form.styles]
        finishes = tuple(bpy.data.materials[COATS[i]] for i in slots)
        obj = replace_mesh(root, name, form, finishes)
        if label.startswith("Bumper "):
            roof.close_sections(obj.data, rolled=True)
        obj["Support"] = part.support
        result[name] = {"count": part.count, "support": part.support}
    return result
