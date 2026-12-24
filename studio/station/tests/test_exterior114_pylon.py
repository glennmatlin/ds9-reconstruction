"""Protect the 112 wedge and the small lid channel during the 114 correction."""

from __future__ import annotations

import sys
from itertools import product
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from exterior114_pylon_profile import face, flange  # noqa: E402


@pytest.mark.parametrize(
    ("y", "start", "end", "width", "lift"),
    [(29.25, 101.58, 114.8, 3.10, 0.37), (22.26, 127.8, 143.7, 2.15, 0.0)],
)
def test_outer_taper(y: float, start: float, end: float, width: float, lift: float) -> None:
    for side, half in product((-1, 1), repeat=2):
        points = [
            face(646, side * y, half * (start + (end - start) * t))
            for t in (0, 0.25, 0.5, 0.75, 0.999, 1)
        ]
        assert points[0] == pytest.approx((646 + lift, side * (y + width), half * start))
        assert points[2] == pytest.approx(
            (646 + 0.375 * lift, side * (y + 0.375 * width), half * (start + end) / 2)
        )
        widths = [abs(point[1]) for point in points]
        assert all(a > b for a, b in zip(widths[:-1], widths[1:], strict=True))
        assert widths[-2] - widths[-1] < 0.00001
        assert points[-1] == (646, side * y, half * end)


def test_original_height_and_groove() -> None:
    protected = (74, 99.9, 114.958, 115.4, 115.84, 144.05, 144.48, 144.91, 163.36)
    for y, z in product((12.38, 19.6, 23.9, 26.33), protected):
        assert face(648, y, z) == (648, y, z)
    for z in (103.01, 118.4, 130.07, 149.6):
        assert face(647, -23, -z)[2] == -z
    assert face(647, 12.38, 103.01) == (647, 12.38, 103.01)


def test_raised_seat_edges_keep_their_width() -> None:
    assert face(647, 16.5, 123.3) == pytest.approx((647.31, 16.5, 123.3))
    assert face(647, -15.6, -130) == pytest.approx((647.34, -15.6, -130))
    assert face(647, 18.9, 149.6) == pytest.approx((647.085, 18.9, 149.6))


def test_return_does_not_deepen_the_casting() -> None:
    assert flange(640, 648, 0) == 640
    assert flange(640, 648, -3.1) == pytest.approx(646.2)
    assert flange(640, 648, 1.125) == pytest.approx(643.1)
    assert flange(640, 641.5, 2.15) == 640
