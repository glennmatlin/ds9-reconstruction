"""Two recessed dorsal instrument trays and the raised coaming on the 09 bow."""

from __future__ import annotations

from itertools import pairwise
from math import hypot

import bpy
import danube_mesh as glass
import danube_wing as wing
from danube_body_fairing import FRAMES, bearing, stations, well_floor
from danube_engine_shell import rounded
from danube_folds import Form
from danube_roof import close_sections
from danube_sections import SKIN, mix, to_local
from danube_wing_casting import replace_mesh
from mathutils import Vector

PREFIX = "Danube 09 / Bow "
PANS = PREFIX + "Instrument wells"
CELLS = PREFIX + "Divided housings"
IVORY, EDGE, TRIM, RIM, DEEP, COPPER, TAN, STEEL, GLASS, VELLUM = range(10)
COATS = (
    "Danube bow / Hull",
    "Danube bow / Window reveal",
    "Danube bow / Nickel",
    "Danube 07 / Cold return",
    "Danube 07 / Cold rebate",
    "Danube 08 / Copper",
    "Danube 07 / Straw enamel",
    "Danube 08 / Louvres",
)
Course = tuple[float, float, int]


def _tray(
    target: Form,
    cx: float,
    station: float,
    size: tuple[float, float, float],
    courses: tuple[Course, ...],
    steps: int = 3,
    back_trim: bool = False,
) -> None:
    # Follow the rebated deck from the fixed pane head to frame 4.46.
    # A profile turning back towards it cuts an honest well into the bezel.
    width, length, radius = size
    rings = []
    for inset, relief, _ in courses:
        # Scale the entire positive relief together so each key still seats
        # below the rim and overlaps its own tray floor.
        d = min(0.0, relief) + 0.68 * max(0.0, relief)
        local = rounded(width - 2 * inset, length - 2 * inset, max(0.003, radius - inset), steps)
        rings.append([to_local(cx + x, station + s, well_floor(s + station) + d) for x, s in local])
    start = len(target.styles)
    target.strip(rings, courses[0][2])
    target.styles[start:-2] = [m for _, _, m in courses[:-1] for _ in rings[0]]
    target.styles[-1] = courses[-1][2]
    if back_trim:
        # The two pale strips run across the aft edge of each well. The
        # long edge starts at the upper tangent of the first fillet.
        for k in (1, 2, 3):
            target.styles[start + k * len(rings[0]) + steps] = VELLUM


def _wells() -> list[tuple[str, Form, str, int]]:
    pans, cells, combs, rods, switches, bridge = (Form() for _ in range(6))
    for side in (-1, 1):
        c = side * 0.750
        _tray(
            pans,
            c,
            3.638,
            (1.099, 0.808, 0.040),
            (
                (0, -0.008, TRIM),
                (0, 0.043, RIM),
                (0.013, 0.058, STEEL),
                (0.045, 0.058, STEEL),
                (0.061, 0.044, DEEP),
                (0.068, 0.012, DEEP),
            ),
            back_trim=True,
        )
        # Each instrument lies below the top of the outside rail. Two little
        # broken horizontal bars catch glancing light through the dark field.
        for dx in (-0.260, 0.260):
            _tray(
                cells,
                c + dx,
                3.558,
                (0.371, 0.408, 0.025),
                (
                    (0, 0.008, STEEL),
                    (0, 0.032, TRIM),
                    (0.011, 0.042, EDGE),
                    (0.027, 0.042, DEEP),
                    (0.035, 0.026, GLASS),
                ),
            )
            for j in (-1, 1):
                _tray(
                    combs,
                    c + dx,
                    3.558 + j * 0.062,
                    (0.255, 0.015, 0.006),
                    ((0, 0.024, DEEP), (0.002, 0.030, DEEP)),
                    2,
                )
        _tray(
            rods,
            c,
            3.892,
            (0.923, 0.112, 0.022),
            ((0, 0.009, STEEL), (0, 0.025, COPPER), (0.009, 0.044, TAN), (0.023, 0.050, COPPER)),
        )
        for s, w, h in ((3.409, 0.048, 0.114), (3.555, 0.048, 0.139), (3.709, 0.096, 0.118)):
            _tray(
                switches,
                c,
                s,
                (w, h, w * 0.37),
                ((0, 0.010, TRIM), (0, 0.036, EDGE), (0.008, 0.046, IVORY)),
            )
    _tray(
        bridge,
        0,
        3.641,
        (0.377, 0.820, 0.019),
        ((0, -0.005, VELLUM), (0, 0.062, VELLUM), (0.013, 0.073, RIM)),
    )
    return [
        (PANS, pans, SKIN, 2),
        (CELLS, cells, PANS, 4),
        (PREFIX + "Cell bars", combs, CELLS, 8),
        (PREFIX + "Copper rails", rods, PANS, 2),
        (PREFIX + "Centre keys", switches, PANS, 6),
        (PREFIX + "Brow bridge", bridge, SKIN, 1),
    ]


def _coaming(root: bpy.types.Object) -> Form:
    # Fit each edge of the strip to the actual triangles in the turn. A straight
    # join across the compound cheek passes through the lining at s=1.42.
    form = Form()
    tree = wing._tree(glass._snapshot(bpy.data.objects[SKIN], root))
    for side in (-1, 1):
        rings = []
        for first, last in pairwise(FRAMES):
            ts = stations(first)
            for t in ts if last == FRAMES[-1] else ts[:-1]:
                s = mix(first.s, last.s, t)
                p, q = (bearing(first, last, i, t) for i in (2, 3))
                dx, dz = q[0] - p[0], q[2] - p[2]
                length = hypot(dx, dz)
                a, b = dx / length, dz / length
                x, z = mix(p[0], q[0], 0.84), mix(p[2], q[2], 0.84)
                normal = Vector((-side * b, 0, a))
                high = min(0.017, 0.003 + 0.14 * min(s - 0.88, 4.46 - s))
                ring = []
                for i, j in (
                    (-0.028, -0.003),
                    (-0.028, high * 0.6),
                    (-0.021, high),
                    (0.021, high),
                    (0.028, high * 0.6),
                    (0.028, -0.003),
                ):
                    site = Vector(to_local(side * (x + i * a), s, z + i * b))
                    point = tree.ray_cast(site + normal * 0.15, -normal, 0.30)[0]
                    if point is None:
                        raise ValueError(f"Missed cheek at {site}")
                    # The foot beds 3 mm into the measured cheek. The finished
                    # upper edge follows the continuous mould line.
                    ring.append(tuple((point if j < 0 else site) + j * normal))
                rings.append(ring)
        form.strip(rings, VELLUM)
    return form


def install(root: bpy.types.Object) -> dict:
    mats = [bpy.data.materials[k] for k in COATS]
    for label, rgb, roughness, metal in (
        ("Smoked cells", (0.060, 0.064, 0.108), 0.475, 0.171),
        ("Pale return", (0.570, 0.521, 0.413), 0.501, 0.106),
    ):
        material = wing._finish(PREFIX + label, rgb, roughness)
        material.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = metal
        mats.append(material)
    manifest = {}
    for name, form, support, n in [*_wells(), (PREFIX + "Recess edging", _coaming(root), SKIN, 2)]:
        used = sorted(set(form.styles))
        form.styles = [used.index(style) for style in form.styles]
        obj = replace_mesh(root, name, form, tuple(mats[i] for i in used))
        close_sections(obj.data, rolled=False)
        obj["Support"] = support
        manifest[name] = {"count": n, "support": support}
    return manifest
