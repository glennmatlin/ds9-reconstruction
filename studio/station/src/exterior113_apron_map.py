"""Draw registration, coating and shallow cuts on the outboard pylon in metres.

Coordinates use the lower junction and rising face, unwrapped against radial first hits. Register the four cross cuts to the physical lid lips.
The coating is authored here, with no photographic pixels or shadows in it.
"""

from __future__ import annotations

import argparse
import hashlib
from io import BytesIO
from pathlib import Path

TARGET = Path(__file__).with_name("exterior113_apron.png")
WIDTH, HEIGHT = 768, 2560
DENSITY = 16
Y0, Z0 = -24, 18
Z1 = Z0 + HEIGHT // DENSITY
PITCH_START, PITCH_END = 46.5, 146.1
Point = tuple[float, float]
Stroke = tuple[Point, ...]
# The joints are stepped at the left runner. The four transverse lines
# meet the physical kerfs at the inboard edge, including both dark end rails.
CROSS: tuple[Stroke, ...] = (
    (
        (-22, 28.45),
        (-17, 28.45),
        (-16.7, 28.0),
        (0, 28.0),
        (16.5, 28.0),
        (17, 28.45),
        (22, 28.45),
    ),
    (
        (-22, 46.4),
        (-21.3, 45.4),
        (-17.45, 45.4),
        (-16.7, 46.5),
        (0, 46.5),
        (16.1, 46.5),
        (16.65, 46.25),
        (20.3, 46.25),
        (20.92, 45.86),
        (22.2, 46.17),
    ),
    (
        (-19.15, 74.22),
        (-16.24, 74.22),
        (-15.83, 73.61),
        (-14.82, 73.61),
        (-14.28, 74.2),
        (0, 74.2),
        (13.52, 74.2),
        (14.06, 73.96),
        (17.6, 73.96),
        (18.6, 74.2),
    ),
    ((-17.2, 100.2), (-7.0, 100.2), (0, 100.2), (9.1, 100.2), (16.8, 100.2)),
    ((-14.7, 127.2), (-4.1, 127.2), (0, 127.2), (11.5, 127.2), (14.6, 127.2)),
    ((-12.94, 146.1), (0, 146.1), (12.6, 146.1)),
    ((-15.2, 165.74), (-4.4, 165.74), (0, 166.2), (14.8, 166.2)),
)
# The lower asymmetric heel and jog on the paired
# backing sheets at the top of the third lid and the diagonal above the rack.
JOINTS: tuple[Stroke, ...] = (
    ((-7.42, 28), (-7.42, 46.5)),
    ((-7.42, 31.15), (-0.54, 31.15)),
    ((-10.48, 74.2), (-10.48, 100.2)),
    ((-14.95, 81.23), (-10.48, 81.23)),
    ((-6.82, 76.5), (-6.82, 100.2)),
    ((6.85, 74.2), (6.85, 100.2)),
    ((-7.54, 100.2), (-7.54, 117.15), (-4.77, 121.35), (-4.77, 127.2)),
    ((-6.08, 100.2), (-6.08, 116.75), (-3.82, 120.74), (-3.82, 126)),
    ((9.42, 100.2), (9.42, 116.94), (11.2, 120.8), (11.2, 127.2)),
    ((-4.77, 127.2), (-5.18, 146.1)),
    ((2.22, 164.87), (13.69, 153.7), (13.69, 149.4)),
    ((-13.65, 153.9), (-3.32, 164.87)),
    ((7.24, 175.1), (12.55, 169.55), (16.7, 168.8)),
)
SCRIBE: tuple[Stroke, ...] = (
    ((-5.4, 50.75), (-5.1, 70.91)),
    ((-4.82, 51.13), (-4.6, 70.86)),
    ((-6.05, 74.2), (-6.05, 91.5)),
    ((11.95, 121.8), (11.95, 127.2)),
    ((-4.08, 127.2), (-4.42, 143.7)),
    ((3.58, 164.51), (12.7, 155.5)),
)


def data():
    """Return RGBA bytes representing pigment, roughness, relief and coverage."""
    import numpy as np
    from PIL import Image

    y = (np.arange(WIDTH, dtype="f") + 0.5) / DENSITY + Y0
    z = (Z1 - (np.arange(HEIGHT, dtype="f") + 0.5) / DENSITY)[:, None]
    span = abs(y)

    def smooth(a, b, values):
        mix = np.clip((values - a) / (b - a), 0, 1)
        return mix * mix * (3 - 2 * mix)

    def radius(points: tuple[Point, ...]):
        zs, ys = zip(*points, strict=True)
        return np.interp(z, zs, ys).astype("f")

    outer = radius(
        (
            (18, 21.94),
            (45.5, 21.94),
            (55, 20.3),
            (74.2, 18.49),
            (100.2, 16.34),
            (127.2, 14.25),
            (146.1, 12.04),
            (161.2, 11.0),
            (166.4, 16.64),
            (173, 15.8),
            (178, 9),
        )
    )
    rail = radius(
        (
            (18, 16.15),
            (46.5, 16.15),
            (74.2, 14.1),
            (100.2, 13.1),
            (127.2, 11.8),
            (146.1, 10.12),
            (164.0, 9.8),
        )
    )
    alpha = smooth(-0.55, 0.45, outer - span) * smooth(23.6, 25.1, z) * smooth(176, 170, z)
    runner = smooth(-0.15, 0.38, span - rail) * smooth(158, 151, z)
    heel = (1 - smooth(27.7, 28.1, z)) * smooth(0.8, 4.5, span)
    margin = smooth(-0.5, 0.36, span - rail + 1.65) - runner

    def grain(width: int, height: int, seed: int):
        samples = np.random.default_rng(seed).standard_normal((height, width), dtype="f")
        return np.asarray(
            Image.fromarray(samples).resize((WIDTH, HEIGHT), Image.Resampling.BICUBIC)
        )

    speckle = grain(279, 456, 27)
    mottling = grain(79, 98, 141)
    rub = grain(94, 30, 248)
    # Small scratches cross the wear along the broad strip. The tooth and
    # pressure stock keep their own material response around the new scribe.
    cuts = np.zeros((HEIGHT, WIDTH), dtype="f")
    rim = np.zeros_like(cuts)
    residue = np.zeros_like(cuts)

    def mark(line: Stroke, thickness: float, strength: float):
        for (ay, az), (by, bz) in zip(line[:-1], line[1:], strict=True):
            start, end = sorted((ay, by))
            top, bottom = sorted((Z1 - az, Z1 - bz))
            cols = slice(
                max(0, int((start - Y0 - 1.8) * DENSITY)),
                int((end - Y0 + 1.8) * DENSITY),
            )
            rows = slice(max(0, int((top - 1.8) * DENSITY)), int((bottom + 1.8) * DENSITY))
            yy, zz = y[cols] - ay, z[rows] - az
            dy, dz = by - ay, bz - az
            t = np.clip((yy * dy + zz * dz) / (dy * dy + dz * dz), 0, 1)
            d = np.hypot(yy - t * dy, zz - t * dz)
            region = rows, cols
            width = 0.5 * thickness * np.clip(1.0 + speckle[region] * 0.1, 0.82, 1.2)
            core = smooth(width + 0.063, width - 0.041, d)
            lip = smooth(width + 0.165, width + 0.03, d) - core
            for channel, value in (
                (cuts, core),
                (rim, lip),
                (residue, smooth(1.06, 0.04, d)),
            ):
                np.maximum(channel[region], value * strength, out=channel[region])

    for strokes, thickness, strength in (
        (CROSS, 0.253, 1.0),
        (JOINTS, 0.181, 0.93),
        (SCRIBE, 0.103, 0.76),
    ):
        for line in strokes:
            mark(line, thickness, strength)

    width = span - rail
    wear = np.clip(0.68 + 0.18 * mottling + 0.13 * speckle + 0.12 * rub, 0.03, 1.0)
    contact = smooth(0.55, 0.04, abs(width - 0.16)) * smooth(155, 149, z)
    hair = smooth(0.22, 0.025, abs(width - 2.67)) * smooth(95, 72, z)
    arris = smooth(0.84, 0.09, abs(span - outer + 0.5))
    shoe = smooth(1.25, 0, abs(z - 28)) * smooth(20, 16, span)
    slot = (span < 0.6) & (z >= PITCH_START) & (z <= PITCH_END)
    margin = np.maximum(margin, 0)
    teeth = smooth(3.54, 2.65, span) * smooth(46.3, 46.5, z) * smooth(146.3, 146.1, z)
    # Each bay shows a slight change in the coating as well as the joint.
    patches = np.select(
        (z < 28, z < 46.5, z < 74.2, z < 100.2, z < 127.2, z < 146.1),
        (-0.03, 0.035, -0.018, 0.013, -0.013, 0.025),
        0,
    )
    seam = np.maximum(cuts, np.maximum(0.56 * contact, 0.37 * hair))
    oxide = np.clip(residue + 0.55 * arris + 0.31 * margin + 0.66 * shoe, 0, 1) * wear
    coating = 1.0 + patches - 0.168 * runner - 0.048 * heel - 0.077 * margin
    coating += 0.022 * mottling + 0.009 * speckle + 0.023 * runner * rub
    coating *= 1.0 - 0.18 * oxide + 0.09 * rim - 0.14 * teeth
    coating *= 1.0 - (0.838 + 0.04 * wear) * seam
    gloss = (
        0.027 * mottling
        + 0.012 * speckle
        + 0.082 * oxide
        - 0.071 * rim
        - 0.037 * runner
        + 0.062 * seam
    )
    # A passing scribe cuts through the runner. Adding both full depths at
    # their crossing would clip the encoded trough and break its slope.
    relief = 203 + 23 * rim - 179 * cuts - 32 * contact * (1 - cuts) - 0.9 * runner
    rgba = np.stack(
        (np.where(slot, 9, coating * 160), gloss * 255 + 128, relief, alpha * 255),
        axis=-1,
    )
    return np.rint(np.clip(rgba, 0, 255)).astype("uint8")


def main() -> None:
    from PIL import Image

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    stream = BytesIO()
    Image.fromarray(data()).save(stream, format="PNG", compress_level=9)
    packed = stream.getvalue()
    if args.check:
        if TARGET.read_bytes() != packed:
            raise ValueError("The registered pylon map changed")
    else:
        with TARGET.open("xb") as handle:
            handle.write(packed)
    print(hashlib.sha256(packed).hexdigest(), TARGET.name)


if __name__ == "__main__":
    main()
