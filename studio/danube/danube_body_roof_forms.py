"""Station-based pads and folded trim on the retained Danube 05 roof."""

from __future__ import annotations

from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from itertools import pairwise
from math import cos, sin, tau

from danube_folds import Form, Point
from danube_roofline import Cover, deck
from danube_sections import SKIN, mix, to_local

Surface = Callable[[float, float, float], Point]
Span = tuple[float, float]
Row = tuple[float, float, float]
PREFIX = "Danube 09 / Roof "
HULL, PLATE, INSET, EDGE, DARK, NICKEL, GASKET, COLD, BLUE, STRAW, DULL = range(11)
RED, WHITE, YELLOW, BRIGHT, PALE, BRONZE, SLATE, GREY = range(11, 19)
REUSE = (
    "Danube bow / Hull",
    "Danube bow / Plate",
    "Danube bow / Inset",
    "Danube bow / Coaming",
    "Danube bow / Grille",
    "Danube bow / Nickel",
    "Danube bow / Gasket",
    "Danube 07 / Cold return",
    "Danube 06 / Blued sill",
    "Danube 07 / Straw enamel",
    "Danube 07 / Dull cover",
)
COLOURS = (
    ("Scarlet", (0.461, 0.009, 0.016), 0.410, 0.055),
    ("Signal white", (0.868, 0.852, 0.766), 0.349, 0.145),
    ("Safety yellow", (0.976, 0.512, 0.019), 0.368, 0.135),
    ("Aluminium", (0.726, 0.696, 0.620), 0.303, 0.601),
    ("Buff", (0.607, 0.492, 0.373), 0.454, 0.215),
    ("Antique bronze", (0.274, 0.163, 0.094), 0.437, 0.458),
    ("Slate", (0.132, 0.158, 0.182), 0.472, 0.263),
    ("Shoulder grey", (0.398, 0.414, 0.402), 0.451, 0.140),
)


def top(x: float, s: float, h: float) -> Point:
    return to_local(x, s, deck(s)[0] + h)


def hood(rows: tuple[Cover, ...]) -> Surface:
    def point(x: float, s: float, h: float) -> Point:
        for a, b in pairwise(rows):
            if a.station <= s <= b.station:
                return to_local(
                    x, s, h + mix(a.top, b.top, (s - a.station) / (b.station - a.station))
                )
        raise ValueError(f"Outside hood at {s}")

    return point


def disk(x: float, s: float, r: float, n: int = 12) -> list[Span]:
    return [(x + r * cos(i * tau / n), s + r * sin(i * tau / n)) for i in range(n)]


@dataclass
class Group:
    label: str
    support: str = SKIN
    form: Form = field(default_factory=Form)
    count: int = 0

    @property
    def name(self) -> str:
        return PREFIX + self.label

    def solid(self, loops: list[list[Point]], finish: int, crest: int | None = None) -> None:
        self.form.strip(loops, finish, crest)
        self.count += 1

    def mark(self, face: Surface, outline: Sequence[Span], levels: Span, finish: int) -> None:
        """Seat a thin solid in one flat facet. Keep curved markings on strips."""
        self.solid([[face(x, s, h) for x, s in outline] for h in levels], finish)

    def strip(
        self,
        face: Surface,
        rows: Sequence[Row],
        levels: Span,
        finish: int,
        bevel: float = 0,
        crest: int | None = None,
    ) -> None:
        """Sweep a varying width over the same station breaks as the carrier."""
        bottom, cap = levels
        if bottom >= cap:
            raise ValueError(f"Inverted pad on {self.name}")
        loops = []
        for s, x0, x1 in rows:
            if x0 > x1:
                x0, x1 = x1, x0
            b = min(bevel, (x1 - x0) * 0.23, (cap - bottom) * 0.39)
            h = cap - max(0, b - min(s - rows[0][0], rows[-1][0] - s))
            ring = [(x0 + b, h), (x1 - b, h)]
            if b:
                ring.append((x1, h - b))
            ring.extend([(x1, bottom), (x0, bottom)])
            if b:
                ring.append((x0, h - b))
            loops.append([face(x, s, d) for x, d in ring])
        self.solid(loops, finish, crest)

    def pad(
        self,
        face: Surface,
        width: Span,
        span: Span,
        levels: Span,
        finish: int,
        bevel: float = 0,
        cuts: Iterable[float] = (),
        crest: int | None = None,
    ) -> None:
        a, b = span
        if a >= b or width[0] == width[1]:
            raise ValueError(f"Empty pad on {self.name}")
        stations = {a, b, *(s for s in cuts if a + 1e-5 < s < b - 1e-5)}
        if bevel:
            r = min(bevel, (b - a) * 0.2)
            stations.update((a + r, b - r))
        self.strip(face, [(s, *width) for s in sorted(stations)], levels, finish, bevel, crest)
