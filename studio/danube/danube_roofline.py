"""Longitudinal and transverse sections of the 05 cowl. Dimensions in metres.

The plan supplies the leading shoulder, fore cover, hatch and aft return.
I took the falling faces and the buttress silhouette from the two model views.
The unobserved section depths and small moulding radii are estimates.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import NamedTuple

from danube_folds import Form, Point
from danube_roof_seats import Seat, saddle
from danube_sections import SKIN, WALL, Frame, aft_shift, limit, mix, to_local

# Station aft of nose, upper deck height, half-width, outside foot of the slope,
# height at that foot. The wing socket replaces the shoulder roll only at the joint.
DECK = (
    (4.92, 2.606, 1.278, 1.512, 2.575),
    (5.44, 2.841, 1.277, 1.581, 2.581),
    (6.20, 3.012, 1.282, 1.621, 2.608),
    (7.00, 3.138, 1.290, 1.652, 2.659),
    (7.95, 3.252, 1.317, 1.681, 2.693),
    (8.85, 3.323, 1.343, 1.705, 2.740),
    (9.26, 3.350, 1.360, 1.726, 2.764),
    (9.87, 3.384, 1.385, 1.753, 2.793),
    (10.28, 3.401, 1.391, 1.773, 2.806),
    (11.65, 3.447, 1.400, 1.900, 2.912),
    (12.22, 3.463, 1.400, 1.995, 2.956),
    (14.90, 3.463, 1.400, 2.063, 3.001),
    (17.57, 3.463, 1.400, 2.048, 2.955),
    (18.60, 3.460, 1.409, 1.965, 2.867),
    (19.32, 3.447, 1.415, 1.948, 2.820),
    (19.75, 3.411, 1.440, 1.924, 2.784),
    (20.05, 3.354, 1.456, 1.918, 2.760),
    (20.43, 3.249, 1.473, 1.905, 2.732),
    (20.79, 3.106, 1.501, 1.899, 2.698),
    (21.35, 2.899, 1.488, 1.872, 2.638),
)


def deck(s: float) -> tuple[float, float, float, float]:
    for a, b in zip(DECK, DECK[1:], strict=False):
        if a[0] <= s <= b[0]:
            t = (s - a[0]) / (b[0] - a[0])
            z, flat, foot, height = (mix(i, j, t) for i, j in zip(a[1:], b[1:], strict=True))
            return z, flat, foot, height
    raise ValueError(f"Outside the upper pressure shell at {s}")


def section(frame: Frame, sign: int, inner: bool) -> list[Point]:
    z, flat, foot, h = deck(frame.s)
    drop = z - h
    edge = frame.row(sign, inner)[5]
    inset = 0.017 if inner else 0
    thickness = WALL * 0.81 if inner else 0.0
    half = [
        (0.0, z),
        (flat - inset, z),
        (flat + 0.088 - inset, z - 0.066 * drop),
        (foot - 0.004 - inset, h + 0.128 * drop),
        (foot + 0.020 - inset, h),
    ]
    if not all(a[0] < b[0] for a, b in zip(half, half[1:], strict=False)) or half[-1][0] >= abs(
        edge[0]
    ):
        raise ValueError(f"Reversed deck band at {frame.s}")
    profile = [(x, y - thickness) for x, y in half]
    # The 04 wing starts at |x| = 2.265 and its underside falls from 2.204
    # to 2.116 over the wall. Carry the lining below this load path and
    # return it to the original wall plane, clear of the window posts.
    if inner and 11.20 <= frame.s <= 19.32:
        for i, ceiling in ((3, 2.946), (4, 2.852)):
            x0, z0 = profile[i]
            profile[i] = x0, min(z0, ceiling)
        wall = frame.w - WALL - frame.flare * 0.185 * (2.045 - frame.belt)
        profile.extend(
            [
                (2.120, 2.700),
                (2.178, 2.625),
                (2.201, 2.354),
                (2.211, 2.222),
                (2.246, 2.157),
                (2.331, 2.142),
                (2.550, 2.115),
                (2.697, 2.065),
                (wall, 2.045),
            ]
        )
    elif not inner and 11.65 <= frame.s <= 18.60:
        # Keep the collar and the aft return. Between them the sloping face
        # lands directly on the first flat of the wing instead of a second roll.
        fade = min(limit((frame.s - 11.50) / 0.72), limit((19.18 - frame.s) / 0.82))
        original = frame.row(sign)[5:13]
        profile.extend((abs(x), z0) for x, _, z0 in original)
        roll = [
            (2.157, 2.928),
            (2.304, 2.816),
            (2.382, 2.745),
            (2.416, 2.702),
            (2.521, 2.643),
            (2.625, 2.607),
            (2.685, 2.587),
            (2.736, 2.560),
            (2.773, 2.523),
            (abs(frame.row(sign)[13][0]) - 0.009, frame.head + 0.040),
        ]
        for i, (x, h0) in enumerate(roll, start=3):
            a, b = profile[i]
            profile[i] = mix(a, x, fade), mix(b, h0, fade)
    if any(a[0] >= b[0] for a, b in zip(profile, profile[1:], strict=False)):
        raise ValueError(f"Reversed pressure section at {frame.s}")
    return [
        to_local(sign * x, frame.s - aft_shift(y) * limit((frame.s - 19.30) / 3.80), y)
        for x, y in profile
    ]


HULL, PLATE, INSET, REVEAL, GRILLE, NICKEL = range(6)
FINISHES = ("Hull", "Plate", "Inset", "Coaming", "Grille", "Nickel")
PREFIX = "Danube roof / "
FORE = PREFIX + "Fore wedge"
AFT = PREFIX + "Aft housing"
SPAR = PREFIX + "Hatch cheeks"
CANT = PREFIX + "Root trunks"
CAP = PREFIX + "Shoulder caps"
ROOT = PREFIX + "Root fillets"
WING = "same-side-wing"


@dataclass(frozen=True)
class Casting:
    name: str
    form: Form
    supports: tuple[str, ...] = (SKIN,)
    count: int = 1


class Cover(NamedTuple):
    """One section of a full-width hood, from the seating skirt up to the crown."""

    station: float
    top: float
    base: float
    flat: float

    def row(self, seat: Seat) -> list[Point]:
        s, h, x, u = self
        z = seat.crown(0.25, s) - 0.021
        r = min(0.066, (h - z) * 0.23)
        side = [
            (u, h),
            (u + 0.060, h - r * 0.27),
            (u + 0.095, h - r),
            (x - 0.010, z + r),
            (x, z + r * 0.46),
            (x - 0.018, z),
        ]
        return [
            to_local(sign * a, s, b)
            for sign in (1, -1)
            for a, b in (side if sign > 0 else reversed(side))
        ]


# The fore hood starts level with the long climb, then rounds into a short
# crest and falls sharply into the existing forward equipment bank.
NOSE = (
    Cover(10.168, 3.420, 1.263, 1.083),
    Cover(10.247, 3.469, 1.294, 1.106),
    Cover(10.468, 3.586, 1.324, 1.121),
    Cover(10.796, 3.708, 1.346, 1.139),
    Cover(11.118, 3.798, 1.357, 1.149),
    Cover(11.436, 3.856, 1.354, 1.147),
    Cover(11.749, 3.895, 1.348, 1.136),
    Cover(11.980, 3.906, 1.335, 1.124),
    Cover(12.056, 3.892, 1.321, 1.119),
    Cover(12.100, 3.827, 1.306, 1.115),
    Cover(12.173, 3.495, 1.284, 1.115),
)


# The rear module has a short, nearly horizontal peak and a second,
# lower plane. The full width return behind it carries the grille.
TAIL = (
    Cover(17.525, 3.488, 1.283, 1.068),
    Cover(17.634, 3.556, 1.311, 1.076),
    Cover(18.058, 3.931, 1.353, 1.117),
    Cover(18.138, 3.969, 1.362, 1.138),
    Cover(18.228, 3.981, 1.366, 1.149),
    Cover(18.995, 3.981, 1.374, 1.152),
    Cover(19.040, 3.959, 1.385, 1.162),
    Cover(19.089, 3.894, 1.390, 1.174),
    Cover(19.139, 3.877, 1.399, 1.192),
    Cover(19.533, 3.872, 1.413, 1.202),
    Cover(19.652, 3.848, 1.419, 1.201),
    Cover(19.754, 3.788, 1.421, 1.198),
    Cover(20.032, 3.468, 1.435, 1.205),
    Cover(20.134, 3.314, 1.435, 1.207),
    Cover(20.168, 3.209, 1.433, 1.208),
)


def hood(seat: Seat, name: str, rows: tuple[Cover, ...]) -> Casting:
    form = Form()
    form.strip([r.row(seat) for r in rows], HULL)
    return Casting(name, form)


def twin(
    name: str, rings: list[list[Point]], style: int = HULL, hosts: tuple[str, ...] = (SKIN,)
) -> Casting:
    form = Form()
    for side in (-1, 1):
        form.strip([[to_local(side * x, s, z) for x, s, z in row] for row in rings], style)
    return Casting(name, form, hosts, 2)


def cheeks(seat: Seat) -> Casting:
    # The side cheeks rise above the two wells at the central hatch.
    return twin(
        SPAR,
        [
            [
                (1.191, s, seat.crown(1.191, s) - 0.016),
                (1.191, s, h - 0.055),
                (1.231, s, h),
                (b - 0.065, s, h),
                (b - 0.012, s, h - 0.022),
                (b, s, h - min(0.087, 0.72 * (h - seat.crown(b, s)))),
                (b - 0.009, s, seat.crown(b - 0.009, s) - 0.011),
                (1.382, s, seat.crown(1.382, s) - 0.014),
            ]
            for s, h, b in (
                (12.020, 3.534, 1.415),
                (12.236, 3.564, 1.456),
                (13.536, 3.571, 1.489),
                (13.805, 3.620, 1.555),
                (13.872, 3.831, 1.599),
                (13.926, 3.868, 1.611),
                (15.850, 3.868, 1.611),
                (15.909, 3.831, 1.599),
                (15.976, 3.620, 1.555),
                (16.338, 3.567, 1.460),
                (17.467, 3.567, 1.456),
                (17.810, 3.581, 1.422),
            )
        ],
        hosts=(SKIN, FORE, AFT, "Danube hull / Retained hatch and equipment"),
    )


def trunk(seat: Seat) -> Casting:
    # The vertical tongue turns under the hull. It stands proud of the
    # waist on both sides. The centre of the cap is directly over the tongue.
    return twin(
        CANT,
        [
            [
                (seat.waist(s, z) - 0.017, s, z),
                (x - 0.054, s, z),
                (x, s + 0.051, z),
                (x, s + d - 0.046, z),
                (x - 0.041, s + d, z),
                (seat.waist(s + d, z) - 0.017, s + d, z),
            ]
            for z, x, s, d in (
                (-0.524, 2.773, 10.444, 0.487),
                (-0.477, 2.829, 10.456, 0.516),
                (-0.262, 2.932, 10.480, 0.551),
                # The plank terminates 41 mm inboard of the outer plating.
                (-0.126, 2.995, 10.486, 0.562),
                (0.072, 3.003, 10.486, 0.562),
                (0.278, 2.940, 10.486, 0.562),
                (2.253, 2.940, 10.463, 0.565),
                (2.377, 2.925, 10.452, 0.579),
                (2.489, 2.898, 10.441, 0.594),
                (2.565, 2.885, 10.434, 0.607),
                (2.620, 2.877, 10.428, 0.618),
            )
        ],
        PLATE,
    )


def caps(seat: Seat) -> Casting:
    # Shoulder caps have a wide root and a clipped, low outer edge.
    # The concave sweep *behind* each block runs into the wing casting.
    return twin(
        CAP,
        [
            [
                (x, a, seat.crown(x, a) - 0.007 if low is None else low),
                (x, a, h - 0.052),
                (x, a + 0.038, h),
                (x, b - 0.042, h),
                (x, b, h - 0.044),
                (x, b, seat.crown(x, b) - 0.007 if low is None else low + 0.030),
                (x, b - 0.025, seat.crown(x, b - 0.025) - 0.008 if low is None else low),
            ]
            for x, a, b, low, h in (
                (1.690, 10.238, 11.359, None, 3.260),
                (1.747, 10.241, 11.358, None, 3.264),
                (1.863, 10.263, 11.344, None, 3.269),
                (1.949, 10.269, 11.338, None, 3.270),
                (2.112, 10.281, 11.327, None, 3.270),
                (2.243, 10.297, 11.298, None, 3.243),
                (2.427, 10.326, 11.26, None, 3.155),
                (2.545, 10.345, 11.234, None, 3.098),
                (2.644, 10.361, 11.215, None, 3.049),
                (2.709, 10.372, 11.201, None, 3.019),
                (2.768, 10.380, 11.189, None, 2.988),
                (2.816, 10.388, 11.180, 2.550, 2.963),
                (2.879, 10.398, 11.165, 2.480, 2.932),
                (3.013, 10.439, 11.104, 2.478, 2.855),
                (3.048, 10.487, 11.071, 2.521, 2.798),
            )
        ],
        hosts=(SKIN, CANT),
    )


def fillets(seat: Seat) -> Casting:
    # Section the curved junction along the length of the ship. The outer
    # edge turns aft of the upright and then vanishes inside the wing.
    return twin(
        ROOT,
        [
            saddle(
                seat,
                s,
                [
                    (1.762, h - 0.032),
                    (1.969, h),
                    (2.272, h),
                    (x - 0.210, m + 0.093),
                    (x - 0.091, m + 0.039),
                    (x - 0.038, m + 0.010),
                    (x, m - 0.039),
                    (x - 0.009, m - 0.129),
                    (x - 0.079, m - 0.224),
                    (x - 0.129, m - 0.317),
                ],
                (3, 4, 10, 3, 1, 1, 1, 1, 1),
            )
            for s, x, h, m in (
                (11.021, 2.829, 3.171, 2.902),
                (11.133, 2.845, 3.167, 2.912),
                (11.338, 2.859, 3.157, 2.904),
                (11.508, 2.889, 3.135, 2.865),
                # Stop inboard of the first copper inset on the retained wing.
                (11.644, 2.915, 3.099, 2.821),
                (11.759, 2.952, 3.057, 2.751),
                (11.854, 3.018, 3.020, 2.674),
                (11.944, 3.091, 2.989, 2.596),
                (12.022, 3.136, 2.954, 2.541),
                (12.103, 3.145, 2.916, 2.503),
                (12.255, 3.110, 2.860, 2.462),
                (12.461, 3.042, 2.802, 2.433),
            )
        ],
        hosts=(SKIN, CAP, WING),
    )


AFT_PAD = PREFIX + "Aft shoulders"
RETURN = PREFIX + "Sloping return"


def corners(seat: Seat) -> Casting:
    # The aft landing hugs the lower edge of the wing at the seam. Wrap
    # from the wing root down over the curved brow of the rear cabin.
    return twin(
        AFT_PAD,
        [
            saddle(
                seat,
                s,
                [
                    (1.288, h - 0.033),
                    (1.388, h),
                    (x - 0.418, h),
                    (x - 0.307, h - 0.019),
                    (x - 0.216, h - min(0.076, 0.23 * (h - lo))),
                    (x - 0.144, h - (h - lo) * 0.40),
                    (x - 0.055, h - (h - lo) * 0.76),
                    (x - 0.014, lo + 0.047),
                    (x, lo + 0.023),
                    (x - 0.012, lo),
                ],
                (1, 16, 2, 2, 6, 8, 4, 1, 1),
            )
            for s, x, lo, h in (
                (18.662, 2.720, 2.271, 2.856),
                (18.781, 2.798, 2.247, 2.953),
                (18.934, 2.861, 2.231, 3.159),
                (19.057, 2.896, 2.217, 3.261),
                (19.204, 2.909, 2.204, 3.340),
                (19.674, 2.917, 2.196, 3.340),
                (19.865, 2.921, 2.181, 3.337),
                (20.014, 2.922, 2.172, 3.307),
                (20.338, 2.919, 2.151, 3.167),
                (20.828, 2.915, 2.119, 2.937),
                (21.145, 2.906, 2.118, 2.788),
                (21.294, 2.897, 2.119, 2.715),
                (21.495, 2.869, 2.124, 2.611),
                (21.627, 2.811, 2.131, 2.531),
                (21.738, 2.705, 2.153, 2.420),
            )
        ],
        hosts=(SKIN, WING),
    )


def return_face() -> Casting:
    # Rings start buried in the stern and emerge into a bevel with a
    # recessed centre. Keep the seat empty until the detail pass.
    def row(w: float, length: float, r: float, d: float | None) -> list[Point]:
        return [
            to_local(x, 20.698 + t, 2.914 - 0.424 * t)
            if d is None
            else to_local(x, 20.698 + t + 0.52 * d, 3.000 - 0.568 * t + d)
            for x, t in (
                (w - r, -length),
                (w, -length + r),
                (w, length - r),
                (w - r, length),
                (r - w, length),
                (-w, length - r),
                (-w, r - length),
                (r - w, -length),
            )
        ]

    form = Form()
    form.strip(
        [
            row(*r)
            for r in (
                (1.440, 0.622, 0.095, None),
                (1.426, 0.596, 0.079, 0.039),
                (1.382, 0.559, 0.072, 0.079),
                (1.262, 0.474, 0.055, 0.079),
                (1.218, 0.431, 0.048, 0.047),
                (1.196, 0.411, 0.044, 0.030),
            )
        ],
        HULL,
    )
    form.styles[-1] = INSET
    form.styles[-10:-2] = [REVEAL] * 8
    return Casting(RETURN, form, (SKIN, AFT, AFT_PAD))


def castings(seat: Seat) -> tuple[Casting, ...]:
    return (
        hood(seat, FORE, NOSE),
        cheeks(seat),
        hood(seat, AFT, TAIL),
        trunk(seat),
        caps(seat),
        fillets(seat),
        corners(seat),
        return_face(),
    )
