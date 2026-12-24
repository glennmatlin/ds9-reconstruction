"""Add the 09 dorsal fittings in ship space without altering the retained roof."""

from __future__ import annotations

import bpy
import danube_roof as roof
import danube_wing_casting as casting
from danube_body_roof_aft import aft
from danube_body_roof_centre import centre
from danube_body_roof_fore import forward
from danube_body_roof_forms import COLOURS, PREFIX, REUSE, Group


def finishes() -> list[bpy.types.Material]:
    materials = [bpy.data.materials[n] for n in REUSE]
    for name, colour, roughness, metallic in COLOURS:
        key = PREFIX + name
        if key in bpy.data.materials:
            materials.append(bpy.data.materials[key])
            continue
        material = bpy.data.materials.new(key)
        material.use_nodes = True
        material.diffuse_color = (*colour, 1.0)
        shader = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        shader.inputs["Base Color"].default_value = (*colour, 1.0)
        shader.inputs["Roughness"].default_value = roughness
        shader.inputs["Metallic"].default_value = metallic
        materials.append(material)
    return materials


def mount(root: bpy.types.Object, groups: list[Group]) -> dict:
    materials = finishes()
    mounts = {}
    for group in groups:
        if group.support not in bpy.data.objects:
            raise ValueError(f"Unexpected roof fitting or missing seat on {group.name}")
        form = group.form
        slots = sorted(set(form.styles))
        form.styles[:] = [slots.index(i) for i in form.styles]
        obj = casting.replace_mesh(root, group.name, form, tuple(materials[i] for i in slots))
        roof.close_sections(obj.data, False)
        obj["Support"] = group.support
        mounts[obj.name] = {"support": group.support, "count": group.count}
    return mounts


def install(root: bpy.types.Object) -> dict:
    return mount(root, forward() + centre(root) + aft(root))
