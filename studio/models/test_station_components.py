"""Standalone tests for the editable receiver and rack-return measurements."""

from __future__ import annotations

import hashlib
import math
import struct
import sys
import unittest
import zlib
from dataclasses import replace
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import receiver_field as field  # noqa: E402
from station_sections import ROOT, TIP, section  # noqa: E402


class ReceiverTest(unittest.TestCase):
    def test_baseline_field_and_png_round_trip(self) -> None:
        raw = field.rgb_rows()
        self.assertEqual(
            hashlib.sha256(raw).hexdigest(),
            "50d4dd42d40cce30b36c2ae1b55b78ca5a05b283d0e1d3a3728e619da5a8a27f",
        )
        packed = field.png(raw)
        self.assertEqual(packed[:8], b"\x89PNG\r\n\x1a\n")
        chunks = {}
        start = 8
        while start < len(packed):
            length, kind = struct.unpack_from(">I4s", packed, start)
            chunks[kind] = packed[start + 8 : start + 8 + length]
            start += length + 12
        self.assertEqual(
            struct.unpack(">IIBBBBB", chunks[b"IHDR"]),
            (field.SIZE, field.SIZE, 8, 2, 0, 0, 0),
        )
        rows = zlib.decompress(chunks[b"IDAT"])
        stride = 3 * field.SIZE + 1
        self.assertEqual(
            b"".join(rows[i + 1 : i + stride] for i in range(0, len(rows), stride)), raw
        )

    def test_only_mark_centers_have_full_pigment(self) -> None:
        for angle in field.ANGLES:
            t = math.radians(angle)
            u, h = (field.RADIUS * math.sin(t), field.RADIUS * math.cos(t))
            self.assertEqual(field.pixel(u, h), (48, 92, 255))
            self.assertEqual(field.pixel(u, h, pigment=148.0), (76, 92, 255))
            for delta in (-15, 15):
                t = math.radians(angle + delta)
                self.assertEqual(
                    field.pixel(field.RADIUS * math.sin(t), field.RADIUS * math.cos(t)),
                    field.NEUTRAL,
                )


class ShoulderTest(unittest.TestCase):
    def test_folded_edges_and_seam_clearance(self) -> None:
        for rows in (ROOT, TIP):
            for half in (-1, 1):
                for side in (-1, 1):
                    for row in rows:
                        inner, outer = section(row, side, half, True)
                        _, old_outer = section(row, side, half, False)
                        self.assertGreater(side * outer[1], side * inner[1])
                        self.assertTrue(0.45 < old_outer[0] - outer[0] < 0.62)
                        if rows == ROOT:
                            self.assertLessEqual(half * inner[2], 46.45)
                        else:
                            self.assertGreaterEqual(half * inner[2], 146.15)

    def test_reject_crossed_edges(self) -> None:
        with self.assertRaises(ValueError):
            section(replace(TIP[0], outer=0.2), 1, 1, True)


if __name__ == "__main__":
    unittest.main()
