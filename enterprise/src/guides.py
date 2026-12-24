"""Build nine independent XY measurement sheets. Depth is intentionally absent."""

import json
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent


def label(collection, name: str, caption: str, x: float, y: float, size: float) -> None:
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = caption
    curve.size = size
    curve.align_x = "CENTER"
    obj = bpy.data.objects.new(name, curve)
    obj.location = (x, y, 0)
    obj.color = (0.62, 0.86, 0.96, 1)
    collection.objects.link(obj)


def sheet(view: dict, index: int) -> None:
    title = f"{index + 1:02d}  {view['title']}"
    collection = bpy.data.collections.new(title)
    bpy.context.scene.collection.children.link(collection)
    x0, y0, x1, y1 = view["box"]
    width, height = x1 - x0, y1 - y0
    if view["vertical"]:
        width, height = height, width
    scale = view["referenceMetres"] / width
    cx, cy = (index % 3 - 1) * 780, (1 - index // 3) * 630
    w, h = width * scale / 2, height * scale / 2
    label(collection, title, title, cx, cy + h + 28, 24)
    caption = f"{view['source']}   /   {2 * w:.2f} x {2 * h:.2f} m assumed"
    label(collection, title + " scale", caption, cx, cy - h - 36, 15)
    mesh = bpy.data.meshes.new(title)
    mesh.from_pydata(
        [(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)],
        [(0, 1), (1, 2), (2, 3), (3, 0)],
        [],
    )
    frame = bpy.data.objects.new(title + " bounds", mesh)
    frame.location = (cx, cy, 0)
    frame["metres_per_pixel"] = scale
    frame["source"] = view["source"]
    frame["bounds_px"] = view["box"]
    collection.objects.link(frame)
    for number, (name, x, y) in enumerate(view["points"], 1):
        u, v = (y1 - y, x - x0) if view["vertical"] else (x - x0, y - y0)
        point = bpy.data.objects.new(f"{index + 1:02d}.{number:02d}  {name}", None)
        point.empty_display_type = "SPHERE"
        point.empty_display_size = 5
        point.parent = frame
        point.location = (u * scale - w, h - v * scale, 0)
        point["source_xy_px"] = [x, y]
        point["feature"] = name
        collection.objects.link(point)


def main() -> None:
    if not bpy.app.background or "--" not in sys.argv:
        raise SystemExit("Use background mode and supply -- NEW_OUTPUT_DIRECTORY")
    sys.path.insert(0, str(HERE))
    from study_file import save

    out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    out.mkdir(parents=True, exist_ok=False)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Enterprise-D   /   2D drawing measurements"
    scene.unit_settings.system = "METRIC"
    scene.render.filepath = "//"
    for i, view in enumerate(json.loads((HERE.parent / "data/views.json").read_text())):
        sheet(view, i)
    save(out / "Enterprise-D-guides.blend", 1650, guides=True)


if __name__ == "__main__":
    main()
