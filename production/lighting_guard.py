"""Compare evaluated mesh and base shader state in two saved scenes without rendering."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from array import array
from pathlib import Path
from typing import Any

import bpy

State = dict[str, dict[str, str]]
EMISSION = {
    "BSDF_PRINCIPLED": {"Emission Color", "Emission Strength"},
    "EMISSION": {"Color", "Strength"},
}


def digest(value: Any) -> str:
    return hashlib.sha256(json.dumps(value, sort_keys=True, allow_nan=False).encode()).hexdigest()


def data_hash(items: Any, prop: str, width: int = 1, code: str = "i") -> str:
    values = array(code, [0]) * (width * len(items))
    if values:
        items.foreach_get(prop, values)
    return hashlib.sha256(values.tobytes()).hexdigest()


def mesh_state(mesh: Any) -> dict[str, str]:
    return {
        "positions": data_hash(mesh.vertices, "co", 3, "f"),
        "edges": data_hash(mesh.edges, "vertices", 2),
        "faces": data_hash(mesh.loops, "vertex_index"),
        "boundaries": data_hash(mesh.polygons, "loop_start"),
        "face slots": data_hash(mesh.polygons, "material_index"),
        "normals": data_hash(mesh.corner_normals, "vector", 3, "f"),
        "UVs": digest(
            [
                (uv.name, uv.active_render, data_hash(uv.uv, "vector", 2, "f"))
                for uv in mesh.uv_layers
            ]
        ),
    }


def value(data: Any) -> Any:
    if data is None or isinstance(data, (float, int, str, bool)):
        return data
    if isinstance(data, bpy.types.ID):
        return data.name_full
    return list(data)


def node_settings(node: Any) -> dict:
    # Follow links rather than hashing the whole node editor, including its layout.
    settings = {
        key: getattr(node, key)
        for key in (
            "operation",
            "blend_type",
            "data_type",
            "attribute_name",
            "uv_map",
            "interpolation",
            "extension",
            "projection",
            "vector_type",
            "space",
            "distribution",
            "noise_dimensions",
            "normalize",
            "use_clamp",
            "clamp_factor",
            "clamp_result",
            "subsurface_method",
        )
        if hasattr(node, key)
    }
    if getattr(node, "image", None):
        image = node.image
        settings["image"] = (image.name_full, image.filepath, image.colorspace_settings.name)
    if hasattr(node, "color_ramp"):
        ramp = node.color_ramp
        settings["ramp"] = (
            ramp.interpolation,
            ramp.color_mode,
            [(p.position, list(p.color)) for p in ramp.elements],
        )
    return settings


def shader(node: Any, seen: dict[int, str]) -> str:
    key = node.as_pointer()
    if key in seen:
        return seen[key]
    inputs = []
    for socket in node.inputs:
        if socket.name in EMISSION.get(node.type, set()):
            continue
        links = [
            (link.from_socket.identifier, shader(link.from_node, seen)) for link in socket.links
        ]
        inputs.append((socket.identifier, links or value(getattr(socket, "default_value", None))))
    outputs = []
    if node.type in {"RGB", "VALUE"}:
        outputs = [value(getattr(s, "default_value", None)) for s in node.outputs]
    group = []
    if node.type == "GROUP" and node.node_tree:
        group = [shader(n, seen) for n in node.node_tree.nodes if n.type == "GROUP_OUTPUT"]
    seen[key] = digest((node.bl_idname, node.mute, node_settings(node), inputs, outputs, group))
    return seen[key]


def material_state(mat: Any) -> str | None:
    if mat is None:
        return None
    tree = mat.node_tree
    if tree is None:
        return digest((mat.name_full, tuple(mat.diffuse_color), mat.metallic, mat.roughness))
    seen: dict[int, str] = {}
    roots = [
        (n.target, shader(n, seen))
        for n in tree.nodes
        if n.type == "OUTPUT_MATERIAL" and n.is_active_output
    ]
    if not roots:
        raise ValueError(f"Missing material output on {mat.name}")
    return digest((mat.name_full, mat.use_backface_culling, sorted(roots)))


def snapshot(scene: Any, collection: str | None = None) -> State:
    graph = bpy.context.evaluated_depsgraph_get()
    state: State = {}
    shaders: dict[str, str | None] = {}
    allowed = None if collection is None else set(bpy.data.collections[collection].all_objects)
    for original in scene.objects:
        if original.type != "MESH" or (allowed is not None and original not in allowed):
            continue
        obj = original.evaluated_get(graph)
        item = mesh_state(obj.data)
        item["pose"] = digest([list(row) for row in obj.matrix_world])
        item["visibility"] = digest((obj.hide_render, obj.visible_camera))
        names = []
        for slot in obj.material_slots:
            name = slot.material.name_full if slot.material else ""
            if name not in shaders:
                shaders[name] = material_state(slot.material)
            names.append(shaders[name])
        item["base materials"] = digest(names)
        state[obj.name_full] = item
    if not state:
        raise ValueError("No meshes in the requested scene and collection")
    return state


def differences(before: State, after: State) -> dict[str, list[str]]:
    changes = {}
    for name in sorted(before.keys() | after.keys()):
        if name not in before or name not in after:
            changes[name] = ["added" if name in after else "removed"]
        else:
            keys = [
                k
                for k in sorted(before[name].keys() | after[name].keys())
                if before[name].get(k) != after[name].get(k)
            ]
            if keys:
                changes[name] = keys
    return changes


def read_scene(path: Path, args: argparse.Namespace) -> State:
    bpy.ops.wm.open_mainfile(
        filepath=str(path.resolve(strict=True)), load_ui=False, use_scripts=False
    )
    scene = bpy.data.scenes[args.scene] if args.scene else bpy.context.scene
    bpy.context.window.scene = scene
    scene.frame_set(args.frame)
    return snapshot(scene, args.collection)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--scene", help="Exact scene name (default: saved active scene)")
    parser.add_argument("--frame", required=True, type=int, help="Blender frame number")
    parser.add_argument("--collection", help="Exact name, for scoped diagnosis only")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    if args.before.samefile(args.after):
        raise ValueError("Supply two separate saved projects")
    before = read_scene(args.before, args)
    after = read_scene(args.after, args)
    changed = differences(before, after)
    print(
        json.dumps(
            {
                "scene": args.scene,
                "frame": args.frame,
                "collection": args.collection,
                "control": str(args.before),
                "candidate": str(args.after),
                "meshes": len(before),
                "before": digest(before),
                "after": digest(after),
                "changes": changed,
            },
            sort_keys=True,
        )
    )
    if changed:
        raise ValueError(f"{len(changed)} mesh objects differ. Review as a construction change.")


if __name__ == "__main__":
    main()
