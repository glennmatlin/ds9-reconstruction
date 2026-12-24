"""Continue the four aft bumper ribs around the Danube's lower chine."""

from __future__ import annotations

import bpy
import danube_mesh as glass
import danube_wing as wing
from danube_folds import Form, Point
from danube_roof import close_sections
from danube_sections import SKIN, mix
from danube_wing_casting import replace_mesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

NAME = "Danube 09 / Belly lower return ends"
STEPS = 20


def _seat(tree: BVHTree, x: float, u: float, rise: float) -> Point:
    # A vertical ray misses the transom, while a horizontal ray cannot see
    # around the chine. Keep y-z constant through each section.
    point, normal, _, _ = tree.ray_cast(Vector((x, u - 2, -2)), Vector((0, 1, 1)), 3)
    if point is None or normal is None or normal.y + normal.z > -0.5:
        raise ValueError(f"Missing lower chine at {x}, {u}")
    return x, point.y - rise, point.z - rise


def _end(tree: BVHTree, x: float, form: Form) -> None:
    # The transom ribs end at z=-0.561. Leave a joint between castings.
    point, _, _, _ = tree.ray_cast(Vector((x, -13, -0.579)), Vector((0, 1, 0)), 3)
    if point is None:
        raise ValueError(f"Missing lower return at {x}")
    rings = []
    for i in range(STEPS + 1):
        u = mix(point.y - point.z, -10.00, i / STEPS)
        top = 0.017 if i not in (0, STEPS) else 0.006
        profile = (
            (-0.038, -0.008),
            (-0.038, 0.4 * top),
            (-0.026, top),
            (0.026, top),
            (0.038, 0.4 * top),
            (0.038, -0.008),
        )
        rings.append([_seat(tree, x + dx, u, h) for dx, h in profile])
    first = len(form.styles)
    form.strip(rings, 0)
    for i in range(STEPS):
        form.styles[first + i * 6 + 2] = 1


def install(root: bpy.types.Object) -> dict[str, dict]:
    tree = wing._tree(glass._snapshot(bpy.data.objects[SKIN], root))
    form = Form()
    for sign in (-1, 1):
        for span in (0.790, 2.215):
            _end(tree, sign * span * 0.91, form)
    materials = tuple(bpy.data.materials[m] for m in ("Danube bow / Inset", "Danube 08 / Ivory"))
    obj = replace_mesh(root, NAME, form, materials)
    close_sections(obj.data, rolled=True)
    obj["Support"] = SKIN
    return {NAME: {"count": 4, "support": SKIN}}
