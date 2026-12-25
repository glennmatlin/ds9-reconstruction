"""Rebuild the station's lower core on a copy: steps, stage, drum, neck, saucer and columns."""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from math import radians
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))

import lower_core_sections as sections  # noqa: E402
import lower_core_solids as solids  # noqa: E402

CORE = "Lower core and fusion reactor /"
FAMILIES = (
    CORE,
    "Fusion saucer",
    "Thermal collars / Fitted nickel",
    "Lower core terraces ·",
    "Reactor access grids",
)
NEVER_COLUMNS = ("Lower core terraces", "Fusion saucer", "Thermal")
NEW = "Lower core rebuild"
RETIRED = "Replaced by lower core rebuild"
SUPPLIED_COLUMN_RADIUS = 60
MATERIALS = {
    "Lower core recess": ("Oxidized metal",),
    "Lower core seams": ("Plate / recessed seam",),
    "Lower core window collars": ("Hull trim satin", "Titanium", "Hull gasket graphite"),
    "Lower core window lights": (
        "Terrace window / tint 1",
        "Terrace window / tint 1 / photographed circuit 4",
        "Terrace window / tint 2 / photographed circuit 3",
        "Terrace window / tint 1 / photographed circuit 2",
    ),
}
BEVELS = {
    "Lower core braces and rails": 0.12,
    "Lower core drum": 0.1,
    "Lower core neck": 0.1,
    "Saucer rim plates": 0.1,
}
# Mean radius of each part, which sets the scale of its plate texture.
CHART_RADII = {
    "Lower core foot ring": 90,
    "Lower core recess": 80,
    "Lower core terraces": 78,
    "Lower core stage": 48,
    "Lower core drum": 24,
    "Lower core neck": 18,
    "Saucer top and rim": 60,
    "Saucer rim plates": 72,
}
SHARP = radians(24)
# Main parts from the mantle down. Each one is seated in the next.
CHAIN = tuple(sections.RINGS)
CARRIERS = (*CHAIN, "Saucer rim plates", "Column feet")


def world_points(item: bpy.types.Object) -> np.ndarray:
    points = np.empty(len(item.data.vertices) * 3)
    item.data.vertices.foreach_get("co", points)
    matrix = np.array(item.matrix_world)
    return points.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]


def islands(mesh: bpy.types.Mesh) -> np.ndarray:
    """Label every vertex with the lowest index in its connected piece."""
    label = np.arange(len(mesh.vertices))
    edges = np.empty(len(mesh.edges) * 2, int)
    mesh.edges.foreach_get("vertices", edges)
    a, b = edges.reshape(-1, 2).T
    while True:
        lower = label.copy()
        np.minimum.at(lower, a, label[b])
        np.minimum.at(lower, b, label[a])
        lower = lower[lower]
        if (lower == label).all():
            return label
        label = lower


def remap(values: np.ndarray, table: sections.Section) -> np.ndarray:
    return np.interp(values, *np.transpose(table))


@dataclass
class Pieces:
    """Masks over one supplied object's vertices. Every connected piece is in one mask."""

    above: np.ndarray
    column: np.ndarray
    panel: np.ndarray
    probe: np.ndarray
    axis: np.ndarray

    @property
    def retired(self) -> np.ndarray:
        return ~(self.above | self.column | self.panel | self.probe)


def classify(item: bpy.types.Object, points: np.ndarray) -> Pieces:
    label = islands(item.data)
    count = len(points)

    def by_piece(values: np.ndarray, reduce: np.ufunc) -> np.ndarray:
        start = np.inf if reduce is np.minimum else -np.inf
        best = np.full((count, *values.shape[1:]), start)
        reduce.at(best, label, values)
        return best[label]

    low, high = by_piece(points, np.minimum), by_piece(points, np.maximum)
    span = np.hypot(*(high - low)[:, :2].T)
    radius = np.hypot(points[:, 0], points[:, 1])
    reach = by_piece(radius, np.maximum)
    axes = np.array([solids.polar(a, SUPPLIED_COLUMN_RADIUS, 0)[:2] for a in sections.SECTORS])
    offsets = np.hypot(*(points[:, None, :2] - axes[None]).transpose(2, 0, 1))
    axis = offsets.argmin(1)
    offset = offsets[np.arange(count), axis]

    above = low[:, 2] > 4
    below = ~above & (low[:, 2] < -119.6)
    probe = below & (reach < 13)
    panel = below & ~probe & (reach < 65.3)
    column = ~above & ~below & (by_piece(offset, np.maximum) < 8.3) & (span < 18)
    column &= (high[:, 2] < -34.5) & ~((low[:, 2] > -36) & (radius > 66))
    if item.name.startswith(NEVER_COLUMNS):
        column[:] = False
    # New pipes replace the thin supplied ones around each column.
    if item.name == f"{CORE} Titanium":
        column &= ~((by_piece(offset, np.minimum) > 4.3) & (span < 3))
    return Pieces(above, column, panel, probe, axis)


def move(points: np.ndarray, pieces: Pieces) -> np.ndarray:
    """Send the kept columns, louvre panels and probe to their measured places."""
    moved = points.copy()
    x, z = points[:, :2], points[:, 2]

    at = pieces.column
    axes = np.array([solids.polar(a, SUPPLIED_COLUMN_RADIUS, 0)[:2] for a in sections.SECTORS])
    center = axes[pieces.axis]
    placed = center * sections.COLUMN_RADIUS / SUPPLIED_COLUMN_RADIUS
    slim = remap(z, sections.COLUMN_SCALE)[:, None]
    moved[at, :2] = (placed + (x - center) * slim)[at]
    moved[at, 2] = remap(z[at], sections.COLUMN_HEIGHTS)

    at = pieces.panel
    radius = np.hypot(*x.T)
    fitted = remap(radius, sections.PANEL_RADII)
    drop = remap(fitted, sections.UNDERSIDE[::-1]) - remap(radius, sections.PANEL_PROFILE)
    moved[at, :2] = (x * (fitted / np.maximum(radius, 1e-6))[:, None])[at]
    moved[at, 2] = (z + drop)[at]

    moved[pieces.probe, 2] = remap(z[pieces.probe], sections.PROBE_HEIGHTS)
    return moved


def match_hull(mesh: bpy.types.Mesh, chosen: np.ndarray) -> None:
    """Give the columns and upper ring the same metal as the new parts."""
    slots = {m.name: i for i, m in enumerate(mesh.materials)}
    plain = {
        i: slots.get(m.name.split(" / ")[-1], i)
        for i, m in enumerate(mesh.materials)
        if m.name.startswith(("Lower thermal housing", "Reactor casting / shaft"))
    }
    for face in mesh.polygons:
        if chosen[face.vertices[0]]:
            face.material_index = plain.get(face.material_index, face.material_index)


def refit(item: bpy.types.Object, retired: bpy.types.Collection) -> str | None:
    """Fit one supplied object, or hide it when nothing of it remains."""
    points = world_points(item)
    pieces = classify(item, points)
    gone = pieces.retired
    if gone.all():
        for owner in list(item.users_collection):
            owner.objects.unlink(item)
        retired.objects.link(item)
        item.hide_render = True
        return "retired"
    if pieces.above.all():
        return None
    mesh = item.data
    if mesh.users != 1 or item.modifiers:
        raise ValueError(f"Expected a plain, unshared mesh: {item.name}")
    match_hull(mesh, pieces.column | pieces.above)
    matrix = np.array(item.matrix_world)
    local = (move(points, pieces) - matrix[:3, 3]) @ np.linalg.inv(matrix[:3, :3]).T
    mesh.vertices.foreach_set("co", local.ravel())
    work = bmesh.new()
    work.from_mesh(mesh)
    work.verts.ensure_lookup_table()
    bmesh.ops.delete(work, geom=[work.verts[i] for i in np.flatnonzero(gone)], context="VERTS")
    work.to_mesh(mesh)
    work.free()
    mesh.update()
    return "fitted"


def move_probe_glow() -> int:
    """The probe glass fades by world height, so its limits move with the windows."""
    moved = 0
    for material in bpy.data.materials:
        if not material.name.startswith("Axial glass"):
            continue
        for node in material.node_tree.nodes:
            links = node.inputs["Value"].links if node.type == "MAP_RANGE" else ()
            if not links or links[0].from_socket.name != "Z":
                continue
            for name in ("From Min", "From Max"):
                height = node.inputs[name].default_value
                if not -187 < height < -138:
                    raise ValueError(f"Unexpected glow height in {material.name}")
                node.inputs[name].default_value = sections.interpolate(
                    height, sections.PROBE_HEIGHTS
                )
            moved += 1
    return moved


def chart(mesh: bpy.types.Mesh, points: np.ndarray, name: str) -> None:
    """Unwrap about the station axis in metres, without splitting a face at the join."""
    corners = np.empty(len(mesh.loops), int)
    mesh.loops.foreach_get("vertex_index", corners)
    first = np.empty(len(mesh.polygons), int)
    mesh.polygons.foreach_get("loop_start", first)
    face = np.searchsorted(first, np.arange(len(corners)), side="right") - 1
    x, y, z = points[corners].T
    angle, radius = np.degrees(np.arctan2(y, x)), np.hypot(x, y)
    start = angle[first][face]
    angle = start + (angle - start + 180) % 360 - 180
    across = np.radians(angle) * CHART_RADII.get(name, 60)
    along = radius + z if name == "Saucer top and rim" else z - radius * 0.4
    layer = mesh.uv_layers.new(name="Plate coordinates")
    layer.data.foreach_set("uv", np.c_[across, along].ravel())


def add_object(name: str, solid: solids.Solid, collection: bpy.types.Collection) -> None:
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(solid.vertices, [], solid.faces)
    for material in MATERIALS.get(name, ("Titanium",)):
        mesh.materials.append(bpy.data.materials[material])
    mesh.polygons.foreach_set("material_index", solid.materials)
    work = bmesh.new()
    work.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(work, faces=work.faces)
    work.to_mesh(mesh)
    work.free()
    item = bpy.data.objects.new(name, mesh)
    collection.objects.link(item)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.set_sharp_from_angle(angle=SHARP)
    chart(mesh, np.array(solid.vertices), name)
    if name in BEVELS:
        edge = item.modifiers.new("Edge break", "BEVEL")
        edge.width, edge.segments = BEVELS[name], 2
        edge.limit_method, edge.angle_limit = "ANGLE", SHARP
        edge.harden_normals = True
        weighted = item.modifiers.new("Face normals", "WEIGHTED_NORMAL")
        weighted.keep_sharp, weighted.weight = True, 100


def hidden_names() -> set[str]:
    return {o.name for c in bpy.data.collections if c.hide_render for o in c.objects}


def rebuild() -> dict[str, object]:
    if NEW in bpy.data.collections:
        raise ValueError("This file already has the rebuilt lower core")
    scene, hidden = bpy.context.scene, hidden_names()
    supplied = [
        o
        for o in scene.objects
        if o.type == "MESH" and o.name.startswith(FAMILIES) and o.name not in hidden
    ]
    if not supplied:
        raise ValueError("Open Station.blend before running the builder")
    retired = bpy.data.collections.new(RETIRED)
    scene.collection.children.link(retired)
    retired.hide_render = retired.hide_viewport = True
    added = bpy.data.collections.new(NEW)
    scene.collection.children.link(added)
    outcome = [refit(item, retired) for item in supplied]
    glow = move_probe_glow()
    parts = solids.build()
    for name, solid in parts.items():
        add_object(name, solid, added)
    return {
        "added": len(parts),
        "fitted": outcome.count("fitted"),
        "retired": outcome.count("retired"),
        "glow_materials": glow,
    }


def surface(points: np.ndarray, faces: list[tuple[int, ...]]) -> BVHTree:
    return BVHTree.FromPolygons(points.tolist(), faces)


def pieces_of(item: bpy.types.Object) -> list[BVHTree]:
    points, label = world_points(item), islands(item.data)
    groups: dict[int, list[tuple[int, ...]]] = {}
    for face in item.data.polygons:
        groups.setdefault(int(label[face.vertices[0]]), []).append(tuple(face.vertices))
    trees = []
    for faces in groups.values():
        used = np.unique(np.concatenate(faces))
        trees.append(surface(points[used], [tuple(np.searchsorted(used, f)) for f in faces]))
    return trees


def check() -> dict[str, object]:
    """Inspect the open file: closed parts, seated joints, columns and small pieces."""
    if NEW not in bpy.data.collections:
        raise ValueError("This file does not have the rebuilt lower core")
    items = {o.name: o for o in bpy.data.collections[NEW].objects}
    for name, item in items.items():
        work = bmesh.new()
        work.from_mesh(item.data)
        closed = all(e.is_manifold for e in work.edges) and work.calc_volume(signed=True) > 0
        work.free()
        if not closed:
            raise ValueError(f"Open or inverted part: {name}")

    trees = {
        name: surface(
            world_points(items[name]), [tuple(f.vertices) for f in items[name].data.polygons]
        )
        for name in CARRIERS
    }
    supplied = [
        bpy.data.objects[f"{CORE} {n}"] for n in ("Titanium", "Pale alloy", "Oxidized metal")
    ]
    kept = [(o, world_points(o)) for o in supplied]

    def part(item: bpy.types.Object, chosen: np.ndarray, points: np.ndarray) -> BVHTree:
        faces = [tuple(f.vertices) for f in item.data.polygons if chosen[f.vertices[0]]]
        return surface(points, faces)

    def meets(tree: BVHTree, others: list[BVHTree]) -> bool:
        return any(tree.overlap(other) for other in others)

    joints = {
        f"{a} / {b}": meets(trees[a], [trees[b]]) for a, b in zip(CHAIN, CHAIN[1:], strict=False)
    }
    joints["Saucer rim plates / saucer"] = meets(trees["Saucer rim plates"], [trees[CHAIN[-1]]])
    joints["Foot ring / mantle"] = meets(
        trees[CHAIN[0]], [part(o, p[:, 2] > 4, p) for o, p in kept]
    )
    joints["Saucer / louvre panels"] = meets(
        trees[CHAIN[-1]],
        [part(o, (p[:, 2] < -119) & (np.hypot(p[:, 0], p[:, 1]) > 58), p) for o, p in kept],
    )
    feet = items["Column feet"]
    for angle in sections.SECTORS:
        axis = np.array(solids.polar(angle, sections.COLUMN_RADIUS, 0)[:2])

        def near(points: np.ndarray, axis: np.ndarray = axis) -> np.ndarray:
            offset = np.hypot(*(points[:, :2] - axis).T)
            return (offset < 7) & (points[:, 2] < -48.3) & (points[:, 2] > -113)

        shaft = [part(o, near(p), p) for o, p in kept]
        points = world_points(feet)
        foot = part(feet, near(points), points)
        joints[f"Column {angle} / steps"] = meets(trees["Lower core terraces"], shaft)
        joints[f"Column {angle} / foot"] = meets(foot, shaft)
        joints[f"Column {angle} / saucer"] = meets(foot, [trees[CHAIN[-1]]])
    loose = [name for name, ok in joints.items() if not ok]
    if loose:
        raise ValueError(f"Parts do not meet: {loose}")

    # A small piece is seated on a main part, or on a piece that is itself seated.
    small = [t for name, item in items.items() if name not in CARRIERS for t in pieces_of(item)]
    carriers = list(trees.values())
    seated = [t for t in small if meets(t, carriers)]
    waiting = [t for t in small if not meets(t, carriers)]
    floating = [t for t in waiting if not meets(t, seated)]
    if floating:
        raise ValueError(f"{len(floating)} small pieces float free")
    return {"closed_parts": len(items), "joints": len(joints), "seated_pieces": len(small)}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Unused .blend destination")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    if not bpy.data.filepath:
        raise ValueError("Open a station file before running the builder")
    result = {}
    path = args.output.resolve() if args.output is not None else None
    if path is not None:
        if path.suffix != ".blend" or path.exists() or not path.parent.is_dir():
            raise ValueError("Specify an unused .blend file in an existing directory")
        result["rebuild"] = rebuild()
        bpy.context.view_layer.update()
    result["check"] = check()
    if path is not None:
        bpy.ops.wm.save_as_mainfile(
            filepath=str(path), relative_remap=False, compress=True, copy=True
        )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
