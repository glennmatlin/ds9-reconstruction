"""Independent geometric witnesses for the folded rim pressing."""

from __future__ import annotations

import math
import sys
from collections import Counter
from pathlib import Path

import pytest

SRC = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC))
import exterior115_hood_profile as hood  # noqa: E402


def closed(part: hood.Surface) -> float:
    assert len(set(part.points)) == len(part.points)
    assert len(part.materials) == len(part.faces)
    edges = Counter(
        (a, b) for face in part.faces for a, b in zip(face, face[1:] + face[:1], strict=True)
    )
    assert all(v == edges[b, a] == 1 for (a, b), v in edges.items())
    assert len(part.points) - len(edges) // 2 + len(part.faces) == 2
    total = 0.0
    for face in part.faces:
        p, q, r = (part.points[i] for i in face)
        a, b, c = (x - y for x, y in zip(q, p, strict=True))
        d, e, f = (x - y for x, y in zip(r, p, strict=True))
        normal = b * f - c * e, c * d - a * f, a * e - b * d
        assert math.hypot(*normal) > 1e-5
        total += sum(t * s for t, s in zip(normal, p, strict=True)) / 6
    return total


@pytest.mark.parametrize("kind", [-1, 1, 2])
def test_one_closed_body_per_press(kind: int) -> None:
    shell = hood.cover(kind)
    assert 60 < closed(shell) < 104
    assert set(shell.materials) == {hood.HULL, hood.EDGE, hood.DARK, hood.SEAM}
    assert min(p[2] for p in shell.points) == -0.035
    assert 0.1824 < hood.UNDER < min(z for _, _, z in shell.points if z > hood.UNDER)
    assert min(x for x, _, _ in shell.points) == -24.92


def test_raised_pair_stands_on_long_flat() -> None:
    for x in hood.STUDS:
        part = hood.stud(x)
        assert 1.28 < closed(part) < 1.33
        assert (x, 3.86, 0.824) in part.points
        assert min(p[2] for p in part.points) < hood.PLANE < max(p[2] for p in part.points)
        assert min(p[1] for p in part.points) > 2.16
        assert min(p[0] for p in part.points) > 11.74
        assert max(p[0] for p in part.points) < 21.34
    assert hood.STUDS[1] - hood.STUDS[0] > 2 * hood.BUTTON_STEPS[0][0]


def test_sloping_dorsal_lip_and_berth_cutaway() -> None:
    for x in (-11, 0, 11):
        assert hood.depth(x, hood.REAR, -1) == 7.47
        assert 6.2 < hood.depth(x, hood.REAR, 1) < 6.33
    assert hood.depth(16, hood.REAR, 2) == 7.47
    assert hood.depth(-16, hood.REAR, 2) < 6.39
    for x in hood.CRESTS:
        assert hood.depth(x, 4.1, 1) == 4.1
    for x in (13.39, 21.34, 24.46):
        assert (x, hood.depth(x, hood.REAR, 1), 0.202) in hood.cover(1).points


def test_reject_unknown_section() -> None:
    with pytest.raises(AssertionError):
        hood.cover(3)
