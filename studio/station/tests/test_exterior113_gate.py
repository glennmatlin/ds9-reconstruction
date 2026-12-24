"""Check clearances around the gate cassette."""

from __future__ import annotations

import sys
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SOURCE))
from exterior113_gate_profile import ARC, BOTTOM, RIB_HEIGHTS, TOP, limits  # noqa: E402


def test_recess_keeps_a_margin_at_the_lower_corner() -> None:
    limit = 86.20 - 11.72 * (-2.25 - BOTTOM) / 16.18
    assert 1.85 < limit - limits(BOTTOM)[1] < 1.90
    assert len(RIB_HEIGHTS) == 5
    assert BOTTOM + 0.25 < min(RIB_HEIGHTS) - 0.87 < max(RIB_HEIGHTS) < TOP - 0.25
    assert max(u for _, _, u, _ in ARC) < 56.61  # Upright retaining screws
    assert max(u for _, u, _, _ in ARC) < 58.90  # Lower terminal box
