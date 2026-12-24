"""Build the Danube's pressure skin and the actual openings in its section grid."""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass

import bpy
from danube_bow import GLASS, _Part
from danube_sections import (
    CHINE,
    PITCH,
    PREFIX,
    RAKE,
    SECTIONS,
    SKIN,
    WALL,
    WALL_EDGE,
    Frame,
    Point,
    mix,
    to_local,
)

ROW = tuple[list[Point], list[Point]]
Map = Callable[[float, float, float], Point]
FRONT = PREFIX + "Windscreen"
SIDE = PREFIX + "Forward side glass"
SHORT = PREFIX + "Midship side glass"
AFT = PREFIX + "Aft side glass"
END = PREFIX + "Aft window bank"
PANES = (FRONT, SIDE, SHORT, AFT, END)


def place(root: bpy.types.Object, part: _Part, name: str, host: str) -> bpy.types.Object:
    """Use the existing closed-solid builder and put the result on its actual carrier."""
    from danube_bow import PREFIX as OLD

    if (OLD + part.name) in bpy.data.objects:
        raise ValueError(f"Unexpected object collision at {name}")
    part.attach(root)
    obj = bpy.data.objects[OLD + part.name]
    existing = bpy.data.objects.get(name)
    if existing is not None:
        previous = existing.data
        existing.data = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if not previous.users:
            bpy.data.meshes.remove(previous)
        obj = existing
    else:
        obj.name = name
    obj.data.name = name
    obj["Support"] = host
    return obj


def cell(a: ROW, b: ROW, index: int) -> ROW:
    def row(n: int) -> list[Point]:
        return [a[n][index], a[n][index + 1], b[n][index + 1], b[n][index]]

    return row(0), row(1)


@dataclass(frozen=True)
class Opening:
    """The perimeter is specified on its real surface, independent of viewer pose."""

    mapping: Map
    left: float
    right: float
    low: float
    high: float
    radius: float
    depth: float

    def contour(self, expansion: float, into: float) -> list[Point]:
        r = self.radius
        corners = [
            (self.left + r, self.low + r),
            (self.right - r, self.low + r),
            (self.right - r, self.high - r),
            (self.left + r, self.high - r),
        ]
        if not r:
            return [self.mapping(x, y, into) for x, y in corners]
        result = []
        for j, (u, v) in enumerate(corners):
            for k in range(7):
                t = (j + 2 + k / 6) * math.pi / 2
                result.append(
                    self.mapping(
                        u + (r + expansion) * math.cos(t), v + (r + expansion) * math.sin(t), into
                    )
                )
            if self.mapping == fore and j in (1, 3):
                # Carry the bent windscreen through the long edges too.
                for k in range(1, 9):
                    point = mix(v, corners[(j + 1) % 4][1], k / 9)
                    result.append(
                        self.mapping(u + (r + expansion) * (1 if j == 1 else -1), point, into)
                    )
        return result


def reveal(
    part: _Part,
    border: list[Point],
    hole: list[Point],
    mat: str,
    intermediate: dict[int, list[Point]],
) -> None:
    # Eight extra rows on each long windscreen edge. Include them
    # in the adjoining corner fan along the same edge.
    n = len(hole) // 4
    limits = (0, 7, 22, 29, 44) if len(hole) == 44 else tuple(i * n for i in range(5))
    for i, anchor in enumerate(border):
        base = limits[i]
        last = border[i - 1]
        for point in intermediate.get(i, ()):
            part.face([last, point, hole[base - 1]], mat)
            last = point
        part.face([last, anchor, hole[base], hole[base - 1]], mat)
        for j in range(base, limits[i + 1] - 1):
            part.face([anchor, hole[j], hole[j + 1]], mat)


def perforate(
    part: _Part, quad: ROW, pane: _Part | None, aperture: Opening, ribs: tuple[ROW, ...] = ()
) -> None:
    outer = aperture.contour(0.018 if pane else 0, 0)
    inner = aperture.contour(0, aperture.depth)
    for k, contour in enumerate((outer, inner)):
        extra = {1: [r[k][CHINE] for r in ribs], 3: [r[k][WALL_EDGE] for r in reversed(ribs)]}
        colour = "Window reveal" if aperture.mapping == fore else "Hull"
        reveal(part, quad[k], contour, "Plate" if k else colour, extra)
    if pane is None:
        part.bridge(outer, inner, "Window reveal")
        return
    seat = aperture.contour(0, 0.014)
    part.bridge(outer, seat, "Window reveal")
    part.bridge(seat, inner, "Gasket")
    # The pane extends 9 mm into the inner rebate. Its entire visible face
    # lies behind the reveal. Both edges reach the same continuous carrier.
    rim = aperture.contour(0.009, 0.020)
    back = aperture.contour(0.009, aperture.depth - 0.006)
    pane.bridge(rim, back, GLASS)
    if aperture.mapping == fore:
        for surface in (rim, back):
            left = surface[:7][::-1] + surface[29:][::-1]
            right = surface[7:29]
            for i in range(1, len(left)):
                pane.face([left[i - 1], left[i], right[i], right[i - 1]], GLASS, True)
        return
    pane.face(rim, GLASS)
    pane.face(back, GLASS)


def fore(x: float, s: float, inset: float) -> Point:
    # The setback is measured from the nose, with the sloping glass sitting
    # behind the nearly horizontal shelf. The sheet thickness is vertical.
    t = (s - 1.9) / 1.17
    # The top flares slightly at the cheeks. A restrained crown keeps
    # the centre bar and both panes on a common, continuous curve.
    half = abs(x)
    x = math.copysign(half - (1 - t) * (half - 0.10) * 0.076, x)
    return to_local(x, s, 1.061 + 0.873 * t + 0.155 * t * (1 - t) - inset)


def stern(x: float, h: float, inset: float) -> Point:
    return to_local(x, 23.1 - RAKE * (h - 0.6) - inset, h)


def _wall(a: Frame, b: Frame, sign: int) -> Map:
    def on_side(s: float, z: float, depth: float) -> Point:
        half = mix(a.w, b.w, (s - a.s) / (b.s - a.s))
        if a.s >= 20:
            half -= 0.185 * (z - 0.60)
        return to_local(sign * (half - depth), s, z)

    return on_side


def wall_window(a: Frame, b: Frame, sign: int) -> tuple[str | None, Opening] | None:
    surf = _wall(a, b, sign)
    if a.s == 3.07:
        return SIDE, Opening(surf, 3.135, 4.403, 1.087, 1.474, 0.157, WALL)
    if sign < 0 and a.s == 4.59:
        return None, Opening(surf, 4.62, 6.16, 0.0, 2.22, 0.0, WALL)
    if a.s == 7.95:
        return SHORT, Opening(surf, 8.033, 8.783, 1.052, 1.453, 0.151, WALL)
    if a.s in (20.05, 21.35):
        # Keep the post near vertical while the top of the aft glazing leans
        # in with the shoulder. Both sides use the same transverse frames.
        right = a.s == 21.35
        x = 21.735 if right else 20.915

        def side(s: float, h: float, depth: float) -> Point:
            station = x + (s - x) * (1 - 0.115 * (h - 0.86))
            return surf(station - (h - 0.86) * (0.235 if right else 0.260), h, depth)

        return AFT, Opening(side, x - 0.329, x + 0.329, 0.832, 1.894, 0.069, WALL)
    return None


def _colour(frame: Frame, j: int) -> str:
    if CHINE + 1 <= j < CHINE + 4 and 6.81 <= frame.s < 9.26:
        return "Plate"
    if j >= CHINE + 2:
        return "Lower hull"
    if j == CHINE:
        return "Plate"
    if j == 0 and 0.315 <= frame.s < 0.88:
        return "Inset"
    if j == 0 and 0.88 <= frame.s < 1.90:
        return "Coaming"
    if j in (1, 2, 3) and 0.88 <= frame.s < 3.44:
        return "Window reveal"
    if j == 0 and 3.07 <= frame.s < 4.57:
        return "Plate"
    if (j == 0 and 9.26 <= frame.s < 10.03) or (j >= WALL_EDGE - 1 and 9.26 <= frame.s < 9.87):
        return "Inset"
    if j == 0 and 12.08 <= frame.s < 17.57:
        return "Coaming"
    return "Hull"


def _loft(skin: _Part, glass: dict[str, _Part], sign: int) -> list[ROW]:
    rows = [(a.row(sign), a.row(sign, True)) for a in SECTIONS]
    fields = {3.07: 4.46, 20.05: 21.35}
    if sign < 0:
        fields[4.59] = 6.20
    for i, a in enumerate(SECTIONS[:-1]):
        # A side opening can span several intermediate roof sections. Keep
        # their vertices along the roof and chine, removing the field between.
        stop = i + 1
        if a.s in fields:
            stop = next(j for j, f in enumerate(SECTIONS) if f.s == fields[a.s])
        slot = wall_window(a, SECTIONS[stop], sign)
        for j in range(len(rows[i][0]) - 1):
            patch = cell(rows[i], rows[i + 1], j)
            if j == 0 and a.s == 1.9:
                # Use a common centre post, carrying the ledge across both panes.
                left, right = (0.083, 1.118) if sign > 0 else (-1.118, -0.083)
                oriented = patch
                if sign < 0:
                    oriented = (
                        [patch[0][k] for k in (1, 0, 3, 2)],
                        [patch[1][k] for k in (1, 0, 3, 2)],
                    )
                perforate(
                    skin,
                    oriented,
                    glass[FRONT],
                    Opening(fore, left, right, 1.956, 2.972, 0.112, 0.035),
                )
            elif j == WALL_EDGE and any(lo < a.s < hi for lo, hi in fields.items()):
                continue
            elif j == WALL_EDGE and slot:
                patch = cell(rows[i], rows[stop], j)
                label, opening = slot
                perforate(
                    skin,
                    ([patch[0][k] for k in (1, 2, 3, 0)], [patch[1][k] for k in (1, 2, 3, 0)]),
                    glass[label] if label else None,
                    opening,
                    tuple(rows[i + 1 : stop]),
                )
            else:
                smooth = 5 <= j < WALL_EDGE or CHINE + 2 <= j < len(rows[i][0]) - 2
                skin.face(patch[0], _colour(a, j), smooth)
                skin.face(patch[1], "Plate")
    return rows


def _fan(part: _Part, ring: list[Point], centre: Point, col: str) -> None:
    for i, pt in enumerate(ring):
        part.face([ring[i - 1], pt, centre], col)


def _end(skin: _Part, pane: _Part, port: ROW, right: ROW) -> None:
    levels = []
    for inner, (p, q) in enumerate(zip(port, right, strict=True)):
        inset = WALL * inner

        def line(k: int, p=p, q=q, inset=inset) -> list[Point]:
            return [p[k], *[stern(i * PITCH, q[k][2], inset) for i in (-1.5, -0.5, 0.5, 1.5)], q[k]]

        upper = line(WALL_EDGE)
        lower = line(CHINE)
        levels.append((lower, upper))
        brow = list(reversed(p[1:WALL_EDGE])) + q[:WALL_EDGE] + upper[::-1]
        keel = p[CHINE + 1 : -1][::-1] + lower + q[CHINE + 1 :]
        _fan(skin, brow, stern(0, 2.153, inset), "Hull")
        _fan(skin, keel, to_local(0, 23.1 - inset, 0.187), "Lower hull")
    for i in range(5):
        station = (i - 2) * PITCH
        quad = tuple([lo[i], lo[i + 1], hi[i + 1], hi[i]] for lo, hi in levels)
        perforate(
            skin,
            (quad[0], quad[1]),
            pane,
            Opening(stern, station - 0.308, station + 0.308, 0.816, 1.892, 0.065, WALL),
        )


def build_skin(root: bpy.types.Object) -> dict[str, int]:
    skin = _Part("Shell 03", "")
    glass = {key: _Part(key.split(" / ")[-1] + " 03", "") for key in PANES}
    port = _loft(skin, glass, -1)
    starboard = _loft(skin, glass, 1)
    for i in (0, 1):
        skin.face(list(reversed(port[0][i][1:-1])) + starboard[0][i], "Hull")
    _end(skin, glass[END], port[-1], starboard[-1])
    body = place(root, skin, SKIN, "Self-supporting")
    body["Nominal length (m)"] = 23.10
    body["Aft run per metre down"] = RAKE
    body["Stations from nose (m)"] = [f.s for f in SECTIONS]
    for name, sheet in glass.items():
        place(root, sheet, name, SKIN)
    return {SKIN: len(skin.faces), **{k: len(v.faces) for k, v in glass.items()}}
