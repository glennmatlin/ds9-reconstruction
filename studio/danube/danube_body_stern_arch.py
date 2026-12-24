"""Fair the five aft lights and their seats between the existing corner tangencies."""

from __future__ import annotations

from dataclasses import dataclass

import bmesh
import bpy
import danube_body_stern as stern
import danube_loft as loft
import danube_mesh as glass
import danube_wing as wing
from courier_finish import local_transform
from danube_sections import HALF_LENGTH, RAKE, SKIN, Point, limit, mix
from mathutils import Vector

LOW, HIGH = 0.881, 1.827
ROWS = tuple(LOW + (HIGH - LOW) * i / 12 for i in range(13))
TRIM = stern.PREFIX + "Window reveals"
BLADES = stern.PREFIX + "Louvres"
TOL = 0.000005
K = 0.168 / 1.076**2
OUTBOARD = 2.684
LOWER, UPPER = 0.778, 2.051


def bow(z: float) -> float:
    # The measured 42 mm quadratic coefficient spans the full clear opening.
    # Its 946 mm straight portion bows 32.5 mm. Keep the fillets fixed.
    return K * max(0.0, (z - LOW) * (HIGH - z))


def _relief(x: float, z: float) -> float:
    # The same curvature extends through the longer louvre rail, from its
    # lower lip up to the head of the last side frame. Hold its ends and
    # the neighboring frame fixed. Retain the taper of the original wall.
    edge = OUTBOARD - 0.185 * (z - 0.60)
    if abs(x) > edge + TOL:
        return 0.0
    fraction = limit((abs(x) - 1.792) / (edge - 1.792))
    rail = K * max(0.0, (z - LOWER) * (UPPER - z))
    return mix(bow(z), rail, fraction)


@dataclass(frozen=True)
class AftAperture:
    """Closed inner perimeter for the existing cavity classification."""

    original: loft.Opening

    @property
    def depth(self) -> float:
        return self.original.depth

    def contour(self, expansion: float, depth: float) -> list[Point]:
        base = self.original.contour(expansion, depth)
        points = []
        for i, p in enumerate(base):
            points.append(p)
            if i in (13, 27):
                for z in ROWS[1:-1] if i == 13 else ROWS[-2:0:-1]:
                    x, y, _ = loft.stern(p[0], z, depth)
                    points.append((x, y - bow(z), z))
        return points


def _aft_wall(bm) -> list:
    # The outboard turn shares a rail with the last side frame. Carry each
    # new course across this short band and hold the next frame still.
    wall = []
    for f in bm.faces:
        if len(f.verts) != 4:
            continue
        points = [v.co for v in f.verts]
        if (
            min(p.z for p in points) < LOW + TOL
            and max(p.z for p in points) > HIGH - TOL
            and all(
                0.59 < p.z < 2.06
                and abs(p.x) < OUTBOARD + TOL
                and -TOL < p.y + HALF_LENGTH - RAKE * (p.z - 0.60) < 0.125
                for p in points
            )
        ):
            wall.append(f)
    side = {
        g
        for f in wall
        for e in f.edges
        if abs(e.verts[0].co.z - e.verts[1].co.z) > 1.4
        for g in e.link_faces
        if g not in wall
    }
    if len(wall) != 40 or len(side) != 4:
        raise ValueError(
            f"Unexpected stern boundary with {len(wall)} panels and {len(side)} returns"
        )
    return wall + sorted(side, key=lambda f: f.index)


def _twist(bm, mesh: bpy.types.Mesh, panels: list) -> None:
    # Keep the saved diagonals of the four twisted panels under the wells.
    # Re-triangulating these as flat chords moves the lower seats by 4 mm.
    mesh.calc_loop_triangles()
    outer = {
        f.index: f
        for f in panels
        if max(abs(v.co.x) for v in f.verts) - min(abs(v.co.x) for v in f.verts) > 0.5
    }
    shared = {i: {v.index for v in f.verts} for i, f in outer.items()}
    if len(shared) != 4:
        raise ValueError("Expected the inner and outer panels of each aft well")
    for triangle in mesh.loop_triangles:
        if triangle.polygon_index in shared:
            shared[triangle.polygon_index].intersection_update(triangle.vertices)
    bm.verts.ensure_lookup_table()
    for i, f in outer.items():
        a, b = sorted(shared[i])
        bmesh.utils.face_split(f, bm.verts[a], bm.verts[b])


def _unfold_trim(bm) -> None:
    # The narrow frame bevels arrive triangulated. Return each straight
    # run to one quad before adding the curved sections.
    diagonals = []
    for edge in bm.edges:
        a, b = edge.verts
        dx, dy, dz = a.co - b.co
        if abs(dz) > 0.94 and (abs(dx) > TOL or abs(dy - RAKE * dz) > 0.004):
            diagonals.append(edge)
    if len(diagonals) != 60:
        raise ValueError(f"Expected 60 long trim diagonals, found {len(diagonals)}")
    bmesh.ops.dissolve_edges(bm, edges=diagonals)
    bm.faces.index_update()


def _sections(obj: bpy.types.Object, paint: dict[int, str]) -> int:
    name, mesh = obj.name, obj.data
    original = [v.co.copy() for v in mesh.vertices]
    bm = bmesh.new()
    try:
        bm.from_mesh(mesh)
        if name == TRIM:
            _unfold_trim(bm)
        # Bisection copies the source face label to each new strip. Preserve
        # the UV chart assignment that the hull painter computed on 08.
        source = bm.faces.layers.int.new("Source panel")
        for f in bm.faces:
            f[source] = f.index
        panels = _aft_wall(bm) if name == SKIN else list(bm.faces)
        selected = {f.index for f in panels}
        if name == SKIN:
            _twist(bm, mesh, panels)
        for z in (LOWER, *ROWS) if name == SKIN else ROWS:
            faces = [f for f in bm.faces if f[source] in selected]
            edges = {e for f in faces for e in f.edges}
            bm.edges.index_update()
            bm.verts.index_update()
            vertices = {v for e in edges for v in e.verts}
            bmesh.ops.bisect_plane(
                bm,
                geom=[
                    *sorted(vertices, key=lambda v: v.index),
                    *sorted(edges, key=lambda e: e.index),
                    *faces,
                ],
                dist=TOL,
                plane_co=(0, 0, z),
                plane_no=(0, 0, 1),
            )
        faces = [f for f in bm.faces if f[source] in selected]
        for v in {v for f in faces for v in f.verts}:
            x, _, z = v.co
            if LOWER + TOL < z < UPPER - TOL:
                v.co.y -= _relief(x, z)
        if name == SKIN:
            # Give the new twisting strips and the adjoining subdivided
            # straight edges explicit triangles, with their original UVs.
            turns = [
                f for f in faces if len(f.verts) > 3 and any(abs(v.co.x) > 2.0 for v in f.verts)
            ]
            ends = [
                f
                for f in bm.faces
                if f[source] not in selected
                and len(f.verts) > len(mesh.polygons[f[source]].vertices)
            ]
            bmesh.ops.triangulate(bm, faces=[*ends, *turns])
            faces = [f for f in bm.faces if f[source] in selected]
        bm.normal_update()
        for f in faces:
            f.smooth = True
        for e in {e for f in faces for e in f.edges}:
            a, b = e.link_faces
            e.smooth = a.normal.dot(b.normal) > 0.966
        bm.faces.index_update()
        if name == SKIN:
            charts = {f.index: paint[f[source]] for f in bm.faces if f[source] in paint}
            if set(paint.values()) != set(charts.values()) or len(charts) < len(paint):
                raise ValueError("Lost a hull paint chart")
            paint.clear()
            paint.update(charts)
        bm.faces.layers.int.remove(source)
        bm.to_mesh(mesh)
    finally:
        bm.free()
    mesh.update()
    if any(mesh.vertices[i].co != old for i, old in enumerate(original)):
        raise ValueError(f"Original endpoint moved on {name}")
    return len(mesh.vertices) - len(original)


def _seat(root: bpy.types.Object) -> stern.Seat:
    tree = wing._tree(glass._snapshot(bpy.data.objects[SKIN], root))

    def sample(x: float, z: float) -> float:
        point, normal, _, _ = tree.ray_cast(Vector((x, -13, z)), Vector((0, 1, 0)), 3)
        if point is None or normal.y > -0.1:
            raise ValueError(f"Missing louvre bearing at {x}, {z}")
        return point.y

    return sample


def install(root: bpy.types.Object, paint: dict[int, str]) -> dict:
    """After stern installation, before the hull paint is assigned."""
    old = _seat(root)
    added = {}
    for name in (SKIN, loft.END, TRIM):
        obj = bpy.data.objects[name]
        if not local_transform(obj, root).is_identity:
            raise ValueError(f"Expected original local axes on {name}")
        added[name] = _sections(obj, paint)
    bpy.data.objects[loft.END]["Swept glazing"] = True
    bpy.context.view_layer.update()
    # The outer seat twists between the last pane and the chine. Preserve
    # each blade's actual stand-off from the newly divided wall.
    seat = _seat(root)
    for name in (stern.BANK, BLADES):
        obj = bpy.data.objects[name]
        matrix = local_transform(obj, root)
        inverse = matrix.inverted()
        for v in obj.data.vertices:
            p = matrix @ v.co
            if LOWER + TOL < p.z < UPPER - TOL:
                p.y += seat(p.x, p.z) - old(p.x, p.z)
            v.co = inverse @ p
        obj.data.update()
    bpy.context.view_layer.update()
    return {"raised_midpoint_m": bow((LOW + HIGH) / 2), "added_vertices": added}
