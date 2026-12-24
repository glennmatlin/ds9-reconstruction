"""Shared closed-solid hull and glazing builder."""

from __future__ import annotations

from dataclasses import dataclass, field

import bmesh
import bpy

PREFIX = "Danube bow / "


GLASS = "Runabout flight glass.001"


GROUP = "Danube / Physical assembly"


HULL = "Runabout pressure hull / Runabout ivory composite"


Point = tuple[float, float, float]


PAINT = {
    "Hull": ((0.646, 0.640, 0.588), 0.18, 0.395),
    "Inset": ((0.485, 0.461, 0.410), 0.2, 0.44),
    "Window reveal": ((0.537, 0.516, 0.472), 0.26, 0.395),
    "Coaming": ((0.412, 0.391, 0.344), 0.30, 0.44),
    "Lower hull": ((0.433, 0.451, 0.452), 0.22, 0.435),
    "Plate": ((0.579, 0.586, 0.555), 0.20, 0.410),
    "Joint": ((0.25, 0.248, 0.221), 0.25, 0.48),
    "Gasket": ((0.036, 0.029, 0.024), 0.11, 0.39),
    "Grille": ((0.076, 0.069, 0.075), 0.38, 0.43),
    "Nickel": ((0.476, 0.423, 0.364), 0.58, 0.35),
    "Copper": ((0.51, 0.251, 0.102), 0.45, 0.40),
    "Registry": ((0.009, 0.008, 0.011), 0.04, 0.45),
    "Vermilion": ((0.42, 0.018, 0.016), 0.13, 0.40),
}


def _paint(name: str) -> bpy.types.Material:
    if name == GLASS:
        return bpy.data.materials[name]
    if mat := bpy.data.materials.get(PREFIX + name):
        return mat
    color, metal, rough = PAINT[name]
    mat = bpy.data.materials.new(PREFIX + name)
    mat.use_nodes = True
    mat.diffuse_color = (*color, 1.0)
    mat.metallic, mat.roughness = metal, rough
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    return mat


@dataclass
class _Part:
    name: str
    carrier: str
    coords: dict[Point, int] = field(default_factory=dict)
    faces: list[tuple[int, ...]] = field(default_factory=list)
    colors: list[str] = field(default_factory=list)
    smooth: list[bool] = field(default_factory=list)

    def face(self, pts: list[Point], color: str, smooth: bool = False) -> None:
        keys = [(round(x, 7), round(y, 7), round(z, 7)) for x, y, z in pts]
        ids = tuple(self.coords.setdefault(k, len(self.coords)) for k in keys)
        if len(ids) != len(set(ids)):
            raise ValueError(f"Collapsed {self.name}: {keys}")
        self.faces.append(ids)
        self.colors.append(color)
        self.smooth.append(smooth)

    def bridge(self, a: list[Point], b: list[Point], color: str, smooth: bool = False) -> None:
        if len(a) != len(b):
            raise ValueError(self.name)
        for j in range(len(a)):
            self.face([a[j - 1], a[j], b[j], b[j - 1]], color, smooth)

    def attach(self, root: bpy.types.Object) -> None:
        label = PREFIX + self.name
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata(list(self.coords), [], self.faces)
        colors = list(dict.fromkeys(self.colors))
        for name in colors:
            mesh.materials.append(_paint(name))
        for p, mat, smooth in zip(mesh.polygons, self.colors, self.smooth, strict=True):
            p.material_index = colors.index(mat)
            p.use_smooth = smooth
        if mesh.validate(verbose=False):
            raise ValueError(f"Invalid topology {label}")
        body = bmesh.new()
        try:
            body.from_mesh(mesh)
            if any(not e.is_manifold for e in body.edges):
                raise ValueError(f"Open solid {label}")
            bmesh.ops.recalc_face_normals(body, faces=list(body.faces))
            body.to_mesh(mesh)
        finally:
            body.free()
        mesh.update()
        obj = bpy.data.objects.new(label, mesh)
        bpy.data.collections[GROUP].objects.link(obj)
        obj.parent = root
        obj["Support"] = self.carrier if self.carrier == HULL else PREFIX + self.carrier
