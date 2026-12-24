"""Check the fixed ends, groove, handedness and protected pylon surfaces."""

from __future__ import annotations

import sys
from itertools import product
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from exterior113_pressure_profile import END_X, HIGH, LOW, ROWS, START_X, radius  # noqa: E402


@pytest.mark.parametrize(("side", "half"), list(product((-1, 1), repeat=2)))
def test_unbroken_center_and_recessed_groove(side: int, half: int) -> None:
    centers = [START_X]
    shelves = [653.69073]
    for h, inner, outer, _ in ROWS:
        centers.append(radius(side * inner, half * h))
        shelves.append(radius(side * outer, half * h))
    centers.append(END_X)
    shelves.append(646.45282)
    assert centers[3] == pytest.approx(649.33112, abs=0.0001)
    assert shelves[3] == pytest.approx(649.57112, abs=0.0001)
    for x in (centers, shelves):
        assert all(a > b for a, b in zip(x[:-1], x[1:], strict=True))
    assert all(x < y for x, y in zip(centers, shelves, strict=True))
    assert all(
        a - b == pytest.approx((START_X - END_X) / 6)
        for a, b in zip(centers[:-1], centers[1:], strict=True)
    )


@pytest.mark.parametrize(
    ("y", "z"),
    [(1.23478, LOW), (1.11071, -HIGH), (9.493, 124.5), (1.16, 125), (0.61, 124.5)],
)
def test_fixed_rows_and_neighboring_metal(y: float, z: float) -> None:
    with pytest.raises(ValueError, match="Unexpected titanium"):
        radius(y, z)
