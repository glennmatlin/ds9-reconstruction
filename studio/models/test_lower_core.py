"""Standalone tests for the lower core's measured sections."""

from __future__ import annotations

import sys
import unittest
from itertools import combinations, pairwise
from math import dist
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import lower_core_sections as core  # noqa: E402


def turn(a: core.Point, b: core.Point, c: core.Point) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def crosses(a: core.Point, b: core.Point, c: core.Point, d: core.Point) -> bool:
    return turn(a, b, c) * turn(a, b, d) < 0 and turn(c, d, a) * turn(c, d, b) < 0


def gap(point: core.Point, line: core.Section) -> float:
    """Shortest distance from a point to an outline."""
    best = float("inf")
    for a, b in pairwise(line):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / (dx * dx + dz * dz)
        t = min(1, max(0, t))
        best = min(best, dist(point, (a[0] + t * dx, a[1] + t * dz)))
    return best


class LowerCoreTest(unittest.TestCase):
    def test_sections_do_not_cross_themselves(self) -> None:
        closed = {name: section for name, (section, _) in core.RINGS.items()}
        closed |= {"rim plate": core.RIM_PLATE, "column foot": core.COLUMN_FOOT}
        for name, section in closed.items():
            edges = list(zip(section, (*section[1:], section[0]), strict=True))
            for (a, b), (c, d) in combinations(edges, 2):
                self.assertFalse(crosses(a, b, c, d), name)

    def test_tables_rise(self) -> None:
        tables = (
            core.SAUCER_TOP,
            core.COLUMN_HEIGHTS,
            core.COLUMN_SCALE,
            core.PROBE_HEIGHTS,
            core.PANEL_RADII,
            core.PANEL_PROFILE,
            core.UNDERSIDE[::-1],
        )
        for table in tables:
            self.assertTrue(all(a[0] < b[0] for a, b in pairwise(table)))
        self.assertAlmostEqual(core.saucer_height(35), -103)
        self.assertEqual(core.saucer_height(0), core.SAUCER_TOP[0][1])

    def test_windows_lie_on_the_hull(self) -> None:
        for r, z, ports, dots in core.WINDOW_LINES:
            outline = core.STEPS if z > -50 else core.STAGE
            self.assertLess(gap((r, z), outline), 0.1)
            self.assertLess(max(ports + dots) - min(ports + dots), 120)

    def test_columns_reach_both_ends(self) -> None:
        top = core.COLUMN_HEIGHTS[-1][1]
        soffit = max(z for r, z in core.STEPS if abs(r - core.COLUMN_RADIUS) < 2)
        self.assertGreater(top, soffit)
        foot = min(z for _, z in core.COLUMN_FOOT)
        self.assertLess(foot, core.saucer_height(core.COLUMN_RADIUS + core.COLUMN_FOOT[-2][0]))
        self.assertLess(core.COLUMN_HEIGHTS[0][1], core.COLUMN_FOOT[0][1])

    def test_new_shell_overlaps_the_louvre_panels(self) -> None:
        r, z = core.UNDERSIDE_JOINT
        panels = core.UNDERSIDE[::-1]
        section = core.RINGS["Saucer top and rim"][0]
        inner = section[section.index((r, z)) + 1]
        self.assertLess(z, core.interpolate(r, panels))
        self.assertGreater(inner[1], core.interpolate(inner[0], panels))

    def test_the_shaft_clears_the_well(self) -> None:
        self.assertGreater(core.STAGE[-1][0] - core.DRUM[0][0], 6)


if __name__ == "__main__":
    unittest.main()
