"""Ship-local triangle snapshots for fitting against retained surfaces."""

from __future__ import annotations

from dataclasses import dataclass

import bpy
from courier_finish import local_transform


@dataclass(frozen=True)
class MeshGeometry:
    points: list[tuple[float, float, float]]
    faces: list[tuple[int, ...]]


def _snapshot(obj: bpy.types.Object, ship: bpy.types.Object) -> MeshGeometry:
    transform = local_transform(obj, ship)
    obj.data.calc_loop_triangles()
    return MeshGeometry(
        [tuple(transform @ v.co) for v in obj.data.vertices],
        [tuple(t.vertices) for t in obj.data.loop_triangles],
    )
