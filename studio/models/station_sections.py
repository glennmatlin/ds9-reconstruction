"""Measured shoulder sections on either side of each paired pylon rack, in metres."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Row:
    height: float
    inner: float
    outer: float
    radius: float
    bed: float

    def inside(self, fitted: bool) -> tuple[float, float]:
        """Return transverse distance and height of the edge facing the slot."""
        if fitted:
            # Keep the raised end clear of both first and last recessed valleys.
            if self.height == 45.0:
                return 0.54, 45.0
            if self.height == 46.5:
                return 0.60, 46.45
            if self.height == 146.1:
                return 1.95, 146.15
        return self.inner, self.height


# The outer edges turn down 75 mm into the actual pressure blade. Keep the
# inner edge on the original radius, including at the two transverse seams.
ROOT = (
    Row(17.0, 0.54, 5.967, 672.71002, 672.20505),
    Row(24.0, 0.54, 5.63623, 672.75293, 672.13862),
    Row(31.0, 0.54, 5.32596, 671.91711, 671.35412),
    Row(38.0, 0.54, 5.00937, 670.28980, 669.74236),
    Row(42.0, 0.54, 4.81356, 669.20575, 668.69663),
    Row(45.0, 1.35, 4.65221, 668.35523, 667.85025),
    Row(46.5, 2.67, 4.56816, 667.94928, 667.47855),
)
TIP = (
    Row(146.1, 1.95, 2.34322, 644.82617, 644.31750),
    Row(148.0, 0.67, 2.33652, 643.98822, 643.47991),
    Row(159.0, 0.54, 2.30084, 639.04156, 638.53543),
    Row(175.0, 0.54, 2.25869, 631.64319, 631.13728),
    Row(192.0, 0.54, 2.22953, 623.68793, 623.18378),
    Row(202.0, 0.54, 2.22103, 619.04669, 618.54774),
)


def section(
    row: Row, side: int, half: int, fitted: bool
) -> tuple[tuple[float, float, float], tuple[float, float, float]]:
    if side not in (-1, 1) or half not in (-1, 1):
        raise ValueError("Expected a signed side and pylon half")
    width, height = row.inside(fitted)
    if not 0 < width < row.outer or not row.bed < row.radius:
        raise ValueError("Inverted rack shoulder")
    return (
        (row.radius, side * width, half * height),
        (row.bed if fitted else row.radius, side * row.outer, half * row.height),
    )
