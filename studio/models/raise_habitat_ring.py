"""Thin the station's habitat ring on a copy: raise its underside, lower sails and wells."""

from __future__ import annotations

import argparse
import json
import sys
from math import radians
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))

import habitat_ring_sections as ring  # noqa: E402

HULL = "Habitat ring /"
WELLS = "lifeboat well"
KINDS = {
    "Habitat": "ring",
    "Small rooms": "ring",
    "Sail ": "saddle",
    "Ventral crossing": "casting",
    "Crossover": "arm",
}
LIGHTS = "Surface light / Habitat ring"
PLATE_UV = "Plate coordinates"


def kind_of(name: str) -> str | None:
    if name.startswith("Ventral crossing") and not name.endswith("Casting"):
        return None
    return next((kind for start, kind in KINDS.items() if name.startswith(start)), None)


def world_points(item: bpy.types.Object) -> np.ndarray:
    points = np.empty(len(item.data.vertices) * 3)
    item.data.vertices.foreach_get("co", points)
    matrix = np.array(item.matrix_world)
    return points.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]


def store_points(item: bpy.types.Object, points: np.ndarray) -> None:
    inverse = np.linalg.inv(np.array(item.matrix_world))
    local = points @ inverse[:3, :3].T + inverse[:3, 3]
    item.data.vertices.foreach_set("co", local.ravel())
    item.data.update()


def islands(mesh: bpy.types.Mesh) -> tuple[np.ndarray, int]:
    """Number the connected pieces and label every vertex with its piece."""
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
            names, piece = np.unique(label, return_inverse=True)
            return piece, len(names)
        label = lower


def extents(piece: np.ndarray, count: int, values: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Lowest and highest value of each column in every piece."""
    low = np.full((count, values.shape[1]), np.inf)
    high = -low
    np.minimum.at(low, piece, values)
    np.maximum.at(high, piece, values)
    return low, high


def remap(values: np.ndarray, table: ring.Table) -> np.ndarray:
    return np.interp(values, *np.transpose(table))


def along(points: np.ndarray, angle: float) -> tuple[np.ndarray, np.ndarray]:
    """Distance out along a bearing, and sideways from it."""
    c, s = np.cos(radians(angle)), np.sin(radians(angle))
    return points[:, 0] * c + points[:, 1] * s, points[:, 1] * c - points[:, 0] * s


def section_change(radius: np.ndarray, height: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Radial shift and new height for points of the ring's cross-section."""
    start, end = ring.BLEND
    outer = np.clip((radius - start) / (end - start), 0, 1)
    raised = outer * remap(height, ring.OUTER_HEIGHTS)
    raised += (1 - outer) * remap(height, ring.INNER_HEIGHTS)
    raised = np.where(height < ring.UNDERSIDE[0], height + ring.RISE, raised)
    raised = np.where(height > ring.TOP, height, raised)

    lip = np.clip((height - ring.BEVEL_TOP) / (ring.LIP_FOOT - ring.BEVEL_TOP), 0, 1)
    inner = (1 - lip) * remap(radius, ring.INNER_BEVEL) + lip * remap(radius, ring.INNER_LIP)
    inner = np.where(radius > ring.BEVEL_EDGE, ring.BEVEL_SHIFT, inner - radius)
    low, high = ring.INNER_FADE
    inner = inner * np.clip((high - height) / (high - low), 0, 1)
    shift = np.where(height > ring.TOP, 0, remap(height, ring.OUTER_SHIFT))
    return (1 - outer) * inner + outer * shift, raised


def shift_out(points: np.ndarray, distance: np.ndarray) -> np.ndarray:
    """Move away from the station's axis, but straight beside a sail so the hull stays on it."""
    radius = np.maximum(np.hypot(points[:, 0], points[:, 1]), 1)
    direction = points[:, :2] / radius[:, None]
    for angle in ring.SAIL_ANGLES:
        out, side = along(points, angle)
        beside = np.where(out > 0, np.clip((12 - np.abs(side)) / 3, 0, 1), 0)[:, None]
        axis = np.array((np.cos(radians(angle)), np.sin(radians(angle))))
        direction = (1 - beside) * direction + beside * axis
    return points[:, :2] + distance[:, None] * direction


def sail_heights(height: np.ndarray) -> np.ndarray:
    span = ring.SAIL_JOINT - ring.SAIL_FOOT
    return height + ring.RISE * np.clip((ring.SAIL_JOINT - height) / span, 0, 1)


def move_casting(points: np.ndarray) -> np.ndarray:
    radius, height, moved = np.hypot(points[:, 0], points[:, 1]), points[:, 2], points.copy()
    start, end = ring.CASTING_REACH
    side = (radius > start) & (radius < end) & (height > remap(radius, ring.CASTING_FLOOR))
    moved[side, 2] = np.maximum(height, remap(radius, ring.CASTING_TOP))[side]
    return moved


def move_arm(name: str, points: np.ndarray) -> np.ndarray:
    height, moved = points[:, 2], points.copy()
    for angle in ring.ARM_ANGLES:
        out, side = along(points, angle)
        axis = np.array((np.cos(radians(angle)), np.sin(radians(angle))))
        across = np.array((-axis[1], axis[0]))
        end = (np.abs(out - ring.ARM_END[0]) < 0.15) & (np.abs(side) < 46)
        end &= (height > 20) & (height < 29)
        moved[end, :2] += (ring.ARM_END[1] - out[end])[:, None] * axis
        moved[end, :2] -= (ring.ARM_SPREAD * side[end])[:, None] * across
        if name.endswith("Titanium"):
            corner = end & (np.abs(height - ring.ARM_CORNER_HEIGHT[0]) < 0.02) & (side < 0)
            moved[corner, 2] = ring.ARM_CORNER_HEIGHT[1]
        if name.endswith("Oxidized metal"):
            trim = (np.abs(out - ring.TRIM_END[0]) < 0.3) & (np.abs(side) > 20)
            trim &= (np.abs(side) < 36) & (height > 17.4) & (height < 18.8)
            moved[trim, :2] += (ring.TRIM_END[1] - out[trim])[:, None] * axis
    return moved


def move_ring(name: str, mesh: bpy.types.Mesh, points: np.ndarray) -> np.ndarray:
    radius, height, moved = np.hypot(points[:, 0], points[:, 1]), points[:, 2], points.copy()
    if WELLS in name:
        low = height < ring.SAIL_JOINT
        shift, raised = np.where(low, ring.WELL_SHIFT, 0), np.where(low, height + ring.RISE, height)
    else:
        shift, raised = section_change(radius, height)
    lower = (radius > 195) & (radius < 330) & (height > -60) & (height < ring.TOP)
    moved[lower, :2] = shift_out(points, shift)[lower]
    moved[lower, 2] = raised[lower]
    if name.startswith(HULL):
        move_rigid_pieces(mesh, points, moved)
    return moved


def move_rigid_pieces(mesh: bpy.types.Mesh, points: np.ndarray, moved: np.ndarray) -> None:
    """Carry wells and sails that are part of a hull mesh without bending them."""
    piece, count = islands(mesh)
    radius, height = np.hypot(points[:, 0], points[:, 1]), points[:, 2]
    low, high = extents(piece, count, np.c_[radius, height])
    well = ((low[:, 0] > 257) & (high[:, 0] < 264) & (high[:, 1] < 16))[piece]
    moved[well, :2] = shift_out(points, np.full(len(points), ring.WELL_SHIFT))[well]
    moved[well, 2] = height[well] + ring.RISE
    for angle in ring.SAIL_ANGLES:
        sail = sail_pieces(piece, count, np.c_[along(points, angle)], height)
        moved[sail] = points[sail]
        moved[sail, 2] = sail_heights(height[sail])


def sail_pieces(piece: np.ndarray, count: int, flat: np.ndarray, height: np.ndarray) -> np.ndarray:
    low, high = extents(piece, count, np.c_[flat, height])
    reach = np.maximum(high[:, 2] - ring.SAIL_JOINT, ring.SAIL_JOINT - low[:, 2])
    slim = (np.abs(low[:, 1]) < 10) & (np.abs(high[:, 1]) < 10)
    hull = (high[:, 0] < 290) & (reach < 22.5) & (low[:, 0] > 276)
    return (slim & (low[:, 0] > 240) & (high[:, 0] < 325) & (reach > 21.5) & ~hull)[piece]


def stretch_plates(mesh: bpy.types.Mesh, points: np.ndarray, changed: np.ndarray) -> None:
    """Plate coordinates are metres along and up, so a taller side wall needs its new heights."""
    layer = mesh.uv_layers[PLATE_UV].data
    for face in mesh.polygons:
        if abs(face.normal.z) < 0.3 and changed[list(face.vertices)].any():
            for loop in face.loop_indices:
                layer[loop].uv[1] = points[mesh.loops[loop].vertex_index, 2]


def carry_point(point: np.ndarray, base: float) -> np.ndarray:
    world = np.array([[point[0], point[1], point[2] + base]])
    shift, raised = section_change(np.hypot(world[:, 0], world[:, 1]), world[:, 2])
    return np.array([*shift_out(world, shift)[0], raised[0] - base])


def carry_lights() -> int:
    """Lit windows are painted at stored places in the hull's materials. Move them with it."""
    carried = 0
    base = bpy.data.objects[f"{HULL} Titanium"].matrix_world.translation.z
    trees = [t for t in bpy.data.node_groups if t.name.startswith(LIGHTS)]
    for node in (n for t in trees for n in t.nodes if n.type == "GROUP" and "Center" in n.inputs):
        names = ("Center", "Side / m", "Rise / m", "Normal")
        center, side, rise, normal = (np.array(node.inputs[n].default_value) for n in names)
        if center[2] + base > ring.TOP:
            continue
        new_side = (carry_point(center + side, base) - carry_point(center - side, base)) / 2
        new_rise = (carry_point(center + rise, base) - carry_point(center - rise, base)) / 2
        face = np.cross(new_side, new_rise)
        face *= np.sign(face @ normal) / np.linalg.norm(face)
        for name, value in zip(
            names, (carry_point(center, base), new_side, new_rise, face), strict=True
        ):
            node.inputs[name].default_value = value
        carried += 1
    return carried


def underside() -> float:
    """Height of the flat plates under the ring, taken from the largest level area."""
    item = bpy.data.objects[f"{HULL} Titanium"]
    points = world_points(item)
    areas: dict[float, float] = {}
    for face in item.data.polygons:
        spot = points[list(face.vertices)]
        radius = np.hypot(*spot[:, :2].mean(0))
        if np.ptp(spot[:, 2]) < 0.05 and 238 < radius < 272 and spot[0, 2] < 30:
            level = round(float(spot[0, 2]), 1)
            areas[level] = areas.get(level, 0) + face.area
    if not areas:
        raise ValueError("No level plates under the habitat ring")
    return max(areas, key=lambda level: areas[level])


def named(*starts: str) -> list[bpy.types.Object]:
    return [o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(starts)]


def sail_tips() -> dict[int, float]:
    points = np.concatenate([world_points(item) for item in named(HULL)])
    tips = {}
    for angle in ring.SAIL_ANGLES:
        out, side = along(points, angle)
        tips[angle] = round(float(points[(out > 250) & (np.abs(side) < 10), 2].min()), 2)
    return tips


def move_item(item: bpy.types.Object, kind: str) -> bool:
    points = world_points(item)
    if not len(points):
        return False
    if kind == "ring":
        moved = move_ring(item.name, item.data, points)
    elif kind == "casting":
        moved = move_casting(points)
    elif kind == "arm":
        moved = move_arm(item.name, points)
    else:
        moved = np.c_[points[:, :2], sail_heights(points[:, 2])]
    changed = np.linalg.norm(moved - points, axis=1) > 1e-6
    if not changed.any():
        return False
    if item.data.shape_keys:
        raise ValueError(f"Shape keys would undo the change: {item.name}")
    if kind == "casting":
        stretch_plates(item.data, moved, changed)
    store_points(item, moved)
    return True


def raise_ring() -> dict[str, int]:
    found = underside()
    if abs(found - ring.UNDERSIDE[0]) > 0.15:
        raise ValueError(f"The ring's underside is at {found} m, not {ring.UNDERSIDE[0]}")
    before = sail_tips()
    done: set[str] = set()
    changed = {"ring": 0, "saddle": 0, "casting": 0, "arm": 0}
    for item in bpy.context.scene.objects:
        kind = kind_of(item.name)
        if item.type != "MESH" or kind is None or item.data.name in done:
            continue
        done.add(item.data.name)
        changed[kind] += move_item(item, kind)
    after = sail_tips()
    if any(abs(after[angle] - before[angle] - ring.RISE) > 0.05 for angle in before):
        raise ValueError(f"Lower sails moved from {before} to {after}")
    return changed | {"lights": carry_lights()}


def surface(items: list[bpy.types.Object]) -> BVHTree:
    points, faces, count = [], [], 0
    for item in items:
        points.append(world_points(item))
        faces += [tuple(count + v for v in face.vertices) for face in item.data.polygons]
        count += len(points[-1])
    return BVHTree.FromPolygons(np.concatenate(points).tolist(), faces)


def check() -> dict[str, object]:
    """Inspect the open file: underside, and which parts still meet the hull."""
    height = underside()
    if abs(height - ring.UNDERSIDE[1]) > 0.15:
        raise ValueError(f"The ring's underside is at {height} m, not {ring.UNDERSIDE[1]}")
    body = surface(named(HULL))
    joined = {
        "core links": named("Core link"),
        "castings": [o for o in named("Ventral crossing") if o.name.endswith("Casting")],
        "saddles": [o for o in named("Sail ") if o.name.endswith("Sail saddle")],
        "wells": [o for o in named("Habitat") if WELLS in o.name],
    }
    loose = [o.name for items in joined.values() for o in items if not surface([o]).overlap(body)]
    if loose:
        raise ValueError(f"Parts do not meet the ring: {loose}")
    return {
        "underside": height,
        "sail_tips": sail_tips(),
        "joined": {name: len(items) for name, items in joined.items()},
    }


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
        result["raise"] = raise_ring()
        bpy.context.view_layer.update()
    result["check"] = check()
    if path is not None:
        bpy.ops.wm.save_as_mainfile(
            filepath=str(path), relative_remap=False, compress=True, copy=True
        )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
