"""Windshield on the retained sill. Move both gasket seats with the two panes."""

from __future__ import annotations

from math import cos, pi, sin

import bpy
from courier_finish import local_transform
from danube_loft import FRONT, Opening, fore
from danube_sections import SKIN, Point, mix, to_local
from mathutils import Vector
from mathutils.kdtree import KDTree

# Distances to centreline at the two sill stations. The independent poses
# constrain the side edges better than the apparent curvature of the corners.
# Roll the upper end down towards the header. The earlier constant crown
# left the centre and outer edges almost straight in both oblique views.
LINEAR = 0.340
SKEW = 0.393
POST = 0.117
OUTBOARD = 1.061
LOW, HIGH = 1.956, 2.972
SHELL_RINGS = ((0.018, 0.0), (0.0, 0.014), (0.0, 0.035))
GLASS_RINGS = ((0.009, 0.020), (0.009, 0.029))


def crown(t: float) -> float:
    return (LINEAR + SKEW * t) * t * (1 - t)


def surface(x: float, s: float, inset: float) -> Point:
    t = (s - 1.90) / 1.17
    u = (abs(x) - POST) / (OUTBOARD - POST)
    taper = 0.069 * (1 - t) ** 1.60
    width = abs(x) - u * taper - (1 - u) * 0.005 * t
    return to_local(width if x > 0 else -width, s, 1.061 + 0.873 * t + crown(t) - inset)


def perimeter(sign: int, expansion: float, depth: float) -> list[Point]:
    # Each edge between the fillets keeps eight intermediate stations. Derive
    # one contour, then reverse and rotate for the paired port opening.
    centre = ((POST, LOW), (OUTBOARD, LOW), (OUTBOARD, HIGH), (POST, HIGH))
    radii = (0.064, 0.137, 0.147, 0.069)
    corners = []
    for (x, s), r in zip(centre, radii, strict=True):
        corners.append((x + (r if x == POST else -r), s + (r if s == LOW else -r), r))
    result = []
    for i, (x, s, radius) in enumerate(corners):
        for step in range(7):
            a = (i + 2 + step / 6) * pi / 2
            result.append(
                surface(x + (radius + expansion) * cos(a), s + (radius + expansion) * sin(a), depth)
            )
        if i in (1, 3):
            edge = OUTBOARD + expansion if i == 1 else POST - expansion
            for k in range(1, 9):
                result.append(surface(edge, mix(s, corners[(i + 1) % 4][1], k / 9), depth))
    if sign == -1:
        # Index 0 is the lower left tangent; its mirror is index 13.
        return [(-x, y, z) for x, y, z in (result[(13 - i) % 44] for i in range(44))]
    return result


def reshape(root: bpy.types.Object) -> dict:
    moved = {}
    for name, rings in ((SKIN, SHELL_RINGS), (FRONT, GLASS_RINGS)):
        obj = bpy.data.objects[name]
        matrix = local_transform(obj, root)
        inverse = matrix.inverted()
        mesh = obj.data
        search = KDTree(len(mesh.vertices))
        for vertex in mesh.vertices:
            search.insert(matrix @ vertex.co, vertex.index)
        search.balance()
        reached = set()
        for sign in (-1, 1):
            a, b = (0.083, 1.118) if sign > 0 else (-1.118, -0.083)
            old = Opening(fore, a, b, LOW, HIGH, 0.112, 0.035)
            for expansion, depth in rings:
                new = perimeter(sign, expansion, depth)
                for p, q in zip(old.contour(expansion, depth), new, strict=True):
                    _, idx, distance = search.find(Vector(p))
                    if distance > 0.00001 or idx in reached:
                        raise ValueError(f"Missing unique original seat at {name} {p}")
                    mesh.vertices[idx].co = inverse @ Vector(q)
                    reached.add(idx)
        moved[name] = len(reached)
        mesh.update()
    bpy.data.objects[FRONT]["Swept glazing"] = True
    bpy.context.view_layer.update()
    return {
        "relocated_vertices": moved,
        "post_half_m": POST,
        "outer_half_m": OUTBOARD,
        "seats_m": [LOW, HIGH],
        "glass_crown_m": max(crown(i / 1000) for i in range(1001)),
        "centre_post_rise_m": 0.02125,
        "shelf_stations_m": [0.88, 1.90],
    }
