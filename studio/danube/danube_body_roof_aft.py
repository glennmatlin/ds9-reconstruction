"""Return grilles, warning covers and ribbed shoulders on the 05 stern."""

from __future__ import annotations

from math import cos, radians, sin

import bpy
import danube_wing as wing
from danube_body_roof_centre import diagonal
from danube_body_roof_forms import (
    BLUE,
    BRIGHT,
    BRONZE,
    COLD,
    DULL,
    EDGE,
    GASKET,
    GREY,
    HULL,
    INSET,
    NICKEL,
    PALE,
    PLATE,
    RED,
    STRAW,
    YELLOW,
    Group,
    Row,
    Surface,
    disk,
    hood,
)
from danube_roofline import AFT, AFT_PAD, RETURN, TAIL
from danube_sections import Point, mix, to_local
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TOP = hood(TAIL)
BREAKS = tuple(c.station for c in TAIL)


def brow() -> list[Group]:
    base = Group("Aft brow", AFT)
    louvres = Group("Aft intakes", base.name)
    slots = Group("Intake blades", louvres.name)
    base.pad(TOP, (-1.053, 1.053), (17.674, 18.038), (-0.012, 0.023), EDGE, 0.012)
    for x in (-0.759, -0.253, 0.253, 0.759):
        louvres.strip(
            TOP,
            [
                (17.708, x - 0.235, x + 0.235),
                (17.722, x - 0.233, x + 0.233),
                (17.992, x - 0.213, x + 0.213),
                (18.007, x - 0.210, x + 0.210),
            ],
            (0.015, 0.048),
            BLUE,
            0.012,
        )
        for i in range(4):
            s = 17.746 + 0.062 * i
            slots.pad(TOP, (x - 0.188, x + 0.188), (s, s + 0.031), (0.040, 0.062), COLD, 0.005)
    for sign in (-1, 1):
        base.pad(
            TOP,
            (sign * 0.930, sign * 1.092),
            (18.096, 18.918),
            (-0.009, 0.013),
            INSET,
            0.005,
            BREAKS,
        )
        louvres.pad(
            TOP, (sign * 0.977, sign * 1.048), (18.266, 18.878), (0.007, 0.024), EDGE, 0.005
        )
    base.pad(TOP, (-0.895, 0.895), (18.224, 18.789), (-0.006, 0.012), DULL, 0.006)
    for i in range(6):
        s = 18.253 + i * 0.086
        louvres.pad(TOP, (-0.865, 0.865), (s, s + 0.048), (0.007, 0.021), COLD, 0.005)
    base.pad(TOP, (-1.119, 1.119), (18.946, 19.174), (-0.008, 0.020), BLUE, 0.009, BREAKS)
    louvres.pad(TOP, (-1.073, 1.073), (18.966, 19.028), (0.011, 0.057), BRIGHT, 0.011, BREAKS)
    louvres.pad(TOP, (-0.738, 0.738), (19.092, 19.154), (0.010, 0.050), INSET, 0.008, BREAKS)
    for sign in (-1, 1):
        louvres.pad(
            TOP,
            (sign * 0.903, sign * 1.087),
            (19.067, 19.147),
            (0.012, 0.050),
            NICKEL,
            0.011,
            BREAKS,
        )
    return [base, louvres, slots]


def wrap(group: Group, face: Surface, rows: list[Row]) -> None:
    """Sweep the inboard edge vertically before rolling around the cowl."""

    def point(row: Row, i: int, depth: float) -> Point:
        s, a, b = row
        u = mix(a, b, i / 26)
        x, y, z = face(u, s, depth)
        # A diagonal extrusion at the falling inboard corner folds the
        # return back against its bottom. Ease into the bend over 120 mm.
        shift = depth * max(0.0, 1.0 - (u - a) / 0.120)
        return x - (shift if x > 0 else -shift), y, z

    loops = []
    for row in rows:
        s = row[0]
        crest = 0.022 - max(0, 0.008 - min(s - rows[0][0], rows[-1][0] - s))

        front = [point(row, i, crest - (0.008 if i in (0, 26) else 0)) for i in range(27)]
        back = [point(row, i, -0.012) for i in reversed(range(27))]
        loops.append(front + back)
    group.solid(loops, YELLOW)


def warning(tree: BVHTree) -> list[Group]:
    caps = Group("Safety covers", AFT)
    paint = Group("Safety marks", caps.name)
    for sign in (-1, 1):
        face = diagonal(tree, sign)
        rows = []
        for s in (19.216, 19.230, 19.295, 19.533, 19.652, 19.754, 19.814, 19.868, 19.887):
            left = 0.871 + max(0, 19.305 - s) + 0.429 * max(0, s - 19.684)
            right = -2.152 - 0.17 * max(0, 19.300 - s) - 0.763 * max(0, s - 19.739)
            rows.append((s, left - TOP(0, s, 0)[2], right))
        wrap(caps, face, rows)
        paint.pad(face, (-2.480, -2.260), (19.277, 19.326), (0.014, 0.030), GASKET)
        paint.pad(face, (-2.337, -2.281), (19.424, 19.578), (0.013, 0.032), GASKET, 0, (19.533,))
        paint.mark(face, disk(-2.462, 19.501, 0.033), (0.014, 0.033), GASKET)
        paint.mark(face, disk(-2.882, 19.447, 0.032), (0.014, 0.034), BRONZE)
        paint.pad(face, (-2.706, -2.520), (19.810, 19.852), (0.010, 0.033), GASKET)
    return [caps, paint]


def landing(tree: BVHTree) -> list[Group]:
    base = Group("Shoulder trays", AFT_PAD)
    equipment = Group("Tray vents", base.name)
    lamps = Group("Shoulder lights", equipment.name)
    for sign in (-1, 1):

        def face(x: float, s: float, h: float, side: int = sign) -> Point:
            p = wing._top(tree, side * x, 11.55 - s)
            return p.x, p.y, p.z + h

        base.strip(
            face,
            [
                (19.225, 1.633, 2.253),
                (19.254, 1.604, 2.296),
                (19.674, 1.604, 2.296),
                (19.825, 1.604, 2.296),
                (19.933, 1.665, 2.232),
                (19.949, 1.684, 2.221),
            ],
            (-0.010, 0.036),
            INSET,
            0.016,
        )
        equipment.pad(face, (1.647, 2.250), (19.291, 19.559), (0.028, 0.061), BLUE, 0.011)
        for i in range(5):
            x = 1.681 + 0.112 * i
            lamps.pad(
                face,
                (x, x + 0.069),
                (19.310, 19.538),
                (0.053, 0.088),
                NICKEL if i % 2 else STRAW,
                0.009,
            )
        equipment.pad(face, (1.654, 2.243), (19.592, 19.851), (0.028, 0.053), COLD, 0.009)
        lamps.mark(face, disk(2.097, 19.727, 0.083, 16), (0.047, 0.084), RED)
        lamps.pad(face, (1.701, 1.955), (19.620, 19.679), (0.048, 0.066), BRIGHT, 0.005)
        lamps.pad(face, (1.701, 1.901), (19.72, 19.777), (0.048, 0.068), PLATE, 0.006)
    return [base, equipment, lamps]


def horizontal_slat(tree: BVHTree, sign: int, z: float) -> list[list[Point]]:
    """Follow the raked stern and turn forward on the cheek at constant height."""
    path = [
        (0, 1.561, 0.0),
        (0, 1.583, 0.0),
        *((a, 2.38, 0.0) for a in range(0, 91, 5)),
        *((90, 2.38, k / 6) for k in range(1, 7)),
    ]
    sections = []
    for angle, x, along in path:
        t = radians(angle)
        axis = Vector((sign * sin(t), -cos(t), 0))
        bevel = 0.010 if along == 1.0 or x < 1.58 else 0.0
        ring = []
        for dz, d in (
            (0.0, 0.014 - bevel),
            (-0.009, 0.024 - bevel),
            (-0.122, 0.024 - bevel),
            (-0.131, 0.014 - bevel),
            (-0.131, -0.009),
            (-0.012, -0.009),
        ):
            # The bend travels aft by 0.31 m per course. Move the centre
            # with it or the triangles will run diagonally across the turn.
            station = 20.338 + (3.167 - z - dz) / 0.471 - 0.308
            start = Vector(to_local(sign * x, mix(station, 19.81, along), z + dz)) + 3 * axis
            p, n, _, _ = tree.ray_cast(start, -axis)
            if p is None or n is None or n.dot(axis) < 0.10:
                raise ValueError(f"Missing shoulder seat at {angle}, {sign}, {z}")
            q = p + axis * d * (1.0 + cos(t) ** 2)
            ring.append((q.x, q.y, q.z))
        sections.append(ring)
    return sections


def shoulders(tree: BVHTree) -> list[Group]:
    ribs = Group("Wrapped shoulder ribs", AFT_PAD)
    for sign in (-1, 1):
        for i in range(4):
            ribs.solid(horizontal_slat(tree, sign, 3.214 - 0.147 * i), GREY, HULL)
    return [ribs]


def sill(x: float, t: float, d: float) -> Point:
    """Use the actual rake and depth of the sloping return, measured in its own frame."""
    return to_local(x, 20.698 + t + 0.52 * d, 3.000 - 0.568 * t + d)


def bezels() -> list[Group]:
    gasket = Group("Return bezel", RETURN)
    seats = Group("Return insets", gasket.name)
    blades = Group("Slanted shutters", seats.name)
    gasket.pad(sill, (-1.154, 1.154), (-0.372, 0.372), (0.023, 0.048), STRAW, 0.009)
    for sign in (-1, 1):
        seats.strip(
            sill,
            [
                (-0.306, sign * 0.644, sign * 1.098),
                (-0.289, sign * 0.638, sign * 1.098),
                (0.279, sign * 0.421, sign * 1.098),
                (0.296, sign * 0.414, sign * 1.098),
            ],
            (0.042, 0.061),
            BRONZE,
            0.006,
        )
        for i in range(4):
            x = 0.662 + i * 0.104
            y = 0.478 + i * 0.155
            blades.strip(
                sill,
                [
                    (-0.244, sign * x, sign * (x + 0.046)),
                    (-0.236, sign * x, sign * (x + 0.046)),
                    (0.229, sign * y, sign * (y + 0.056)),
                    (0.243, sign * y, sign * (y + 0.056)),
                ],
                (0.054, 0.074),
                GASKET,
                0.005,
            )
            ridge = sign * (0.711 + i * 0.104)
            foot = sign * (0.539 + i * 0.155)
            blades.strip(
                sill,
                [
                    (-0.246, ridge, ridge + sign * 0.039),
                    (-0.233, ridge, ridge + sign * 0.039),
                    (0.233, foot, foot + sign * 0.051),
                    (0.246, foot, foot + sign * 0.051),
                ],
                (0.054, 0.092),
                PALE,
                0.010,
            )
    return [gasket, seats, blades]


def central_insert(bezel: Group) -> list[Group]:
    rim = Group("Return lens surround", bezel.name)
    pane = Group("Smoked return lens", rim.name)
    edge = Group("Lens edge", pane.name)
    rim.strip(
        sill,
        [
            (-0.193, -0.541, 0.541),
            (-0.174, -0.535, 0.535),
            (0.142, -0.375, 0.375),
            (0.162, -0.362, 0.362),
        ],
        (0.043, 0.065),
        GASKET,
        0.008,
    )
    pane.strip(
        sill,
        [
            (-0.150, -0.472, 0.472),
            (-0.138, -0.467, 0.467),
            (0.109, -0.341, 0.341),
            (0.123, -0.328, 0.328),
        ],
        (0.060, 0.079),
        BRONZE,
        0.008,
    )
    edge.strip(sill, [(-0.122, -0.425, 0.425), (0.055, -0.329, 0.329)], (0.074, 0.083), DULL)
    for i in range(-3, 4):
        x = i * 0.155
        rim.pad(sill, (x - 0.059, x + 0.059), (-0.303, -0.232), (0.043, 0.068), PALE, 0.009)
    for i in range(-2, 3):
        x = i * 0.143
        rim.pad(sill, (x - 0.061, x + 0.061), (0.207, 0.287), (0.042, 0.066), PALE, 0.009)
    return [rim, pane, edge]


def header() -> list[Group]:
    bar = Group("Return lip", RETURN)
    bar.pad(sill, (-1.157, 1.157), (0.487, 0.545), (0.072, 0.097), EDGE, 0.008)
    for x in (-0.9, -0.3, 0.3, 0.9):
        bar.pad(sill, (x - 0.267, x + 0.267), (-0.550, -0.480), (0.073, 0.106), BRIGHT, 0.008)
    return [bar]


def aft(root: bpy.types.Object) -> list[Group]:
    tree = wing._surface(root, (AFT_PAD,))
    vents = bezels()
    return (
        brow()
        + warning(wing._surface(root, (AFT,)))
        + landing(tree)
        + shoulders(tree)
        + vents
        + central_insert(vents[0])
        + header()
    )
