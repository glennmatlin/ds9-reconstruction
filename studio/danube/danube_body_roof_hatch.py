"""Shallow hatch trim and the equipment banks on the retained hatch casting."""

from __future__ import annotations

from math import cos, sin, tau

from danube_body_roof_forms import (
    BLUE,
    BRIGHT,
    BRONZE,
    COLD,
    DULL,
    EDGE,
    HULL,
    INSET,
    NICKEL,
    RED,
    SLATE,
    STRAW,
    Group,
    disk,
)
from danube_sections import to_local

CENTRE = 14.90


def cap(support: str) -> Group:
    """Close a stepped ring over the retained ribs without raising the hub."""
    ring = Group("Hatch face", support)
    # Radius, height and finish of the band leading to the next contour.
    # The original eight ribs end at r=0.672, z=4.024. The hub reaches 4.050.
    profile = (
        (0.294, 3.994, BLUE),
        (0.273, 4.031, NICKEL),
        (0.288, 4.041, STRAW),
        (0.321, 4.041, BRONZE),
        (0.334, 4.029, BLUE),
        (0.410, 4.029, INSET),
        (0.596, 4.029, BLUE),
        (0.659, 4.029, NICKEL),
        (0.682, 4.035, STRAW),
        (0.710, 4.035, BRONZE),
        (0.724, 4.021, BRONZE),
        (0.724, 3.979, BLUE),
        (0.696, 3.979, BLUE),
        (0.683, 3.994, BLUE),
    )
    form = ring.form
    n = 48
    for r, z, _ in profile:
        form.points.extend(to_local(x, s, z) for x, s in disk(0, CENTRE, r, n))
    for j, (_, _, finish) in enumerate(profile):
        a, b = j * n, (j + 1) % len(profile) * n
        for k in range(n):
            i = (k + 1) % n
            form.faces.append((a + k, a + i, b + i, b + k))
            form.styles.append(finish)
    ring.count = 1
    return ring


def _segments(
    group: Group, profile: tuple[tuple[float, float, int], ...], phase: float, inset: float
) -> None:
    """Run one closed radial section around each of the sixteen visible divisions."""
    pitch = tau / 16
    radius = pitch / 2 - inset
    for k in range(16):
        middle = pitch * (k + phase)
        sections = [
            [to_local(r * cos(theta), CENTRE + r * sin(theta), z) for r, z, _ in profile]
            for theta in (middle + radius * i / 2 for i in range(-2, 3))
        ]
        start = len(group.form.faces)
        group.solid(sections, profile[-1][2])
        for i in range(4):
            for j, (_, _, colour) in enumerate(profile):
                group.form.styles[start + i * len(profile) + j] = colour


def rim_trim(support: str) -> Group:
    """A bronze shoulder over a light return, visible below the face in photos 1 and 4."""
    rim = Group("Hatch lugs", support)
    profile = (
        (0.728, 3.977, BRONZE),
        (0.728, 4.005, STRAW),
        (0.743, 4.005, BRONZE),
        (0.799, 3.972, STRAW),
        (0.805, 3.956, BRONZE),
        (0.805, 3.939, BRIGHT),
        (0.814, 3.932, HULL),
        (0.826, 3.873, NICKEL),
        (0.807, 3.873, BLUE),
        (0.782, 3.936, BLUE),
    )
    _segments(rim, profile, 0.50, 0.003)
    return rim


def sectors(support: str) -> Group:
    """The overhead view shows a second segmented ring inside the bronze lip."""
    group = Group("Hatch sectors", support)
    profile = (
        (0.415, 4.026, DULL),
        (0.415, 4.036, NICKEL),
        (0.426, 4.043, DULL),
        (0.580, 4.043, NICKEL),
        (0.593, 4.036, DULL),
        (0.593, 4.026, BLUE),
    )
    _segments(group, profile, 0.25, 0.022)
    return group


def cradle(support: str) -> list[Group]:
    walls = Group("Cradle ends", support)
    trim = Group("Cradle inlays", walls.name)
    strap = Group("Hatch straps", walls.name)
    for sign in (-1, 1):
        walls.strip(
            to_local,
            [
                (CENTRE + sign * t, -x, x)
                for t, x in ((0.898, 1.110), (0.927, 1.110), (1.043, 1.110), (1.163, 0.968))
            ][::sign],
            (3.690, 3.868),
            HULL,
            0.024,
        )
        for side in (-1, 1):
            trim.pad(
                to_local,
                (side * 0.109, side * 0.936),
                (CENTRE + sign * 1.010 - 0.061, CENTRE + sign * 1.010 + 0.061),
                (3.860, 3.878),
                DULL,
                0.006,
            )
        # Photo 1 and photo 4 show the centre strap returning down each end.
        strap.solid(
            [
                [
                    to_local(x, CENTRE + sign * t, z)
                    for t, z in (
                        (0.838, 3.888),
                        (0.862, 3.926),
                        (1.138, 3.926),
                        (1.188, 3.893),
                        (1.272, 3.637),
                        (1.252, 3.607),
                        (1.210, 3.607),
                        (1.121, 3.853),
                        (0.934, 3.853),
                    )
                ]
                for x in (-0.050, 0.050)
            ],
            BRIGHT,
        )
    return [walls, trim, strap]


def corner_grilles(support: str) -> list[Group]:
    bed = Group("Cradle wells", support)
    ribs = Group("Cradle grille bars", bed.name)
    for side in (-1, 1):
        for sign in (-1, 1):
            outline = [
                (side * x, CENTRE + sign * t)
                for x, t in (
                    (0.926, 0.205),
                    (0.990, 0.205),
                    (0.990, 0.869),
                    (0.276, 0.869),
                    (0.276, 0.851),
                    (0.566, 0.695),
                    (0.788, 0.464),
                )
            ]
            bed.mark(to_local, outline, (3.758, 3.842), BLUE)
            for i, x in enumerate((0.916, 0.879, 0.841, 0.801, 0.737, 0.662, 0.589, 0.450)):
                a = CENTRE + sign * (0.288 + 0.070 * i)
                b = a + sign * 0.033
                ribs.pad(
                    to_local,
                    (side * x, side * 0.972),
                    (min(a, b), max(a, b)),
                    (3.836, 3.849),
                    SLATE,
                )
    return [bed, ribs]


def equipment(support: str) -> list[Group]:
    covers = Group("Equipment panels", support)
    inserts = Group("Equipment inlays", covers.name)
    for sign in (-1, 1):
        for station in (12.467, 16.177):
            for i in range(4):
                s = station + 0.362 * i
                covers.pad(
                    to_local,
                    (sign * 0.188, sign * 0.773),
                    (s - 0.155, s + 0.155),
                    (3.639, 3.667),
                    SLATE,
                    0.009,
                )
                inserts.pad(
                    to_local,
                    (sign * 0.310, sign * 0.655),
                    (s - 0.094, s + 0.094),
                    (3.661, 3.677),
                    COLD,
                    0.007,
                )
                inserts.pad(
                    to_local,
                    (sign * 0.711, sign * 0.742),
                    (s - 0.096, s + 0.096),
                    (3.661, 3.675),
                    BLUE,
                )
                inserts.pad(
                    to_local,
                    (sign * 0.214, sign * 0.276),
                    (s - 0.066, s + 0.066),
                    (3.661, 3.679),
                    EDGE if i % 3 else INSET,
                    0.005,
                )
            covers.mark(to_local, disk(sign * 1.039, station + 0.464, 0.047), (3.663, 3.688), RED)
    return [covers, inserts]


def hatch(support: str) -> list[Group]:
    face = cap(support)
    return (
        [face, rim_trim(support), sectors(face.name)]
        + cradle(support)
        + corner_grilles(support)
        + equipment(support)
    )
