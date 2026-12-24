"""Rebuild the two service bays and installation fittings using the public palette."""

from __future__ import annotations

import bpy
import danube_detail_aft as aft
import danube_detail_brace as brace
import danube_detail_forms as forms
import danube_panel_relief as relief
import danube_wing as wing
import danube_wing_panels as panels
from danube_wing_casting import replace_mesh

PORT = "Danube 06 / Port equipment"


def service_bays(root: bpy.types.Object) -> dict:
    mats = tuple(bpy.data.objects[wing.BANK].data.materials)
    replace_mesh(root, wing.BANK, panels.well(), mats)
    manifest = {wing.BANK: {"support": "@skin", "count": 2, "sides": [-1, 1]}}
    for side, name in ((-1, PORT), (1, wing.TILES)):
        plate = relief.build()
        if side == 1:
            plate.form.points = [(-x, y, z) for x, y, z in plate.form.points]
        mats = tuple(bpy.data.objects[name].data.materials)
        obj = replace_mesh(root, name, plate.form, mats)
        layer = obj.data.uv_layers.new(name=relief.UV, do_init=False)
        for face in obj.data.polygons:
            if face.material_index == relief.MAPPED:
                for i in face.loop_indices:
                    layer.uv[i].vector = plate.texels[obj.data.loops[i].vertex_index]
        obj["Support"] = wing.BANK
        manifest[name] = {"support": wing.BANK, "count": 21, "sides": [side]}
    return manifest


def install(root: bpy.types.Object) -> dict:
    return forms.install(root) | brace.install(root) | service_bays(root) | aft.install(root)
