"""Danube 08 nacelles in ship metres. Axial stations s increase aft, s = -Y.

The two sections share a surface chart. The underside seam lies at the local
keel, so the top, shoulder rolls, both grille mouths and cap stay continuous.
"""

from __future__ import annotations

from dataclasses import dataclass
from itertools import pairwise
from math import cos, dist, pi, sin
from typing import NamedTuple

from danube_folds import Form, Point

CENTRE, AXIS = 5.83, -0.790
HALF, HEIGHT, RADIUS = 1.020, 0.560, 0.232
FORE, STERN = -0.766, 11.472
START, END = 0.730, 9.175
LANDS = (0.968, 2.770, 4.631, 6.408, 8.204, 9.996)
WIDTH, TALL, DENSITY = 2048, 1024, 156
UV = "Nacelle wrap"
ENAMEL = "Danube 08 / Enamel"
SIDES = (-1, 1)
MAPPED, BARE, SEAL = range(3)


class Section(NamedTuple):
    s: float
    w: float = HALF
    h: float = HEIGHT
    r: float = RADIUS
    inset: float = 0.0
    lift: float = 0.0


# Soft return over the red glass, three recessed yellow belt seats, flared
# mouths on both faces and a much gentler run into the miniature's blunt end.
STATIONS = (
    Section(FORE, 0.911, 0.487, 0.182),
    Section(-0.758, 0.946, 0.514, 0.197),
    Section(-0.739, 0.974, 0.538, 0.212),
    Section(-0.712, 0.992, 0.550, 0.223),
    Section(-0.679, 1.004, 0.554, 0.228),
    Section(-0.606, 1.011, 0.557),
    Section(-0.095, 1.013, 0.557),
    Section(-0.076, 1.010, 0.553),
    Section(-0.071, 1.004, 0.549),
    Section(-0.066, 0.994, 0.539),
    Section(-0.061, 0.977, 0.516),
    Section(0.383, 0.977, 0.516),
    Section(0.388, 0.994, 0.539),
    Section(0.393, 1.004, 0.549),
    Section(0.398, 1.009, 0.554),
    Section(0.420),
    Section(0.565),
    Section(START - 0.016),
    Section(START - 0.006, inset=0.004),
    Section(START + 0.001, inset=0.012),
    Section(START + 0.008, inset=0.043),
    Section(START + 0.014, inset=0.050),
    Section(START + 0.020, inset=0.052),
    Section(START + 0.055, inset=0.052),
    Section(1.420, inset=0.052),
    Section(1.69, inset=0.052),
    Section(2.46, inset=0.052),
    Section(2.81, inset=0.052),
    Section(4.0, inset=0.052),
    Section(6.0, inset=0.052),
    Section(7.5, inset=0.052),
    Section(END - 0.048, inset=0.052),
    Section(END - 0.020, inset=0.052),
    Section(END - 0.014, inset=0.050),
    Section(END - 0.008, inset=0.043),
    Section(END - 0.001, inset=0.012),
    Section(END + 0.006, inset=0.004),
    Section(END + 0.016),
    Section(9.390),
    Section(9.64, 1.014, 0.560, 0.236),
    Section(9.96, 0.995, 0.560, 0.241),
    Section(10.30, 0.962, 0.559, 0.247),
    Section(10.58, 0.918, 0.555, 0.251),
    Section(10.97, 0.848, 0.542, 0.255),
    Section(11.23, 0.787, 0.524, 0.252),
    Section(11.303, 0.761, 0.510, 0.240),
    Section(11.362, 0.732, 0.481, 0.221),
    Section(11.410, 0.692, 0.443, 0.192),
    Section(11.446, 0.637, 0.408, 0.165),
    Section(11.463, 0.579, 0.388, 0.141),
    Section(STERN, 0.545, 0.376, 0.132),
)


def mouth(s: float) -> float:
    """Half-height. In plan the exposed course starts just behind the belt."""
    u = min(1.0, max(0.0, (s - 1.42) / 1.39))
    return 0.305 - 0.070 * u * u * (3 - 2 * u)


def half_ring(a: Section) -> list[tuple[float, float]]:
    """One wall, from the bottom seam to the flat crown. Preserve point order."""
    w, h, r = a.w, a.h, a.r
    width = mouth(a.s)
    # The end rolls have no rail relief. Scale intermediate samples rather
    # than bunching points together as the rounded end reduces in height.
    p = min(1.0, (h - r) / 0.322)
    lower = [(0.0, -h)]
    for j in range(9):
        ang = pi * j / 16
        lower.append((w - r + r * sin(ang), -h + r - r * cos(ang)))
    for clearance, depth in (
        (0.014, 0.0),
        (0.007, 0.018),
        (0.002, 0.08),
        (-0.002, 0.22),
        (-0.009, 0.81),
        (-0.013, 0.946),
        (-0.017, 0.992),
        (-0.021, 1.0),
        (-0.028, 1.0),
    ):
        lower.append((w - depth * a.inset, -p * (width + clearance)))
    upper = [(x, -z) for x, z in reversed(lower)]
    # Three shallow underside banks sit inside the original 5.40 m envelope.
    # Blend the lower corner into a reduced-height flat only beneath the barrel.
    rise = 0.074 * max(0.0, min(1.0, (a.s - 0.42) / 0.145, (11.23 - a.s) / 0.65))
    for i in range(10):
        x, z = lower[i]
        lower[i] = x, z + rise * max(0.0, (a.r - a.h - z) / a.r)
    return lower + upper


def contour(a: Section) -> list[tuple[float, float]]:
    half = half_ring(a)
    return half + [(-x, z) for x, z in reversed(half[1:-1])]


def distances(pts: list[tuple[float, ...]]) -> list[float]:
    values = [0.0]
    for p, q in pairwise(pts):
        values.append(values[-1] + dist(p, q))
    return values


def chart() -> tuple[list[float], list[float]]:
    """Loop 0 and loop n are the same vertex on opposite sides of the seam."""
    nominal = contour(Section(4.0))
    arc = distances([*nominal, nominal[0]])
    span = distances([(a.s, a.w, a.h) for a in STATIONS])
    return (
        [0.5 + DENSITY * (s - span[-1] / 2) / WIDTH for s in span],
        [0.5 + DENSITY * (d - arc[-1] / 2) / TALL for d in arc],
    )


def u_at(s: float) -> float:
    us, _ = chart()
    for j, (a, b) in enumerate(pairwise(STATIONS)):
        if a.s <= s <= b.s:
            return us[j] + (s - a.s) / (b.s - a.s) * (us[j + 1] - us[j])
    raise ValueError("Outside the enamel wrap")


@dataclass(frozen=True)
class Wrap:
    form: Form
    row_size: int
    u: list[float]
    v: list[float]

    def corner(self, index: int, seam: bool) -> tuple[float, float]:
        i, j = divmod(index % (self.row_size * len(STATIONS)), self.row_size)
        return self.u[i], self.v[-1 if seam and j == 0 else j]


def barrel() -> Wrap:
    body = Form()
    n = len(contour(STATIONS[0]))
    for side in SIDES:
        rings = [
            [(side * (CENTRE + x), -a.s, AXIS + z + a.lift) for x, z in contour(a)]
            for a in STATIONS
        ]
        body.strip(rings, MAPPED)
        body.styles[-2:] = [BARE, BARE]
        first = len(body.styles) - 2 - (len(rings) - 1) * n
        for row, (a, b) in enumerate(pairwise(STATIONS)):
            if a.s >= -0.066 and b.s <= 0.388:
                k = first + row * n
                body.styles[k : k + n] = [SEAL] * n
    return Wrap(body, n, *chart())


def rounded(width: float, height: float, r: float, steps: int = 6) -> list[tuple[float, float]]:
    """Four radiused corners with a deliberate straight between adjacent fillets."""
    if not 0 < r < min(width, height) / 2:
        raise ValueError("Corner is as large as its return")
    pts = []
    for i, (x, z) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for j in range(steps + 1):
            a = pi / 2 * (i + j / steps)
            pts.append((x * (width / 2 - r) + r * cos(a), z * (height / 2 - r) + r * sin(a)))
    return pts


def loop(side: int, s: float, w: float, h: float, r: float) -> list[Point]:
    return [(side * (CENTRE + x), -s, AXIS + z) for x, z in rounded(2 * w, 2 * h, r)]


def bands() -> Form:
    result = Form()
    for side in SIDES:
        for i in range(3):
            centre = 0.161 + (i - 1) * 0.146
            rows = (
                (-0.069, -0.022),
                (-0.065, -0.011),
                (-0.051, -0.004),
                (-0.023, -0.001),
                (0.023, -0.001),
                (0.051, -0.004),
                (0.065, -0.011),
                (0.069, -0.022),
            )
            # Each belt is an annulus. The inner face intersects its own
            # bearing shoulder, without passing through the opposite wall.
            sections = [loop(side, centre + d, HALF + k, HEIGHT + k, RADIUS + k) for d, k in rows]
            sections.extend([loop(side, centre + d, 0.966, 0.504, 0.213) for d in (0.066, -0.066)])
            hollow(result, sections, 0)
    return result


def hollow(form: Form, rings: list[list[Point]], style: int) -> None:
    """Close the continuous flange profile around the shaft without an end disk."""
    size = len(rings[0])
    base = len(form.points)
    for ring in rings:
        if len(ring) != size:
            raise ValueError("Incomplete bearing")
        form.points.extend(ring)
    for i in range(len(rings)):
        a = base + i * size
        b = base + ((i + 1) % len(rings)) * size
        for j in range(size):
            k = (j + 1) % size
            form.faces.append((a + j, a + k, b + k, b + j))
            form.styles.append(style)


def ribs(fin: bool) -> Form:
    """Five shallow copper rails on a dark diffuser, both faces of each engine."""
    body = Form()
    ends = [
        START + 0.032,
        START + 0.041,
        START + 0.058,
        1.42,
        1.69,
        2.46,
        2.81,
        END - 0.058,
        END - 0.041,
        END - 0.032,
    ]
    for side in SIDES:
        for face in SIDES:
            for i in range(-2, 3) if fin else (0,):
                rows = []
                for j, s in enumerate(ends):
                    h = mouth(s) - 0.019
                    bevel = (0.009, 0.002, 0.0)[min(j, len(ends) - j - 1, 2)]
                    if fin:
                        # Spread the courses out toward the collector. The ends
                        # stop short, exposing a dark lip inside the opening.
                        s += 0.100 if j < 3 else (-0.016 if j >= 7 else 0.0)
                        mx, thick = 0.997, 0.034 - bevel
                        high, centre = h * 0.191 - bevel * 0.42, i * h * 0.372
                        radius = 0.006
                    else:
                        mx, thick = 0.972, 0.027 - bevel
                        high, centre = 2 * h - bevel, 0.0
                        radius = 0.005
                    rows.append(
                        [
                            (side * (CENTRE + face * (mx + x)), -s, AXIS + centre + z)
                            for x, z in rounded(thick, high, radius, 2)
                        ]
                    )
                body.strip(rows, 0)
    return body
