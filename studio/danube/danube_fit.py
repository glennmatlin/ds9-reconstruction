"""Rebuild the interior floor, flight deck weave, hatch guide and threshold."""

from __future__ import annotations

import bpy
from danube_bow import _Part
from danube_loft import place
from danube_sections import FLOOR, GUIDE, PREFIX, SECTIONS, SILL, SKIN, Point, to_local

DECK = PREFIX + "Flight deck weave"


def box(
    part: _Part, x0: float, x1: float, s0: float, s1: float, z0: float, z1: float, col: str
) -> None:
    def layer(z: float) -> list[Point]:
        return [to_local(x, s, z) for x, s in ((x0, s0), (x1, s0), (x1, s1), (x0, s1))]

    lower, upper = layer(z0), layer(z1)
    part.bridge(lower, upper, col)
    part.face(lower, col)
    part.face(upper, col)


def _slab(rows: list[tuple[float, float]], z: float, h: float, col: str) -> _Part:
    part = _Part("Floor 03", "")
    last = []
    for s, w in rows:
        rect = [to_local(x, s, y) for x, y in ((-w, z), (w, z), (w, h), (-w, h))]
        if last:
            part.bridge(last, rect, col)
        else:
            part.face(rect, col)
        last = rect
    part.face(last, col)
    return part


def floor(root: bpy.types.Object) -> None:
    # The perimeter terminates within the wall, while the carpet follows
    # the feet of the seats. Leave the centre and the passage at deck datum.
    rows = [(0.88, 2.003)] + [(f.s, f.w - 0.041) for f in SECTIONS if 1.15 <= f.s <= 11.65]
    rows.extend([(14.9, 2.859), (18.36, 2.932), (20.05, 2.952), (22.17, 2.942), (22.55, 2.71)])
    plate = _slab(rows, -0.115, -0.021, "Lower hull")
    place(root, plate, FLOOR, SKIN)
    carpet = _slab([(s, w - 0.024) for s, w in rows], -0.024, 0.0015, "Coaming")
    drag = place(root, carpet, DECK, FLOOR)
    drag.data.materials[0] = bpy.data.materials["Flight deck weave"]
    lead = _Part("Dock 03", "")
    box(lead, -2.632, -2.439, 4.62, 6.16, -0.071, 0, "Plate")
    place(root, lead, SILL, FLOOR)
    rail = _Part("Header 03", "")
    box(rail, -2.614, -2.528, 4.571, 7.925, 2.249, 2.283, "Plate")
    place(root, rail, GUIDE, SKIN)
