"""Check the photographed Ops panel dimensions against the original eleven-metre chords."""

import math
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import exterior114_crown_profiles as crown  # noqa: E402


@pytest.mark.parametrize("sector", range(12))
def test_trim_controls_and_footprint(sector: int):
    tab, foot, left, right = crown.strips(sector)
    length = math.dist(
        crown.frame(sector, 0, tab.low[0], tab.lift),
        crown.frame(sector, 0, tab.high[0], tab.lift),
    )
    assert 3.2 < length < 3.3
    assert foot.low[2] - foot.low[1] == pytest.approx(7.10)
    assert foot.high[0] + 0.025 < 114.909 < 115.299 < tab.low[0] - 0.025
    assert foot.high[0] + 0.025 < left.low[0] - 0.025
    assert left.low[1:] == (-right.low[2], -right.low[1])
    assert left.high[1:] == (-right.high[2], -right.high[1])
    # The existing fasteners occupy |u|=2.172..2.548 m up to 115.299 m.
    t = (115.299 - right.low[0]) / (right.high[0] - right.low[0])
    assert (1 - t) * right.low[1] + t * right.high[1] - 0.04 > 2.548
    for part in (tab, foot, left, right):
        cap = part.corners(original=False, wall=False)
        wall = part.corners(original=False, wall=True)
        assert len(set(wall)) == 8 and set(cap) == set(wall[:4])
        assert min(p[2] for p in wall) > 114.43 and max(p[2] for p in wall) < 120.30
        assert (
            0.24
            < (part.lift - crown.FIELD) / math.hypot(1, math.cos(math.pi / 12) * 4.38 / 7.03)
            < 0.32
        )


def test_each_face_used_once():
    selected = set()
    for sector in range(12):
        for part in crown.strips(sector):
            selected.update((part.alloy, part.cap + i) for i in range(2))
            selected.update((crown.OXIDE, part.wall + i) for i in range(8))
    assert len(selected) == 480


@pytest.mark.parametrize("sector", range(12))
def test_lip_keeps_the_exterior_seam_all_the_way_to_the_roof(sector: int):
    lip = crown.returns(sector, False)
    old = crown.returns(sector, True)
    assert set(lip[:4]) == set(old[:4])
    # At a sector boundary the old inward edges run past each other.
    alpha = (sector + 0.5) * math.pi / 6

    def gap(p: crown.Point):
        return math.sin(alpha) * p[0] + math.cos(alpha) * p[1]

    assert gap(old[4]) < 0 and gap(old[6]) < 0
    for i in (1, 3, 5, 7):
        assert gap(lip[i]) == pytest.approx(0.138 * math.cos(math.pi / 12))
