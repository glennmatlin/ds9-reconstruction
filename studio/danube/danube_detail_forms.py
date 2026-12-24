"""Paired, separately editable service castings on the kept 04 wing sections."""

from __future__ import annotations

from dataclasses import dataclass
from math import cos, pi, sin

import bpy
import danube_wing as wing
import danube_wing_casting as casting
import danube_wing_panels as panels
from danube_folds import ROWS, Form, Point, Row, leading, outside, pad, profile

PREFIX = "Danube 07 / "
SKIN = "@skin"
IVORY, LINER, GRAY, SHADOW, LIGHT, SAND, TILE, HEAT, RED, NICKEL, RUST, TAPE, GLASS = range(13)
# Linear dielectric paints. The warm lip is shared with the retained cover bank.
COATS = (
    ("Folded ivory", (0.566, 0.515, 0.407), 0.39),
    ("Blued sill", (0.051, 0.067, 0.079), 0.49),
    ("Cold return", (0.254, 0.271, 0.289), 0.46),
    ("Lowered insert", (0.013, 0.016, 0.021), 0.57),
    ("Shell enamel", (0.402, 0.380, 0.328), 0.43),
    ("Straw enamel", (0.372, 0.251, 0.154), 0.51),
    ("Dull cover", (0.312, 0.291, 0.259), 0.48),
    ("Warm exchanger", (0.279, 0.283, 0.233), 0.50),
    ("Oxide pipe", (0.157, 0.049, 0.026), 0.38),
    ("Satin grille", (0.336, 0.344, 0.333), 0.39),
    ("Socket", (0.053, 0.023, 0.017), 0.41),
    ("Cold rebate", (0.141, 0.161, 0.182), 0.52),
    ("Smoked slot", (0.058, 0.022, 0.030), 0.32),
)
ROOT = PREFIX + "Root bays"
CELLS = PREFIX + "Root bay covers"
GROOVE = PREFIX + "Fore rebate"
STUDS = PREFIX + "Aft sockets"
LOUVRE = PREFIX + "Lower cheeks"
LIGHTS = PREFIX + "Foot ports"
CHANNEL = PREFIX + "Aft channel"
TRIM = PREFIX + "Shoulder strip"
RETURNS = PREFIX + "Shoulder ends"
TOE = PREFIX + "Foot returns"
RIDGES = (3.595, 3.786, 3.976)
LOWER = ((5.378, 5.509), (5.515, 5.655), (5.661, 5.806))


@dataclass
class Part:
    body: Form
    support: str
    per_side: int


Parts = dict[str, Part]


def casting_set() -> Parts:
    groups = {
        ROOT: (SKIN, 2),
        CELLS: (ROOT, 9),
        panels.SEAMS: (SKIN, 2),
        GROOVE: (SKIN, 4),
        wing.BRONZE: (SKIN, 1),
        wing.RIBBED: (SKIN, 1),
        wing.RIBS: (wing.RIBBED, 3),
        CHANNEL: (wing.RIBBED, 2),
        STUDS: (wing.RIBBED, 2),
        panels.ENDS: (SKIN, 2),
        panels.FLUTES: (panels.ENDS, 14),
        TRIM: (SKIN, 1),
        RETURNS: (panels.ENDS, 2),
        wing.LOWER: (SKIN, 1),
        wing.LOWER_TILES: (wing.LOWER, 3),
        LOUVRE: (wing.LOWER, 3),
        LIGHTS: (SKIN, 1),
        panels.SILL: (SKIN, 1),
        panels.SLOTS: (panels.SILL, 33),
        TOE: (SKIN, 3),
    }
    return {name: Part(Form(), support, count) for name, (support, count) in groups.items()}


def tile(
    form: Form,
    side: int,
    x: tuple[float, float],
    y: tuple[float, float],
    lo: float,
    hi: float,
    edge: int,
    face: int,
) -> None:
    """Turn down the edges of a separate insert, leaving the rim exposed."""
    start, first = len(form.faces), len(form.points)
    pad(form, side, x, y, lo, hi, edge)
    n = (len(form.points) - first) // 6
    for j in range(1, n - 2):
        form.styles[start + 6 * j] = face


def root_panels(parts: Parts, side: int) -> None:
    well, p = parts[ROOT].body, parts[CELLS].body
    pad(well, side, (2.475, 2.873), (2.619, 4.264), -0.013, 0.027, LINER)
    pad(well, side, (2.527, 2.861), (5.784, 7.077), -0.010, 0.023, TILE)
    pad(p, side, (2.487, 2.853), (2.650, 2.761), 0.012, 0.071, IVORY)
    pad(p, side, (2.505, 2.833), (2.853, 3.045), 0.014, 0.035, LINER)
    for x in (2.501, 2.679):
        tile(p, side, (x, x + 0.146), (3.121, 3.656), 0.013, 0.057, IVORY, SAND)
    pad(p, side, (2.522, 2.814), (3.823, 4.179), 0.014, 0.043, LINER)
    pad(p, side, (2.541, 2.845), (5.816, 6.374), 0.012, 0.047, LIGHT)
    pad(p, side, (2.542, 2.849), (6.402, 7.013), 0.010, 0.038, TAPE)
    for a in (6.465, 6.747):
        tile(p, side, (2.592, 2.824), (a, a + 0.231), 0.016, 0.060, IVORY, TILE)


def fore_panels(parts: Parts, side: int) -> None:
    p = parts[panels.SEAMS].body
    pad(p, side, (2.471, 2.876), (0.995, 2.403), -0.012, 0.048, TILE)
    pad(p, side, (3.908, 4.367), (1.826, 2.340), -0.009, 0.015, LIGHT)
    # The short return beside the first cover is open on the outboard side.
    f = parts[GROOVE].body
    pad(f, side, (2.947, 3.009), (0.762, 2.395), -0.011, 0.048, IVORY)
    pad(f, side, (3.022, 3.091), (0.778, 2.371), -0.013, 0.016, LINER)
    pad(f, side, (3.097, 3.523), (2.167, 2.380), -0.011, 0.021, LINER)
    pad(f, side, (3.376, 3.508), (1.943, 2.160), -0.013, 0.028, TAPE)
    # Carry one continuous deep insert over the kink in the leading face.
    slot = parts[wing.BRONZE].body
    xs = [3.487, 3.497, 3.522, 3.565, 4.606, 4.649, 4.674, 4.684]
    xs += [r.x for r in ROWS if 3.565 < r.x < 4.606]
    rings = []
    for x in sorted(xs):
        width = min(x - 3.487, 4.684 - x, 0.078) / 0.078
        height = 0.031 + 0.164 * (max(0, width * (2 - width))) ** 0.5
        contour = (
            (-0.73, 0.011),
            (0.73, 0.011),
            (0.84, 0.024),
            (1.0, 0.020),
            (1.0, -0.015),
            (-1.0, -0.015),
            (-1.0, 0.020),
            (-0.84, 0.024),
        )
        rings.append([leading(profile(x), side, 0.387 + t * height, h) for t, h in contour])
    slot.strip(rings, SHADOW, GLASS)


def swept(row: Row, side: int, station: float, rise: float) -> Point:
    """Stop each run just inside the diagonal trailing roll."""
    return outside(row, side, 4.420 + station * (row.aft - 4.561) / 2.25, rise)


def socket(form: Form, side: int, x: float, a: float) -> None:
    # A small contrasting centre survives the glint from the chamfer in view 4.
    rings = []
    for radius, h in (
        (0.047, 0.014),
        (0.048, 0.042),
        (0.039, 0.055),
        (0.028, 0.055),
        (0.023, 0.040),
    ):
        rings.append(
            [
                outside(
                    profile(x + 0.92 * radius * cos(i * pi / 8)),
                    side,
                    a + radius * sin(i * pi / 8),
                    h,
                )
                for i in range(16)
            ]
        )
    form.strip(rings, IVORY)
    form.styles[-18:-2] = [RUST] * 16
    form.styles[-1] = RED


def exchanger(parts: Parts, side: int) -> None:
    pad(parts[wing.RIBBED].body, side, (2.978, 4.829), (0.0, 2.250), -0.013, 0.025, HEAT, swept)
    for x in RIDGES:
        pad(
            parts[wing.RIBS].body,
            side,
            (x - 0.048, x + 0.048),
            (0.133, 2.211),
            0.013,
            0.072,
            NICKEL,
            swept,
        )
    channel = parts[CHANNEL].body
    pad(channel, side, (3.052, 3.118), (0.351, 2.206), 0.015, 0.067, LIGHT, swept)
    pad(channel, side, (3.126, 3.211), (0.379, 2.200), 0.014, 0.034, TAPE, swept)
    for a in (4.753, 7.013):
        socket(parts[STUDS].body, side, 3.365, a)


def shoulder(parts: Parts, side: int) -> None:
    pad(parts[TRIM].body, side, (5.007, 5.279), (2.454, 4.890), -0.012, 0.020, IVORY)
    for y0, y1 in ((1.063, 2.430), (4.915, 5.949)):
        pad(parts[panels.ENDS].body, side, (4.972, 5.308), (y0, y1), -0.013, 0.020, TAPE)
        pad(
            parts[RETURNS].body, side, (5.272, 5.303), (y0 + 0.018, y1 - 0.018), 0.009, 0.029, LINER
        )
        for j in range(7):
            x = 4.983 + 0.041 * j
            pad(
                parts[panels.FLUTES].body,
                side,
                (x, x + 0.034),
                (y0 + 0.019, y1 - 0.019),
                0.009,
                0.036,
                NICKEL,
            )


def foot_port(form: Form, side: int) -> None:
    # The small red-brown port is on the side of the foot, aft of the leading roll.
    # Cross-sections through the foot keep the recessed centre planar along its run.
    rings = []
    for t in (-0.999, -0.924, -0.707, -0.383, 0, 0.383, 0.707, 0.924, 0.999):
        x = 5.817 + 0.056 * t
        h = (1 - t * t) ** 0.5
        run = 0.345 + h * 0.125
        rise = 0.009 + 0.015 * h
        rings.append(
            [
                outside(profile(x), side, 1.804 + a, z)
                for a, z in (
                    (-run + 0.038, 0.009),
                    (run - 0.038, 0.009),
                    (run - 0.020, rise),
                    (run, rise - 0.004),
                    (run, -0.012),
                    (-run, -0.012),
                    (-run, rise - 0.004),
                    (-run + 0.020, rise),
                )
            ]
        )
    start = len(form.faces)
    form.strip(rings, RUST, RED)
    form.styles[start] = form.styles[-10] = RUST
    # Set the diagonals explicitly where the curved lip meets the flat insert.
    for i in (start + 1, start + 7):
        a, b, c, d = form.faces[i]
        form.faces[i] = (a, b, c)
        form.faces.append((c, d, a))
        form.styles.append(form.styles[i])


def bowed(row: Row, side: int, aft: float, rise: float) -> Point:
    """A shallow crown over the steep outer casting, between the two tangent ends."""
    t = (row.x - 5.346) / 0.497
    bow = 4 * t * (1 - t)
    return outside(row, side, aft + 0.038 * bow, rise + 0.044 * bow * min(1, max(0, rise / 0.012)))


def lower_casting(form: Form, side: int, rail: int) -> None:
    """Chamfer the side returns, rolling the ends around the smaller ladder."""
    x0, x1 = (5.363, 5.811) if rail else (5.346, 5.843)
    z0, z1 = (0.009, 0.061) if rail else (-0.013, 0.019)
    stations = {
        x0,
        x0 + 0.006,
        x0 + 0.017,
        x0 + 0.042,
        x0 + 0.077,
        x1 - 0.077,
        x1 - 0.042,
        x1 - 0.017,
        x1 - 0.006,
        x1,
    }
    stations.update(r.x for r in ROWS if x0 < r.x < x1)
    rings = []
    for x in sorted(stations):
        t = (x - x0) / (x1 - x0)
        run = min(1.0, (x - x0) / 0.049, (x1 - x) / 0.049)
        curve = 1 - (max(0.0, 1 - (1 - run) ** 2)) ** 0.5
        half = 0.726 - (0.097 * curve + 0.034 * (2 * t - 1) ** 2)
        crest = z1 - curve * (0.027 if rail else 0.009)
        if rail:
            # The blue cheeks taper and have a pale narrow face on the forward lip.
            inside, edge = 0.258, half - 0.049
            inner = 3.416 + rail * inside
            outer = 3.416 + rail * edge
            bevel = 0.049
            contour = (
                (inner, z0),
                (inner, crest - 0.013),
                (inner + rail * 0.019, crest - 0.004),
                (inner + rail * 0.059, crest),
                (outer - rail * bevel, crest),
                (outer - rail * 0.021, crest - 0.005),
                (outer, crest - 0.015),
                (outer, z0),
            )
        else:
            a, b = 3.416 - half, 3.416 + half
            contour = (
                (a + 0.018, crest),
                (b - 0.018, crest),
                (b, crest - 0.008),
                (b, z0),
                (a, z0),
                (a, crest - 0.008),
            )
        rings.append([bowed(profile(x), side, y, z) for y, z in contour])
    start = len(form.styles)
    form.strip(rings, TAPE if rail else GRAY)
    if rail:
        for i in range(start, len(form.styles) - 2, 8):
            form.styles[i + 1 : i + 6] = [
                GRAY,
                NICKEL,
                GRAY,
                NICKEL if rail < 0 else GRAY,
                IVORY if rail < 0 else TILE,
            ]


def foot(parts: Parts, side: int) -> None:
    lower_casting(parts[wing.LOWER].body, side, 0)
    for rail in (-1, 1):
        lower_casting(parts[LOUVRE].body, side, rail)
    pad(parts[LOUVRE].body, side, (5.814, 5.839), (2.848, 3.989), 0.007, 0.040, TAPE, bowed)
    for x0, x1 in LOWER:
        ladder = parts[wing.LOWER_TILES].body
        first, start = len(ladder.points), len(ladder.faces)
        pad(ladder, side, (x0, x1), (3.181, 3.651), 0.008, 0.071, IVORY, bowed)
        for j in range(1, (len(ladder.points) - first) // 6 - 2):
            ladder.styles[start + 6 * j] = SAND
    foot_port(parts[LIGHTS].body, side)
    pad(parts[panels.SILL].body, side, (5.762, 5.842), (4.303, 8.286), -0.011, 0.014, TILE)
    for index in range(33):
        a = 4.338 + index * 0.119
        pad(
            parts[panels.SLOTS].body,
            side,
            (5.768, 5.835),
            (a, a + 0.083),
            0.007,
            0.021,
            LIGHT if index % 8 != 7 else NICKEL,
        )
    for a, b in ((4.365, 5.525), (5.565, 6.791), (6.832, 7.974)):
        trim = parts[TOE].body
        first = len(trim.faces)
        pad(trim, side, (5.855, 5.891), (a, b), -0.012, 0.019, GRAY)
        for j in range(first, len(trim.faces) - 2, 6):
            trim.styles[j] = LIGHT
            trim.styles[j + 1] = TAPE
            trim.styles[j + 5] = TAPE


def install(root: bpy.types.Object) -> dict[str, dict]:
    parts = casting_set()
    for side in (-1, 1):
        for build in (root_panels, fore_panels, exchanger, shoulder, foot):
            build(parts, side)
    finishes = []
    for index, (label, rgb, rough) in enumerate(COATS):
        if index in (IVORY, LINER, SHADOW, RED):
            finishes.append(bpy.data.materials["Danube 06 / " + label])
        else:
            mat = wing._finish(PREFIX + label, rgb, rough)
            mat.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0
            finishes.append(mat)
    result = {}
    for name, part in parts.items():
        f = part.body
        slots = sorted(set(f.styles))
        f.styles = [slots.index(i) for i in f.styles]
        obj = casting.replace_mesh(root, name, f, tuple(finishes[i] for i in slots))
        obj["Support"] = part.support
        result[name] = {"count": part.per_side * 2, "support": part.support}
    return result
