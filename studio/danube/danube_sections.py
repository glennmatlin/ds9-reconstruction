"""Shared hull stations for the third, separate Danube. All distances are metres.

Section distance runs aft from the tip. The cockpit floor is the height datum.
The last frames lean forward above the bumper and curve back under the sill.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

Point = tuple[float, float, float]
HALF_LENGTH = 11.55
RAKE = 0.57
WALL = 0.052
SIDE_SEAT = 0.32
DESK_X = 2.17
DESK_SCALE = 0.62
# The original 1.008 m passenger sightline must pass inside a pane.
# The two registered aft views support pitches from 0.65 to 0.73 m.
PITCH = 0.720
DOOR_X = 2.59
SKIN = "Runabout pressure hull / Runabout ivory composite"
FLOOR = "Runabout pressure hull / Runabout blue-grey panels"
GUIDE = "Danube hull / Hatch guide"
SILL = "Danube hull / Boarding threshold"
PREFIX = "Danube hull / "

# Nominal frame, half beam, keel, radius in plan, top of the straight side,
# shoulder height, inboard fold (x, h), then the level centre (x, h).
# The lower side of the two seat rows remains plumb down to the chine.
# Retain the approved drawing's 23.10 m datum. Do not rescale the cabin.
FRAMES = (
    (0.000, 1.700, -0.046, 0.070, 0.030, 0.061, 1.473, 0.066, 1.360, 0.065),
    (0.024, 1.757, -0.065, 0.089, 0.045, 0.104, 1.484, 0.108, 1.367, 0.108),
    (0.070, 1.807, -0.090, 0.110, 0.074, 0.171, 1.495, 0.176, 1.378, 0.176),
    (0.174, 1.868, -0.133, 0.146, 0.130, 0.301, 1.508, 0.306, 1.389, 0.306),
    (0.315, 1.933, -0.198, 0.168, 0.208, 0.466, 1.526, 0.470, 1.392, 0.470),
    (0.530, 2.025, -0.269, 0.188, 0.347, 0.714, 1.542, 0.724, 1.396, 0.724),
    (0.836, 2.124, -0.368, 0.212, 0.565, 1.005, 1.548, 1.053, 1.249, 1.036),
    (0.880, 2.136, -0.381, 0.219, 0.603, 1.042, 1.548, 1.095, 1.224, 1.050),
    (1.15, 2.194, -0.457, 0.238, 0.797, 1.243, 1.545, 1.305, 1.207, 1.053),
    (1.55, 2.281, -0.576, 0.258, 1.073, 1.512, 1.533, 1.594, 1.173, 1.057),
    (1.90, 2.333, -0.679, 0.277, 1.318, 1.746, 1.506, 1.822, 1.161, 1.061),
    (3.07, 2.445, -0.894, 0.326, 1.820, 2.211, 1.475, 2.284, 1.221, 1.934),
    (3.31, 2.461, -0.938, 0.330, 1.883, 2.269, 1.482, 2.338, 1.244, 2.257),
    (3.44, 2.469, -0.960, 0.330, 1.918, 2.307, 1.486, 2.354, 1.255, 2.353),
    (4.46, 2.540, -1.031, 0.352, 2.250, 2.510, 1.534, 2.534, 1.340, 2.534),
    (4.57, 2.550, -1.041, 0.350, 2.268, 2.520, 1.543, 2.545, 1.352, 2.546),
    (4.59, 2.550, -1.043, 0.350, 2.270, 2.522, 1.545, 2.547, 1.354, 2.549),
    (4.92, 2.550, -1.063, 0.347, 2.285, 2.559, 1.655, 2.580, 1.380, 2.590),
    (5.44, 2.550, -1.084, 0.343, 2.301, 2.570, 1.698, 2.600, 1.372, 2.802),
    (6.20, 2.550, -1.097, 0.340, 2.325, 2.586, 1.715, 2.640, 1.364, 2.969),
    (6.58, 2.550, -1.111, 0.336, 2.335, 2.620, 1.720, 2.668, 1.352, 3.041),
    (6.81, 2.550, -1.115, 0.336, 2.338, 2.638, 1.720, 2.678, 1.349, 3.078),
    (7.00, 2.550, -0.830, 0.332, 2.342, 2.646, 1.721, 2.691, 1.341, 3.104),
    (7.32, 2.550, -0.617, 0.332, 2.344, 2.651, 1.724, 2.697, 1.340, 3.149),
    (7.95, 2.550, -0.617, 0.338, 2.347, 2.657, 1.729, 2.724, 1.337, 3.212),
    (8.85, 2.625, -0.624, 0.346, 2.351, 2.697, 1.731, 2.752, 1.324, 3.277),
    (9.08, 2.650, -0.643, 0.350, 2.355, 2.721, 1.737, 2.763, 1.321, 3.283),
    (9.18, 2.660, -0.660, 0.351, 2.360, 2.727, 1.740, 2.767, 1.323, 3.286),
    (9.26, 2.660, -0.682, 0.351, 2.360, 2.727, 1.740, 2.767, 1.323, 3.271),
    (9.31, 2.401, -0.664, 0.266, 2.278, 2.650, 1.713, 2.677, 1.302, 3.150),
    (9.80, 2.401, -0.664, 0.266, 2.278, 2.650, 1.713, 2.677, 1.302, 3.150),
    (9.87, 2.768, -1.160, 0.365, 2.375, 2.748, 1.759, 2.813, 1.386, 3.317),
    (10.03, 2.775, -1.176, 0.365, 2.375, 2.748, 1.759, 2.813, 1.390, 3.336),
    (10.28, 2.781, -1.177, 0.369, 2.382, 2.759, 1.758, 2.824, 1.401, 3.343),
    (11.20, 2.820, -1.165, 0.374, 2.411, 2.793, 1.756, 2.852, 1.391, 3.530),
    (11.65, 2.842, -1.156, 0.377, 2.422, 2.810, 1.760, 2.864, 1.358, 3.652),
    (12.08, 2.854, -1.147, 0.376, 2.430, 2.896, 1.768, 2.978, 1.334, 3.671),
    (12.22, 2.858, -1.144, 0.375, 2.431, 2.922, 1.768, 2.997, 1.314, 3.463),
    (14.90, 2.948, -1.094, 0.390, 2.453, 2.975, 1.770, 3.039, 1.312, 3.463),
    (17.57, 3.053, -1.018, 0.417, 2.446, 2.893, 1.755, 2.978, 1.319, 3.463),
    (17.75, 3.064, -1.010, 0.427, 2.432, 2.829, 1.748, 2.922, 1.308, 3.559),
    (18.14, 3.087, -0.997, 0.426, 2.398, 2.807, 1.707, 2.904, 1.219, 3.897),
    (18.36, 3.095, -0.992, 0.428, 2.387, 2.793, 1.723, 2.902, 1.230, 3.957),
    (18.60, 3.105, -0.986, 0.427, 2.366, 2.781, 1.732, 2.897, 1.237, 3.964),
    (19.32, 3.117, -0.961, 0.413, 2.289, 2.723, 1.742, 2.878, 1.245, 3.958),
    (19.75, 3.118, -0.947, 0.401, 2.260, 2.683, 1.745, 2.860, 1.225, 3.922),
    (20.05, 3.118, -0.928, 0.390, 2.242, 2.659, 1.734, 2.844, 1.183, 3.822),
    (20.43, 3.118, -0.895, 0.375, 2.221, 2.632, 1.706, 2.826, 1.108, 3.607),
    (20.62, 3.118, -0.881, 0.369, 2.209, 2.606, 1.685, 2.804, 1.070, 3.321),
    (20.79, 3.118, -0.868, 0.359, 2.201, 2.581, 1.653, 2.784, 1.139, 3.240),
    (21.35, 3.118, -0.819, 0.347, 2.177, 2.530, 1.605, 2.670, 1.228, 3.115),
    (22.49, 3.118, -0.721, 0.325, 2.134, 2.398, 1.614, 2.512, 1.174, 2.595),
    (22.69, 3.091, -0.688, 0.320, 2.117, 2.375, 1.616, 2.483, 1.196, 2.534),
    (22.84, 3.036, -0.655, 0.317, 2.101, 2.357, 1.608, 2.455, 1.209, 2.490),
    (22.96, 2.950, -0.627, 0.306, 2.089, 2.341, 1.599, 2.434, 1.211, 2.464),
    (23.05, 2.845, -0.604, 0.297, 2.068, 2.316, 1.596, 2.404, 1.213, 2.431),
    (23.10, 2.684, -0.586, 0.285, 2.051, 2.297, 1.594, 2.384, 1.214, 2.410),
)

ELBOW = 8
WALL_EDGE = 5 + ELBOW
CHINE = WALL_EDGE + 1
ARC = 7


def mix(a: float, b: float, t: float) -> float:
    return a + t * (b - a)


def limit(t: float) -> float:
    return max(0.0, min(1.0, t))


def to_local(x: float, station: float, height: float) -> Point:
    return x, HALF_LENGTH - station, height


def aft_shift(height: float) -> float:
    return max(0.0, height - 0.60) * RAKE + max(0.0, 0.08 - height) * 0.72


@dataclass(frozen=True)
class Frame:
    s: float
    w: float
    base: float
    roll: float
    head: float
    shoulder: float
    fold: float
    level: float
    central: float
    high: float

    @property
    def flare(self) -> float:
        return limit((self.s - 13.25) / 6.50)

    @property
    def belt(self) -> float:
        return mix(max(-0.12, self.base * 0.46), 0.60, self.flare)

    def row(self, sign: int, inside: bool = False) -> list[Point]:
        """Follow the ledge, cheek, shoulder, vertical wall and underside continuously."""
        s = self.s
        depth = min(WALL, 0.118 * (self.high - self.base)) if inside else 0.0
        top = min(depth, 0.024) if s <= 3.44 else depth * 0.81
        # The top of the side wall leans in only aft of the occupied flight deck.
        lean = self.flare * 0.185
        edge = self.w - lean * (self.head - self.belt)
        fold_delta = 0.017 if self.high > self.level else -0.012
        rise = self.level - self.high
        a = self.central
        b = self.fold
        centre_z = self.high - top
        shoulder_z = self.shoulder
        turn = edge - self.roll
        if not 0 < a < b < turn:
            raise ValueError(f"Crossed roof bands at {s}")

        # Turn the sill into the raised cheek with a small flat run at
        # each end. Ease the high roof onto a separate broad side ledge.
        recess = 0.88 <= s <= 3.31
        shoulder = 17.57 <= s <= 21.35
        ledge = 0.035 if recess else (0.86 if shoulder else 0.065)
        near = 0.11 if not shoulder else 0.81
        points = [
            (0.0, centre_z),
            (a - (fold_delta if inside else 0), centre_z),
            (a + near * (b - a) - (fold_delta if inside else 0), centre_z + ledge * rise),
            (b - (fold_delta if inside else 0), self.level - top),
            (
                b + (0.66 if shoulder else 0.14) * (turn - b),
                self.level - top + (0.07 if shoulder else 0.13) * (shoulder_z - self.level),
            ),
        ]
        for i in range(ELBOW + 1):
            t = i * math.pi / (2 * ELBOW)
            x = turn + (self.roll - depth) * math.sin(t)
            h = self.head + (shoulder_z - self.head - top) * math.cos(t)
            points.append((x, h))
        # Paired lower flares meet the neck below the sliding hatch.
        # Keep the straight wall and the walking surface above their roots.
        flare = limit((s - 6.81) / 1.14) * limit((9.26 - s) / 0.41)
        # The outboard ledge is solid. Continue the inner lining directly
        # under the deck so an offset of the return cannot fold over itself.
        reach = 0.0 if inside else flare * 0.78
        bottom = self.belt + 0.065 * flare
        points.append((self.w - depth, bottom))
        # Wrap the belt down into the rounded lower hull. Keep a straight landing
        # under the windows, then turn back in towards the keel.
        bulk = min(0.52, (bottom - self.base) * 0.44)
        lower = bottom - (bottom - self.base) * mix(0.16, 0.35, self.flare)
        points.append(
            (
                self.w - depth - 0.026 * max(0.20, limit(s / 0.8)) + reach,
                lower,
            )
        )
        width = min(0.79, 0.42 * (bottom - self.base) + 0.095)
        for i in range(ARC + 1):
            angle = i * math.pi / (2 * ARC)
            x = (
                self.w
                - width
                + (width - 0.053 * max(0.20, limit(s / 0.8)) - depth) * math.cos(angle)
            )
            x += reach * max(0, 1 - 0.7 * max(0, i - 2))
            h = lower - (lower - self.base - bulk * 0.17 - depth) * math.sin(angle)
            points.append((x, h))
        points.extend(((self.w - width - 0.18, self.base + depth), (0.0, self.base + depth)))
        return [
            to_local(
                sign * x,
                s
                - aft_shift(h) * limit((s - 19.30) / 3.80)
                + depth * limit(1 - s / 0.12)
                - depth * limit((s - 22.76) / 0.34),
                h,
            )
            for x, h in points
        ]


SECTIONS = tuple(Frame(*values) for values in FRAMES)
