"""Guard the measured underside positions, the sealed seats and the authored field."""

from __future__ import annotations

import sys
from collections import Counter
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(HERE))
import exterior115_crossover_field as field  # noqa: E402
import exterior115_crossover_profile as profile  # noqa: E402


@pytest.mark.parametrize("piece", profile.parts(), ids=lambda item: item.name)
def test_closed_outward_solids_and_map_extent(piece: profile.Part) -> None:
    edges = Counter()
    volume = 0.0
    assert len(piece.faces) == len(piece.tags)
    for triangle in piece.faces:
        a, b, c = (piece.xyz[j] for j in triangle)
        volume += (
            sum(
                a[i] * (b[(i + 1) % 3] * c[(i + 2) % 3] - c[(i + 1) % 3] * b[(i + 2) % 3])
                for i in range(3)
            )
            / 6
        )
        for p, q in zip(triangle, (*triangle[1:], triangle[0]), strict=True):
            edges[p, q] += 1
    assert all(n == 1 and edges[q, p] == 1 for (p, q), n in edges.items())
    assert len(piece.xyz) - len(edges) // 2 + len(piece.faces) == 2
    assert volume > 8
    assert all(0 < u < 1 for x, y, _ in piece.xyz for u in field.uv(x, y))


@pytest.mark.parametrize("index", range(6), ids=profile.NAMES)
def test_blind_port_and_mounting_depth(index: int) -> None:
    piece = profile.fitting(index)
    x, y = profile.CENTERS[index]
    back, face = piece.xyz[-2:]
    assert back[:2] == face[:2] == (x, y)
    assert 0.1 < back[2] - profile.front(x) < 0.14
    assert profile.front(x) - face[2] > 0.06
    assert min(z for _, _, z in piece.xyz) < face[2]
    assert (profile.FIELD in piece.tags) == (index < 2)


def test_carrier_contacts_and_reserved_four_bay_gap() -> None:
    rows = {x: (central, side) for x, _, _, central, side in profile.PROFILE}
    assert rows[216][0] < 16.7 and rows[222][0] < 16.7
    for x in (216, 222):
        assert rows[x][1] - 17.175 == pytest.approx(0.085)
    for x in (285, 291):
        assert rows[x][1] - 18.30 == pytest.approx(0.08)
    assert all(max(row) < 13.73 for x, row in rows.items() if 245 <= x <= 275)
    assert 309.3 - max(rows) == pytest.approx(2.8)


def test_screen_pitch_and_diagonal_order() -> None:
    a, b, large, small, first, second = profile.CENTERS
    assert b[0] - a[0] == pytest.approx(10.75) and a[1] == b[1]
    assert large[0] < a[0] < small[0] < b[0]
    assert large[1] < 0 < small[1]
    assert first[0] == second[0] < large[0] and second[1] - first[1] == 9.25


def test_field_scale_and_identity() -> None:
    assert field.uv(201, -36) == (0, 0) and field.uv(309, 36) == (1, 1)
    assert field.SIZE[0] / 108 == field.SIZE[1] / 72
