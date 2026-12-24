"""Folded port service covers and top-only islands for the shared material atlas."""

from __future__ import annotations

from dataclasses import dataclass
from math import dist
from typing import NamedTuple

from danube_folds import ROWS, Form, Point, Row, outside, pad, profile

SIZE = 512
UV = "Port service faces"
# Measured from the two locally registered photographs. Percentages are along
# the span of the existing seat. The two short end margins remain estimates.
RIMS = (0.030, 0.193, 0.420, 0.619, 0.804, 0.967)
BOUND = (2.927, 4.888)
MAPPED, RIM, SLATE, TUBE, EDGE, LINER = range(6)
FINISHES = [
    ("Paint and relief", (1.0, 1.0, 1.0), 1.0, 0.0),
    ("Folded ivory", (0.566, 0.515, 0.407), 0.39, 0.0),
    ("Blued sill", (0.051, 0.067, 0.079), 0.49, 0.0),
    ("Oxide pipe", (0.157, 0.049, 0.026), 0.38, 0.0),
    ("Sand return", (0.249, 0.169, 0.101), 0.42, 0.0),
    ("Lowered insert", (0.013, 0.016, 0.021), 0.57, 0.0),
]


class Island(NamedTuple):
    name: str
    left: int
    top: int
    width: int
    height: int
    metres: tuple[float, float]


@dataclass
class Plate:
    form: Form
    texels: dict[int, tuple[float, float]]
    islands: list[Island]


def top(
    plate: Plate,
    name: str,
    x0: float,
    x1: float,
    a: float,
    b: float,
    rise: float,
    side: int,
    box: tuple[int, int, int, int],
) -> None:
    """One folded, chamfered casting. Keep UV seams at the return edges."""
    f = plate.form
    first = len(f.points)
    start = len(f.faces)
    pad(f, -1, (x0, x1), (a, b), 0.013, rise, side)
    # pad() makes six vertices per section. The outer rings are
    # beveled. Put only the broad face between them on the atlas.
    n = (len(f.points) - first) // 6
    cuts = sorted({x0, x0 + 0.016, x1 - 0.016, x1, *(r.x for r in ROWS if x0 < r.x < x1)})
    assert n == len(cuts)
    inner = cuts.index(x0 + 0.016)
    outer = cuts.index(x1 - 0.016)
    crest = [outside(profile(x), -1, a + 0.016, rise) for x in cuts[inner : outer + 1]]
    if any(dist(p, f.points[first + 6 * (i + inner)]) > 1e-6 for i, p in enumerate(crest)):
        raise ValueError("The panel bevel or ring order changed")
    arclength = [0.0]
    for prev, p in zip(crest, crest[1:], strict=False):
        arclength.append(arclength[-1] + dist(prev, p))
    left, y, w, h = box
    island = Island(name, left, y, w, h, (b - a - 0.032, arclength[-1]))
    plate.islands.append(island)
    for i, at in enumerate(arclength, inner):
        v = 1 - (y + at * h / arclength[-1]) / SIZE
        for j in (0, 1):
            plate.texels[first + 6 * i + j] = ((left + j * w) / SIZE, v)
        if i < outer:
            f.styles[start + 6 * i] = MAPPED


def offset_return(row: Row, side: int, aft: float, rise: float) -> Point:
    """Shift the red run toward the lids as it crosses the elbow in photo 2."""
    step = 0.13 * (row.x - 3.683) / (4.053 - 3.683)
    return outside(row, side, aft - step, rise)


def build() -> Plate:
    plate = Plate(Form(), {}, [])
    x0, x1 = BOUND
    span = [x0 + (x1 - x0) * r for r in RIMS]
    for i, (inside, outside_x) in enumerate(zip(span, span[1:], strict=False)):
        # The photographed divisions are pale returns around inset tan faces.
        top(
            plate,
            f"cover-{i}",
            inside + 0.006,
            outside_x - 0.006,
            3.113,
            3.783,
            (0.090, 0.094, 0.095, 0.092, 0.088)[i],
            RIM,
            (165, (10, 93, 207, 315, 416)[i], 145, (69, 101, 95, 88, 76)[i]),
        )
    top(plate, "forward", 2.976, 4.837, 2.752, 3.099, 0.056, SLATE, (43, 10, 73, 492))
    top(plate, "after", 2.979, 4.836, 3.798, 4.257, 0.054, LINER, (354, 10, 100, 492))
    f = plate.form
    # The forward lip and aft return cast distinct occluding edges in both views.
    pad(f, -1, (2.962, 4.841), (2.632, 2.736), 0.011, 0.104, RIM)
    # The red run and a blue-grey step read differently from opposite ends.
    # I inferred the step heights and sleeve boundaries. Keep them editable.
    pad(f, -1, (3.016, 4.695), (3.809, 3.884), 0.036, 0.084, SLATE)
    pad(f, -1, (3.028, 3.696), (3.891, 4.064), 0.039, 0.070, LINER)
    pad(f, -1, (3.328, 3.688), (3.901, 4.052), 0.065, 0.094, SLATE)
    pad(f, -1, (3.044, 3.706), (4.075, 4.161), 0.040, 0.089, TUBE)
    pad(f, -1, (3.683, 4.053), (4.075, 4.161), 0.043, 0.091, TUBE, offset_return)
    pad(f, -1, (4.036, 4.526), (3.945, 4.031), 0.040, 0.088, TUBE)
    pad(f, -1, (3.115, 3.189), (4.055, 4.174), 0.061, 0.101, EDGE)
    pad(f, -1, (3.944, 4.142), (4.089, 4.194), 0.038, 0.080, LINER)
    pad(f, -1, (4.153, 4.490), (4.050, 4.198), 0.038, 0.095, EDGE)
    pad(f, -1, (4.209, 4.268), (4.012, 4.211), 0.075, 0.114, SLATE)
    pad(f, -1, (4.326, 4.388), (4.012, 4.211), 0.075, 0.114, SLATE)
    pad(f, -1, (4.510, 4.579), (3.899, 4.172), 0.045, 0.107, RIM)
    pad(f, -1, (4.598, 4.798), (3.904, 4.216), 0.038, 0.076, LINER)
    return plate
