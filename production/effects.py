"""Build native compositor glare and additive optical layers in Blender."""

from __future__ import annotations

from dataclasses import dataclass
from math import radians

import bpy


@dataclass(frozen=True)
class Streaks:
    count: int
    angle_degrees: float
    fade: float
    strength: float
    tint: tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0)
    threshold: float = 1.0


def streaks(
    tree: bpy.types.CompositorNodeTree,
    signal: bpy.types.NodeSocket,
    settings: Streaks,
) -> bpy.types.CompositorNodeGlare:
    """Add a glare node and expose its effect-only output for separate review."""
    if not 2 <= settings.count <= 16 or not 0.75 <= settings.fade <= 1.0:
        raise ValueError("Streak count or fade outside supported range")
    node = tree.nodes.new("CompositorNodeGlare")
    for key, value in {
        "Type": "Streaks",
        "Quality": "High",
        "Threshold": settings.threshold,
        "Smoothness": 0.0,
        "Strength": settings.strength,
        "Tint": settings.tint,
        "Streaks": settings.count,
        "Streaks Angle": radians(settings.angle_degrees),
        "Iterations": 5,
        "Fade": settings.fade,
        "Color Modulation": 0.0,
    }.items():
        node.inputs[key].default_value = value
    tree.links.new(signal, node.inputs["Image"])
    return node


def add(
    tree: bpy.types.CompositorNodeTree,
    first: bpy.types.NodeSocket,
    second: bpy.types.NodeSocket,
    gain: bpy.types.NodeSocket | None = None,
) -> bpy.types.ShaderNodeMix:
    """Combine scene-linear imagery and an effect-only image with an optional gain."""
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "ADD"
    mix.inputs[0].default_value = 1.0
    tree.links.new(first, mix.inputs[6])
    tree.links.new(second, mix.inputs[7])
    if gain is not None:
        tree.links.new(gain, mix.inputs[0])
    return mix
