"""The side can draw in while a complete flat section stays behind each tray."""

from __future__ import annotations

import math
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from exterior117_profile import (  # noqa: E402
    ORDER,
    SIGNATURES,
    WIDTH,
    check_web,
    taper,
    travel,
)


def section(height: float, side: float = 1.0) -> list[tuple[float, float, float]]:
    # Surveyed extremities of the 20.3 m flange. Linear inner stations make
    # the no-fold invariant independent of the actual quadratic interpolation.
    edge = [(612.2 + 62.1 * n / 16, side * (85.9 + 28.8 * n / 16), height) for n in range(17)]
    fold = [(672.55 - i * 0.1, side * (73.8 - i * 5), height) for i in range(11)]
    return edge + fold + [(613.8, side * 84.3, height)]


@pytest.mark.parametrize("height,radius,stop", [(20.3, 669.5, 20), (-20.3, 664.4, 28)])
def test_lip_is_clear_with_an_unbroken_rear_seat(height, radius, stop) -> None:
    row = section(height)
    shifts = travel(row)
    assert shifts == travel(section(height, -1.0))
    assert len(shifts) == WIDTH and shifts[0] == 0
    assert all(x == 0 for x in shifts[stop:])
    assert shifts[17:stop] == (shifts[17],) * (stop - 17)
    assert all(a < b for a, b in zip(shifts[:16], shifts[1:17], strict=True))
    result = [x - d for (x, _, _), d in zip(row, shifts, strict=True)]
    assert all(a < b for a, b in zip(result[:16], result[1:17], strict=True))
    for i in (16, 17):
        assert math.hypot(result[i], row[i][1]) == pytest.approx(radius, abs=0.00001)


def test_refit_fades_out_below_the_hatch_without_reversing() -> None:
    assert taper(25.45) == 1 and taper(38.6) == 0
    values = [taper(i / 10) for i in range(200, 401)]
    assert sorted(values, reverse=True) == values
    assert taper(25.451) > 0.9999999 and taper(38.599) < 0.0000001
    assert travel(section(38.6)) == (0.0,) * WIDTH
    assert travel(section(-39)) == (0.0,) * WIDTH


def test_cannot_move_an_incomplete_or_slanted_row() -> None:
    row = section(21.8)
    with pytest.raises(ValueError, match="skewed"):
        travel(row[:-1])
    row[4] = (610.0, 96.0, 24.0)
    with pytest.raises(ValueError, match="skewed"):
        travel(row)


def test_every_measured_side_requires_its_own_source_and_result() -> None:
    assert len(SIGNATURES) == 12
    assert len({key for pair in SIGNATURES for key in pair}) == 24
    for idx, (source, result) in enumerate(SIGNATURES):
        arm, side = idx // 4 + 1, ORDER[idx % 4]
        check_web(source, arm, side, fitted=False)
        check_web(result, arm, side, fitted=True)
        with pytest.raises(ValueError, match="coordinates"):
            check_web(source, arm, side, fitted=True)
        with pytest.raises(ValueError, match="coordinates"):
            check_web(result, arm, ORDER[(idx + 1) % 4], fitted=True)
    with pytest.raises(ValueError, match="Unknown"):
        check_web(SIGNATURES[0][0], 0, ORDER[0], fitted=False)
