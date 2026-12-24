"""Shared nacelle and wing object identifiers, finishes and bearing queries."""

from __future__ import annotations

from collections.abc import Iterable

import bpy
from danube_mesh import MeshGeometry, _snapshot
from mathutils import Vector
from mathutils.bvhtree import BVHTree

PARENT = "Danube-class warp nacelles"
ARCH = PARENT + " / Runabout ivory composite"
PREFIX = "Danube wing / "
CASING = PREFIX + "Gold-banded nacelle castings"
LENSES = PREFIX + "Rounded collector lenses"
SHIELDS = PREFIX + "Pale collector shields"
VENTS = PREFIX + "Collector shield vents"
BRONZE = PREFIX + "Seated leading bronze inserts"
BANK = PREFIX + "Wing equipment well plates"
TILES = PREFIX + "Wing equipment covers"
RIBBED = PREFIX + "Wing aft heat exchanger seats"
RIBS = PREFIX + "Wing aft exchanger ribs"
LOWER = PREFIX + "Wing lower access plates"
LOWER_TILES = PREFIX + "Wing lower access covers"
FAIRINGS = ("Port swept nacelle fairing", "Starboard swept nacelle fairing")


def _finish(name: str, rgb: tuple[float, float, float], roughness: float) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = 0.58
    shader.inputs["Roughness"].default_value = roughness
    return mat


def _tree(geometry: MeshGeometry) -> BVHTree:
    return BVHTree.FromPolygons(geometry.points, geometry.faces, all_triangles=True, epsilon=0)


def _combine(geometries: Iterable[MeshGeometry]) -> MeshGeometry:
    points = []
    faces = []
    for geom in geometries:
        base = len(points)
        points.extend(geom.points)
        faces.extend(tuple(base + i for i in f) for f in geom.faces)
    if not points:
        raise ValueError("Missing the physical wing support")
    return MeshGeometry(points, faces)


def _surface(root: bpy.types.Object, names: Iterable[str]) -> BVHTree:
    return _tree(_combine(_snapshot(bpy.data.objects[n], root) for n in names))


def _top(tree: BVHTree, x: float, y: float) -> Vector:
    point, normal, _, _ = tree.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)), 7)
    if point is None or normal is None or normal.z < 0.10:
        raise ValueError(f"No upward bearing surface under wing equipment at {(x, y)}")
    return point
