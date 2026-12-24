"""Health report and plain gray renders of a model, without saving over it.

Run with embedded scripts disabled:

    blender -b --factory-startup --disable-autoexec MODEL.blend \
        --python-exit-code 1 -P inspect_model.py -- NEW_OUTPUT_DIRECTORY [--render]
"""

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

# World axis the bow points along. Confirm it on the first render.
BOW_AXIS = Vector((1.0, 0.0, 0.0))

# (name, azimuth, elevation) in degrees. Azimuth 0 looks at the bow and
# 90 looks at the port side. Positive elevation looks down on the ship.
CHECK_VIEWS = [
    ("bow", 0, 0),
    ("port", 90, 0),
    ("stern", 180, 0),
    ("starboard", -90, 0),
    ("top", 0, 90),
    ("bottom", 0, -90),
]


def mesh_report() -> dict:
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    parts = []
    for obj in meshes:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        parts.append(
            {
                "name": obj.name,
                "faces": len(bm.faces),
                "open_or_non_manifold_edges": sum(not e.is_manifold for e in bm.edges),
                "loose_verts": sum(not v.link_faces for v in bm.verts),
                "zero_area_faces": sum(f.calc_area() < 1e-10 for f in bm.faces),
                "unapplied_scale": any(abs(s - 1.0) > 1e-4 for s in obj.scale),
                "mirrored_scale": obj.matrix_world.determinant() < 0,
                "modifiers": [m.type for m in obj.modifiers],
                "hidden_in_render": obj.hide_render,
            }
        )
        bm.free()
    images = [
        {
            "name": i.name,
            "size": list(i.size),
            "packed": i.packed_file is not None,
            "users": i.users,
            "missing": i.source == "FILE"
            and i.packed_file is None
            and not Path(bpy.path.abspath(i.filepath)).is_file(),
        }
        for i in bpy.data.images
        if i.type == "IMAGE"
    ]
    return {
        "parts": parts,
        "images": images,
        "materials": [m.name for m in bpy.data.materials if m.users],
        "embedded_texts": [t.name for t in bpy.data.texts],
    }


def bounds() -> tuple[Vector, float, list[float]]:
    points = [
        obj.matrix_world @ Vector(corner)
        for obj in bpy.context.scene.objects
        if obj.type == "MESH" and not obj.hide_render
        for corner in obj.bound_box
    ]
    if not points:
        raise ValueError("The scene has no visible mesh bounds")
    low = Vector(min(p[i] for p in points) for i in range(3))
    high = Vector(max(p[i] for p in points) for i in range(3))
    size = high - low
    return (low + high) / 2, size.length, list(size)


def render(out: Path, center: Vector, span: float) -> None:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "SINGLE"
    shading.single_color = (0.6, 0.6, 0.6)
    shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1200
    scene.render.film_transparent = False
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.use_stamp_filename = False
    scene.render.use_stamp = False

    camera = bpy.data.objects.new("check_cam", bpy.data.cameras.new("check_cam"))
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = span * 1.7
    camera.data.clip_end = span * 10
    scene.collection.objects.link(camera)
    scene.camera = camera

    bow_angle = math.atan2(BOW_AXIS.y, BOW_AXIS.x)
    for name, azimuth, elevation in CHECK_VIEWS:
        yaw = bow_angle + math.radians(azimuth)
        pitch = math.radians(elevation)
        direction = Vector(
            (
                math.cos(pitch) * math.cos(yaw),
                math.cos(pitch) * math.sin(yaw),
                math.sin(pitch),
            )
        )
        camera.location = center + direction * span * 3
        camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(out / f"{name}.png")
        bpy.ops.render.render(write_still=True)


def main() -> None:
    out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    out.mkdir(parents=True, exist_ok=False)
    center, span, size = bounds()
    report = {"size_in_blender_units": size, **mesh_report()}
    (out / "report.json").write_text(json.dumps(report, indent=2))
    if "--render" in sys.argv:
        render(out, center, span)


if __name__ == "__main__":
    if not bpy.app.background or "--" not in sys.argv:
        raise SystemExit("Use background mode and supply -- NEW_OUTPUT_DIRECTORY")
    main()
