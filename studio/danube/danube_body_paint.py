"""Unwrap only the outer bands of the pressure hull and the actual sliding leaf."""

from __future__ import annotations

from collections import Counter, defaultdict

import bpy
import danube_body_uv as sheet
import danube_roofline as roof
import danube_wing as wing
from courier_finish import local_transform
from danube_sections import HALF_LENGTH, SECTIONS, SKIN, WALL_EDGE, Point
from mathutils import Vector
from mathutils.kdtree import KDTree

PaintPlan = dict[int, str]


def _frames(root: bpy.types.Object, obj: bpy.types.Object) -> dict[int, tuple[int, int]]:
    # Identify outer wall vertices before the lower stern is set back. A
    # position or normal test alone could paint the inside of a window rebate.
    basis = local_transform(obj, root)
    tree = KDTree(len(obj.data.vertices))
    for v in obj.data.vertices:
        tree.insert(basis @ v.co, v.index)
    tree.balance()
    indices: dict[int, tuple[int, int]] = {}
    for side in (-1, 1):
        for i, f in enumerate(SECTIONS):
            pts = f.row(side)
            if roof.DECK[0][0] <= f.s <= roof.DECK[-1][0]:
                upper = roof.section(f, side, False)
                pts[: len(upper)] = upper
            for j, p in enumerate(pts):
                _, k, d = tree.find(Vector(p))
                # The original sliding door spans several intermediate frames.
                if d > 1e-5:
                    if j in (WALL_EDGE, WALL_EDGE + 1):
                        continue
                    raise ValueError(f"Missing exterior rail {side} {f.s} {j} at {p}")
                if indices.setdefault(k, (i, j)) != (i, j):
                    raise ValueError("Ambiguous exterior rail")
    return indices


def plan(root: bpy.types.Object) -> PaintPlan:
    obj = bpy.data.objects[SKIN]
    mesh = obj.data
    tags = _frames(root, obj)
    faces = {}
    for face in mesh.polygons:
        label = mesh.materials[face.material_index].name
        c = face.center
        side = "port" if c.x < 0 else "starboard"
        # Face fans beside the two side windows and around the sliding door
        # share the exterior streaks. Leave the wall thickness and gasket bare.
        if (
            label == "Danube bow / Hull"
            and abs(c.x) > 2.22
            and abs(face.normal.x) > 0.65
            and c.x * face.normal.x > 0
            and -0.13 < c.z < 2.36
            and HALF_LENGTH - c.y < 22.5
        ):
            faces[face.index] = side
        if not all(i in tags for i in face.vertices):
            continue
        stations, bands = zip(*(tags[i] for i in face.vertices), strict=True)
        if min(stations) == max(stations) or max(bands) - min(bands) != 1:
            continue
        j = min(bands)
        if j == 0 and label.endswith("Coaming") and c.y > 9:
            # The flat ledge has its own enamel and remains a measured face.
            continue
        if j < 9:
            faces[face.index] = "bow" if SECTIONS[max(stations)].s <= 4.46 else "roof"
        elif j < 19:
            faces[face.index] = side
        else:
            faces[face.index] = "keel"
    return faces


def _frame(mesh: bpy.types.Mesh, mapped: PaintPlan) -> None:
    # Separate enamel on the flat deck and the pane seats. Neither the
    # diagonal cast shadow nor the photographed highlights are pigment.
    for source, label, tone, rough in (
        ("Coaming", "Shelf coaming", (0.286, 0.265, 0.232), 0.540),
        ("Window reveal", "Window reveal", (0.372, 0.341, 0.287), 0.461),
    ):
        old = mesh.materials.find("Danube bow / " + source)
        subset = [
            f
            for f in mesh.polygons
            if f.material_index == old
            and f.index not in mapped
            and f.center.y >= 8.48
            and abs(f.center.x) <= 1.30
            and f.center.z > 1.025
        ]
        if not subset or (source == "Coaming" and len(subset) != 6):
            raise ValueError(f"Missing cockpit faces for {label}")
        mat = wing._finish(sheet.PREFIX + "Bow " + label, tone, rough)
        mat.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.19
        slot = len(mesh.materials)
        mesh.materials.append(mat)
        for f in subset:
            f.material_index = slot
            if source == "Window reveal" and f.normal.z > 0.54:
                f.use_smooth = True


def _soften_leading_edge(mesh: bpy.types.Mesh, neighbours: dict) -> None:
    # The outer closure stops at the datum. Leave its inner twin flat.
    (face,) = [
        f
        for f in mesh.polygons
        if abs(f.center.y - HALF_LENGTH) < 1e-5 and f.normal.y > 0.9999 and len(f.vertices) > 8
    ]
    if len(face.vertices) != 50:
        raise ValueError("Unexpected nose perimeter")
    face.use_smooth = True
    edges = set(face.edge_keys)
    count = 0
    for e in mesh.edges:
        if e.key not in edges:
            continue
        a, b = neighbours[e.key]
        other = b if a == face else a
        if other.use_smooth and face.normal.dot(other.normal) > 0.57:
            e.use_edge_sharp = False
            count += 1
    if count != 48:
        raise ValueError(f"Changed tip joins: {count}")


def _edge_breaks(mesh: bpy.types.Mesh, mapped: PaintPlan) -> None:
    # The shoulder and nose turn in several short sections. Share their
    # reflection across the seams and keep the cockpit sill and chines crisp.
    neighbours = defaultdict(list)
    for f in mesh.polygons:
        if f.index in mapped:
            f.use_smooth = True
        for key in f.edge_keys:
            neighbours[key].append(f)
    for e in mesh.edges:
        a, b = neighbours[e.key]
        if a.index in mapped and b.index in mapped:
            # The front downturn rounds into the tip. Keep the hard ledge
            # and the two changes of plane in the coaming isolated.
            nose = a.center.y > 11.22 and b.center.y > 11.22
            e.use_edge_sharp = a.normal.dot(b.normal) < (0.820 if nose else 0.938)
        elif a.index in mapped or b.index in mapped:
            e.use_edge_sharp = True
        elif a.use_smooth and b.use_smooth and min(a.center.y, b.center.y) > 8.48:
            e.use_edge_sharp = a.normal.dot(b.normal) < 0.93
    _soften_leading_edge(mesh, neighbours)


def _assign(
    obj: bpy.types.Object, points: list[Point], plan: PaintPlan, material: bpy.types.Material
) -> dict:
    mesh = obj.data
    mapped = {}

    def coords(i: int, vertex: int):
        face = mesh.polygons[i]
        turn = 0.0
        position = points[vertex]
        if obj.name != SKIN:
            edge = min(points[k][0] for k in face.vertices)
            x, y, z = position
            if abs(face.normal.y) > 0.95:
                turn = face.normal.y * (edge - x)
            elif abs(face.normal.z) > 0.95:
                # Carry the enamel over the outer skin of the operating
                # door. The trim facing the cabin keeps its original finish.
                depth = x - edge
                if not 0 <= depth <= 0.023:
                    raise ValueError(f"Unexpected hatch fold on {obj.name}")
                position = (x, y, z + face.normal.z * depth)
        return sheet.uv(plan[i], position, turn=turn)

    mesh.calc_loop_triangles()
    areas = defaultdict(list)
    for tr in mesh.loop_triangles:
        if tr.polygon_index not in plan:
            continue
        (x, y), (u, v), (s, t) = [coords(tr.polygon_index, i) for i in tr.vertices]
        areas[tr.polygon_index].append((u - x) * (t - y) - (s - x) * (v - y))
    # Grazing faces that turn away from this particular chart retain their
    # flat paint. No inverted, folded or zero-area face receives a decal.
    for i, values in areas.items():
        if min(values) > 1e-11:
            mapped[i] = plan[i]
    if not mapped:
        raise ValueError(f"Missing mapped faces on {obj.name}")
    slot = mesh.materials.find(material.name)
    if slot < 0:
        slot = len(mesh.materials)
        mesh.materials.append(material)
    layer = mesh.uv_layers.get(sheet.UV) or mesh.uv_layers.new(name=sheet.UV, do_init=False)
    for i, chart in mapped.items():
        f = mesh.polygons[i]
        f.material_index = slot
        for k in f.loop_indices:
            uv = coords(i, mesh.loops[k].vertex_index)
            if sheet.chart_at(*uv) != chart:
                raise ValueError(f"Bad {chart} unwrap {i} at {uv}")
            layer.uv[k].vector = uv
    if obj.name == SKIN:
        _frame(mesh, mapped)
        _edge_breaks(mesh, mapped)
    mesh.update()
    return {
        "faces": dict(Counter(mapped.values())),
        "flat_turns": sorted(plan.keys() - mapped.keys()),
    }


def apply(root: bpy.types.Object, material: bpy.types.Material, outer: PaintPlan) -> dict:
    result = {}
    for obj in [
        bpy.data.objects[SKIN],
        *sorted(bpy.data.objects[sheet.HATCH].children, key=lambda o: o.name),
    ]:
        transform = local_transform(obj, root)
        points = [tuple(transform @ v.co) for v in obj.data.vertices]
        if obj.name == SKIN:
            choice = outer
        else:
            choice = {
                f.index: "port"
                for f in obj.data.polygons
                if (f.normal.x < -0.95 and (transform @ f.center).x < -2.590)
                or (
                    max(abs(f.normal.y), abs(f.normal.z)) > 0.95
                    and max(points[i][0] for i in f.vertices) < -2.59
                )
                or (
                    abs(f.normal.y) > 0.95
                    and (transform @ f.center).x < -2.584
                    and min(points[i][2] for i in f.vertices) <= 0.46
                    and max(points[i][2] for i in f.vertices) >= 0.43
                )
            }
        result[obj.name] = _assign(obj, points, choice, material)
    return result
