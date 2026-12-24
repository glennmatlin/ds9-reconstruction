"""Seat each intact six-piece impulse assembly in the sloping wing shoulder.

Photo 4 locates the lip and lower band. The low view and rear elevation
constrain the underside. The depth and closure toward the bow are inferred.
"""

from __future__ import annotations

import bpy
import danube_wing_casting as casting
from danube_folds import Form

SEAT = "Danube 07 / Aft impulse housings"
IMPULSE = casting.IMPULSE
CASES = (IMPULSE + " outer case", IMPULSE + " outer case.001")
MOVING = frozenset(
    IMPULSE + " " + role + (f".{n:03d}" if n else "")
    for role, count in (
        ("outer case", 2),
        ("inset diffuser", 2),
        ("cavity lining", 2),
        ("baffle", 6),
    )
    for n in range(count)
)


def _cowl(form: Form, side: int) -> None:
    # Until the last return each loop travels aft. The recessed floor
    # intercepts the case wall while leaving the entire grille in the clear.
    def loop(
        distance: float,
        left: float,
        right: float,
        base: float,
        inside: float,
        outside: float,
        bevel: float,
    ):
        k = bevel
        slope = (outside - inside) / (right - left)
        return [
            (side * x, -distance, h)
            for x, h in (
                (left + k, base),
                (right - k, base),
                (right, base + k),
                (right, outside - k),
                (right - k, outside - k * slope),
                (left + k, inside + k * slope),
                (left, inside - k),
                (left, base + k),
            )
        ]

    # The final two contours loop back into the casting to make a real recess.
    rings = [
        loop(4.96, 3.61, 4.50, 1.014, 1.804, 1.22, 0.050),
        loop(5.16, 3.50, 4.63, 0.755, 1.91, 1.168, 0.083),
        loop(5.97, 3.418, 4.774, 0.441, 1.962, 1.072, 0.090),
        loop(6.162, 3.418, 4.774, 0.420, 1.962, 1.072, 0.090),
        loop(6.27, 3.454, 4.748, 0.420, 1.934, 1.058, 0.080),
        loop(6.432, 3.466, 4.724, 0.424, 1.780, 1.057, 0.093),
        loop(6.508, 3.485, 4.702, 0.439, 1.688, 1.049, 0.088),
        loop(6.543, 3.514, 4.674, 0.463, 1.655, 1.034, 0.080),
        loop(6.543, 3.657, 4.574, 0.516, 1.028, 1.007, 0.055),
        loop(6.519, 3.679, 4.552, 0.533, 1.005, 0.993, 0.049),
        loop(6.365, 3.680, 4.551, 0.546, 0.978, 0.978, 0.039),
        loop(6.321, 3.699, 4.532, 0.558, 0.959, 0.959, 0.034),
    ]
    start = len(form.faces)
    form.strip(rings, 0)
    for j, coat in enumerate((0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 2)):
        form.styles[start + 8 * j : start + 8 * (j + 1)] = [coat] * 8
    form.styles[-1] = 3
    # Make the diagonals on the progressively changing shoulders explicit.
    end = len(form.faces) - 2
    for i in range(start, end):
        a, b, c, d = form.faces[i]
        form.faces[i] = (a, b, c)
        form.faces.append((a, c, d))
        form.styles.append(form.styles[i])


def install(root: bpy.types.Object) -> dict[str, dict]:
    lamps = {obj.name: obj for obj in root.children_recursive if obj.name.startswith(IMPULSE)}
    if lamps.keys() != MOVING:
        raise ValueError("Expected the intact 06 impulse assemblies")
    body = Form()
    for side in (-1, 1):
        _cowl(body, side)
    finishes = tuple(
        bpy.data.materials[name]
        for name in (
            "Danube 07 / Shell enamel",
            "Danube 06 / Folded ivory",
            "Danube 07 / Cold rebate",
            "Danube 06 / Lowered insert",
        )
    )
    obj = casting.replace_mesh(root, SEAT, body, finishes)
    obj["Support"] = "Underside of the swept wing"
    return {SEAT: {"count": 2, "support": "@skin", "other_contacts": list(CASES)}}
