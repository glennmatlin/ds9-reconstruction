"""Synthetic numeric, compositing and frame-identity checks."""

from __future__ import annotations

import struct
import sys
import tempfile
import unittest
import zlib
from fractions import Fraction
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from composite import crossfade, over, uint8
from review import check_png, differences, digest
from timeline import Span, curve, ease, segment_micros


def png_chunk(kind: bytes, content: bytes) -> bytes:
    return (
        struct.pack(">I", len(content))
        + kind
        + content
        + struct.pack(">I", zlib.crc32(kind + content))
    )


def pixel_png() -> bytes:
    return (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
        + png_chunk(b"IDAT", zlib.compress(b"\0\x03\x09\x0f"))
        + png_chunk(b"IEND", b"")
    )


class TimelineTests(unittest.TestCase):
    def test_curve(self) -> None:
        knots = ((0, 0.2), (10, 0.6), (20, 1.0))
        self.assertAlmostEqual(curve(5, knots), 0.4)
        self.assertEqual(curve(-1, knots), 0.2)
        self.assertEqual(curve(21, knots), 1.0)
        self.assertEqual(ease(0.5), 0.5)
        self.assertEqual(ease(-1), 0.0)
        self.assertEqual(ease(2), 1.0)
        with self.assertRaises(ValueError):
            curve(5, ((2, 0.3), (2, 1.0)))

    def test_adjacent_durations(self) -> None:
        fps = Fraction(30000, 1001)
        total = sum(segment_micros(i, 1, fps) for i in range(121))
        self.assertLessEqual(abs(Fraction(total) - 121_000_000 / fps), Fraction(1, 2))
        self.assertEqual(total, segment_micros(0, 121, fps))

    def test_render_intervals(self) -> None:
        span = Span("sample", 2, 4, frame_offset=1)
        self.assertEqual(span.filename(3), "sample-0004.png")
        rows = span.intervals(0, [(3, 10_000_000), (4, 25_000_000), (5, 50_000_000)])
        self.assertEqual([row["seconds"] for row in rows], [0.010, 0.015, 0.025])
        with self.assertRaises(ValueError):
            span.intervals(0, [(3, 1), (5, 2), (6, 3)])
        with self.assertRaises(ValueError):
            span.intervals(0, [(3, 1), (4, 1), (5, 2)])


class ImageTests(unittest.TestCase):
    def test_composite(self) -> None:
        dark = np.zeros((1, 2, 3), dtype=np.uint8)
        bright = np.full_like(dark, 200)
        np.testing.assert_array_equal(uint8(crossfade(dark, bright, 0.25)), [[(50, 50, 50)] * 2])
        top = np.array([[(200, 200, 200, 255), (30, 40, 50, 0)]], dtype=np.uint8)
        np.testing.assert_array_equal(uint8(over(dark, top, 0.5)), [[(100, 100, 100), (0, 0, 0)]])
        with self.assertRaises(ValueError):
            over(dark, top, 1.1)
        with self.assertRaises(ValueError):
            crossfade(dark, bright[:, :, :1], 0.5)

    def test_differences(self) -> None:
        black = np.zeros((1, 2, 3), dtype=np.uint8)
        other = black.copy()
        other[0, 0] = (255, 0, 0)
        self.assertIsNone(differences(black, black)["psnr_db"])
        result = differences(black, other)
        self.assertEqual(result["max"], 255)
        self.assertEqual(result["mean_abs"], 42.5)
        self.assertEqual(result["pixels_over_8_percent"], 50.0)
        with self.assertRaises(ValueError):
            differences(black, other.astype(np.float32))

    def test_png_identity(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "frame.png"
            path.write_bytes(pixel_png())
            sha = digest(path)
            check_png(path, sha, False, (1, 1))
            with self.assertRaises(ValueError):
                check_png(path, sha, True, (1, 1))
            with self.assertRaises(ValueError):
                check_png(path, sha, False, (2, 1))
            path.write_bytes(b"invalid")
            with self.assertRaises(ValueError):
                check_png(path, sha, False, (1, 1))


if __name__ == "__main__":
    unittest.main(argv=[__file__])
