"""Collector sections, three-quarter returns and the small bronze crown window."""

from __future__ import annotations

from math import copysign, cos, pi, sin, tau

from danube_engine_shell import AXIS, CENTRE, SIDES, hollow, loop, rounded
from danube_folds import Form

# Fore coordinate, half breadth, half depth, superellipse exponent. The
# broad sidewalls carry past the strap. Preserve the lower corners as the
# tip turns over, before closing the very last section almost circularly.
LENS = (
    (0.684, 0.907, 0.451, 4.20),
    (0.778, 0.916, 0.464, 4.30),
    (0.920, 0.922, 0.474, 4.40),
    (1.060, 0.926, 0.481, 4.40),
    (1.230, 0.923, 0.484, 4.35),
    (1.335, 0.916, 0.484, 4.25),
    (1.480, 0.903, 0.483, 4.13),
    (1.640, 0.877, 0.478, 4.00),
    (1.800, 0.825, 0.463, 3.75),
    (1.944, 0.747, 0.432, 3.49),
    (2.067, 0.642, 0.382, 3.25),
    (2.164, 0.520, 0.315, 3.10),
    (2.228, 0.401, 0.248, 3.00),
    (2.265, 0.302, 0.192, 2.87),
    (2.290, 0.206, 0.138, 2.65),
    (2.303, 0.108, 0.078, 2.35),
    (2.308, 0.030, 0.025, 2.10),
)


def lens() -> Form:
    form = Form()
    for side in SIDES:
        rings = []
        for y, w, h, power in LENS:
            ring = []
            for j in range(56):
                angle = (j + 0.5) * tau / 56
                a, b = cos(angle), sin(angle)
                x = copysign(w * abs(a) ** (2 / power), a)
                z = copysign(h * abs(b) ** (2 / power), b)
                ring.append((side * (CENTRE + x), y, AXIS + z))
            rings.append(ring)
        form.strip(rings, 0)
    return form


def hoops() -> Form:
    """White wraparound clamp over the exposed glass. Keep the rear red gap."""
    form = Form()
    for side in SIDES:
        rows = (
            (1.071, 0.931, 0.492),
            (1.076, 0.953, 0.509),
            (1.090, 0.971, 0.522),
            (1.112, 0.978, 0.530),
            (1.248, 0.976, 0.530),
            (1.276, 0.969, 0.526),
            (1.298, 0.948, 0.515),
            (1.311, 0.914, 0.494),
            (1.313, 0.836, 0.395),
            (1.072, 0.836, 0.395),
        )
        hollow(form, [loop(side, -y, w, h, h * 0.583) for y, w, h in rows], 0)
    return form


# In the pod plan the oval sits just forward of the rear edge of the
# tongue. Match all four quadrants when the top turns down into its socket.
CY = 1.012


def outline(inset: float) -> list[tuple[float, float]]:
    w = 0.664 - inset
    y = 0.665 + inset
    side = [
        (w - 0.038, y),
        (w - 0.016, y + 0.004),
        (w - 0.004, y + 0.017),
        (w, y + 0.038),
        (w, 0.864),
        (w, 1.066),
    ]
    front = [(w * cos(pi * i / 36), 1.244 + (0.626 - inset) * sin(pi * i / 36)) for i in range(37)]
    return [*side, *front, *[(-x, t) for x, t in reversed(side)], (0.0, y)]


def cap_loop(x: float, r: float) -> list[tuple[float, float]]:
    end = [(x + r * cos(pi * (j / 12 - 0.5)), CY + r * sin(pi * (j / 12 - 0.5))) for j in range(13)]
    top = [(x * (1 - j / 12), CY + r) for j in range(1, 24)]
    return [*end, *top, *[(-a, b) for a, b in reversed(end)], (0.0, CY - r)]


def hood() -> Form:
    """Form a continuous round lip and rolled return into the bronze window."""
    form = Form()
    for side in SIDES:
        rings = []
        for z, inset in (
            (-0.443, 0.086),
            (-0.359, 0.024),
            (-0.322, 0.003),
            (-0.286, 0.0),
            (-0.259, 0.006),
            (-0.242, 0.020),
            (-0.230, 0.044),
            (-0.227, 0.071),
        ):
            rings.append([(side * (CENTRE + x), y, z) for x, y in outline(inset)])
        for z, r in (
            (-0.227, 0.149),
            (-0.229, 0.138),
            (-0.235, 0.132),
            (-0.249, 0.130),
            (-0.254, 0.124),
        ):
            rings.append([(side * (CENTRE + x), y, z) for x, y in cap_loop(0.322, r)])
        form.strip(rings, 0)
    return form


def aperture() -> Form:
    """An inset bronze bed with a dark rebated surround inside the tongue."""
    profile = (
        (0.127, -0.257, 0),
        (0.127, -0.245, 1),
        (0.122, -0.240, 1),
        (0.113, -0.239, 1),
        (0.107, -0.240, 1),
        (0.102, -0.248, 1),
        (0.098, -0.249, 1),
        (0.094, -0.248, 2),
    )
    form = Form()
    for side in SIDES:
        rings = [
            [(side * (CENTRE + x), y, z) for x, y in cap_loop(0.322, r)] for r, z, _ in profile
        ]
        start = len(form.styles)
        form.strip(rings, 0)
        size = len(rings[0])
        for i, (_, _, slot) in enumerate(profile[1:]):
            a = start + i * size
            form.styles[a : a + size] = [slot] * size
        form.styles[-1] = 2
    return form


def slats() -> Form:
    """Fine relief inside the opening. The pitch is inferred from the dappled insert."""
    form = Form()
    for side in SIDES:
        for k in range(-4, 5):
            x = side * (CENTRE + 0.081 * k)
            rings = []
            for z, w, h in ((-0.250, 0.032, 0.162), (-0.244, 0.032, 0.162), (-0.240, 0.022, 0.151)):
                rings.append([(x + dx, CY + dy, z) for dx, dy in rounded(w, h, 0.006, 1)])
            form.strip(rings, 0)
    return form


def nav(lens: bool, side: int) -> Form:
    """Nest the existing powered marker in the forward stud's 84 mm cup."""
    form = Form()
    if lens:
        profile = (
            (0.026, -0.109),
            (0.030, -0.1065),
            (0.029, -0.1025),
            (0.025, -0.0995),
            (0.019, -0.098),
            (0.010, -0.097),
        )
    else:
        profile = (
            (0.039, -0.117),
            (0.042, -0.111),
            (0.040, -0.106),
            (0.036, -0.103),
            (0.031, -0.1035),
            (0.027, -0.106),
            (0.025, -0.110),
        )
    rings = [
        [
            (side * (6.030 + r * cos(tau * i / 20)), -0.720 + r * sin(tau * i / 20), z)
            for i in range(20)
        ]
        for r, z in profile
    ]
    form.strip(rings, 0)
    return form
