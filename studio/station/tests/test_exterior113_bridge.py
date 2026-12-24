"""Check the measured bank, its footprint on each old cover and map identities."""

from __future__ import annotations

import sys
from itertools import pairwise
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import exterior113_bridge_pattern as pattern  # noqa: E402


@pytest.mark.parametrize("panel", pattern.PANELS, ids=lambda p: str(p["center"]))
def test_centered_and_seated(panel: dict) -> None:
    center = panel["center"]
    bank = pattern.stations(center)
    assert len(bank) == 18
    assert (bank[0] + bank[-1]) / 2 == pytest.approx(center)
    assert all((b - a) - pattern.LENGTH == pytest.approx(0.51) for a, b in pairwise(bank))
    assert 0 < pattern.TAPER < pattern.LENGTH / 2
    reach = (bank[-1] - bank[0]) + pattern.LENGTH
    assert 0.73 < reach / panel["length"] < 0.79
    # Every foot fits on the top of the original 0.55 m tapered cover.
    assert (panel["length"] - reach) / 2 - 0.55 > 2.8
    assert (panel["width"] - pattern.WIDTH) / 2 - 0.55 > 19
