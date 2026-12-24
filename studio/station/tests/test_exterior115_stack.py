"""Check the stepped ventral stack against the measured crown and stock rails."""

from __future__ import annotations

import math
import sys
from collections import Counter
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import exterior115_stack_profile as fins  # noqa: E402


def coordinates(point: fins.Point, section: int) -> tuple[float, float, float]:
    x, y, z = point
    r = math.hypot(x, y)
    angle = math.atan2(-y, x) % math.tau
    return (
        (math.radians(section * 30 + 15.98) - angle) * 700,
        (709.1 - r) * math.hypot(1, 15.75 / 23),
        -17.72 + (r - 688) * 15.75 / 23 - z,
    )


@pytest.mark.parametrize("section", [3, 7, 11])
def test_closed_folded_sheet(section: int) -> None:
    shape = fins.stack(section)
    assert len(shape.points) == len(set(shape.points)) == 120
    assert len(shape.faces) == len(shape.slots) == 236
    edges = Counter((face[i - 1], face[i]) for face in shape.faces for i in range(3))
    assert all(count == edges[b, a] == 1 for (a, b), count in edges.items())
    assert len(shape.points) - len(edges) // 2 + len(shape.faces) == 2
    assert Counter(shape.slots) == {fins.BODY: 194, fins.CREST: 14, fins.SHOULDER: 28}
    crests = [
        face for face, role in zip(shape.faces, shape.slots, strict=True) if role == fins.CREST
    ]
    for k, face in enumerate(crests[::2]):
        pts = [coordinates(shape.points[i], section) for i in face]
        assert all(3.49 < p[2] < 3.51 for p in pts)
        assert min(p[1] for p in pts) == pytest.approx(0.95 + 1.22 * k)
        assert max(p[1] for p in pts) == pytest.approx(1.25 + 1.22 * k)


@pytest.mark.parametrize("section", [3, 7, 11])
def test_back_clears_two_rails_and_lands_on_three_posts(section: int) -> None:
    shape = fins.stack(section)
    for i in range(0, len(shape.points), 4):
        left, y, back = coordinates(shape.points[i + 3], section)
        right = coordinates(shape.points[i + 2], section)[0]
        assert left < 22.77 and right > 26.18
        if y <= 3.75:
            assert back > 2.91 + 0.15
        if 4.64 <= y <= 8.82:
            assert 2.15 < back < 2.19
        assert 0.63 < y < 8.83
    assert coordinates(shape.points[0], section)[0] == pytest.approx(
        20.94 if section == 7 else 16.60
    )
    assert coordinates(shape.points[-4], section)[0] == pytest.approx(21.58)


@pytest.mark.parametrize(
    ("section", "y0", "y1", "limit"),
    [
        (3, 5.41, 7.46, 27.10),
        (3, 8.13, 8.82, 26.56),
        (7, 3.17, 5.22, 33.55),
        (11, 2.97, 5.67, 32.67),
    ],
)
def test_right_ends_leave_registered_equipment_visible(
    section: int, y0: float, y1: float, limit: float
) -> None:
    shape = fins.stack(section)
    for p in shape.points[1::4]:
        x, y, _ = coordinates(p, section)
        if y0 <= y <= y1:
            assert x < limit


@pytest.mark.parametrize("section", [s for s in range(12) if s not in (3, 7, 11)])
def test_reject_other_hands_and_long_belts(section: int) -> None:
    with pytest.raises(ValueError, match="Unmatched ventral stack section"):
        fins.stack(section)
