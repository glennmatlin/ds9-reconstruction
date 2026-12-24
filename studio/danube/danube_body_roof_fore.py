"""Dorsal machinery and livery from photo 1 and the pod miniature's plan.

The pod view locates the badge between the cooling comb and the transverse
rail. Use the local 05 deck and hood breaks for the panel and paint returns.
"""

from __future__ import annotations

from danube_body_roof_forms import (
    BLUE,
    BRIGHT,
    COLD,
    DARK,
    DULL,
    EDGE,
    GASKET,
    HULL,
    INSET,
    NICKEL,
    PALE,
    PLATE,
    RED,
    WHITE,
    Group,
    disk,
    hood,
    top,
)
from danube_roofline import DECK, FORE, NOSE

BREAKS = tuple(r[0] for r in DECK)
PAINT = (-0.003, 0.004)


def service_cover() -> list[Group]:
    beds = Group("Fore recesses")
    plates = Group("Machined lids", beds.name)
    vents = Group("Cooling comb", beds.name)
    inlays = Group("Lid catches", plates.name)
    beds.pad(top, (-1.057, 1.057), (5.648, 6.165), (-0.009, 0.016), COLD, 0.008)
    beds.pad(top, (-0.403, 0.403), (5.413, 5.628), (-0.008, 0.021), EDGE, 0.009, BREAKS)
    plates.pad(top, (-0.356, 0.356), (5.455, 5.607), (0.014, 0.044), INSET, 0.010)
    beds.pad(top, (-1.052, 1.052), (6.217, 6.831), (-0.008, 0.011), EDGE, 0.006)
    for side in (-1, 1):

        def lid(a: float, b: float, side: int = side) -> tuple[float, float]:
            return side * a, side * b

        plates.pad(top, lid(0.37, 1.024), (5.683, 5.872), (0.010, 0.045), NICKEL, 0.011)
        plates.pad(top, lid(0.702, 1.024), (5.895, 6.127), (0.009, 0.058), PLATE, 0.014)
        plates.pad(top, lid(0.407, 0.679), (5.903, 5.978), (0.011, 0.048), BRIGHT, 0.011)
        plates.pad(top, lid(0.016, 0.633), (6.003, 6.122), (0.009, 0.038), BLUE, 0.006)
        plates.pad(top, lid(0.024, 0.192), (5.691, 5.965), (0.012, 0.089), BRIGHT, 0.024)
        plates.pad(top, lid(0.221, 0.289), (5.685, 5.963), (0.010, 0.067), HULL, 0.011)
        inlays.pad(top, lid(0.068, 0.151), (5.770, 5.937), (0.080, 0.102), INSET, 0.008)
        inlays.pad(top, lid(0.812, 0.911), (5.725, 5.846), (0.041, 0.054), DULL, 0.004)
        plates.pad(top, lid(0.672, 1.032), (6.244, 6.803), (0.006, 0.018), INSET, 0.004)
    for i in range(-9, 10):
        x = 0.068 * i
        vents.pad(top, (x - 0.027, x + 0.027), (6.26, 6.791), (0.006, 0.033), PALE, 0.008)
    return [beds, plates, vents, inlays]


def badge() -> list[Group]:
    ground = Group("Insignia field")
    outline = Group("Insignia outline", ground.name)
    white = Group("Insignia enamel", outline.name)
    ground.mark(top, disk(0, 7.643, 0.231, 32), PAINT, RED)
    outline.mark(
        top,
        [
            (0, 7.307),
            (0.056, 7.398),
            (0.168, 7.793),
            (0.015, 7.715),
            (-0.168, 7.807),
            (-0.089, 7.476),
        ],
        (0.001, 0.009),
        GASKET,
    )
    white.mark(
        top,
        [
            (0, 7.381),
            (0.043, 7.469),
            (0.124, 7.742),
            (0.013, 7.677),
            (-0.115, 7.749),
            (-0.068, 7.528),
        ],
        (0.006, 0.014),
        WHITE,
    )
    return [ground, outline, white]


def rail() -> list[Group]:
    backs = Group("Forward louvre seats")
    rails = Group("Cooling rails", backs.name)
    cross = Group("Transverse rail")
    lip = Group("Rail edge", cross.name)
    cross.pad(top, (-1.316, 1.316), (8.674, 8.914), (-0.010, 0.083), PLATE, 0.023, BREAKS)
    lip.pad(top, (-0.561, 0.561), (8.709, 8.874), (0.071, 0.137), BRIGHT, 0.024)
    for sign in (-1, 1):
        backs.strip(
            top,
            [
                (7.98, sign * 0.551, sign * 1.271),
                (8.004, sign * 0.539, sign * 1.276),
                (8.558, sign * 0.302, sign * 1.291),
                (8.642, sign * 0.302, sign * 1.293),
            ],
            (-0.011, 0.027),
            DARK,
            0.012,
        )
        for j in range(5):
            x = sign * (0.672 + 0.133 * j)
            rails.pad(
                top,
                (x - 0.040, x + 0.040),
                (8.081, 8.566),
                (0.021, 0.096),
                BRIGHT if j % 2 == 0 else NICKEL,
                0.019,
            )
        rails.pad(top, (sign * 0.65, sign * 1.228), (8.008, 8.064), (0.016, 0.072), PLATE, 0.012)
        rails.strip(
            top,
            [
                (8.015, sign * 0.582, sign * 0.621),
                (8.048, sign * 0.565, sign * 0.615),
                (8.55, sign * 0.339, sign * 0.409),
                (8.629, sign * 0.345, sign * 0.415),
            ],
            (0.019, 0.118),
            HULL,
            0.016,
        )
    return [backs, rails, cross, lip]


def neck() -> list[Group]:
    paint = Group("Deck partings")
    band = Group("Neck plating")
    line = Group("Neck stripes", band.name)
    pip = Group("Centre lamp", band.name)
    lens = Group("Lamp insert", pip.name)
    for s in (7.005, 7.935, 9.05):
        paint.pad(top, (-1.268, 1.268), (s, s + 0.013), PAINT, EDGE)
    paint.pad(top, (-0.008, 0.008), (6.844, 6.996), PAINT, EDGE)
    paint.pad(top, (-0.008, 0.008), (7.028, 7.285), PAINT, EDGE)
    band.pad(top, (-1.328, 1.328), (9.078, 10.152), (-0.006, 0.007), INSET, 0, BREAKS)
    for sign in (-1, 1):
        paint.pad(top, (sign * 1.022, sign * 1.038), (4.954, 5.623), PAINT, EDGE, 0, BREAKS)
        paint.pad(top, (sign * 1.021, sign * 1.037), (6.849, 6.994), PAINT, EDGE)
        paint.strip(
            top,
            [
                (7.978, sign * 0.138, sign * 0.163),
                (8.084, sign * 0.125, sign * 0.175),
                (8.653, sign * 0.125, sign * 0.175),
            ],
            PAINT,
            RED,
        )
        paint.pad(top, (sign * 0.125, sign * 0.175), (8.939, 9.029), PAINT, RED)
        line.pad(top, (sign * 0.125, sign * 0.175), (9.085, 10.144), (0.003, 0.013), RED, 0, BREAKS)
        line.pad(top, (sign * 0.212, sign * 1.322), (9.338, 9.754), (0.003, 0.011), DULL)
        line.pad(top, (sign * 0.181, sign * 1.315), (9.88, 10.143), (0.003, 0.010), EDGE)
    pip.mark(top, disk(0, 9.537, 0.100, 20), (0.004, 0.033), DARK)
    lens.mark(top, disk(0, 9.537, 0.068, 16), (0.027, 0.048), WHITE)
    return [paint, band, line, pip, lens]


def wedge() -> list[Group]:
    cover = hood(NOSE)
    cuts = [r.station for r in NOSE]
    paint = Group("Wedge stripes", FORE)
    plaque = Group("Wedge lid", FORE)
    lid = Group("Wedge joint", plaque.name)
    plaque.pad(cover, (-0.638, 0.638), (10.737, 11.623), (-0.007, 0.006), EDGE, 0, cuts)
    lid.pad(cover, (-0.622, 0.622), (10.756, 11.604), (0.003, 0.012), PLATE, 0, cuts)
    for sign in (-1, 1):
        paint.pad(cover, (sign * 0.126, sign * 0.174), (10.180, 10.726), PAINT, RED, 0, cuts)
        paint.pad(cover, (sign * 0.126, sign * 0.174), (11.637, 11.948), PAINT, RED, 0, cuts)
        paint.pad(cover, (sign * 0.665, sign * 1.107), (11.489, 11.507), PAINT, EDGE)
        paint.pad(cover, (sign * 0.665, sign * 1.107), (11.638, 11.656), PAINT, EDGE)
    vein = Group("Lid chevron", lid.name)
    for sign in (-1, 1):
        rows = []
        for s in (10.775, 10.796, 11.118, 11.436, 11.588):
            x = 0.605 - 0.677 * (s - 10.775)
            rows.append((s, sign * x, sign * (x - 0.018)))
        vein.strip(cover, rows, (0.009, 0.016), EDGE)
        vein.pad(cover, (sign * 0.126, sign * 0.174), (11.520, 11.591), (0.009, 0.016), RED)
    return [paint, plaque, lid, vein]


def forward() -> list[Group]:
    return service_cover() + badge() + rail() + neck() + wedge()
