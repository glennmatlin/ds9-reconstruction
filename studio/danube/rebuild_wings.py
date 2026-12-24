"""Regenerate the shipped Danube's swept wing supports and landing plates from sections."""

from __future__ import annotations

import argparse
import json
import sys
from math import isfinite
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))

import danube_folds as folds  # noqa: E402

ROOT = "Danube passenger runabout"
SIDES = {-1: "Port swept nacelle fairing", 1: "Starboard swept nacelle fairing"}
PAD = "Danube folds / Landing plates"
SKIN = "Runabout pressure hull / Runabout ivory composite"
CASING = "Danube wing / Gold-banded nacelle castings"
OBSTACLES = (
    "Danube hull / Windscreen",
    "Danube hull / Forward side glass",
    "Danube hull / Midship side glass",
    "Danube hull / Aft side glass",
    "Danube hull / Aft window bank",
    "Danube hull / Boarding threshold",
    "Danube hull / Hatch guide",
)
TOLERANCE = 0.000002


def wing_form(side: int, aft_offset: float) -> folds.Form:
    """Alter the aft chord at one exposed section, with the attachment sections fixed."""
    # A local example edit. All other rows and the full front edge remain fixed.
    rows = [row._replace(aft=row.aft + aft_offset) if row.x == 3.184 else row for row in folds.ROWS]
    form = folds.Form()
    form.strip([folds.section_loop(row, side) for row in rows], 0, 1)
    return form


def forms(aft_offset: float) -> dict[str, folds.Form]:
    if not isfinite(aft_offset) or abs(aft_offset) > 0.05:
        raise ValueError("Choose a local chord adjustment of at most 5 cm")
    return {
        **{name: wing_form(side, aft_offset) for side, name in SIDES.items()},
        PAD: folds.rail_pads(),
    }


def _object(name: str):
    obj = bpy.context.scene.objects[name]
    if obj.type != "MESH":
        raise ValueError(f"Expected a mesh for {name}")
    return obj


def _basis(obj):
    root = bpy.context.scene.objects[ROOT]
    return root.matrix_world.inverted() @ obj.matrix_world


def _topology(obj, form: folds.Form) -> None:
    mesh = obj.data
    if obj.modifiers or mesh.users != 1:
        raise ValueError(f"Unsupported component modifier or shared mesh: {obj.name}")
    # Preserve the complete saved topology and UV, material, and vertex-group
    # annotations. The procedural section indices must still have one-to-one
    # correspondence to the delivered mesh.
    if len(mesh.vertices) != len(form.points) or len(mesh.polygons) != len(form.faces):
        raise ValueError(f"Section inventory differs for {obj.name}")
    expected = {tuple(sorted(face)) for face in form.faces}
    if {tuple(sorted(face.vertices)) for face in mesh.polygons} != expected:
        raise ValueError(f"Section connectivity differs for {obj.name}")
    if len(expected) != len(form.faces):
        raise ValueError(f"Duplicate generated face on {obj.name}")


def _closed(obj) -> None:
    bm = bmesh.new()
    try:
        bm.from_mesh(obj.data)
        if any(not e.is_manifold for e in bm.edges) or bm.calc_volume(signed=True) <= 0:
            raise ValueError(f"Open or reversed wing component {obj.name}")
    finally:
        bm.free()


def rebuild(aft_offset: float) -> dict:
    targets = forms(aft_offset)
    for name, form in targets.items():
        _topology(_object(name), form)
    deltas = []
    for name, form in targets.items():
        obj = _object(name)
        inverse = _basis(obj).inverted()
        for vertex, point in zip(obj.data.vertices, form.points, strict=True):
            target = inverse @ Vector(point)
            deltas.append((target - vertex.co).length)
            vertex.co = target
        obj.data.update()
        _closed(obj)
    return {"vertices": len(deltas), "max_delta_m": max(deltas)}


def _tree(obj, side: int | None = None) -> BVHTree:
    mat = _basis(obj)
    points = [mat @ vertex.co for vertex in obj.data.vertices]
    obj.data.calc_loop_triangles()
    triangles = [
        tuple(t.vertices)
        for t in obj.data.loop_triangles
        if side is None or all(points[i].x * side > 0 for i in t.vertices)
    ]
    if not triangles:
        raise ValueError(f"Missing triangle geometry on {obj.name}")
    return BVHTree.FromPolygons(points, triangles, all_triangles=True)


def check(aft_offset: float) -> dict:
    errors = []
    for name, form in forms(aft_offset).items():
        obj = _object(name)
        _topology(obj, form)
        _closed(obj)
        basis = _basis(obj)
        errors.extend(
            (basis @ vertex.co - Vector(point)).length
            for vertex, point in zip(obj.data.vertices, form.points, strict=True)
        )
    if max(errors) > TOLERANCE:
        raise ValueError(f"Saved wing differs from section table by {max(errors)} m")
    hull = _tree(_object(SKIN))
    obstacles = {name: _tree(_object(name)) for name in OBSTACLES}
    contacts = 0
    for side, name in SIDES.items():
        wing = _tree(_object(name))
        plate = _tree(_object(PAD), side)
        casing = _tree(_object(CASING), side)
        for a, b in ((hull, wing), (wing, plate), (plate, casing)):
            if not a.overlap(b):
                raise ValueError(f"Lost a physical mounting contact on {name}")
            contacts += 1
        for label, obstacle in obstacles.items():
            if wing.overlap(obstacle):
                raise ValueError(f"Wing intrudes into {label}")
    return {
        "vertices": len(errors),
        "max_error_m": max(errors),
        "direct_contacts": contacts,
        "clearance_pairs": len(SIDES) * len(obstacles),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Unused .blend destination")
    parser.add_argument("--aft-offset", type=float, default=0.0)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    result = {}
    path = args.output.resolve() if args.output is not None else None
    if path is not None:
        if path.suffix != ".blend" or path.exists() or not path.parent.is_dir():
            raise ValueError("Specify a new .blend file in an existing directory")
        result["geometry"] = rebuild(args.aft_offset)
        bpy.context.view_layer.update()
    result["checks"] = check(args.aft_offset)
    if path is not None:
        bpy.ops.wm.save_as_mainfile(
            filepath=str(path), relative_remap=False, compress=True, copy=True
        )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
