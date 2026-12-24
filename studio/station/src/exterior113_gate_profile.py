"""Primary shoulder measurements in metres, with height relative to the gate datum."""

TOP = 0.20
BOTTOM = -8.08
RIB_HEIGHTS = tuple(-0.27 - 1.59 * row for row in range(5))

# Height, actuator and relay outer edges, radial height above the wrapped surface.
ARC = (
    (0.47, 58.62, 56.42, 3.66),
    (0.28, 58.73, 56.46, 3.93),
    (-1.15, 58.70, 56.45, 4.04),
    (-2.62, 58.59, 56.42, 4.02),
    (-3.48, 58.28, 56.38, 3.99),
    (-4.10, 57.72, 56.34, 3.94),
    (-4.74, 56.73, 56.28, 3.87),
    (-5.30, 56.58, 56.22, 3.80),
    (-6.55, 56.47, 56.05, 3.66),
    (-8.01, 56.30, 55.86, 3.50),
    (-9.49, 56.10, 55.63, 3.29),
    (-10.80, 55.76, 55.34, 3.09),
    (-11.98, 55.34, 55.06, 2.96),
    (-12.58, 55.08, 54.94, 2.89),
)


def limits(y: float) -> tuple[float, float]:
    # Linear sides of the trapezoid in the model coordinates.
    t = (TOP - y) / (TOP - BOTTOM)
    return 75.10 + 0.05 * t, 82.40 - 2.30 * t
