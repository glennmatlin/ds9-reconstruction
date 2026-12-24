"""The twelve existing sloped crown plates, in their own chord coordinates."""

from __future__ import annotations

import math
from dataclasses import dataclass

Point = tuple[float, float, float]
Row = tuple[float, float, float]
SEAT = -0.185
FIELD = -0.165
BRONZE = "Bronze"
TITANIUM = "Titanium"
OXIDE = "Oxidized metal"
PALE = "Pale alloy"

# First left cap, first centre cap, first centre return, and inset facing.
# These are face numbers in the sealed alloy batches, not cross-object indices.
ANCHORS = (
    (5844, 2646, 3360, 2086),
    (5884, 2690, 3498, 5878),
    (5924, 2710, 3578, 5918),
    (5964, 2754, 3716, 5958),
    (5998, 2798, 3854, 2212),
    (6038, 2842, 3992, 6032),
    (6078, 2886, 4130, 6072),
    (6118, 2930, 4268, 6112),
    (6152, 2974, 4406, 2378),
    (6192, 3018, 4544, 6186),
    (6232, 3062, 4682, 6226),
    (6272, 3106, 4820, 6266),
)


def frame(sector: int, u: float, h: float, lift: float) -> Point:
    """Return object coordinates, measured from the original 20.5 m datum."""
    theta = sector * math.pi / 6
    c, s = math.cos(theta), math.sin(theta)
    d = math.cos(math.pi / 12) * (21.84 - (h - 114) * 4.38 / 7.03) + lift
    return d * c + u * s, -d * s + u * c, h


@dataclass(frozen=True)
class Strip:
    sector: int
    name: str
    alloy: str
    cap: int
    wall: int
    low: Row
    high: Row
    lift: float

    def corners(self, *, original: bool, wall: bool) -> tuple[Point, ...]:
        rows = (self.low, self.high)
        positive = self.name in ("right", "foot")
        if original:
            rows = ((115.50, 0.69, 1.01), (119.45, 0.51, 0.78))
            if self.alloy == TITANIUM:
                rows = ((115.50, 3.60, 3.92), (119.45, 2.946, 3.216))
            if not positive:
                rows = tuple((h, -b, -a) for h, a, b in rows)
        points = []
        for back in range(2 if wall else 1):
            lift = SEAT if back else (-0.036 if original else self.lift)
            bevel = int(bool(back) and not original)
            for j, (height, left, right) in enumerate(rows):
                ends = (left - 0.04 * bevel, right + 0.04 * bevel)
                # One old return in each pair is wound inside out. Reflect its
                # vertex correspondence while leaving the actual cap unchanged.
                if wall and positive and not original:
                    ends = ends[::-1]
                for u in ends:
                    points.append(frame(self.sector, u, height + (2 * j - 1) * 0.025 * bevel, lift))
        return tuple(points)


def strips(sector: int) -> tuple[Strip, ...]:
    """The foot is 7 m and the tab is 3.2 m along the slope. Stand-offs are inferred."""
    side, center, wall, _ = ANCHORS[sector]
    return (
        Strip(
            sector,
            "tab",
            BRONZE,
            center,
            wall,
            (116.15, -0.47, 0.47),
            (118.95, -0.38, 0.38),
            0.14,
        ),
        Strip(
            sector,
            "foot",
            BRONZE,
            center + 2,
            wall + 16,
            (114.485, -3.55, 3.55),
            (114.845, -3.50, 3.50),
            0.20,
        ),
        Strip(
            sector,
            "left",
            TITANIUM,
            side,
            wall + 8,
            (114.95, -3.45, -2.78),
            (119.85, -2.74, -2.18),
            0.19,
        ),
        Strip(
            sector,
            "right",
            TITANIUM,
            side + 2,
            wall + 24,
            (114.95, 2.78, 3.45),
            (119.85, 2.18, 2.74),
            0.19,
        ),
    )


def returns(sector: int, original: bool) -> tuple[Point, ...]:
    """Keep the radial construction joint clear through each 2.43 m fold."""
    result = []
    for depth in (0.0, 2.43):
        for height, radius in ((114.0, 21.84), (121.03, 17.46)):
            half = radius * math.sin(math.pi / 12) - 0.138
            if not original:
                half -= depth * math.tan(math.pi / 12)
            # The source points its upper wall downward. Reflect the winding.
            for s in (-1, 1) if original else (1, -1):
                result.append(frame(sector, s * half, height, -depth))
    return tuple(result)
