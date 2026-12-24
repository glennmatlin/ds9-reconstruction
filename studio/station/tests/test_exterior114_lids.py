"""Check the pressed fairing covers against the model dimensions."""

from __future__ import annotations

import math
import sys
from collections import Counter
from pathlib import Path

import pytest

SOURCE = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SOURCE))
import exterior114_lid_profile as lid  # noqa: E402


def test_disk_is_one_closed_casting() -> None:
    obj = lid.casting()
    assert len(obj.triangles) == len(obj.slots) and set(obj.slots) == {
        lid.DARK,
        lid.HULL,
    }
    assert len(set(obj.points)) == len(obj.points)
    edges = Counter((a, b) for t in obj.triangles for a, b in zip(t, t[1:] + t[:1], strict=True))
    assert all(v == edges[b, a] == 1 for (a, b), v in edges.items())
    assert len(obj.points) - len(edges) // 2 + len(obj.triangles) == 2
    volume = 0.0
    for face in obj.triangles:
        a, b, c = (obj.points[i] for i in face)
        u, v, w = (x - y for x, y in zip(b, a, strict=True))
        x, y, z = (x - y for x, y in zip(c, a, strict=True))
        normal = (v * z - w * y, w * x - u * z, u * y - v * x)
        assert math.hypot(*normal) > 1e-5
        volume += sum(n * p for n, p in zip(normal, a, strict=True)) / 6
    assert volume > 5


def test_groove_ends_roll_back_onto_the_face() -> None:
    profile = lid.profile()
    assert len(lid.GROOVES) == 6
    assert [(round(a, 3), round(b, 3)) for a, b in profile if b == lid.FLOOR] == [
        (round(g + t, 3), 0.63) for g in lid.GROOVES for t in (-0.025, 0.025)
    ]
    points = lid.casting().points
    inner = [p for p in points if p[2] == lid.FLOOR]
    assert len(inner) == 24
    lengths = [math.hypot(u / lid.PROJECTION, h) for u, h, _ in inner]
    assert min(lengths) > 2.04 and max(lengths) < lid.INSET < lid.FACE
    assert max(d for _, _, d in points) == pytest.approx(0.77)
    assert abs(lid.TOP - lid.FLOOR) * lid.PROJECTION == pytest.approx(0.0463, abs=0.0001)


def test_backing_contains_original_decagon() -> None:
    # The lip projects a true circle on the sloping shoulder. The footprint below
    # must also conceal the ten original index corners on the wrapped surface.
    for r, z in ((1.94, 0.28), (1.52, 0.36)):
        steps = lid.STEPS
        (x0, y0, t0, _), (x1, y1, t1, _) = next(
            (a, b) for a, b in zip(steps[:-1], steps[1:], strict=True) if a[2] < z <= b[2]
        )
        assert (
            min(
                x0 + (x1 - x0) * (z - t0) / (t1 - t0),
                y0 + (y1 - y0) * (z - t0) / (t1 - t0),
            )
            > r + 0.025
        )
    assert lid.RIM * lid.PROJECTION < 1.94 and lid.RIM > 1.94
