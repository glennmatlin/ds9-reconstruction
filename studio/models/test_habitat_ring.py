"""Standalone tests for the habitat ring's measured change."""

from __future__ import annotations

import sys
import unittest
from bisect import bisect_right
from itertools import pairwise
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import habitat_ring_sections as ring  # noqa: E402


def value(x: float, table: ring.Table) -> float:
    if x <= table[0][0] or x >= table[-1][0]:
        return table[0 if x <= table[0][0] else -1][1]
    i = bisect_right(table, (x, float("inf")))
    (x0, y0), (x1, y1) = table[i - 1], table[i]
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0)


class HabitatRingTest(unittest.TestCase):
    def test_tables_rise(self) -> None:
        tables = (
            ring.OUTER_HEIGHTS, ring.INNER_HEIGHTS, ring.OUTER_SHIFT, ring.INNER_BEVEL,
            ring.INNER_LIP, ring.CASTING_FLOOR, ring.CASTING_TOP,
        )  # fmt: skip
        for table in tables:
            self.assertTrue(all(a[0] < b[0] for a, b in pairwise(table)))

    def test_layers_keep_their_order(self) -> None:
        for table in (ring.OUTER_HEIGHTS, ring.INNER_HEIGHTS):
            self.assertTrue(all(a[1] < b[1] for a, b in pairwise(table)))
        for table in (ring.INNER_BEVEL, ring.INNER_LIP):
            self.assertTrue(all(a[1] < b[1] for a, b in pairwise(table)))

    def test_the_deck_stays(self) -> None:
        for table in (ring.OUTER_HEIGHTS, ring.INNER_HEIGHTS):
            self.assertEqual(table[-1], (ring.TOP, ring.TOP))
        self.assertEqual(ring.OUTER_SHIFT[-1], (ring.TOP, 0.0))
        self.assertEqual(value(25.0, ring.INNER_HEIGHTS), 25.0)

    def test_the_underside_rises_by_one_amount(self) -> None:
        old, new = ring.UNDERSIDE
        self.assertAlmostEqual(new - old, ring.RISE)
        for table in (ring.OUTER_HEIGHTS, ring.INNER_HEIGHTS):
            self.assertAlmostEqual(value(old, table), new)

    def test_the_bevel_meets_the_flat_underside(self) -> None:
        for table in (ring.INNER_BEVEL, ring.INNER_LIP):
            self.assertAlmostEqual(
                value(ring.BEVEL_EDGE, table) - ring.BEVEL_EDGE, ring.BEVEL_SHIFT
            )

    def test_the_foot_leans_in_but_stays_under_the_wall(self) -> None:
        shifts = [shift for _, shift in ring.OUTER_SHIFT]
        self.assertTrue(all(shift <= 0 for shift in shifts))
        self.assertLess(value(25.0, ring.OUTER_SHIFT), value(40.0, ring.OUTER_SHIFT))

    def test_castings_reach_the_raised_arms(self) -> None:
        for radius in (232.0, 256.0, 280.0):
            top = value(radius, ring.CASTING_TOP)
            self.assertGreater(top, value(radius, ring.CASTING_FLOOR))
            self.assertLess(top, ring.UNDERSIDE[1])


if __name__ == "__main__":
    unittest.main()
