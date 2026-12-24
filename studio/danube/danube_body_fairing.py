"""Carry the real crown through both skins of the centre post and cockpit cheeks.

The earlier opening used corner fans between each long curved edge of a
pane and a single chord on its frame. That left a hollow down the centre
and a diagonal crease under the edging. Give each curved rail its own
matching transverse sections. Keep the existing shelf, gaskets and rim.
"""

from __future__ import annotations

from dataclasses import replace
from itertools import pairwise

import bmesh
import bpy
import danube_body_glass as glazing
from danube_sections import HALF_LENGTH, SECTIONS, SKIN, Frame, Point, mix
from mathutils import Vector
from mathutils.kdtree import KDTree


def well_floor(s: float) -> float:
    # The window head and first full deck rail stay put. The twin panels lie
    # on one inclined bed between them. At 3.44 the old deck made a second
    # upsweep that put the bezels much too high in both forward photos.
    return mix(1.934, 2.534, (s - 3.07) / (4.46 - 3.07))


FLATS = {3.31: 1.341, 3.44: 1.353}
FRAMES = tuple(
    replace(f, central=FLATS[f.s], high=well_floor(f.s)) if f.s in FLATS else f
    for f in SECTIONS
    if 0.88 <= f.s <= 4.46
)


def _lower_bed(mesh: bpy.types.Mesh) -> int:
    # Move just the three innermost rails and their lining. Leave the outer
    # coaming, glass, top sill and long roof slopes on the measured frames.
    tree = KDTree(len(mesh.vertices))
    for v in mesh.vertices:
        tree.insert(v.co, v.index)
    tree.balance()
    targets = {}
    for frame in FRAMES:
        if frame.s not in FLATS:
            continue
        original = next(old for old in SECTIONS if old.s == frame.s)
        for inside in (False, True):
            for side in (-1, 1):
                old, new = original.row(side, inside), frame.row(side, inside)
                for k in range(3):
                    _, i, d = tree.find(Vector(old[k]))
                    if d > 0.00001 or targets.setdefault(i, new[k]) != new[k]:
                        raise ValueError(f"Missing brow rail at {old[k]}")
    if len(targets) != 20:
        raise ValueError("The brow must have five rails per skin per frame")
    for i, p in targets.items():
        mesh.vertices[i].co = p
    mesh.update()
    return len(targets)


def bearing(first: Frame, last: Frame, j: int, t: float, inside: bool = False) -> Point:
    x, y, z = (
        mix(u, v, t) for u, v in zip(first.row(1, inside)[j], last.row(1, inside)[j], strict=True)
    )
    if first.s == 1.90 and j < 3:
        z += glazing.crown(t) * (0.965 if j == 2 else 1.0)
        if j == 0 and not inside:
            z += 0.085 * t * (1 - t)
    return x, y, z


def _gasket(inside: bool, middle: bool) -> list[Point]:
    pad, depth = glazing.SHELL_RINGS[-1 if inside else 0]
    contour = glazing.perimeter(1, pad, depth)
    return [contour[0], *contour[35:][::-1]] if middle else contour[13:23]


def _times(inside: bool, middle: bool) -> list[float]:
    return [0.0, *((HALF_LENGTH - p[1] - 1.90) / 1.17 for p in _gasket(inside, middle)), 1.0]


def stations(first: Frame, inside: bool = False) -> list[float]:
    if first.s == 1.90:
        return _times(inside, False)
    return [k / 10 for k in range(11)]


class _Grid:
    """Replace only faces selected by their saved boundaries, keeping the UV plan."""

    def __init__(self, mesh: bpy.types.Mesh, paint: dict[int, str]):
        self.bm = bmesh.new()
        self.bm.from_mesh(mesh)
        self.saved = list(self.bm.verts)
        self.bm.faces.ensure_lookup_table()
        self.index = KDTree(len(mesh.vertices))
        for v in mesh.vertices:
            self.index.insert(v.co, v.index)
        self.index.balance()
        self.charts = {self.bm.faces[k]: v for k, v in paint.items()}
        self.shared = {}

    def find(self, position: Point):
        _, index, distance = self.index.find(Vector(position))
        if distance > 1e-5:
            raise ValueError(f"Missing original fairing vertex at {position}")
        return self.saved[index]

    def reset(self, border: list, count: int) -> int:
        vertices = set(border)
        old = {f for v in vertices for f in v.link_faces if set(f.verts) <= vertices}
        slots = {f.material_index for f in old}
        if len(old) != count or len(slots) != 1:
            raise ValueError(f"Expected {count} faces in one band, found {len(old)} in {slots}")
        for f in old:
            self.charts.pop(f, None)
            self.bm.faces.remove(f)
        return slots.pop()

    def line(self, a: Frame, b: Frame, sign: int, j: int, inside: bool, ts: list[float]) -> list:
        points = []
        for t in ts:
            x, y, z = bearing(a, b, j, t, inside)
            p = (sign * x, y, z)
            if not t or t == 1:
                v = self.find(p)
            elif p in self.shared:
                v = self.shared[p]
            else:
                v = self.shared[p] = self.bm.verts.new(p)
            points.append(v)
        return points

    def band(self, left: list, right: list, sign: int, inside: bool, aperture: bool = False):
        def ends(points):
            return points if aperture and len(points) == 10 else [points[0], points[-1]]

        material = self.reset([*ends(left), *ends(right)], 9 if aperture else 1)

        def patch(*points):
            reverse = (sign < 0) != inside
            face = self.bm.faces.new(points[::-1] if reverse else points)
            face.material_index = material
            face.smooth = not inside
            if not inside and not aperture:
                self.charts[face] = "bow"

        if aperture:
            if len(left) == 10:
                patch(left[0], right[1], right[0])
                patch(left[-1], right[-1], right[-2])
                right = right[1:-1]
            else:
                patch(left[0], left[1], right[0])
                patch(left[-2], left[-1], right[-1])
                left = left[1:-1]
        # The unbroken shelf and top shoulder have no intermediate vertices.
        # End each fan halfway along the edge to keep the triangles local.
        if len(left) == 2:
            mid = len(right) // 2
            for k, (p, q) in enumerate(pairwise(right)):
                patch(left[int(k >= mid)], q, p)
            patch(left[0], left[-1], right[mid])
        elif len(right) == 2:
            mid = len(left) // 2
            for k, (p, q) in enumerate(pairwise(left)):
                patch(p, q, right[int(k >= mid)])
            patch(left[mid], right[-1], right[0])
        else:
            for (a, b), (c, d) in zip(pairwise(left), pairwise(right), strict=True):
                patch(a, b, d, c)

    def finish(self, mesh: bpy.types.Mesh, paint: dict[int, str]) -> int:
        for edge in [e for e in self.bm.edges if not e.link_faces]:
            self.bm.edges.remove(edge)
        if any(not e.is_contiguous for e in self.bm.edges):
            raise ValueError("An unpaired edge remains on the cockpit")
        self.bm.faces.index_update()
        paint.clear()
        paint.update({f.index: name for f, name in self.charts.items()})
        self.bm.normal_update()
        self.bm.to_mesh(mesh)
        self.bm.free()
        mesh.update()
        return len(self.shared)


def fair(paint: dict[int, str]) -> dict:
    mesh = bpy.data.objects[SKIN].data
    rails_moved = _lower_bed(mesh)
    grid = _Grid(mesh, paint)
    for inside in (False, True):
        for sign in (-1, 1):
            for a, b in pairwise(FRAMES):
                ts = stations(a, inside)
                rails = [
                    grid.line(a, b, sign, j, inside, ts if varying else [0.0, 1.0])
                    for j, varying in ((1, a.s == 1.90), (2, True), (3, True), (4, False))
                ]
                if a.s == 1.90:

                    def rim(middle, inside=inside, sign=sign):
                        return [grid.find((sign * x, y, z)) for x, y, z in _gasket(inside, middle)]

                    centre = grid.line(a, b, sign, 0, inside, _times(inside, True))
                    grid.band(centre, rim(True), sign, inside, True)
                    grid.band(rim(False), rails[0], sign, inside, True)
                for left, right in pairwise(rails):
                    grid.band(left, right, sign, inside)
    count = grid.finish(mesh, paint)
    bpy.context.view_layer.update()
    return {
        "additional_vertices": count,
        "paired_skins": True,
        "well_rails": rails_moved,
        "bed_endpoints_m": [[x, well_floor(x)] for x in (3.07, 4.46)],
    }
