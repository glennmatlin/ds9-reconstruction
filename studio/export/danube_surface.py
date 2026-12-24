"""Export evaluated Danube surfaces in the flight scene's local coordinates."""

from __future__ import annotations

import base64
import hashlib
import json
import sys
from pathlib import Path

import bpy
import numpy as np

# The flight scene retains its instrument controls, cabin seats and working door.
_RUNTIME = {
    "Danube aft crew living cabin",
    "Danube runabout cockpit furnishings",
    "Port cabin hatch",
}
_PAINT = {
    "Danube 72452 / Bow apron": "rb",
    "Danube 72452 / Passenger hull": "g",
    "Danube 72452 / Swept fairing": "r",
}
_AXES = np.array(((1, 0, 0), (0, 0, 1), (0, -1, 0)), dtype=np.float64)


def _binary(values: np.ndarray) -> str:
    return base64.b64encode(values.tobytes()).decode("ascii")


def _stencil() -> dict:
    """Store the packed registry masks as runs of unconverted channel values."""
    image = bpy.data.images["Danube 72452 / stencil"]
    width, height = image.size
    if not image.packed_file or (width, height) != (2048, 256):
        raise ValueError("Expected the original packed 72452 paint mask")
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    channels = {}
    for label, channel in zip("rgb", pixels.reshape(-1, 4).T, strict=False):
        values = np.rint(channel * 255).astype("u1")
        starts = np.r_[0, np.flatnonzero(np.diff(values)) + 1]
        runs = np.diff(np.r_[starts, len(values)]).astype("<u4")
        channels[label] = {"lengths": _binary(runs), "values": _binary(values[starts])}
    return {"width": width, "height": height, "channels": channels}


def _coating(mat: bpy.types.Material) -> dict:
    """Carry linear pigment and substrate values without the shot lighting."""
    nodes = mat.node_tree.nodes if mat.node_tree else ()
    shader = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not shader:
        raise ValueError(f"Missing surface shader on {mat.name}")
    inputs = shader.inputs
    color = inputs["Base Color"].default_value
    if mat.name.startswith(("Danube bow / ", "Danube wing / ")):
        color = mat.diffuse_color
    return {
        "color": list(color[:3]),
        "roughness": inputs["Roughness"].default_value,
        "metalness": inputs["Metallic"].default_value,
        "emission": list(inputs["Emission Color"].default_value[:3]),
        "strength": inputs["Emission Strength"].default_value,
        "paint": _PAINT.get(mat.name),
    }


def _corners(
    mesh: bpy.types.Mesh, transform: np.ndarray
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Retain split corner normals, hard edges and per-corner decal coordinates."""
    points = np.empty((len(mesh.vertices), 3), dtype=np.float32)
    mesh.vertices.foreach_get("co", points.ravel())
    linear = _AXES @ transform[:3, :3]
    xyz = (points @ linear.T + _AXES @ transform[:3, 3]).astype("<f4")
    loops = np.empty(len(mesh.loops), dtype=np.int32)
    mesh.loops.foreach_get("vertex_index", loops)
    normals = np.empty((len(loops), 3), dtype=np.float32)
    mesh.corner_normals.foreach_get("vector", normals.ravel())
    normals = normals @ np.linalg.inv(linear)
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)
    uv = np.empty((len(loops), 2), dtype=np.float32)
    layer = mesh.uv_layers.get("Danube 72452")
    if layer:
        layer.uv.foreach_get("vector", uv.ravel())
    else:
        uv.fill(0)
    if not all(np.isfinite(array).all() for array in (xyz, normals, uv)):
        raise ValueError(f"Invalid geometry in {mesh.name}")
    return xyz[loops], np.rint(normals * 32767).astype("<i2"), uv


def _piece(
    material: str, corners: tuple[np.ndarray, np.ndarray, np.ndarray], order: np.ndarray
) -> dict:
    xyz, normals, uv = corners
    # Merge only identical point/normal/UV triples. Preserve order for verification.
    painted = material in _PAINT or material in _ATLAS
    fields = [xyz, normals.astype(np.float32)]
    if painted:
        fields.append(uv)
    _, selected, indices = np.unique(
        np.concatenate(fields, axis=1)[order], axis=0, return_index=True, return_inverse=True
    )
    keys = order[selected]
    result = {
        "material": material,
        "points": _binary(xyz[keys]),
        "normals": _binary(normals[keys]),
        "indices": _binary(indices.astype("<u2" if len(keys) <= 65535 else "<u4")),
        "triangles": len(order) // 3,
        "vertices": len(keys),
        "sha256": hashlib.sha256(xyz[order].tobytes()).hexdigest(),
    }
    if painted:
        result["uv"] = _binary(uv[keys].astype("<f4"))
    return result


_ATLAS = {
    "Danube 06 / Paint and relief": ("Danube 06 / ", "Port service faces"),
    "Danube 07 / Swept paint": ("Danube 07 / ", "Swept paint"),
    "Danube 08 / Enamel": ("Danube 08 / ", "Nacelle wrap"),
    "Danube 09 / Hull enamel": ("Danube 09 / ", "Hull panels"),
}


def _packed(prefix: str) -> dict:
    result = {}
    for role in ("color", "normal", "roughness"):
        image = bpy.data.images[prefix + role]
        expected_space = "sRGB" if role == "color" else "Non-Color"
        if image.colorspace_settings.name != expected_space or not image.packed_file:
            raise ValueError(f"Missing or mistagged packed image: {image.name}")
        if image.is_dirty or not image.packed_file.data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError(f"Save a packed PNG for {image.name} first")
        if result and (result["width"], result["height"]) != tuple(image.size):
            raise ValueError(f"Map dimensions differ for {prefix}")
        result.update(width=image.size[0], height=image.size[1])
        result[role] = base64.b64encode(image.packed_file.data).decode("ascii")
    return result


def _mapped_uv(mesh, name: str, order: np.ndarray) -> np.ndarray:
    atlas = mesh.uv_layers.get(name)
    if atlas is None:
        raise ValueError(f"Missing {name} on {mesh.name}")
    uv = np.empty((len(mesh.loops), 2), dtype=np.float32)
    atlas.uv.foreach_get("vector", uv.ravel())
    if not np.isfinite(uv[order]).all() or not ((0 <= uv[order]) & (uv[order] <= 1)).all():
        raise ValueError(f"Invalid UVs on {mesh.name}")
    return uv


def _mesh(obj: bpy.types.Object, transform: np.ndarray, materials: dict) -> dict:
    mesh = obj.data
    mesh.calc_loop_triangles()
    triangles = mesh.loop_triangles
    if not triangles:
        raise ValueError(f"Empty ship part: {obj.name}")
    order = np.empty((len(triangles), 3), dtype=np.int32)
    triangles.foreach_get("loops", order.ravel())
    if np.linalg.det(transform[:3, :3]) < 0:
        order = order[:, ::-1]
    slots = np.fromiter((t.material_index for t in triangles), dtype=np.int32)
    corners = _corners(mesh, transform)
    batches = []
    for index in np.unique(slots):
        mat = obj.material_slots[int(index)].material
        if mat.name in _PAINT and not mesh.uv_layers.get("Danube 72452"):
            raise ValueError(f"Missing studio paint coordinates on {obj.name}")
        if mat.name not in materials:
            materials[mat.name] = _coating(mat)
        subset = order[slots == index].ravel()
        current = corners
        if mat.name in _ATLAS:
            prefix, layer = _ATLAS[mat.name]
            current = corners[:2] + (_mapped_uv(mesh, layer, subset),)
            if "panel" not in materials[mat.name]:
                materials[mat.name].update(panel=_packed(prefix), color=[1.0] * 3, roughness=1.0)
        batches.append(_piece(mat.name, current, subset))
    return {"name": obj.name, "batches": batches}


def export(root: bpy.types.Object, path: Path | str) -> dict:
    """Write a standalone, source-bound payload from the reopened editable master."""
    source = Path(bpy.data.filepath)
    if root.name != "Danube passenger runabout" or not source.is_file() or bpy.data.is_dirty:
        raise ValueError("Reopen the saved Danube before exporting")
    graph = bpy.context.evaluated_depsgraph_get()
    inverse = root.evaluated_get(graph).matrix_world.inverted()
    parts, omitted, materials = [], [], {}
    for obj in sorted(root.children_recursive, key=lambda o: o.name):
        if obj.type == "EMPTY":
            continue
        if obj.type != "MESH" or obj.hide_render or not obj.visible_camera:
            raise ValueError(f"Unexpected object in editable model: {obj.name}")
        if obj.parent.name in _RUNTIME:
            omitted.append(obj.name)
            continue
        evaluated = obj.evaluated_get(graph)
        parts.append(_mesh(evaluated, np.array(inverse @ evaluated.matrix_world), materials))
    if not parts or not all(any(n.startswith(role + " / ") for n in omitted) for role in _RUNTIME):
        raise ValueError("Incomplete exterior or missing flight controls")
    with source.open("rb") as handle:
        digest = hashlib.file_digest(handle, "sha256").hexdigest()
    header = {
        "format": "danube-surface-1",
        "source_sha256": digest,
        "triangles": sum(b["triangles"] for p in parts for b in p["batches"]),
        "meshes": len(parts),
        "coordinates": "metres, x starboard, y up, z aft",
    }
    if not set(_ATLAS).issubset(materials):
        raise ValueError("Expected all four exterior panel finishes")
    hatch = []
    # The flight loader mounts this separately to preserve the sliding mechanism.
    for raw in sorted(bpy.data.objects["Port cabin hatch"].children, key=lambda o: o.name):
        obj = raw.evaluated_get(graph)
        local = {}
        slider = _mesh(obj, np.array(inverse @ obj.matrix_world), local)
        slider["name"] = "Danube 09 / Slider " + obj.name.split(" / ", 1)[1]
        for batch in slider["batches"]:
            name = batch["material"]
            if name not in materials:
                alias = "Danube 09 / Slider " + name
                if alias in materials:
                    raise ValueError(f"Duplicate slider finish {name}")
                batch["material"] = alias
                materials[alias] = local[name]
            elif local[name] != materials[name]:
                raise ValueError(f"Conflicting hull and hatch material: {name}")
        hatch.append(slider)
    if len(hatch) != 5:
        raise ValueError("Missing hatch pieces")
    payload = {
        **header,
        "parts": parts,
        "materials": materials,
        "stencil": _stencil(),
        "hatch": {
            "parts": hatch,
            "meshes": len(hatch),
            "triangles": sum(b["triangles"] for s in hatch for b in s["batches"]),
        },
    }
    data = json.dumps(payload, allow_nan=False, separators=(",", ":")).encode()
    with Path(path).open("xb") as handle:
        handle.write(data)
    return {**header, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


if __name__ == "__main__":
    if not bpy.app.background or "--" not in sys.argv:
        raise ValueError("Open a saved model in background mode and specify -- OUTPUT.json")
    (destination,) = sys.argv[sys.argv.index("--") + 1 :]
    path = Path(destination).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    print(json.dumps(export(bpy.data.objects["Danube passenger runabout"], path)))
