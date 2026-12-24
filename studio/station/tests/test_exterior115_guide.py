"""Check the pierced guide profile, and openings."""

from __future__ import annotations

import math
import sys
from collections import Counter
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SOURCE))
from exterior115_guide_profile import cluster  # noqa: E402


def test_three_through_openings_and_a_closed_sleeve() -> None:
    for bearing in (0, 120, 240):
        angle = math.radians(bearing)
        for side in (-1, 1):
            profiles = cluster(bearing, side)
            assert set(profiles) == {"Upper", "Lower", "Ferrule"}
            for role, part in profiles.items():
                # Each closed flange has genus three. A plugged recess fails this check.
                edges = Counter(
                    (a, b)
                    for face in part.faces
                    for a, b in zip(face, (*face[1:], face[0]), strict=True)
                )
                assert all(n == edges[b, a] == 1 for (a, b), n in edges.items())
                assert len(part.xyz) - len(edges) // 2 + len(part.faces) == (
                    2 if role == "Ferrule" else -4
                )
                assert len(part.faces) == len(part.slots)
                for x, y, z in part.xyz:
                    u = side * (x * math.sin(angle) + y * math.cos(angle))
                    assert 25.85 < u < 33.99 and math.hypot(x, y) < 678
                    assert math.hypot(u / 40.75, (z - 1.92) / 18.35) < 0.9
