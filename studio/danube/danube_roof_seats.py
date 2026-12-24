"""Back the two shoulder contours with a thin seat in the pressure wall."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from itertools import pairwise

from danube_sections import Point, mix

# The shell is about 42 mm thick overhead and 52 mm thick at the waist.
# Work from the higher of the two actual mirrored seats. The aft rake
# and the triangulation of the curved shell both matter here.
Probe = Callable[[float, float, float, float, float], float]


@dataclass(frozen=True)
class Seat:
    probe: Probe

    def crown(self, x: float, s: float) -> float:
        return self.probe(s, x, 0.0, 0.0, 1.0)

    def waist(self, s: float, z: float) -> float:
        return self.probe(s, 0.0, z, 1.0, 0.0)

    def diagonal(self, s: float, u: float) -> float:
        # A vertical ray misses the side wall, and a horizontal one misses
        # the top. On the bend x-z increases continuously around the shoulder.
        return self.probe(s, u / 2, -u / 2, 1.0, 1.0)


def saddle(
    seat: Seat, s: float, curve: list[tuple[float, float]], spans: tuple[int, ...]
) -> list[Point]:
    """Section across a wing root. Preserve the outside roll and follow the wall below it."""
    front, back = [], []
    for ((x0, z0), (x1, z1)), n in zip(pairwise(curve), spans, strict=True):
        if x1 - z1 <= x0 - z0 or n < 1:
            raise ValueError(f"Reversed shoulder contour at station {s}")
        for i in range(0 if not front else 1, n + 1):
            x, z = mix(x0, x1, i / n), mix(z0, z1, i / n)
            u = x - z
            touch = seat.diagonal(s, u)
            # Taper hidden portions into the wall. Keep the two sides of
            # the casting distinct even where it disappears into the skin.
            face = max((x + z) * 0.5, touch - 0.004)
            bed = touch - 0.012
            front.append((face + u / 2, s, face - u / 2))
            back.append((bed + u / 2, s, bed - u / 2))
    return front + back[::-1]
