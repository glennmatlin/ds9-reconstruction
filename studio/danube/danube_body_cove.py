"""Ease the retained 05 corner into the aft window wall on both sides.

The two rear miniature photographs place a shallow parting about two thirds
of a pane above the glass. The retained shoulder projects up to 93 mm beyond
the pressure wall. A thin rolled return covers that ledge without cutting it.
"""

from __future__ import annotations

from dataclasses import dataclass
from math import cos, hypot, radians, sin

import bpy
import danube_roof as roof
import danube_wing as wing
import numpy as np
from danube_folds import Form
from danube_roofline import AFT_PAD
from danube_sections import HALF_LENGTH, SKIN, Point, mix, to_local
from danube_wing_casting import replace_mesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

NAME = "Danube 09 / Aft shoulder returns"
COATS = (
    "Danube 07 / Cold return",
    "Danube bow / Plate",
    "Danube bow / Inset",
    "Danube 07 / Satin grille",
)
TURN = 21.10
END_X = 2.270
SEAM = 2.565
BREAKS = (19.849, 20.35, 20.985, 21.30)
# The level line on the retained flank passes through z=2.259.
HEIGHTS = (*(i / 16 for i in range(1, 9)), 0.5345, 0.5460, *(i / 16 for i in range(9, 16)))
STEPS = 1 + len(HEIGHTS)
# Height and radial offset above the actual shoulder. The shallow groove
# turns beneath a pale rolled edge, below the lowest of the four louvres.
LIP = (
    (2.545, 0.018),
    (2.552, 0.013),
    (2.558, 0.011),
    (SEAM, 0.011),
    (2.571, 0.029),
    (2.579, 0.030),
    (2.588, 0.021),
    (2.594, -0.003),
)


def ease(t: float) -> float:
    t = min(1.0, max(0.0, t))
    return t * t * (3.0 - 2.0 * t)


@dataclass(frozen=True)
class Slice:
    axis: Vector
    pivot: Vector

    def point(self, r: float, z: float) -> Point:
        return self.pivot.x + r * self.axis.x, self.pivot.y + r * self.axis.y, z

    def depth(self, tree: BVHTree, z: float, missing: float | None = None) -> float:
        p, n, _, _ = tree.ray_cast(Vector(self.point(2.0, z)), -self.axis, 2.0)
        if p is None or n is None or n.dot(self.axis) <= 0.0:
            if missing is not None:
                return missing
            raise ValueError(f"Missing aft shoulder seat at {self.pivot}, {self.axis}, {z}")
        return (p - self.pivot).dot(self.axis)


def wall(section: Slice, skin: BVHTree, pad: BVHTree, angle: int) -> list[tuple[float, float]]:
    # Lift the foot around the back to meet the raked surface above the
    # transom grilles. Probe the two actual castings at every section.
    foot = 1.923 + 0.437 * ease((angle - 30) / 40)
    low = section.depth(skin, foot) - 0.003
    high = section.depth(pad, LIP[0][0]) + LIP[0][1]
    peak = 0.664 - 0.012 * ease(HALF_LENGTH - section.pivot.y - 20.10)
    if angle:
        peak = section.depth(pad, 2.146, low) + 0.020
    sweep = ease((angle - 28) / 19)
    curve = (0.04 + 0.08 * ease((angle - 58) / 22)) * ease((angle - 40) / 20)
    rows = []
    for t in (0.0, *HEIGHTS):
        z = mix(foot, LIP[0][0], t)
        if z < 2.165:
            side = mix(
                low - 0.07 * (z - foot),
                peak + 0.09 * (2.165 - z),
                ease((z - foot) / (2.165 - foot)),
            )
        else:
            a = (z - 2.165) / (LIP[0][0] - 2.165)
            side = mix(peak, high, a * (0.42 + 0.58 * a))
        rear = mix(low, high, t) - curve * t * (1 - t)
        shell = section.depth(skin, z, 0) - 0.003 + 0.012 * ease((z - foot) / 0.14)
        seat = section.depth(pad, z, 0) + 0.013
        rows.append((z, max(shell, seat, mix(side, rear, sweep))))
    return rows


def blend(a: Point, b: Point, t: float) -> Point:
    return mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)


def panel_station(p: Point) -> float:
    """Use the same sloping seams as the painted enamel on the side wall."""
    return HALF_LENGTH - p[1] + 0.125 * (p[2] - 1.914) / 1.072


def panel_lines(front: list[list[Point]]) -> None:
    for station in BREAKS:
        i = next(
            i for i, loop in enumerate(front) if max(map(panel_station, loop)) > station - 0.012
        )
        j = next(
            j for j, loop in enumerate(front) if min(map(panel_station, loop)) > station + 0.012
        )
        lines = []
        for offset in (-0.004, 0.004):
            edge = []
            for row in zip(*front[i - 1 : j + 1], strict=True):
                target = station + offset
                k = next(k for k, p in enumerate(row) if panel_station(p) >= target)
                p, q = row[k - 1 : k + 1]
                edge.append(
                    blend(p, q, (target - panel_station(p)) / (panel_station(q) - panel_station(p)))
                )
            lines.append(edge)
        front[i:j] = lines


def over_skin(point: Point, skin: BVHTree, i: int) -> Point:
    # Fairing the corner can pull the strip below the original skin where
    # the compound curvature rises. Follow the real wall before peeling away.
    x, y, z = point
    pivot = Vector(to_local(END_X if x > 0 else -END_X, TURN, 0))
    delta = Vector((x, y, 0)) - pivot
    ray = Slice(delta.normalized(), pivot)
    floor = ray.depth(skin, z) - 0.004 + 0.018 * ease(i / 7)
    d = delta.length - floor
    correction = max(-d, 0) + max(0, 0.035 - abs(d)) ** 2 / 0.14 * ease(i / 5)
    return ray.point(delta.length + correction, z)


def return_point(point: Point, i: int) -> Point:
    x, y, z = point
    dx = x - (END_X if x > 0 else -END_X)
    dy = min(y + TURN - HALF_LENGTH, 0.0)
    d = 0.009 / hypot(dx, dy)
    # Follow the steep rake of the end returns with a small downwards step.
    dz = 0.006 * max(ease(1 - i / 5), ease((z - 2.579) / 0.015))
    return x - dx * d, y - dy * d, z - dz


def fair_corner(fronts: list[list[Point]], path: list[tuple[float, int]], sign: int) -> None:
    """Fit a continuous quadratic skin across the compound turn.

    Work in a plane facing the turn, since the flank and transom are both
    near grazing in either principal plane. Weight by area so the narrow
    paint rows do not bias the fit. Hold both contact bands and the lip.
    """
    wall = np.array([loop[: STEPS + 1] for loop, (_, a) in zip(fronts, path, strict=True) if a])
    a, b, c, d = wall[:-1, :-1], wall[1:, :-1], wall[1:, 1:], wall[:-1, 1:]
    centres = ((a + b + c + d) * 0.25).reshape(-1, 3)
    area = np.linalg.norm(np.cross(c - a, d - b), axis=2).ravel()
    axis = np.array([sign, -0.61, 0.85])
    axis /= np.linalg.norm(axis)
    for loop, (_, angle) in zip(fronts, path, strict=True):
        strength = ease((angle - 16) / 18) * ease((81 - angle) / 22)
        if not strength:
            continue
        foot = max(2.076, loop[0][2])
        for i, point in enumerate(loop[:STEPS]):
            z = point[2]
            weight = strength * ease((z - foot) / 0.12) * ease((LIP[0][0] - z) / 0.11)
            if not weight:
                continue
            delta = centres - point
            h = delta @ axis
            uv = (delta - h[:, None] * axis) / 0.155
            u, v = uv[:, 1], uv[:, 2]
            w = area * np.exp(-0.5 * (uv * uv).sum(axis=1))
            features = np.column_stack((np.ones(len(w)), u, v, u * v, u * u, v * v))
            weighted = features.T * w
            height = np.linalg.solve(weighted @ features, weighted @ h)[0]
            # Keep the outer surface above the original pressed edge.
            h0 = height + 0.011
            lift = weight * 0.5 * (h0 + hypot(h0, 0.006))
            p = point + axis * lift
            loop[i] = p[0], p[1], p[2]


def casting(skin: BVHTree, pad: BVHTree) -> Form:
    form = Form()
    path = [(19.25, 0), *((19.3 + j * 0.15, 0) for j in range(12))]
    path.extend((TURN, a) for a in range(0, 91, 3))
    for sign in (-1, 1):
        fronts = []
        for s, angle in path:
            axis = Vector((sign * cos(radians(angle)), -sin(radians(angle)), 0))
            section = Slice(axis, Vector(to_local(sign * END_X, s, 0)))
            rows = wall(section, skin, pad, angle)
            rows.extend((z, section.depth(pad, z) + d) for z, d in LIP)
            points = [section.point(r, z) for z, r in rows]
            if not fronts:
                points = [to_local(x, 19.157 + 0.201 * max(0, z - 2.16), z) for x, _, z in points]
            fronts.append(points)
        # Fair adjacent sections where the pressure wall turns into the transom.
        for _ in range(7):
            revised = fronts.copy()
            for j, (_, angle) in enumerate(path):
                if 6 <= angle <= 87:
                    revised[j] = [
                        blend(b, blend(a, c, 0.5), 0.50)
                        for a, b, c in zip(*fronts[j - 1 : j + 2], strict=True)
                    ]
            fronts = revised
        for j, (_, angle) in enumerate(path):
            if angle >= 18:
                fronts[j] = [
                    over_skin(p, skin, i) if p[2] < 2.455 else p for i, p in enumerate(fronts[j])
                ]
        fair_corner(fronts, path, sign)
        panel_lines(fronts)
        loops = []
        for points in fronts:
            back = [return_point(p, i) for i, p in enumerate(points)]
            loops.append(points + back[::-1])
        start = len(form.styles)
        form.strip(loops, 0)
        for i in range(len(loops) - 1):
            row = start + i * len(loops[0])
            q = panel_station(blend(fronts[i][0], fronts[i + 1][0], 0.5))
            for j in range(STEPS):
                color = 0
                if BREAKS[0] < q < BREAKS[1]:
                    color = 2
                if BREAKS[1] < q < BREAKS[3] and j > 9:
                    color = 3
                if (j == 9 and q < 21.30) or any(
                    abs(q - v) < 0.001 for v in BREAKS if j <= 9 or v != BREAKS[2]
                ):
                    color = 4
                form.styles[row + j] = color
            edge = row + STEPS
            form.styles[edge + 1 : edge + 6] = [1, 1, 1, 2, 2]
    return form


def install(root: bpy.types.Object) -> dict:
    skin, pad = (wing._surface(root, (name,)) for name in (SKIN, AFT_PAD))
    # Match the adjoining nonmetallic wall where the shoulder covers its
    # UV chart. The wrap uses the linear equivalent of the ivory pigment.
    enamel = wing._finish("Danube 09 / Shoulder enamel", (0.571, 0.558, 0.503), 0.431)
    enamel.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.0
    mats = (enamel, *(bpy.data.materials[name] for name in COATS))
    obj = replace_mesh(root, NAME, casting(skin, pad), mats)
    roof.close_sections(obj.data, True)
    obj["Support"] = SKIN
    return {NAME: {"support": SKIN, "count": 2, "other_contacts": [AFT_PAD]}}
