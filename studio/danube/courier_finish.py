"""Ship-local transforms for attached components."""

from __future__ import annotations

import bpy


def local_transform(obj: bpy.types.Object, root: bpy.types.Object):
    matrix = obj.matrix_local.copy()
    parent = obj.parent
    while parent != root:
        if parent is None:
            raise ValueError(f"{obj.name} is detached from the courier.")
        matrix = parent.matrix_local @ matrix
        parent = parent.parent
    return matrix
