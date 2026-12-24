"""Verify or update station surface maps and casting vertices inside a Blender copy."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
from station_shapes import COMPONENTS, Shape  # noqa: E402

MAPS = (
    "exterior113_apron.png",
    "exterior113_bridge.png",
    "exterior113_habitat_shoulder.png",
    "exterior113_pylon_weave.png",
    "exterior115_crossover.png",
    "exterior116_link.png",
    "exterior116_plate.png",
    "exterior116_plate_foot.png",
    "exterior117_panes.png",
)


def checked_shape(shape: Shape, update: bool) -> dict:
    mesh = bpy.data.meshes[shape.name]
    if [tuple(face.vertices) for face in mesh.polygons] != shape.faces:
        raise ValueError(f"Different face connectivity: {shape.name}")
    if tuple(material.name for material in mesh.materials) != shape.materials:
        raise ValueError(f"Different material table: {shape.name}")
    if [face.material_index for face in mesh.polygons] != shape.slots:
        raise ValueError(f"Different face materials: {shape.name}")
    prior = np.array([point.co[:] for point in mesh.vertices], dtype=np.float32)
    expected = np.asarray(shape.vertices, dtype=np.float32)
    if prior.shape != expected.shape:
        raise ValueError(f"Different vertex count: {shape.name}")
    delta = float(np.max(np.abs(prior - expected)))
    if delta > 0.00013 and not update:
        raise ValueError(f"Vertex distance {delta} m: {shape.name}")
    if update:
        mesh.vertices.foreach_set("co", expected.ravel())
    if shape.screen_uv:
        layer = mesh.uv_layers["Screen weave"]
        uv = np.asarray(shape.screen_uv, dtype=np.float32)
        if update:
            layer.data.foreach_set("uv", uv.ravel())
        elif not np.array_equal(np.array([row.uv[:] for row in layer.data], dtype=np.float32), uv):
            raise ValueError("Different screen UV coordinates")
    if update:
        mesh.update()
    return {
        "mesh": mesh.name,
        "vertices": len(prior),
        "faces": len(mesh.polygons),
        "max_delta_m": delta,
    }


def check_map(name: str, folder: Path, update: bool) -> dict:
    image = bpy.data.images[name]
    source = folder / name
    if image.packed_file is None or image.users == 0:
        raise ValueError(f"Expected a packed, used image: {name}")
    original = hashlib.sha256(image.packed_file.data).hexdigest()
    expected = hashlib.sha256(source.read_bytes()).hexdigest()
    if update and expected != original:
        # Replace the packed data through Blender, preserving every node reference.
        replacement = bpy.data.images.load(str(source), check_existing=False)
        replacement.colorspace_settings.name = image.colorspace_settings.name
        replacement.alpha_mode = image.alpha_mode
        if tuple(replacement.size) != tuple(image.size):
            raise ValueError(f"Different map size: {name}")
        replacement.pack()
        replacement.filepath_raw = "//Textures/" + name
        for packed in replacement.packed_files:
            packed.filepath = replacement.filepath_raw
        users = image.users
        image.user_remap(replacement)
        if replacement.users != users:
            raise ValueError(f"Changed image user count: {name}")
        bpy.data.images.remove(image)
        replacement.name = name
        image = replacement
    if image.colorspace_settings.name != "Non-Color":
        raise ValueError(f"Incorrect color space: {name}")
    if hashlib.sha256(image.packed_file.data).hexdigest() != expected:
        raise ValueError(f"Packed image differs: {name}")
    return {"file": name, "sha256": expected, "changed": original != expected}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--maps", type=Path)
    parser.add_argument("--component", choices=["all", *COMPONENTS])
    parser.add_argument("--output", type=Path, help="write a new blend; omit to verify")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    if not args.maps and not args.component:
        parser.error("Specify --maps or --component")
    if args.output and (args.output.exists() or args.output.suffix.lower() != ".blend"):
        parser.error("Output must be a new .blend file")
    update = args.output is not None
    result = {}
    if args.maps:
        result["maps"] = [check_map(name, args.maps, update) for name in MAPS]
    if args.component:
        keys = COMPONENTS if args.component == "all" else [args.component]
        result["shapes"] = [
            checked_shape(shape, update) for key in keys for shape in COMPONENTS[key]()
        ]
    if args.output:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.output.resolve()), compress=True)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
