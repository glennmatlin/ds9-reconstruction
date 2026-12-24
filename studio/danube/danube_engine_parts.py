"""Rebuild the Danube nacelle assemblies using the editable model’s materials."""

from __future__ import annotations

from math import radians

import bpy
import danube_engine_optics as optics
import danube_engine_shell as shell
import danube_engine_underside as underside
import danube_wing as wing
import danube_wing_casting as casting
from danube_folds import Form
from mathutils import Vector

PREFIX = "Danube 08 / "
PANEL = PREFIX + "Tail panels"
BELT = PREFIX + "Collars"
HOOP = PREFIX + "Hoops"
BED = PREFIX + "Rail beds"
FINS = PREFIX + "Copper fins"
BANKS = PREFIX + "Lower banks"
SLATS = PREFIX + "Window ribs"
STUDS = PREFIX + "Tail dimples"
PIN = "Courier • "
POWER = {"Ruby": "Runabout collector glow", "Rail glass": "Runabout   /   blue nacelle lens"}
PAINT = (
    ("Ruby", (0.404, 0.009, 0.012), 0.336, 0.0),
    ("Rail glass", (0.089, 0.014, 0.010), 0.329, 0.0),
    ("Ivory", (0.541, 0.505, 0.425), 0.406, 0.0),
    ("Ochre", (0.692, 0.350, 0.056), 0.346, 0.309),
    ("Bronze", (0.078, 0.022, 0.010), 0.524, 0.410),
    ("Rebate", (0.048, 0.022, 0.012), 0.503, 0.125),
    ("Copper", (0.498, 0.159, 0.061), 0.363, 0.478),
    ("Grating", (0.182, 0.067, 0.032), 0.482, 0.387),
    ("Louvres", (0.316, 0.291, 0.237), 0.502, 0.085),
    ("Return", (0.429, 0.408, 0.362), 0.437, 0.0),
    ("Pale edge", (0.502, 0.478, 0.405), 0.428, 0.0),
)
NAV = {
    side: (f"{PIN}{label} navigation bezel", f"{PIN}{label} navigation lens")
    for side, label in ((-1, "port"), (1, "starboard"))
}


def materials() -> dict:
    result = {}
    for name, colour, roughness, metal in PAINT:
        key = PREFIX + name
        if key in bpy.data.materials:
            result[name] = bpy.data.materials[key]
            continue
        if name in POWER:
            mat = bpy.data.materials[POWER[name]].copy()
            mat.name = key
        else:
            mat = bpy.data.materials.new(key)
            mat.use_nodes = True
        mat.diffuse_color = (*colour, 1.0)
        shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        for target, value in (
            ("Base Color", (*colour, 1.0)),
            ("Roughness", roughness),
            ("Metallic", metal),
        ):
            port = shader.inputs[target]
            if port.is_linked:
                raise ValueError(f"Unexpected live driver on {name} {target}")
            port.default_value = value
        result[name] = mat
    return result


def unwrap(obj: bpy.types.Object, wrap: shell.Wrap) -> None:
    mesh = obj.data
    layer = mesh.uv_layers.new(name=shell.UV, do_init=False)
    # The rolled edges around the grille and collar have support loops.
    # Interpolate across those loops, but isolate the solid end faces and seats.
    unmapped = {
        loop.edge_index
        for face in mesh.polygons
        if face.material_index != shell.MAPPED
        for loop in (mesh.loops[k] for k in face.loop_indices)
    }
    for edge in mesh.edges:
        if edge.index not in unmapped:
            edge.use_edge_sharp = False
    mesh.update()
    for f in mesh.polygons:
        if f.material_index != shell.MAPPED:
            continue
        seam = any(v % wrap.row_size == wrap.row_size - 1 for v in f.vertices)
        for k in f.loop_indices:
            layer.uv[k].vector = wrap.corner(mesh.loops[k].vertex_index, seam)
    mesh.uv_layers.active = layer
    layer.active_render = True


def plugs() -> Form:
    """A narrow paint break at each edge of the cap under the last two lines."""
    shape = Form()
    rows = (
        (11.442, 0.395, 0.390, 0.057),
        (11.469, 0.392, 0.386, 0.056),
        (11.477, 0.386, 0.382, 0.055),
        (11.482, 0.376, 0.374, 0.051),
        (11.484, 0.359, 0.360, 0.044),
    )
    for side in shell.SIDES:
        base = len(shape.styles)
        shape.strip([shell.loop(side, *row) for row in rows], 0)
        shape.styles[base : base + 28 * 2] = [1] * 56
    return shape


def choose_diagonals(body: Form) -> None:
    """Resolve twisted fillet corners alike on both sides before a DCC picks a diagonal."""
    points = [Vector(p) for p in body.points]
    for i in range(len(body.faces)):
        indices = body.faces[i]
        if len(indices) != 4:
            continue
        a, b, c, d = (points[n] for n in indices)
        normal = (b - a).cross(c - a).normalized()
        if abs(normal.dot(d - a)) <= 0.00025:
            continue
        body.faces[i] = indices[:3]
        body.faces.append((indices[0], indices[2], indices[3]))
        body.styles.append(body.styles[i])


def smooth(name: str, mesh: bpy.types.Mesh, body: Form) -> None:
    """Keep broad planes flat and carry normals over the rolled shoulders."""
    mesh.set_sharp_from_angle(angle=radians(36))
    for poly in mesh.polygons:
        # A casing cap and the base of a pocket have their own face normals.
        flat = len(poly.vertices) > 4 and name not in {wing.LENSES, wing.SHIELDS}
        if name == BED:
            xs = [body.points[i][0] for i in poly.vertices]
            flat |= max(xs) - min(xs) < 0.000001
        poly.use_smooth = not flat
    mesh.update()


def install(root: bpy.types.Object) -> dict:
    mats = materials()
    mat = bpy.data.materials[shell.ENAMEL]
    manifest = {}

    def fit(name: str, support: str, count: int, body: Form, *finishes) -> bpy.types.Object:
        if name in (BANKS, wing.CASING):
            choose_diagonals(body)
        obj = casting.replace_mesh(root, name, body, finishes)
        smooth(name, obj.data, body)
        obj["Nacelle support"] = support
        obj["Nacelle study"] = "08 / revised section or fitting"
        manifest[name] = {"support": support, "count": count}
        return obj

    wrap = shell.barrel()
    casing = fit(wing.CASING, casting.PAD, 2, wrap.form, mat, mats["Pale edge"], mats["Rebate"])
    unwrap(casing, wrap)
    fit(PANEL, wing.CASING, 2, plugs(), mats["Pale edge"], mats["Return"])
    fit(BELT, wing.CASING, 6, shell.bands(), mats["Ochre"])
    fit(BED, wing.CASING, 4, shell.ribs(False), mats["Rail glass"])
    fit(FINS, BED, 20, shell.ribs(True), mats["Copper"])
    fit(wing.LENSES, wing.CASING, 2, optics.lens(), mats["Ruby"])
    fit(HOOP, wing.LENSES, 2, optics.hoops(), mats["Ivory"])
    fit(wing.SHIELDS, wing.CASING, 2, optics.hood(), mats["Ivory"])
    fit(
        wing.VENTS,
        wing.SHIELDS,
        2,
        optics.aperture(),
        mats["Return"],
        mats["Rebate"],
        mats["Bronze"],
    )
    fit(SLATS, wing.VENTS, 18, optics.slats(), mats["Grating"])
    fit(BANKS, wing.CASING, 6, underside.banks(), mats["Pale edge"], mats["Louvres"])
    fit(STUDS, wing.CASING, 4, underside.studs(), mats["Pale edge"], mats["Return"])
    for side, (bezel, lens) in NAV.items():
        fit(
            bezel,
            "Danube 07 / Stud landing plate sockets",
            1,
            optics.nav(False, side),
            bpy.data.objects[bezel].active_material,
        )
        fit(lens, bezel, 1, optics.nav(True, side), bpy.data.objects[lens].active_material)
    return manifest
