"""Measured change to the habitat ring's lower half, in metres.

Every table pairs a supplied value with its new value or shift. Heights share the
station's origin. See Station-core-study.md for the fit and its errors.
"""

from __future__ import annotations

Table = tuple[tuple[float, float], ...]

# The supplied hull is 41.4 m thick over bare plates. The photographs give about 36.4.
RISE = 5.9
TOP = 45.0
SAIL_ANGLES = (60, 180, 300)
ARM_ANGLES = (0, 120, 240)

# Heights bend only at the hull's own folds, so stacked plates keep their order.
OUTER_HEIGHTS: Table = ((14.3, 20.2), (21.8, 24.3), (25.0, 26.8), (TOP, TOP))
# The inner wall stays above 25, where the core links join it.
INNER_HEIGHTS: Table = ((14.3, 20.2), (21.8, 23.2), (25.0, 25.0), (TOP, TOP))
# Outward shift of the outer side at each supplied height.
OUTER_SHIFT: Table = ((14.3, -5.1), (21.8, -8.0), (25.0, -4.0), (TOP, 0.0))
# Radii of the inner bevel, and of the lip and hollow just above it.
INNER_BEVEL: Table = ((222.0, 229.9), (226.2, 231.0), (244.6, 238.0))
INNER_LIP: Table = ((222.0, 229.9), (231.8, 232.6), (234.5, 234.8), (244.6, 238.0))
BEVEL_SHIFT = -6.6
BEVEL_EDGE = 244.6
BEVEL_TOP, LIP_FOOT = 19.7, 20.6
INNER_FADE = (21.8, 25.0)
# The outer rule takes over from the inner one across the flat underside.
BLEND = (245.0, 276.0)
WELL_SHIFT = -6.0

# A lower sail moves as one piece. The joint above it closes up to this height.
SAIL_FOOT, SAIL_JOINT = 14.3, 35.0

# Arm ends that were hidden inside the supplied ring.
ARM_END = (277.4, 264.0)
ARM_CORNER_HEIGHT = (20.8, 20.6)
ARM_SPREAD = 1.15 / 43.77
TRIM_END = (256.0, 280.0)
# Below the floor line a casting stays put. Above it the side reaches the arm.
CASTING_REACH = (225.5, 285.0)
CASTING_FLOOR: Table = (
    (210.0, 15.95), (224.0, 15.95), (245.0, 13.1), (291.0, 13.1), (307.0, 15.6),
)  # fmt: skip
CASTING_TOP: Table = ((224.0, 17.6), (232.0, 19.0), (280.0, 19.0), (287.0, 18.4))

# Flat plates under the ring, supplied and new.
UNDERSIDE = (14.3, 20.2)
