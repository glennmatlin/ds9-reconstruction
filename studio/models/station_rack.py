"""Regenerate the repeated pylon racks and seated shoulder sections."""

from __future__ import annotations

from collections import Counter
from itertools import pairwise
from math import dist, isfinite

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from station_sections import ROOT, TIP, section

AXES = (1, 2, 3)
SIGNS = (-1, 1)
START = 46.5
COUNT = 60
PITCH = 1.66
END = START + COUNT * PITCH
CREST = 0.33
VALLEY = -0.39
DROP = 0.075
TOLERANCE = 0.0002
# Height and nominal tangential half-width of the pressure blade. The
# same monotone cubic interpolant is used by the geometric rack builder.
WIDTH_PROFILE = (
    (17.0, 51.0),
    (40.0, 42.0),
    (65.0, 31.0),
    (102.0, 23.0),
    (147.0, 20.0),
    (199.0, 19.0),
)


def _slope(index: int) -> float:
    points = WIDTH_PROFILE
    if index == 0 or index == len(points) - 1:
        a, b = points[:2] if index == 0 else points[-2:]
        return (b[1] - a[1]) / (b[0] - a[0])
    a, b, c = points[index - 1 : index + 2]
    incoming = (b[1] - a[1]) / (b[0] - a[0])
    outgoing = (c[1] - b[1]) / (c[0] - b[0])
    return 0.0 if incoming * outgoing <= 0 else 2 / (1 / incoming + 1 / outgoing)


def outer_width(z: float) -> float:
    """Width of the rack on the actual blade profile at signed height z."""
    height = abs(z)
    for i, ((a, wa), (b, wb)) in enumerate(pairwise(WIDTH_PROFILE)):
        if a <= height <= b:
            t = (height - a) / (b - a)
            t2, t3 = t * t, t * t * t
            width = (
                (2 * t3 - 3 * t2 + 1) * wa
                + (t3 - 2 * t2 + t) * (b - a) * _slope(i)
                + (-2 * t3 + 3 * t2) * wb
                + (t3 - t2) * (b - a) * _slope(i + 1)
            )
            return min(2.72, 0.098 * width)
    raise ValueError(f"Height outside rack width profile: {z}")


def rack_row(i: int, side: int, half: int) -> tuple[tuple[float, float], ...]:
    """Return the two transverse coordinates of one crest or valley."""
    if not 0 <= i <= COUNT * 2 or side not in SIGNS or half not in SIGNS:
        raise ValueError("Invalid rack row")
    h = START + (i // 2 + (0.77 if i % 2 else 0.0)) * PITCH
    return ((side * 0.61, half * h), (side * outer_width(h), half * h))


def _rack_faces(mesh: bpy.types.Mesh, half: int, side: int) -> set[int]:
    faces = {
        f.index
        for f in mesh.polygons
        if all(
            0.60 <= side * mesh.vertices[i].co.y <= 2.74
            and START - 0.01 <= half * mesh.vertices[i].co.z <= END + 0.01
            and mesh.vertices[i].co.x > 600.0
            for i in f.vertices
        )
    }
    if len(faces) != 4 * COUNT or any(
        len(mesh.polygons[i].vertices) != 3
        or mesh.materials[mesh.polygons[i].material_index].name != "Pale alloy"
        for i in faces
    ):
        raise ValueError(f"Unexpected rack topology on {mesh.name}")
    return faces


def _rack_nodes(mesh: bpy.types.Mesh, half: int, side: int) -> dict[int, tuple[int, int]]:
    """Map the split mesh corners to generated rows, independent of their radial coordinate."""
    face_indices = _rack_faces(mesh, half, side)
    ids = {i for f in face_indices for i in mesh.polygons[f].vertices}
    if any(ids.intersection(f.vertices) for f in mesh.polygons if f.index not in face_indices):
        raise ValueError("A rack vertex belongs to unrelated geometry")
    nodes: dict[int, tuple[int, int]] = {}
    rows = [rack_row(i, side, half) for i in range(2 * COUNT + 1)]
    for index in ids:
        point = mesh.vertices[index].co
        height = abs(point.z)
        pitch = (height - START) / PITCH
        step = round(pitch * 2)
        # The crest is 77 percent into a tooth, not halfway through.
        matches = [
            (i, j)
            for i in range(max(0, step - 2), min(2 * COUNT + 1, step + 3))
            for j, yz in enumerate(rows[i])
            if dist(yz, (point.y, point.z)) <= TOLERANCE
        ]
        if len(matches) != 1:
            raise ValueError(f"Cannot match generated rack row for {point}")
        nodes[index] = matches[0]
    if len(set(nodes.values())) != 4 * COUNT + 2:
        raise ValueError("Incomplete tooth row inventory")
    actual = Counter(
        tuple(sorted(nodes[i] for i in mesh.polygons[f].vertices)) for f in face_indices
    )
    expected = Counter(
        tuple(sorted(tri))
        for k in range(2 * COUNT)
        for tri in (
            ((k, 0), (k + 1, 0), (k, 1)),
            ((k, 1), (k + 1, 0), (k + 1, 1)),
        )
    )
    if actual != expected:
        raise ValueError("Unexpected tooth triangulation")
    return nodes


def _panels(
    mesh: bpy.types.Mesh,
) -> dict[int, tuple[tuple[int, tuple[float, float, float]], ...]]:
    """Match each isolated shoulder sheet to its published section coordinates."""
    points = {}
    for v in mesh.vertices:
        x, y, z = v.co
        if x > 600 and abs(y) < 6.1 and 16.9 <= abs(z) <= 202.1:
            key = round(x, 3), round(y, 3), round(z, 3)
            points.setdefault(key, []).append(v.index)

    def locate(p):
        x, y, z = p
        matches = [
            i
            for dx in (-0.001, 0.0, 0.001)
            for i in points.get((round(x + dx, 3), round(y, 3), round(z, 3)), ())
            if dist(mesh.vertices[i].co, p) <= TOLERANCE
        ]
        if len(matches) != 1:
            raise ValueError(f"Missing or ambiguous shoulder vertex: {p}")
        return matches[0]

    panels = {}
    for half in SIGNS:
        for side in SIGNS:
            for rows in (ROOT, TIP):
                coordinates = tuple(v for row in rows for v in section(row, side, half, True))
                ids = tuple(locate(v) for v in coordinates)
                # Separate sheets occupy their own contiguous mesh sections.
                origin = min(ids)
                if set(ids) != set(range(origin, origin + len(coordinates))):
                    raise ValueError("Shoulder sheet is no longer independent")
                panels[origin] = tuple(zip(ids, coordinates, strict=True))
    if len(panels) != 8:
        raise ValueError("Incomplete shoulder set")
    return panels


def _tree(body: bpy.types.Object, triangles) -> tuple[BVHTree, list[int]]:
    return BVHTree.FromPolygons(
        [v.co for v in body.data.vertices],
        [tuple(t.vertices) for t in triangles],
        all_triangles=True,
    ), [t.polygon_index for t in triangles]


def _blade_tree(body: bpy.types.Object) -> tuple[BVHTree, list[int]]:
    body.data.calc_loop_triangles()
    return _tree(body, list(body.data.loop_triangles))


def _pressure_branches(body: bpy.types.Object) -> dict[int, tuple[BVHTree, list[int]]]:
    """Identify the two continuous blade carriers by their source topology."""
    mesh = body.data
    mesh.calc_loop_triangles()
    parent = list(range(len(mesh.vertices)))

    def find(index: int) -> int:
        while parent[index] != index:
            parent[index] = parent[parent[index]]
            index = parent[index]
        return index

    for tri in mesh.loop_triangles:
        first, second, third = tri.vertices
        root = find(first)
        parent[find(second)] = root
        parent[find(third)] = root
    groups = {}
    for tri in mesh.loop_triangles:
        groups.setdefault(find(tri.vertices[0]), []).append(tri)
    carriers = {}
    for triangles in groups.values():
        if len(triangles) <= 4000:
            continue
        indices = {i for tri in triangles for i in tri.vertices}
        mean = sum(mesh.vertices[i].co.z for i in indices) / len(indices)
        side = 1 if mean > 0 else -1
        if side in carriers:
            raise ValueError("Ambiguous pressure blade carrier")
        carriers[side] = _tree(body, triangles)
    if set(carriers) != set(SIGNS):
        raise ValueError("Missing actual pressure blade carrier")
    return carriers


def _seat(body, tree, polygons, y: float, z: float) -> float:
    point, normal, face, _ = tree.ray_cast(Vector((740, y, z)), Vector((-1, 0, 0)), 200.0)
    if point is None or normal.x < 0.5:
        raise ValueError(f"Missing pressure seat at {y}, {z}")
    polygon = body.data.polygons[polygons[face]]
    if body.data.materials[polygon.material_index].name != "Titanium":
        raise ValueError(f"Rack seat is outside the pressure blade at {y}, {z}")
    return point.x


def _pair(axis: int):
    name = f"Docking pylon axis {axis}"
    body, rack = (
        bpy.context.scene.objects[f"{name} / {material}"] for material in ("Titanium", "Pale alloy")
    )
    if body.matrix_world != rack.matrix_world or any(
        o.type != "MESH" or o.modifiers or o.data.users != 1 for o in (body, rack)
    ):
        raise ValueError(f"Unexpected rack or blade transform on {name}")
    return body, rack


def rebuild(crest: float = CREST, valley: float = VALLEY) -> dict:
    if not isfinite(crest) or not isfinite(valley) or not 0 < crest < 1 or not -1 < valley < 0:
        raise ValueError("Expected crest above and valley below the pressure seat")
    all_deltas = []
    for axis in AXES:
        body, rack = _pair(axis)
        panels = _panels(body.data)
        for sheet in panels.values():
            for index, point in sheet:
                body.data.vertices[index].co = point
        body.data.update()
        tree, faces = _blade_tree(body)
        for half in SIGNS:
            for side in SIGNS:
                nodes = _rack_nodes(rack.data, half, side)
                for index, (i, j) in nodes.items():
                    v = rack.data.vertices[index].co
                    y, z = rack_row(i, side, half)[j]
                    x = _seat(body, tree, faces, y, z) + (crest if i % 2 else valley)
                    all_deltas.append(dist(v, (x, y, z)))
                    v.x = x
                    # The saved y/z corners carry exact per-axis float precision.
                    # Preserve it after comparing each corner to its generated row.
                rack.data.update()
    return {
        "racks": 12,
        "shoulders": 24,
        "rack_corners": len(all_deltas),
        "max_delta_m": max(all_deltas),
    }


def check(crest: float = CREST, valley: float = VALLEY) -> dict:
    errors = []
    shoulder_contacts = 0
    triangle_contacts = 0
    exposed = 0
    for axis in AXES:
        body, rack = _pair(axis)
        panels = _panels(body.data)
        carriers = _pressure_branches(body)
        with_returns, all_faces = _blade_tree(body)
        for sheet in panels.values():
            ids = {i for i, _ in sheet}
            mesh = body.data
            sign = 1 if mesh.vertices[sheet[0][0]].co.z > 0 else -1
            blade, faces = carriers[sign]
            triangles = [
                tuple(t.vertices) for t in mesh.loop_triangles if ids.issuperset(t.vertices)
            ]
            if len(triangles) != len(sheet) - 2:
                raise ValueError("Unexpected shoulder sheet topology")
            panel = BVHTree.FromPolygons(
                [v.co for v in mesh.vertices], triangles, all_triangles=True
            )
            if not blade.overlap(panel):
                raise ValueError("A shoulder sheet no longer intersects its blade")
            triangle_contacts += 1
            for number, (index, _) in enumerate(sheet):
                v = body.data.vertices[index].co
                contact = _seat(body, blade, faces, v.y, v.z)
                if number % 2:
                    if abs(contact - v.x - DROP) > 0.001:
                        raise ValueError("A shoulder edge has lost its physical seat")
                    shoulder_contacts += 1
                elif contact >= v.x:
                    raise ValueError("A shoulder was flattened into the blade")
        for half in SIGNS:
            for side in SIGNS:
                for index, (i, _) in _rack_nodes(rack.data, half, side).items():
                    v = rack.data.vertices[index].co
                    x = _seat(body, with_returns, all_faces, v.y, v.z)
                    errors.append(abs(v.x - x - (crest if i % 2 else valley)))
                lining = bpy.context.scene.objects[f"Docking pylon axis {axis} / Recess"]
                graph = bpy.context.evaluated_depsgraph_get()
                pose = body.matrix_world
                direction = pose.to_3x3() @ Vector((-1, 0, 0))
                for z in (42.1, 44.0, 45.0, 45.5, 46.0, 46.38):
                    for y, expected in ((0.45, lining), (0.66, body), (1.5, body)):
                        start = pose @ Vector((730, y * side, z * half))
                        hit, _, _, _, obj, _ = bpy.context.scene.ray_cast(
                            graph, start, direction, distance=100
                        )
                        if not hit or obj != expected:
                            raise ValueError(f"Obstructed slot at {tuple(start)}")
                        exposed += 1
    if max(errors) > TOLERANCE:
        raise ValueError(f"Rack relief error: {max(errors)} m")
    return {
        "seat_error_m": max(errors),
        "shoulder_outer_seats": shoulder_contacts,
        "shoulder_direct_contacts": triangle_contacts,
        "clearance_rays": exposed,
    }
