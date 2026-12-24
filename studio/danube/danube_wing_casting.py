"""Closed-solid loft installation into the editable runabout."""

from __future__ import annotations

import bmesh
import bpy
import danube_folds as folds
import danube_wing as old
from courier_finish import local_transform
from mathutils import Matrix, Vector

IMPULSE = "Recessed sublight module"
PAD = "Danube folds / Landing plates"


BRACE = old.PARENT + " / Aged bronze"


SIDES = dict(zip((-1, 1), old.FAIRINGS, strict=True))


def replace_mesh(
    root: bpy.types.Object, name: str, form: folds.Form, finishes: tuple
) -> bpy.types.Object:
    obj = bpy.data.objects.get(name)
    if obj is None:
        basis = Matrix.Identity(4)
    else:
        basis = local_transform(obj, root).inverted()
    mesh = bpy.data.meshes.new(name + " 04")
    mesh.from_pydata([basis @ Vector(p) for p in form.points], [], form.faces)
    if mesh.validate(verbose=False):
        raise ValueError(f"Invalid loft for {name}")
    for finish in finishes:
        mesh.materials.append(finish)
    mesh.polygons.foreach_set("material_index", form.styles)
    bm = bmesh.new()
    try:
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if any(not e.is_manifold for e in bm.edges) or bm.calc_volume(signed=True) <= 0:
            raise ValueError(f"Open or reversed surface on {name}")
        bm.to_mesh(mesh)
    finally:
        bm.free()
    mesh.update()
    if obj is None:
        template = bpy.data.objects[old.BANK]
        obj = bpy.data.objects.new(name, mesh)
        obj.parent = root
        for group in template.users_collection:
            group.objects.link(obj)
    else:
        previous = obj.data
        obj.data = mesh
        if not previous.users:
            bpy.data.meshes.remove(previous)
    return obj
