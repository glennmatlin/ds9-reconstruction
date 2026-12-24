"""Regenerate the linear receiver texture on the existing three seal faces."""

from __future__ import annotations

import math
from array import array
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import receiver_field as field
from mathutils import Vector

AXIS = 1.92
BEARINGS = (0, 120, 240)
OWNER = "Docking ring / Recess"
FACE = "Docking receiver / Machined seal face"
IMAGE_NODE = "Seal insert / Linear seal map"


def _image_node():
    obj = bpy.context.scene.objects[OWNER]
    material = bpy.data.materials[FACE]
    faces = [f for f in obj.data.polygons if obj.data.materials[f.material_index] == material]
    if len(faces) != 120:
        raise ValueError("Expected three forty-face receiver inserts")
    node = material.node_tree.nodes[IMAGE_NODE]
    if node.type != "TEX_IMAGE" or node.image.name != field.FILE:
        raise ValueError("Receiver texture node has changed")
    if not node.inputs["Vector"].is_linked or not node.outputs["Color"].is_linked:
        raise ValueError("Receiver texture is disconnected")
    return node


def _rgb(image) -> bytes:
    """Read the saved linear image in the generated file's top-down order."""
    if tuple(image.size) != (field.SIZE, field.SIZE):
        raise ValueError("Unexpected receiver image dimensions")
    values = array("f", [0.0]) * len(image.pixels)
    image.pixels.foreach_get(values)
    stride = 4 * field.SIZE
    rgba = bytes(round(v * 255) for v in values)
    return b"".join(
        channel
        for row in range(field.SIZE - 1, -1, -1)
        for channel in (
            bytes(rgba[row * stride + i : row * stride + i + 3]) for i in range(0, stride, 4)
        )
    )


def rebuild(pigment: float, work: Path) -> dict:
    node = _image_node()
    old = node.image
    data = field.rgb_rows(pigment)
    baseline = _rgb(old)
    with TemporaryDirectory(dir=work) as folder:
        path = Path(folder) / field.FILE
        path.write_bytes(field.png(data))
        new = bpy.data.images.load(str(path), check_existing=False)
        new.colorspace_settings.name = "Non-Color"
        if _rgb(new) != data:
            raise ValueError("Generated PNG did not decode to the source field")
        new.pack()
        new.filepath_raw = "//Textures/" + field.FILE
        for part in new.packed_files:
            part.filepath = new.filepath_raw
        old.user_remap(new)
        bpy.data.images.remove(old)
        new.name = field.FILE
    return {
        "pixels": field.SIZE**2,
        "changed_rgb_channels": sum(a != b for a, b in zip(baseline, data, strict=True)),
    }


def _visible_marks(image, pigment: float) -> int:
    scene = bpy.context.scene
    graph = bpy.context.evaluated_depsgraph_get()
    count = 0
    for angle in BEARINGS:
        bearing = math.radians(angle)
        outward = Vector((math.cos(bearing), math.sin(bearing), 0))
        tangent = Vector((-outward.y, outward.x, 0))
        for clock in field.ANGLES:
            t = math.radians(clock)
            heights = field.RADIUS * math.cos(t)
            widths = (-0.11, 0.0, 0.11) if clock == 0 else (field.RADIUS * math.sin(t),)
            for width in widths:
                origin = outward * 730 + tangent * width + Vector((0, 0, AXIS + heights))
                ok, point, normal, index, obj, _ = scene.ray_cast(graph, origin, -outward)
                if not ok or normal.dot(outward) <= 0.999:
                    raise ValueError("A receiver insert site is occluded")
                if clock == 0 and width == 0:
                    if obj.name != "Docking ring / Oxidized metal":
                        raise ValueError("A receiver's center seam is missing")
                    continue
                if (
                    obj.name != OWNER
                    or obj.material_slots[obj.data.polygons[index].material_index].name != FACE
                ):
                    raise ValueError("Incorrect visible material at a receiver insert")
                x = int((0.5 + abs(tangent.dot(point)) / field.SPAN) * field.SIZE)
                y = int((0.5 + (point.z - AXIS) / field.SPAN) * field.SIZE)
                start = 4 * (y * field.SIZE + x)
                rgb = tuple(round(255 * value) for value in image.pixels[start : start + 3])
                if rgb != (round(224 - pigment), 92, 255):
                    raise ValueError(f"Receiver mark missed its registered texture site: {rgb}")
                count += 1
    return count


def check(pigment: float = 176.0) -> dict:
    node = _image_node()
    image = node.image
    if (
        image.colorspace_settings.name != "Non-Color"
        or len(image.packed_files) != 1
        or image.filepath != "//Textures/" + field.FILE
    ):
        raise ValueError("Expected an embedded linear receiver map")
    if _rgb(image) != field.rgb_rows(pigment):
        raise ValueError("Receiver image differs from source field")
    count = _visible_marks(image, pigment)
    if count != 24:
        raise ValueError("Incomplete receiver inspection")
    return {
        "receiver_face_count": 120,
        "visible_registered_marks": count,
        "map_pixels": field.SIZE**2,
    }
