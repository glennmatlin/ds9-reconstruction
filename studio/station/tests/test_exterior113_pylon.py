"""Check the measured service plate layout and wire repeat independently of Blender."""

from __future__ import annotations

import sys
from collections import Counter
from pathlib import Path

import pytest

SRC = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC))
import exterior113_pylon_weave as weave  # noqa: E402
from exterior113_pylon_parts import SCREEN, layout  # noqa: E402


def test_drilled_parts_are_closed_with_true_through_holes() -> None:
    parts = layout()
    assert {p.name: len(p.holes) for p in parts if p.holes} == {
        "End strap": 8,
        "Socket": 1,
        "Tab 1": 3,
        "Tab 2": 3,
        "Tab 3": 3,
    }
    for part in parts:
        edges = Counter((a, b) for f in part.faces for a, b in zip(f, f[1:] + f[:1], strict=True))
        assert all(n == 1 and edges[b, a] == 1 for (a, b), n in edges.items())
        assert len(part.points) - len(edges) // 2 + len(part.faces) == 2 - 2 * len(part.holes)
        assert len(part.faces) == len(part.slots)


def test_grille_relief() -> None:
    grid = next(p for p in layout() if p.name == "Grille")
    exposed = [f for f, s in zip(grid.faces, grid.slots, strict=True) if s == SCREEN]
    assert len(exposed) == 3 * 22
    assert all(len(f) <= 4 for f in grid.faces)
    depth = [grid.points[i][2] for face in exposed for i in face]
    assert max(depth) - min(depth) == pytest.approx(0.055)
    assert max(p[2] for p in grid.points) - max(depth) > 0.36


def test_weave_is_periodic_and_pinned() -> None:
    for i in range(32):
        x = i / 32
        assert weave.sample(x, 0) == weave.sample(x, 1)
        assert weave.sample(0, x) == weave.sample(1, x)
    weave.check(weave.encode())
    with pytest.raises(ValueError, match="weave"):
        weave.check(b"swapped")
