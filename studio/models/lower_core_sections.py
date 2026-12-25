"""Measured sections of the station's lower core, as (radius, height) pairs in metres.

Heights share the station's origin and run downwards from the mantle to the probe.
Angles are degrees from the X axis. See Station-core-study.md for the fit and its errors.
"""

from __future__ import annotations

from bisect import bisect_right

Point = tuple[float, float]
Section = tuple[Point, ...]

COLUMN_RADIUS = 58.6
SECTORS = tuple(range(0, 360, 60))
THIRDS = tuple(range(0, 360, 120))

# Four rounded steps, from the lip under the recess to the last soffit.
STEPS: Section = (
    (76.0, -17.2), (79.5, -16.4), (82.3, -16.5), (85.3, -17.6), (87.8, -19.6), (89.2, -21.9),
    (89.4, -22.3), (89.5, -23.0), (88.9, -29.3), (88.6, -29.6), (88.5, -30.0),
    (87.63, -32.49), (87.39, -32.88), (86.67, -33.24), (85.53, -33.56), (84.03, -33.8),
    (82.3, -33.95), (80.43, -34.0), (79.76, -33.98), (78.86, -34.2), (79.06, -35.44),
    (79.56, -37.47), (79.35, -37.97), (78.73, -38.44), (77.74, -38.84), (76.46, -39.15),
    (74.97, -39.34), (73.36, -39.41), (72.85, -39.39), (71.95, -39.61), (72.15, -40.67),
    (72.65, -42.4), (72.39, -42.83), (71.65, -43.23), (70.48, -43.58), (68.95, -43.84),
    (67.16, -44.01), (65.25, -44.07), (64.37, -44.05), (63.47, -44.27), (63.67, -45.33),
    (64.17, -47.07), (63.85, -47.78), (62.89, -48.44), (61.36, -49.0), (59.37, -49.43),
    (57.06, -49.71), (54.57, -49.8), (51.64, -49.78), (50.74, -50.0),
)  # fmt: skip
STAGE: Section = (
    (50.9, -51), (51.4, -52.5), (51.2, -56.3), (50.7, -58), (49.6, -59.2), (47.8, -59.7),
    (43.9, -59.8), (43.3, -60.3), (43.1, -61.3), (42.2, -63.2), (40, -64.9), (36, -65.9),
    (29.5, -66),
)  # fmt: skip
DRUM: Section = (
    (22.4, -57), (22.4, -72.6), (25.2, -72.7), (26.1, -73.3), (26.2, -79.6), (25.9, -80.4),
    (25, -81), (23.9, -81.2), (23.5, -81.6), (14.5, -89.1), (13.6, -89.2), (11.6, -88.9),
)  # fmt: skip
NECK: Section = (
    (11.6, -88.5), (11.6, -89.7), (12.2, -89.9), (12.7, -90.4), (12.7, -92.6), (15.6, -92.7),
    (17.3, -93), (18.2, -93.8), (19.2, -96), (20.2, -98.4),
)  # fmt: skip
SAUCER_TOP: Section = (
    (18.5, -97.1), (20, -97.6), (30, -101.7), (40, -104.3), (50, -106.9), (60, -110.1),
    (67, -113.8), (70.8, -116.7),
)  # fmt: skip
SAUCER_SIDE: Section = ((71.1, -118), (71.1, -128.9), (70.4, -130.1), (68.5, -131.4))
# The retained louvre panels start at the first point and run in to the probe.
UNDERSIDE: Section = (
    (65.1, -133.4), (59, -136), (50, -140.2), (40, -144), (33, -146.3), (29.5, -147.5),
    (23.2, -150), (20.3, -151),
)  # fmt: skip
# The new shell dips just below the panels here, so the two surfaces cross.
UNDERSIDE_JOINT: Point = (65.1, -133.56)
RIM_PLATE: Section = (
    (70.5, -117.1), (71.7, -117.8), (72.4, -118.5), (72.5, -119), (72.5, -127.3),
    (72.3, -127.6), (70.5, -127.6),
)  # fmt: skip
# Carries the approved mantle down to the edge seen in the photographs.
MANTLE_FOOT: Section = (
    (95.6, 6), (94.4, 3), (91.4, -3), (89.6, -6.6), (88.6, -7.8), (86, -8.8), (84, -9.2),
    (84, 6),
)  # fmt: skip
RECESS: Section = (
    (86.5, -8.4), (85, -9.1), (80, -10.3), (77.4, -12), (76.4, -14), (76.4, -18.6),
    (60, -18.6), (60, -6), (86.5, -6),
)  # fmt: skip
COLUMN_FOOT: Section = (
    (0.01, -103.1), (2.7, -103.1), (3.1, -103.5), (3.35, -105.2), (4, -108), (4.6, -110.2),
    (4.85, -112.6), (0.01, -112.6),
)  # fmt: skip

# Closed cross-sections and the number of steps around the axis. The points
# after each measured outline are hidden backs that seat one part in the next.
RINGS: dict[str, tuple[Section, int]] = {
    "Lower core foot ring": (MANTLE_FOOT, 240),
    "Lower core recess": (RECESS, 240),
    "Lower core terraces": ((*STEPS, (50.7, -46), (62, -38), (74, -28), (74, -17.4)), 240),
    "Lower core stage": (
        ((50.7, -49), *STAGE, (29.5, -58), (20, -58), (20, -55), (40, -52), (46, -47)),
        240,
    ),
    "Lower core drum": ((*DRUM, (11.6, -57)), 180),
    "Lower core neck": ((*NECK, (10, -98.4), (10, -88.5)), 180),
    "Saucer top and rim": (
        (
            *SAUCER_TOP, *SAUCER_SIDE, UNDERSIDE_JOINT, (63.4, -133.9), (63.4, -132.2),
            (68.6, -129.6), (69.2, -120), (60, -112.6), (50, -109.4), (40, -106.8),
            (30, -104.2), (18.5, -100),
        ),
        240,
    ),
}  # fmt: skip

# Window lines: radius, height, lit ports, small dark dots. Read on one third
# of the miniature and repeated, so only that third is measured.
WINDOW_LINES: tuple[tuple[float, float, tuple[float, ...], tuple[float, ...]], ...] = (
    (
        87.6, -32.5,
        (249, 252.5, 257.2, 260.5, 263.9, 278.2, 284.7, 287.8, 302.7, 305.8, 312, 315.2, 318.3,
         323.1, 335, 343.3, 346.6, 349.7, 353.6),
        (246.1, 250.8, 254.1, 258.9, 262.2, 276.7, 281.4, 283.1, 286.2, 304, 313.4, 316.6,
         319.8, 321.3, 344.5),
    ),
    (
        79.6, -37.5,
        (249.4, 254.7, 258.3, 263.6, 320.6, 336.3, 358.4, 363.1),
        (253.2, 316.7, 322, 334.5),
    ),
    (
        72.6, -42.4,
        (277.6, 274, 281.5, 287.6, 345.5, 351, 356.2, 366.8),
        (279.7, 285.3),
    ),
    (
        64.2, -47.1,
        (262.8, 267, 305.3, 314.2, 319.1, 332, 340.8, 345.6, 354.8, 365.1),
        (264.9, 296.1, 298.2, 300.2, 302.5, 311.7, 316.2, 320.9, 334.4, 343.4, 349.3),
    ),
    (51.4, -52.5, (286.4, 291.7, 347.2), (294.8,)),
    (51.2, -56.3, (291.7, 334.8, 342.3, 346.8), (294.6,)),
    (42.95, -61.8, (287.5, 313.4), ()),
)  # fmt: skip

# Supplied height to measured height, bottom first, for the parts that are kept.
COLUMN_HEIGHTS: Section = (
    (-97.5, -106.5), (-96.1, -105.5), (-93.2, -103.4), (-91.6, -102.7), (-89.6, -101.3),
    (-83.5, -96.5), (-79, -89.7), (-74.5, -86.3), (-73.2, -84.7), (-67.4, -78.3),
    (-60.8, -72.8), (-48.4, -61.1), (-46.7, -60.3), (-41.1, -58.4), (-34.6, -48.5),
)  # fmt: skip
COLUMN_SCALE: Section = ((-96.1, 0.6), (-93.2, 0.69), (-91.6, 0.84))
PROBE_HEIGHTS: Section = (
    (-186.6, -193.4), (-182, -187.6), (-179.1, -185.7), (-174.4, -181), (-162.2, -167.7),
    (-147.6, -151.6), (-138.1, -141.9),
)  # fmt: skip
# Supplied radius to measured radius, and the supplied profile, of the louvre panels.
PANEL_RADII: Section = (
    (0, 0), (12, 12), (21.1, 20), (23.9, 23.2), (33.4, 33), (61.3, 59), (65.1, 65.1),
)  # fmt: skip
PANEL_PROFILE: Section = (
    (21.1, -143.4), (23.9, -142.6), (29.5, -140.3), (33.4, -138.7), (61.3, -128.5),
    (65.1, -126.5),
)  # fmt: skip


def interpolate(x: float, table: Section) -> float:
    """Read a table of rising x values, holding the end values outside it."""
    if x <= table[0][0]:
        return table[0][1]
    if x >= table[-1][0]:
        return table[-1][1]
    i = bisect_right([p[0] for p in table], x)
    (x0, y0), (x1, y1) = table[i - 1], table[i]
    return y0 + (x - x0) * (y1 - y0) / (x1 - x0)


def saucer_height(radius: float) -> float:
    return interpolate(radius, SAUCER_TOP)
