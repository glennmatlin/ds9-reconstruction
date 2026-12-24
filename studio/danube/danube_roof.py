"""Shape and close the roof castings in ship space."""

from __future__ import annotations

import bmesh
import bpy
import danube_roofline as line
import danube_sections as hull
import danube_wing as wing
from courier_finish import local_transform
from danube_mesh import _snapshot
from danube_wing_casting import replace_mesh
from mathutils import Vector
from mathutils.kdtree import KDTree


def reshape(root: bpy.types.Object) -> int:
    """Reseat the roof and its lining on the same hull without re-lofting its windows."""
    obj = bpy.data.objects[hull.SKIN]
    mesh = obj.data
    transform = local_transform(obj, root)
    inverse = transform.inverted()
    tree = KDTree(len(mesh.vertices))
    for vert in mesh.vertices:
        tree.insert(transform @ vert.co, vert.index)
    tree.balance()
    moves = {}
    for station in hull.SECTIONS:
        if not line.DECK[0][0] <= station.s <= line.DECK[-1][0]:
            continue
        for side in (-1, 1):
            for inside in (False, True):
                changed = line.section(station, side, inside)
                points = station.row(side, inside)[: len(changed)]
                for i, (old, new) in enumerate(zip(points, changed, strict=True)):
                    if i == 0 and side == 1:
                        continue
                    _, index, err = tree.find(Vector(old))
                    if err > 0.00001 or index in moves:
                        raise ValueError(f"Missed the 04 pressure surface at {old}")
                    moves[index] = inverse @ Vector(new)
    for index, p in moves.items():
        mesh.vertices[index].co = p
    mesh.update()
    return len(moves)


def bearing(root: bpy.types.Object) -> line.Seat:
    """Probe the outer shell along both corresponding seat normals in ship space."""
    tree = wing._tree(_snapshot(bpy.data.objects[hull.SKIN], root))

    def probe(s: float, x: float, z: float, dx: float, dz: float) -> float:
        values = []
        for side in (-1, 1):
            direction = Vector((side * dx, 0, dz))
            origin = Vector(hull.to_local(side * x, s, z))
            p, normal, _, _ = tree.ray_cast(origin + direction * 6, -direction)
            if p is None or normal is None or normal.dot(direction) < 0.05:
                raise ValueError(f"No outside seat at {side * x}, {s}, {z}")
            values.append((p - origin).dot(direction) / direction.length_squared)
        return max(values)

    return line.Seat(probe)


def close_sections(mesh: bpy.types.Mesh, rolled: bool) -> None:
    """Give the editable loft and browser one explicit diagonal on twisting bands."""
    bm = bmesh.new()
    try:
        bm.from_mesh(mesh)
        bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method="BEAUTY", ngon_method="BEAUTY")
        # Let the highlight follow each rolled edge, but split at the
        # bevels and at abrupt changes in section. Keep the wings as built.
        bm.normal_update()
        for f in bm.faces:
            f.smooth = True
        # About 15 degrees on curved castings, 5 on the flat covers. A
        # pigment boundary across a plane must not break the reflection.
        threshold = 0.966 if rolled else 0.99619
        for edge in bm.edges:
            a, b = edge.link_faces
            edge.smooth = a.normal.dot(b.normal) > threshold
        bm.to_mesh(mesh)
    finally:
        bm.free()
    mesh.update()


def install(root: bpy.types.Object, reshape_skin: bool = True) -> dict:
    count = reshape(root) if reshape_skin else 0
    castings = line.castings(bearing(root))
    finishes = tuple(bpy.data.materials["Danube bow / " + n] for n in line.FINISHES)
    for c in castings:
        used = sorted(set(c.form.styles))
        c.form.styles[:] = [used.index(i) for i in c.form.styles]
        obj = replace_mesh(root, c.name, c.form, tuple(finishes[i] for i in used))
        close_sections(obj.data, c.name in (line.ROOT, line.AFT_PAD, line.CAP))
        obj["Support"] = ", ".join(c.supports)
    return {
        "roof_samples": count,
        "deck": line.DECK,
        "fore": line.NOSE,
        "aft": line.TAIL,
        "mounts": {c.name: c.supports for c in castings},
        "islands": {c.name: c.count for c in castings},
    }
