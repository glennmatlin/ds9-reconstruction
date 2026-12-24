"""Aft window trim, tapered louvres and returning bumper on the 09 Danube.

All dimensions are local metres. The 03 window seats stay fixed. The centre
shroud now sets the 23.10 m length, with the lower wall recessed behind it.
"""

from __future__ import annotations

from collections.abc import Callable

import bpy
import danube_mesh as glass
import danube_wing as wing
from courier_finish import local_transform
from danube_engine_shell import hollow, rounded
from danube_folds import Form, Point
from danube_loft import Opening, stern
from danube_roof import close_sections
from danube_sections import HALF_LENGTH, PITCH, RAKE, SKIN, WALL, limit, mix
from danube_wing_casting import replace_mesh
from mathutils import Vector

Seat = Callable[[float, float], float]
PREFIX = "Danube 09 / Stern "
BANK = PREFIX + "Louvre wells"
BROW = PREFIX + "Brow and seam"
SHROUD = PREFIX + "Centre shroud"
BELT = PREFIX + "Bumper"
MARKS = PREFIX + "Yellow plates"
BLADES = 22
SETBACK = 0.070
BUMPER_Y = -HALF_LENGTH + SETBACK
HULL, PALE, INSET, SHADE, BLACK, SAND, SLAT, TAN, SOCKET, COPPER, RED, YELLOW, ROLL = range(13)
COATS = (
    "Danube bow / Hull",
    "Danube 08 / Ivory",
    "Danube bow / Inset",
    "Danube 07 / Cold rebate",
    "Danube bow / Gasket",
    "Danube 06 / Sand return",
    "Danube 07 / Straw enamel",
    "Danube 08 / Louvres",
    "Danube 08 / Bronze",
    "Danube 08 / Grating",
)


def recess(y: float, z: float) -> float:
    """Forward displacement of a hull vertex, zero at glass and keel anchors."""
    return SETBACK * limit((-y - 11.0) / 0.45) * limit((z + 0.48) / 0.5) * limit((0.78 - z) / 0.18)


def _bearing(root: bpy.types.Object) -> Seat:
    obj = bpy.data.objects[SKIN]
    matrix = local_transform(obj, root)
    inverse = matrix.inverted()
    folds = 0
    fascia = set()
    for v in obj.data.vertices:
        p = matrix @ v.co
        shift = recess(p.y, p.z)
        if shift:
            # Both skins of the four mullions meet the recessed wall higher
            # up the rake. Keep the glass seats and the outer chines fixed.
            if abs(p.z - 0.60) < 1e-5 and abs(p.x) < 2 * PITCH:
                p.z += shift / RAKE
                folds += 1
            p.y += shift
            v.co = inverse @ p
            if abs(p.y - BUMPER_Y) < 1e-5:
                fascia.add(v.index)
    if folds != 8:
        raise ValueError(f"Expected eight stern fold points, found {folds}")
    # The grey underside stops below the bumper. Continue the window sill
    # enamel down the vertical face, leaving the inner shell and keel alone.
    lower = obj.data.materials.find("Danube bow / Lower hull")
    enamel = obj.data.materials.find(COATS[HULL])
    for face in obj.data.polygons:
        if face.material_index == lower and fascia.issuperset(face.vertices):
            face.material_index = enamel
    obj.data.update()
    tree = wing._tree(glass._snapshot(obj, root))

    def y_at(x: float, z: float) -> float:
        point, normal, _, _ = tree.ray_cast(Vector((x, -13, z)), Vector((0, 1, 0)), 3)
        if point is None or normal.y > -0.1:
            raise ValueError(f"No aft facing seat at {x}, {z}")
        return point.y

    return y_at


def _rolled(
    form: Form,
    center: tuple[float, float],
    size: tuple[float, float, float],
    courses: tuple[tuple[float, float, int], ...],
    seat: Seat,
    steps: int = 5,
) -> None:
    """Follow successively inset outlines. Each course specifies setback, relief and finish."""
    cx, cz = center
    w, h, r = size
    rings = []
    start = len(form.styles)
    for margin, rise, _ in courses:
        loop = rounded(w - 2 * margin, h - 2 * margin, r - margin, steps)
        rings.append([(cx + x, seat(cx + x, cz + z) - rise, cz + z) for x, z in loop])
    form.strip(rings, courses[0][2])
    form.styles[start:-2] = [finish for _, _, finish in courses[:-1] for _ in rings[0]]
    form.styles[-1] = courses[-1][2]


def _frames(seat: Seat) -> Form:
    result = Form()
    for i in range(-2, 3):
        x = i * PITCH
        window = Opening(stern, x - 0.308, x + 0.308, 0.816, 1.892, 0.065, WALL)
        # The hull reveal already expands the 0.616 m pane by 18 mm on each side.
        profile = (
            (0.022, -0.006),
            (0.022, 0.004),
            (0.027, 0.010),
            (0.038, 0.010),
            (0.044, 0.005),
            (0.044, -0.006),
        )
        rings = [
            [(u, seat(u, z) - rise, z) for u, _, z in window.contour(d, 0)] for d, rise in profile
        ]
        hollow(result, rings, HULL)
    return result


def _brow(seat: Seat) -> Form:
    result = Form()
    _rolled(
        result,
        (0, 2.126),
        (3.562, 0.238, 0.067),
        (
            (0, -0.007, PALE),
            (0, 0.015, HULL),
            (0.009, 0.026, HULL),
            (0.019, 0.026, SHADE),
            (0.036, 0.004, INSET),
            (0.041, 0.004, PALE),
        ),
        seat,
    )
    # Leave the dark return beneath the top lip. The lower sill is exposed.
    for i, face in enumerate(result.faces):
        if result.styles[i] == SHADE and any(result.points[k][2] < 2.126 for k in face):
            result.styles[i] = HULL
    _rolled(
        result,
        (0, 2.277),
        (4.364, 0.025, 0.010),
        ((0, -0.004, INSET), (0, 0.007, INSET), (0.005, 0.012, PALE)),
        seat,
        3,
    )
    return result


def _edges(z: float) -> tuple[float, float]:
    t = limit((z - 0.778) / 1.46)
    return 1.847 - 0.025 * t + 0.022 * t * t, 2.551 - 0.254 * t - 0.074 * t * t


def _well(form: Form, side: int, seat: Seat) -> None:
    """Two rolled shoulders flank one continuous bed, all on the raked pressure skin."""
    rings = []
    end = (
        (0, 0.058, 0.010),
        (0.010, 0.027, 0.027),
        (0.027, 0.010, 0.036),
        (0.058, 0, 0.036),
    )
    rows = [(0.778 + d, m, h) for d, m, h in end]
    rows += [(0.89 + 0.08 * i, 0, 0.036) for i in range(16)]
    rows += [(2.238 - d, m, h) for d, m, h in reversed(end)]
    for z, margin, h in rows:
        a, b = _edges(z)
        a += margin
        b -= margin
        edge = (
            (0, -0.009),
            (0, h * 0.55),
            (0.007, h * 0.86),
            (0.019, h),
            (0.033, h),
            (0.044, h * 0.8),
            (0.051, 0.019),
            (0.057, 0.014),
        )
        # The wall twists between the glass and outer chine. Follow that fold
        # across the span of both the mounting bed and every individual blade.
        bed = [(mix(a + 0.057, b - 0.057, t), 0.014) for t in (0.25, 0.50, 0.75)]
        lip = [(a + dx, d) for dx, d in edge] + bed + [(b - dx, d) for dx, d in reversed(edge)]
        rings.append([(side * x, seat(side * x, z) - d, z) for x, d in lip])
    start = len(form.styles)
    form.strip(rings, HULL)
    for i in range(len(rings) - 1):
        j = start + i * len(rings[0])
        form.styles[j + 5 : j + 13] = [INSET, *([SAND] * 6), INSET]


def _blade(form: Form, side: int, z: float, seat: Seat) -> None:
    # Every slat has its own foot on the well and a swept, chamfered leading edge.
    a, b = _edges(z)
    rings = []
    xs = [
        a + 0.067,
        a + 0.073,
        *[mix(a + 0.057, b - 0.057, t) for t in (0.25, 0.50, 0.75)],
        b - 0.077,
        b - 0.071,
    ]
    for x in xs:
        drop = 0.005 if x in (xs[0], xs[-1]) else 0.0
        edge = (
            (-0.027, 0.008),
            (-0.027, 0.020 - drop),
            (-0.021, 0.029 - drop),
            (-0.014, 0.032 - drop),
            (0.020, 0.027 - drop),
            (0.027, 0.019 - drop),
            (0.027, 0.008),
        )
        rings.append([(side * x, seat(side * x, z + dz) - d, z + dz) for dz, d in edge])
    form.strip(rings, SLAT, TAN)


def _louvres(seat: Seat) -> tuple[Form, Form]:
    wells, blades = Form(), Form()
    for side in (-1, 1):
        _well(wells, side, seat)
        for i in range(BLADES):
            _blade(blades, side, mix(0.872, 2.144, i / (BLADES - 1)), seat)
    return wells, blades


def _bumper_course(seat: Seat, left: float, right: float, z: float, relief: float) -> list[Point]:
    """Keep the front face plumb while the backing turns in under the chine."""
    front = BUMPER_Y - relief
    edge = ((0, 0.010), (0.004, 0.005), (0.012, 0.002), (0.024, 0.0))
    rim = [(left + dx, front + dy, z) for dx, dy in edge] + [
        (right - dx, front + dy, z) for dx, dy in reversed(edge)
    ]
    back = [mix(right, left, i / 12) for i in range(13)]
    return rim + [(x, seat(x, z) + 0.007, z) for x in back]


def _shroud(seat: Seat) -> Form:
    """Roll the pale face into the transom under the middle three panes."""
    result = Form()
    rings = []
    # Centre height from the two aft views. The outer wall stays plumb
    # behind the lamps but turns away rapidly under the lower return.
    rows = (
        (-0.241, 0.558, -0.144),
        (-0.238, 0.596, -0.089),
        (-0.228, 0.626, -0.043),
        (-0.214, 0.651, -0.011),
        (-0.195, 0.665, 0.015),
        (-0.171, 0.676, 0.035),
        (-0.139, 0.682, 0.052),
        (-0.100, 0.684, 0.063),
        (-0.052, 0.684, 0.068),
        (0.000, 0.684, SETBACK),
        # Sample both slopes of the chine. Bridging the lower and upper
        # seats directly would put the backing through the cabin lining.
        (0.125, 0.684, SETBACK),
        (0.187, 0.684, SETBACK),
        (0.538, 0.684, SETBACK),
        (0.603, 0.684, 0.069),
        (0.636, 0.682, 0.065),
        (0.662, 0.678, 0.058),
        (0.682, 0.670, 0.047),
        (0.695, 0.658, 0.033),
        (0.704, 0.641, 0.020),
        (0.717, 0.614, 0.012),
    )
    edge = (
        (0, 1),
        (0, 0.83),
        (0.002, 0.64),
        (0.006, 0.47),
        (0.013, 0.31),
        (0.024, 0.18),
        (0.039, 0.08),
        (0.057, 0.02),
        (0.078, 0),
    )
    for z, width, rise in rows:
        front = BUMPER_Y - rise
        # The available depth falls to 12 mm at the lip. Narrow the roll
        # there so that it stays wholly outside the window mounting plane.
        depth = min(0.048, 0.78 * min(seat(x, z) - front for x in (-width, width)))
        rim = [(-width + dx, front + dy * depth, z) for dx, dy in edge]
        rim += [(-x, y, z) for x, y, z in reversed(rim)]
        back = [mix(width, -width, i / 12) for i in range(13)]
        rings.append(rim + [(x, seat(x, z) + 0.004, z) for x in back])
    result.strip(rings, HULL)
    front_faces = 2 * len(edge) - 1
    for i, (z, _, _) in enumerate(rows[:-1]):
        start = i * len(rings[0])
        finish = SHADE if z >= 0.704 else ROLL
        result.styles[start : start + front_faces] = [finish] * front_faces
        if -0.171 <= z < 0.636:
            result.styles[start + len(edge) - 1] = HULL
    result.styles[-1] = SHADE
    return result


def _bumper(seat: Seat) -> Form:
    body = Form()
    for side in (-1, 1):
        rings = []
        for z, width, rise in (
            (-0.076, 2.538, -0.055),
            (-0.062, 2.574, -0.028),
            (-0.039, 2.591, -0.001),
            (-0.011, 2.602, 0.014),
            (0.022, 2.611, 0.021),
            (0.082, 2.621, 0.021),
            (0.129, 2.625, 0.021),
            (0.158, 2.628, 0.021),
            (0.185, 2.629, 0.021),
            (0.442, 2.637, 0.021),
            (0.465, 2.631, 0.021),
            (0.477, 2.621, 0.017),
            (0.483, 2.610, 0.010),
            (0.485, 2.586, 0.006),
        ):
            a, b = sorted((side * 0.702, side * width))
            rings.append(_bumper_course(seat, a, b, z, rise))
        start = len(body.styles)
        body.strip(rings, INSET)
        n = len(rings[0])
        body.styles[start + (len(rings) - 4) * n : -2] = [PALE] * n + [SHADE] * (2 * n)
        body.styles[-1] = SHADE
    return body


def _equipment() -> tuple[Form, Form, Form]:
    lamps, plates, glyphs = Form(), Form(), Form()

    def seat(_x: float, _z: float) -> float:
        return BUMPER_Y

    for side in (-1, 1):
        _rolled(
            lamps,
            (side * 1.579, 0.160),
            (1.122, 0.331, 0.163),
            (
                (0, 0.011, INSET),
                (0, 0.024, PALE),
                (0.008, 0.033, HULL),
                (0.017, 0.033, PALE),
                (0.026, 0.025, SOCKET),
                (0.031, 0.025, SOCKET),
                (0.035, 0.037, COPPER),
                (0.046, 0.048, RED),
                (0.063, 0.058, RED),
                (0.086, 0.065, RED),
                (0.114, 0.068, RED),
                (0.146, 0.069, RED),
            ),
            seat,
            8,
        )
        _rolled(
            plates,
            (side * 2.363, 0.145),
            (0.408, 0.236, 0.039),
            ((0, 0.015, INSET), (0, 0.028, TAN), (0.010, 0.035, YELLOW)),
            seat,
        )
        for x, z, w, h in ((2.307, 0.105, 0.169, 0.039), (2.486, 0.174, 0.046, 0.049)):
            _rolled(
                glyphs,
                (side * x, z),
                (w, h, 0.012),
                ((0, 0.031, BLACK), (0, 0.038, BLACK), (0.003, 0.041, BLACK)),
                seat,
                3,
            )
    return lamps, plates, glyphs


def _returns(seat: Seat) -> Form:
    form = Form()
    for sign in (-1, 1):
        for span in (0.790, 2.215):
            rings = []
            for i in range(19):
                t = i / 18
                z = mix(-0.095, -0.561, t)
                x = span * (1 - 0.09 * t)
                top = 0.023 if i not in (0, 18) else 0.008
                profile = (
                    (-0.038, -0.008),
                    (-0.038, top * 0.4),
                    (-0.026, top),
                    (0.026, top),
                    (0.038, top * 0.4),
                    (0.038, -0.008),
                )
                rings.append(
                    [(sign * (x + dx), seat(sign * (x + dx), z) - d, z) for dx, d in profile]
                )
            start = len(form.styles)
            form.strip(rings, INSET)
            for i in range(len(rings) - 1):
                form.styles[start + i * 6 + 2] = PALE
    return form


def _finishes() -> list[bpy.types.Material]:
    finishes = [bpy.data.materials[name] for name in COATS]
    for label, rgb, rough in (
        ("Wine glass", (0.098, 0.020, 0.010), 0.213),
        ("Signal yellow", (0.946, 0.565, 0.041), 0.391),
        ("Pale return", (0.795, 0.755, 0.673), 0.410),
    ):
        mat = wing._finish(PREFIX + label, rgb, rough)
        mat.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.10
        finishes.append(mat)
    return finishes


def install(root: bpy.types.Object) -> dict[str, dict]:
    seat = _bearing(root)
    wells, blades = _louvres(seat)
    lamps, plates, glyphs = _equipment()
    finishes = _finishes()
    manifest = {}
    for name, body, support, count in (
        (PREFIX + "Window reveals", _frames(seat), SKIN, 5),
        (BROW, _brow(seat), SKIN, 2),
        (BANK, wells, SKIN, 2),
        (PREFIX + "Louvres", blades, BANK, 2 * BLADES),
        (SHROUD, _shroud(seat), SKIN, 1),
        (BELT, _bumper(seat), SKIN, 2),
        (PREFIX + "Rear lenses", lamps, BELT, 2),
        (MARKS, plates, BELT, 2),
        (PREFIX + "Plate marks", glyphs, MARKS, 4),
        (PREFIX + "Lower returns", _returns(seat), SKIN, 4),
    ):
        slots = sorted(set(body.styles))
        body.styles = [slots.index(i) for i in body.styles]
        obj = replace_mesh(root, name, body, tuple(finishes[i] for i in slots))
        close_sections(obj.data, rolled=name not in (BROW, BELT))
        obj["Support"] = support
        manifest[name] = {"support": support, "count": count}
    return manifest
