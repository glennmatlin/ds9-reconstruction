"""Trim on the rising roof cheeks, the two equipment wells and the hatch."""

from __future__ import annotations

import bpy
import danube_wing as wing
from danube_body_roof_forms import (
    BLUE,
    BRIGHT,
    BRONZE,
    COLD,
    DULL,
    EDGE,
    HULL,
    INSET,
    NICKEL,
    PLATE,
    STRAW,
    WHITE,
    Group,
    Surface,
    disk,
)
from danube_body_roof_hatch import hatch
from danube_roofline import CAP, SPAR, deck
from danube_sections import SECTIONS, SKIN, Point, mix, to_local
from mathutils import Vector
from mathutils.bvhtree import BVHTree

CROWN = "Danube hull / Retained hatch and equipment"
STATIONS = tuple(r.s for r in SECTIONS)


def diagonal(tree: BVHTree, sign: int) -> Surface:
    """Parameterise the outer bend by |x| - z, as in the 05 shoulder seats."""
    axis = Vector((sign, 0, 1))

    def surface(u: float, s: float, h: float) -> Point:
        start = Vector(to_local(sign * u / 2, s, -u / 2)) + 6 * axis
        p, n, _, _ = tree.ray_cast(start, -axis)
        if p is None or n is None or n.dot(axis) < 0.05:
            raise ValueError(f"No upper seat at {u}, {s}, {sign}")
        return p.x + sign * h, p.y, p.z + h

    return surface


def flank(tree: BVHTree, sign: int) -> Surface:
    project = diagonal(tree, sign)

    def point(t: float, s: float, h: float) -> Point:
        z, x, foot, bottom = deck(s)
        a = x + 0.098 - z + 0.080 * (z - bottom)
        b = foot - 0.026 - bottom - 0.177 * (z - bottom)
        return project(mix(a, b, t), s, h)

    return point


def seams(tree: BVHTree) -> list[Group]:
    breaks = Group("Cheek joints")
    screen = Group("Shoulder vents")
    comb = Group("Shoulder vanes", screen.name)
    for sign in (-1, 1):
        side = flank(tree, sign)
        for s in (
            5.47,
            6.21,
            6.80,
            7.28,
            8.695,
            8.936,
            9.19,
            9.825,
            10.092,
            11.592,
            12.317,
            13.841,
            14.207,
            15.342,
            15.859,
            16.626,
            17.593,
            18.463,
        ):
            start = 0.36 if 13.75 < s < 16.0 else 0.03
            stop = 0.56 if 11.4 < s < 12.0 else 0.97
            breaks.pad(side, (start, stop), (s, s + 0.016), (-0.004, 0.005), EDGE)
        for a, b in ((5.49, 6.199), (6.243, 6.782), (6.83, 7.26), (7.319, 8.661), (8.72, 8.916)):
            breaks.pad(side, (0.206, 0.242), (a, b), (-0.004, 0.005), EDGE, 0, STATIONS)
        breaks.pad(side, (0.58, 0.62), (8.723, 8.919), (-0.003, 0.006), EDGE)
        breaks.pad(side, (0.021, 0.187), (6.284, 6.73), (-0.004, 0.006), INSET, 0, STATIONS)
        screen.pad(side, (0.223, 0.879), (9.307, 9.715), (-0.009, 0.012), BRONZE, 0.006, STATIONS)
        for i in range(7):
            t = 0.279 + i * 0.09
            comb.pad(side, (t, t + 0.054), (9.328, 9.693), (0.007, 0.023), STRAW, 0.004)
    return [breaks, screen, comb]


def gallery(tree: BVHTree) -> list[Group]:
    base = Group("Side ledges")
    bars = Group("Trimmed ledges", base.name)
    fittings = Group("Ledge fasteners", bars.name)
    for sign in (-1, 1):
        side = flank(tree, sign)
        base.pad(side, (0.169, 0.72), (11.989, 12.296), (-0.008, 0.010), PLATE, 0.005, STATIONS)
        base.pad(side, (0.231, 0.827), (12.410, 13.774), (-0.01, 0.018), DULL, 0.008)
        bars.pad(side, (0.260, 0.790), (12.434, 13.748), (0.011, 0.034), INSET, 0.008)
        fittings.pad(side, (0.411, 0.617), (12.508, 13.223), (0.029, 0.067), BRIGHT, 0.011)
        fittings.pad(side, (0.289, 0.742), (13.254, 13.280), (0.029, 0.042), COLD)
        fittings.pad(side, (0.306, 0.722), (13.373, 13.401), (0.029, 0.044), COLD)
        fittings.mark(side, disk(0.515, 13.560, 0.082), (0.023, 0.054), BLUE)
        for s in (13.455, 13.667):
            fittings.mark(side, disk(0.511, s, 0.018, 8), (0.029, 0.048), WHITE)
        for a, b, shade in ((14.278, 15.263, PLATE), (16.687, 17.551, INSET)):
            base.pad(side, (0.458, 0.920), (a, b), (-0.008, 0.009), shade, 0.006)
        base.pad(side, (0.248, 0.278), (17.711, 18.424), (-0.005, 0.006), EDGE, 0, STATIONS)
    return [base, bars, fittings]


def cap_trim(caps: BVHTree) -> list[Group]:
    base = Group("Collar plaques", CAP)
    inset = Group("Collar medallions", base.name)
    for sign in (-1, 1):

        def face(x: float, s: float, h: float, side: int = sign) -> Point:
            p = wing._top(caps, side * x, 11.55 - s)
            return p.x, p.y, p.z + h

        base.strip(
            face,
            [
                (10.53, 2.406, 2.734),
                (10.68, 2.299, 2.727),
                (10.886, 2.299, 2.727),
                (11.025, 2.406, 2.734),
            ],
            (-0.012, 0.013),
            INSET,
            0.008,
        )
        inset.strip(
            face,
            [
                (10.626, 2.432, 2.649),
                (10.638, 2.425, 2.657),
                (10.903, 2.39, 2.69),
                (10.921, 2.396, 2.683),
            ],
            (0.007, 0.025),
            BRONZE,
            0.006,
        )
        inset.pad(face, (2.486, 2.609), (10.941, 10.973), (0.008, 0.028), BRONZE)
        base.pad(face, (1.908, 2.098), (10.335, 11.228), (-0.005, 0.006), EDGE)
    return [base, inset]


def hatch_cheeks() -> list[Group]:
    frame = Group("Hatch lockers", SPAR)
    doors = Group("Locker faces", frame.name)
    catches = Group("Locker catches", doors.name)
    for sign in (-1, 1):

        def wall(z: float, s: float, h: float, side: int = sign) -> Point:
            return to_local(side * (1.611 + h), s, z)

        frame.pad(wall, (3.437, 3.748), (14.061, 15.737), (-0.013, 0.046), EDGE, 0.013)
        doors.pad(wall, (3.460, 3.724), (14.105, 15.693), (0.035, 0.076), PLATE, 0.013)
        for s in (14.219, 15.579):
            catches.pad(wall, (3.486, 3.700), (s - 0.027, s + 0.027), (0.070, 0.086), NICKEL, 0.005)
        catches.pad(wall, (3.657, 3.698), (14.292, 15.515), (0.070, 0.089), HULL, 0.005)

        def ridge(x: float, s: float, h: float, side: int = sign) -> Point:
            return to_local(side * x, s, 3.868 + h)

        frame.pad(ridge, (1.277, 1.488), (14.018, 15.774), (-0.006, 0.013), INSET, 0.006)
        doors.pad(ridge, (1.306, 1.441), (14.068, 15.717), (0.008, 0.032), PLATE, 0.009)
        for s in (14.235, 15.55):
            catches.mark(ridge, disk(1.377, s, 0.039), (0.026, 0.040), COLD)
    return [frame, doors, catches]


def centre(root: bpy.types.Object) -> list[Group]:
    tree = wing._surface(root, (SKIN,))
    return (
        seams(tree)
        + gallery(tree)
        + cap_trim(wing._surface(root, (CAP,)))
        + hatch_cheeks()
        + hatch(CROWN)
    )
