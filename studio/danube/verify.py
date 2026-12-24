"""Compare a reopened baseline replay against the public runabout."""

from __future__ import annotations

import argparse
import hashlib
import sys
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.kdtree import KDTree

SHIP = "Danube passenger runabout"
TOLERANCE = 1e-6


@dataclass(frozen=True)
class MeshState:
    points: list[tuple[float, float, float]]
    faces: list[tuple[tuple[int, ...], str, bool]]
    sharp: set[tuple[int, int]]
    uv: dict[str, list[list[tuple[float, float]]]]


def inventory() -> dict[str, MeshState]:
    result = {}
    for obj in bpy.data.objects[SHIP].children_recursive:
        if obj.type != "MESH":
            continue
        mesh = obj.data
        result[obj.name] = MeshState(
            [tuple(v.co) for v in mesh.vertices],
            [
                (
                    tuple(f.vertices),
                    mesh.materials[f.material_index].name if mesh.materials else "",
                    f.use_smooth,
                )
                for f in mesh.polygons
            ],
            {tuple(sorted(e.vertices)) for e in mesh.edges if e.use_edge_sharp},
            {
                layer.name: [
                    [tuple(layer.uv[loop].vector) for loop in f.loop_indices] for f in mesh.polygons
                ]
                for layer in mesh.uv_layers
            },
        )
    return result


def vertex_map(before: MeshState, after: MeshState) -> dict[int, int]:
    if len(before.points) != len(after.points):
        raise ValueError("Vertex count changed")
    if before.points == after.points:
        return dict(enumerate(range(len(before.points))))
    tree = KDTree(len(before.points))
    for i, p in enumerate(before.points):
        tree.insert(Vector(p), i)
    tree.balance()
    indices = {}
    for i, p in enumerate(after.points):
        _, j, distance = tree.find(Vector(p))
        if distance > TOLERANCE:
            raise ValueError(f"Vertex displacement {distance} m")
        indices[i] = j
    if len(set(indices.values())) != len(before.points):
        raise ValueError("Vertex lookup was not one-to-one")
    return indices


def faces(state: MeshState, remap: dict[int, int]) -> Counter:
    return Counter((tuple(sorted(remap[i] for i in v)), m, s) for v, m, s in state.faces)


def uv_map(state: MeshState, remap: dict[int, int], layer: str) -> dict:
    result = {}
    for (vertices, _, _), uvs in zip(state.faces, state.uv[layer], strict=True):
        if not any(u or v for u, v in uvs):
            continue
        ids = [remap[i] for i in vertices]
        result[tuple(sorted(ids))] = dict(zip(ids, uvs, strict=True))
    return result


def compare(before: MeshState, after: MeshState) -> None:
    indices = vertex_map(before, after)
    identity = dict(enumerate(range(len(before.points))))
    if faces(before, identity) != faces(after, indices):
        raise ValueError("Polygon, material or smoothing assignments changed")
    if before.sharp != {tuple(sorted(indices[i] for i in edge)) for edge in after.sharp}:
        raise ValueError("Sharp edge assignments changed")
    if before.uv.keys() != after.uv.keys():
        raise ValueError("UV layer inventory changed")
    for layer in before.uv:
        old, new = uv_map(before, identity, layer), uv_map(after, indices, layer)
        if old.keys() != new.keys():
            raise ValueError(f"Mapped faces changed on {layer}")
        for key in old:
            for i, coordinate in old[key].items():
                if (Vector(coordinate) - Vector(new[key][i])).length > TOLERANCE:
                    raise ValueError(f"UV coordinates changed on {layer}")


def placement() -> dict:
    return {
        o.name: (o.type, o.parent.name if o.parent else "", tuple(tuple(r) for r in o.matrix_local))
        for o in bpy.data.objects[SHIP].children_recursive
    }


def image_hashes() -> dict[str, str]:
    return {
        image.name: hashlib.sha256(image.packed_file.data).hexdigest()
        for image in bpy.data.images
        if image.packed_file
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate", type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    baseline = inventory()
    poses = placement()
    maps = image_hashes()
    bpy.ops.wm.open_mainfile(filepath=str(args.candidate.resolve()), load_ui=False)
    candidate = inventory()
    if baseline.keys() != candidate.keys() or poses != placement():
        raise ValueError("Object membership, hierarchy or transforms changed")
    for name, original in baseline.items():
        try:
            compare(original, candidate[name])
        except ValueError as error:
            raise ValueError(f"{name}: {error}") from error
    if maps != image_hashes():
        raise ValueError("Packed image bytes changed")
    if bpy.data.libraries:
        raise ValueError("The candidate imports an external Blender library")
    print(f"Verified {len(candidate)} mesh objects and {len(maps)} packed images against baseline")


if __name__ == "__main__":
    main()
