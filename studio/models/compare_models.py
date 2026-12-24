"""Compare saved meshes and packed image identities across a component rebuild."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from array import array
from pathlib import Path

import bpy


def _digest_data(data, property_name: str, size: int, kind: str) -> str:
    values = array(kind, [0]) * (size * len(data))
    data.foreach_get(property_name, values)
    return hashlib.sha256(values).hexdigest()


def _mesh_signature(obj: bpy.types.Object) -> dict:
    mesh = obj.data
    return {
        "positions": _digest_data(mesh.vertices, "co", 3, "f"),
        "indices": _digest_data(mesh.loops, "vertex_index", 1, "i"),
        "polygon_sizes": _digest_data(mesh.polygons, "loop_total", 1, "i"),
        "material_indices": _digest_data(mesh.polygons, "material_index", 1, "i"),
        "materials": [m.name if m else None for m in mesh.materials],
        "uv_layers": {uv.name: _digest_data(uv.uv, "vector", 2, "f") for uv in mesh.uv_layers},
        "groups": [
            (
                group.name,
                [
                    (v.index, g.weight)
                    for v in mesh.vertices
                    for g in v.groups
                    if g.group == group.index
                ],
            )
            for group in obj.vertex_groups
        ],
        "custom_normal": _digest_data(mesh.attributes["custom_normal"].data, "value", 2, "i")
        if "custom_normal" in mesh.attributes
        else None,
    }


def snapshot() -> dict:
    return {
        "objects": {
            obj.name: {
                "type": obj.type,
                "parent": obj.parent.name if obj.parent else None,
                "transform": tuple(tuple(row) for row in obj.matrix_world),
                "mesh": _mesh_signature(obj) if obj.type == "MESH" else None,
            }
            for obj in bpy.context.scene.objects
        },
        "packed_images": {
            image.name: [
                (p.filepath, hashlib.sha256(p.packed_file.data).hexdigest())
                for p in image.packed_files
            ]
            for image in bpy.data.images
            if image.packed_files
        },
    }


def compare(before: dict, after: dict, meshes: set[str], images: set[str]) -> dict:
    if before["objects"].keys() != after["objects"].keys():
        raise ValueError("Object inventory changed")
    if before["packed_images"].keys() != after["packed_images"].keys():
        raise ValueError("Packed image inventory changed")
    if not meshes <= before["objects"].keys() or not images <= before["packed_images"].keys():
        raise ValueError("Unknown change permission")
    altered = []
    for name, b in before["objects"].items():
        a = after["objects"][name]
        if name in meshes:
            if b["mesh"]["positions"] != a["mesh"]["positions"]:
                altered.append(name)
            b = {**b, "mesh": {k: v for k, v in b["mesh"].items() if k != "positions"}}
            a = {**a, "mesh": {k: v for k, v in a["mesh"].items() if k != "positions"}}
        if b != a:
            raise ValueError(
                f"Unexpected transform, mesh, UV or material assignment change: {name}"
            )
    for name, digest in before["packed_images"].items():
        if name not in images and digest != after["packed_images"][name]:
            raise ValueError(f"Unexpected image change: {name}")
    return {
        "object_count": len(before["objects"]),
        "changed_positions": sorted(altered),
        "unchanged_mesh_format": True,
        "packed_images": len(before["packed_images"]),
        "changed_images": sorted(
            name
            for name, image in before["packed_images"].items()
            if image != after["packed_images"][name]
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--mesh", action="append", default=[])
    parser.add_argument("--image", action="append", default=[])
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    before = snapshot()
    bpy.ops.wm.open_mainfile(filepath=str(args.candidate.resolve()), use_scripts=False)
    after = snapshot()
    print(json.dumps(compare(before, after, set(args.mesh), set(args.image)), indent=2))


if __name__ == "__main__":
    main()
