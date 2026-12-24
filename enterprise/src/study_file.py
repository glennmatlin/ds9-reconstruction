"""Presentation defaults for the two generated study scenes."""

from pathlib import Path

import bpy


def save(path: Path, distance: float, *, guides: bool = False) -> None:
    if path.exists():
        raise FileExistsError(path)
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == "FILE_BROWSER" and space.params:
                    # Clear residual bytes in the fixed-length directory field.
                    space.params.directory = b"/" + b"_" * 1279
                    space.params.directory = b"//"
                if space.type != "VIEW_3D":
                    continue
                space.clip_end = 10000
                space.overlay.show_overlays = guides
                space.overlay.show_floor = False
                space.overlay.show_axis_x = False
                space.overlay.show_axis_y = False
                space.overlay.show_cursor = False
                space.shading.color_type = "OBJECT" if guides else "MATERIAL"
                space.shading.light = "FLAT" if guides else "STUDIO"
                region = space.region_3d
                region.view_rotation = (1, 0, 0, 0)
                region.view_location = (0, 0, 0)
                region.view_perspective = "ORTHO"
                region.view_distance = distance
    bpy.context.preferences.filepaths.file_preview_type = "NONE"
    result = bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=False)
    if "FINISHED" not in result:
        raise RuntimeError(f"Could not save {path.name}")
