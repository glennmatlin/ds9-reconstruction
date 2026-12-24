"""Regression checks for the measured pylon lid profile in local metres."""

from __future__ import annotations

import sys
from itertools import product
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from exterior112_pylon_profile import fit  # noqa: E402


@pytest.mark.parametrize(
    ("a", "b", "inner", "outer", "near", "far"),
    [
        (73.58, 76.42, 18.50, 43.50, 0.30, 3.40),
        (99.58, 104.90, 18.10, 29.20, 0.55, 2.28),
        (124.10, 131.90, 16.31, 22.25, 0.34, 1.06),
    ],
)
def test_joint_opens_toward_hull(
    a: float, b: float, inner: float, outer: float, near: float, far: float
) -> None:
    for side, half in product((-1, 1), repeat=2):
        gaps = []
        for y in (inner, (inner + outer) / 2, outer):
            low, high = (fit(654, side * y, half * z) for z in (a, b))
            assert high[1] == low[1] == side * y
            gaps.append(half * (high[2] - low[2]))
        assert 0 < gaps[0] < gaps[1] < gaps[2]
        assert (gaps[0], gaps[2]) == pytest.approx((near, far), abs=0.01)


def test_recess_only_high_points() -> None:
    assert fit(668.35, 42.58, 38) == pytest.approx((667.35, 42.58, 38))
    assert fit(661.23, 57.58, 50) == (661.23, 57.58, 50)
    assert fit(654.78, 40.58, 84)[0] > 655.5
    assert fit(636.3, -12.38, -163.36) == (636.3, -12.38, -163.36)


def test_reject_rack_and_gate() -> None:
    for xyz in ((670, 2.1, 46.5), (670, 23.0, 18.0)):
        with pytest.raises(ValueError, match="Unexpected access lid"):
            fit(*xyz)
