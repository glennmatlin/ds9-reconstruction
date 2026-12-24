"""Front cells and landing plate fasteners fitted to the 06 wing assembly.

Miniature view 2 shows a red screen, a narrow light upright and the existing
pale diagonal. The wire pitch and depth are estimates. The pod plan and
view 4 place a single small fastener near each end of each landing plate.
"""

from __future__ import annotations

from itertools import pairwise
from math import ceil, cos, floor, sin, tau
from typing import NamedTuple

import bpy
import danube_wing as wing
from danube_folds import Form, Point
from danube_mesh import _snapshot
from danube_wing_casting import BRACE, PAD, replace_mesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

CELLS = "Danube 07 / Brace screen seats"
WIRES = "Danube 07 / Brace crossing wires"
STUDS = "Danube 07 / Stud landing plate sockets"
CLIPS = "Danube 07 / Brace foot clips"
Outline = tuple[tuple[float, float], ...]


class Cell(NamedTuple):
    edge: Outline
    center: tuple[float, float]
    fore: float
    sweep: float

    def outline(self, scale: float) -> Outline:
        x0, z0 = self.center
        return tuple((x0 + scale * (x - x0), z0 + scale * (z - z0)) for x, z in self.edge)

    def point(self, side: int, x: float, z: float, depth: float) -> Point:
        return side * x, self.fore - self.sweep * (x - self.edge[0][0]) + depth, z


# X and Z measured inside each opening. The screen planes clear the bronze
# face but the skirts extend through it. The existing frame stays proud.
UPPER = Cell(
    ((3.529, 0.215), (3.529, 1.559), (3.581, 1.586), (4.179, 1.163), (4.498, 0.786)),
    (3.875, 0.874),
    -0.793,
    0.158,
)
LOWER = Cell(
    ((3.688, 0.030), (4.619, 0.705), (4.894, 0.411), (5.164, 0.081)),
    (4.486, 0.277),
    -0.817,
    0.155,
)


def _seat(form: Form, cell: Cell, side: int) -> None:
    profile = ((1.0, -0.028), (1.0, 0.004), (0.976, 0.009), (0.919, 0.009), (0.895, 0.0))
    rings = [
        [cell.point(side, x, z, depth) for x, z in cell.outline(scale)] for scale, depth in profile
    ]
    start = len(form.styles)
    form.strip(rings, 0)
    form.styles[-1] = 1
    if cell == UPPER:
        form.styles[start + 2 * len(cell.edge)] = 2


def _screen(form: Form, cell: Cell, side: int, slope: float, foot: float, top: float) -> int:
    """Clip each strip to the reveal. Stagger both faces where the runs cross."""
    # Seat each direction at a different depth in the vertical rim so that
    # the cut ends at the same crossing never share a face.
    aperture = cell.outline(0.908 if slope > 0 else 0.901)
    offsets = [z - slope * x for x, z in aperture]
    pitch = 0.109
    count = 0
    for i in range(floor(min(offsets) / pitch) + 1, ceil(max(offsets) / pitch)):
        c = pitch * i
        ends = []
        for (x, z), (u, v) in pairwise((*aperture, aperture[0])):
            a, b = z - slope * x, v - slope * u
            if min(a, b) <= c < max(a, b):
                ends.append(x + (u - x) * (c - a) / (b - a))
        if len(ends) != 2 or abs(ends[1] - ends[0]) < 0.022:
            continue
        section = ((-0.012, foot), (-0.007, top), (0.007, top), (0.012, foot))
        rings = [[cell.point(side, x, c + slope * x + dz, h) for dz, h in section] for x in ends]
        form.strip(rings, 0)
        count += 1
    return count


def _studs(form: Form, side: int) -> None:
    # A shallow return catches the light around the dark centre.
    profile = ((0.071, -0.128), (0.071, -0.115), (0.062, -0.106), (0.048, -0.106), (0.042, -0.115))
    angles = [tau * i / 16 for i in range(16)]
    for x, y in ((6.030, -0.720), (5.660, -10.010)):
        rings = [[(side * (x + r * cos(t)), y + r * sin(t), z) for t in angles] for r, z in profile]
        form.strip(rings, 0)
        form.styles[-1] = 1


def _clips(form: Form, side: int, seat: BVHTree) -> None:
    # The pale horizontal foot has discrete dark breaks in the forward close view.
    # The measured lower rail slopes upward toward the outer end.
    for j, center in enumerate((3.782, 4.015, 4.248, 4.481, 4.714, 4.947)):
        rings = []
        # The support is twisted. Enclose its entire forward ridge between
        # planar returns, otherwise a good contact can still hide a clip.
        depths = []
        for i in range(9):
            dx = 0.020 * (i - 4)
            x = center + dx
            for k in range(15):
                z = -0.020 + 0.020 * (x - 3.6633) + 0.004 * (k - 7)
                hit = seat.ray_cast(Vector((side * x, 0, z)), Vector((0, -1, 0)), 1.2)[0]
                if hit is None:
                    raise ValueError("Missed the retained front brace")
                depths.append(hit.y + 0.156 * dx)
        high, low = max(depths), min(depths)
        for dx in (-0.080, -0.072, 0.072, 0.080):
            x = center + dx
            z = -0.020 + 0.020 * (x - 3.6633)
            crest = high + (0.013 if abs(dx) < 0.078 else 0.009)
            section = (
                (0.022, crest),
                (-0.022, crest),
                (-0.028, high + 0.007),
                (-0.028, low - 0.009),
                (0.028, low - 0.009),
                (0.028, high + 0.007),
            )
            rings.append([(side * x, y - 0.156 * dx, z + dz) for dz, y in section])
        form.strip(rings, 0, 1 if j in (0, 2, 5) else 2)


def install(root: bpy.types.Object) -> dict[str, dict]:
    seats, wires, studs, clips = Form(), Form(), Form(), Form()
    rail = wing._tree(_snapshot(bpy.data.objects[wing.ARCH], root))
    count = 0
    for side in (-1, 1):
        for cell in (UPPER, LOWER):
            _seat(seats, cell, side)
            count += _screen(wires, cell, side, 0.81, -0.0015, 0.005)
            count += _screen(wires, cell, side, -0.81, -0.0025, 0.008)
        _studs(studs, side)
        _clips(clips, side, rail)

    graphite = bpy.data.materials["Danube 06 / Lowered insert"]
    steel = bpy.data.materials["Danube surface / brushed grille rib"]
    red = wing._finish("Danube 07 / Brace oxide screen", (0.245, 0.036, 0.017), 0.53)
    wire = wing._finish("Danube 07 / Brace copper", (0.439, 0.107, 0.041), 0.40)
    for paint in (red, wire):
        paint.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0
    clip = bpy.data.materials["Danube 06 / Sand return"]
    result = {}
    for name, support, form, number, mats in (
        (CELLS, BRACE, seats, 4, (graphite, red, steel)),
        (WIRES, CELLS, wires, count, (wire,)),
        (STUDS, PAD, studs, 4, (steel, graphite)),
        (CLIPS, wing.ARCH, clips, 12, (steel, clip, graphite)),
    ):
        replace_mesh(root, name, form, mats)
        result[name] = {"support": support, "count": number, "sides": [-1, 1]}
    return result
