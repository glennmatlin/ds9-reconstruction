"""Paint the 09 hull in metres. Master, working hatch and flight use one print.

Generate pigment, roughness and normal maps directly from the paint charts.
"""

from __future__ import annotations

import hashlib
import json
import sys
from collections.abc import Callable
from itertools import pairwise
from math import cos, pi, sin
from pathlib import Path

import danube_body_uv as sheet
import numpy as np
from danube_livery import STROKES
from danube_roofline import DECK, deck
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

HERE = Path(__file__).resolve().parent

SCALE = 3
P = tuple[float, float]
RGB = tuple[int, int, int]
# Adjacent panels share a low-contrast, near-neutral ivory. Cool repairs
# are strongest around the neck and lightest along the rolling shoulders.
IVORY = (199, 197, 188)
NEW = (203, 201, 191)
MILK = (206, 203, 193)
ASH = (186, 186, 181)
COLD = (178, 181, 181)
STONE = (190, 186, 173)
WARM = (195, 189, 175)
SAND = (171, 159, 137)
SLATE = (141, 142, 140)
STEEL = (122, 119, 115)
INK = (29, 24, 26)
RED = (173, 23, 20)
PALE = (233, 231, 217)
RECT = {
    "port": (0, 0, 4096, 664),
    "starboard": (0, 664, 4096, 1335),
    "bow": (2965, 1335, 4096, 2360),
    "roof": (0, 1335, 2965, 2360),
    "keel": (0, 2360, 4096, 3072),
}


def tint(pigment: RGB, drop: int) -> RGB:
    r, g, b = pigment
    return r - drop, g - drop, b - drop


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def alphabet() -> dict[str, str]:
    return STROKES


class Chart:
    def __init__(self, name: str):
        self.name = name
        x, y, u, v = RECT[name]
        self.origin = x, v
        self.size = u - x, v - y
        large = (SCALE * (u - x), SCALE * (v - y))
        self.pages = [
            Image.new("RGB", large, IVORY),
            Image.new("L", large, 128),
            Image.new("L", large, 108),
        ]
        self.tools = [ImageDraw.Draw(img) for img in self.pages]

    def loc(self, p: P) -> tuple[int, int]:
        u, v = sheet.pixel(self.name, *p)
        return round(SCALE * (u - self.origin[0])), round(SCALE * (self.origin[1] - v))

    def poly(self, corners: list[P], rgb: RGB, height: int | None = None, rough: int = 110) -> None:
        points = [self.loc(pt) for pt in corners]
        for tool, value in zip(self.tools, (rgb, height, rough), strict=True):
            if value is not None:
                tool.polygon(points, fill=value)

    def box(
        self,
        a: float,
        b: float,
        c: float,
        d: float,
        color: RGB,
        h: int | None = None,
        r: int = 110,
    ) -> None:
        self.poly([(a, b), (c, b), (c, d), (a, d)], color, h, r)

    def line(
        self,
        points: list[P],
        rgb: RGB,
        w: float,
        depth: int | None = None,
        rough: int = 125,
    ) -> None:
        xy = [self.loc(p) for p in points]
        for tool, value in zip(self.tools, (rgb, depth, rough), strict=True):
            if value is not None:
                tool.line(xy, fill=value, width=max(1, round(SCALE * w)), joint="curve")

    def join(self, a: float, b: float, c: float, d: float, weight: float = 1.0) -> None:
        self.seam([(a, b), (c, d)], weight)

    def seam(self, path: list[P], weight: float = 1.0) -> None:
        # The undercoat catches the edge of a cut. A finer groove supplies
        # the central tool mark. Width here is in physical atlas pixels.
        self.line(path, (179, 175, 165), 3.0 * weight, 121, 117)
        self.line(path, (133, 130, 123), 1.55 * weight, 70, 136)

    def decal(
        self, text: str, centre: P, width: float, height: float, *, bow: bool = False
    ) -> None:
        # The screen-facing basis runs from starboard to port on the apron.
        # Each side of the working ship has its own readable stencil.
        symbols = alphabet()
        if bow:
            # Blunt ends on the short stencil. Keep a full counter inside
            # the five and close the triangular head of the four.
            symbols.update(
                {
                    "4": "79 71 61 16 96",
                    "5": "91 11 15 85 96 98 89 19",
                    "7": "11 91 39",
                    "2": "13 12 21 81 92 94 85 25 16 19 99",
                }
            )
        direction = -1 if bow or self.name == "starboard" else 1
        pitch = [0.41 if c in ".I" else 0.52 if c == " " else 0.76 if c == "-" else 1 for c in text]
        unit = width / sum(pitch)
        start = -width / 2
        for c, k in zip(text, pitch, strict=True):
            if c != " ":
                for stroke in symbols[c].split(" / "):
                    pts = []
                    for token in stroke.split():
                        u, v = divmod(int(token), 10)
                        a = centre[0] + direction * (start + unit * k * (0.071 + 0.0858 * u))
                        b = centre[1] + (0.5 - 0.1 * v) * height
                        pts.append((a, b))
                    self.line(pts, INK, 5.88 if bow else 3.10, None, 95)
            start += k * unit

    def badge(self, a: float, b: float, r: float) -> None:
        self.poly(
            [(a + r * cos(i * pi / 24), b + r * sin(i * pi / 24)) for i in range(48)],
            RED,
            None,
            92,
        )
        for shape, rgb in (
            (
                [
                    (-1.46, 0),
                    (-0.78, 0.36),
                    (1.00, 0.89),
                    (0.45, 0.05),
                    (0.86, -0.88),
                    (-0.62, -0.35),
                ],
                INK,
            ),
            (
                [
                    (-1.14, 0),
                    (-0.61, 0.24),
                    (0.70, 0.65),
                    (0.26, 0.02),
                    (0.54, -0.59),
                    (-0.51, -0.24),
                ],
                PALE,
            ),
        ):
            self.poly([(a + r * u, b + r * v) for u, v in shape], rgb, None, 102)

    def maps(self, seed: int) -> tuple[Image.Image, ...]:
        # Grain is low-frequency variation in coat and finish. The relief
        # texture has no directional exposure, speculars or printed shadows.
        rng = np.random.default_rng(seed)
        w, h = self.size

        def drift(span: int):
            coarse = rng.normal(0, 1, (h // span, w // span)).astype("f")
            return np.asarray(Image.fromarray(coarse).resize((w, h), Image.Resampling.BICUBIC))

        pigment, depth, rough = (
            np.asarray(img.resize(self.size, Image.Resampling.LANCZOS), dtype="f")
            for img in self.pages
        )
        wear = 1.15 * drift(36) + 0.66 * drift(11) + 0.35 * drift(5)
        height = gaussian_filter((depth - 128) * 0.010, 0.90)
        bloom = gaussian_filter(np.maximum(-height, 0), 2.25)
        pigment += (wear - bloom * 21)[:, :, None]
        rough += 1.73 * wear + 14 * bloom
        dy, dx = np.gradient(height)
        n = np.stack([-dx, dy, np.ones_like(dx)], axis=-1)
        n *= 1 / np.linalg.norm(n, axis=2, keepdims=True)

        def channel(v: np.ndarray) -> Image.Image:
            if not np.isfinite(v).all():
                raise ValueError("Nonfinite coat")
            return Image.fromarray(np.rint(np.clip(v, 0, 255)).astype("u1"))

        return channel(pigment), channel(127.5 * (n + 1)), channel(rough)


def apron(c: Chart) -> None:
    # Keep the centre deck distinct from the raised cheeks all the way
    # from the nose to the paired instrument pans.
    c.box(-2.62, -0.1, 2.62, 4.8, NEW)
    for sign in (-1, 1):
        c.poly(
            [(sign * x, s) for x, s in ((1.48, 0.75), (2.24, 0.75), (2.48, 3.50), (1.44, 3.50))],
            IVORY,
        )
        c.box(sign * 1.58, 2.65, sign * 2.18, 3.41, (194, 193, 186))
        c.box(sign * 1.67, 3.41, sign * 2.49, 3.53, ASH)
        for s, weight in (
            (0.89, 1),
            (1.90, 1.04),
            (2.39, 0.84),
            (2.95, 1.02),
            (3.46, 0.88),
            (3.54, 0.82),
            (4.431, 1),
        ):
            c.join(sign * 1.45, s, sign * 2.57, s, weight)
        c.join(sign * 2.18, 2.39, sign * 2.18, 3.46, 0.81)
        c.box(sign * 1.40, 3.54, sign * 2.22, 4.43, IVORY)
        c.join(sign * 2.22, 3.54, sign * 2.22, 4.43, 0.81)
    c.poly(
        [
            (-1.50, 0.241),
            (1.50, 0.241),
            (1.565, 1.11),
            (1.54, 2.11),
            (1.51, 3.45),
            (1.56, 4.46),
            (-1.56, 4.46),
            (-1.51, 3.45),
            (-1.54, 2.11),
            (-1.565, 1.11),
        ],
        (154, 150, 143),
        117,
        121,
    )
    c.poly(
        [(-1.302, 0.31), (1.302, 0.31), (1.24, 0.89), (-1.24, 0.89)],
        (178, 168, 153),
        119,
        125,
    )
    c.box(-1.25, 0.833, 1.25, 0.90, (163, 153, 138), 116)
    c.join(-1.46, 0.244, 1.46, 0.244, 0.91)
    c.join(-1.26, 0.870, 1.26, 0.870, 0.85)
    c.decal("NCC-72452", (0, 0.565), 2.095, 0.110, bow=True)
    for sign in (-1, 1):
        c.box(sign * 0.905, 0.772, sign * 1.129, 0.808, RED, None, 91)
        c.box(sign * 1.106, 4.107, sign * 1.341, 4.152, RED, None, 91)
        # A narrow warm inner return, a cool outer land and a thin dark
        # separation just at the turn into the upright wall.
        c.poly(
            [
                (sign * x, s)
                for x, s in (
                    (1.09, 0.88),
                    (1.389, 0.88),
                    (1.401, 1.91),
                    (1.363, 3.07),
                    (1.35, 3.29),
                    (1.09, 3.24),
                )
            ],
            (185, 172, 152),
            128,
            110,
        )
        c.line(
            [
                (sign * 1.376, 0.88),
                (sign * 1.401, 1.91),
                (sign * 1.363, 3.07),
                (sign * 1.35, 3.29),
            ],
            (128, 118, 108),
            2.1,
            91,
        )
    c.box(-1.313, 3.068, 1.313, 3.235, (188, 173, 151))
    c.box(-1.328, 3.235, 1.328, 4.044, (126, 119, 111))
    c.box(-1.455, 4.044, 1.455, 4.092, (158, 152, 141), 123)
    c.join(-1.333, 3.231, 1.333, 3.231, 0.8)
    c.join(-1.50, 4.217, 1.50, 4.217, 0.81)
    c.join(-1.50, 4.431, 1.50, 4.431, 1.05)


def flanks(c: Chart) -> None:
    # The observed stripe heights differ by ~0.04 m between the two poses
    # registered on the forward side pane. Centre the painted rule between them.
    c.box(-0.35, -1.40, 23.50, 0.24, (179, 179, 172), 122, 120)
    forward = (
        0.89,
        1.90,
        2.39,
        2.95,
        3.46,
        3.54,
        4.431,
        4.596,
        5.24,
        6.183,
        6.55,
        7.071,
        7.412,
        7.72,
        8.228,
        8.583,
        8.98,
        9.286,
    )
    tones = (
        NEW,
        IVORY,
        NEW,
        IVORY,
        ASH,
        NEW,
        IVORY,
        NEW,
        IVORY,
        WARM,
        IVORY,
        ASH,
        COLD,
        NEW,
        ASH,
        NEW,
        WARM,
    )
    for i, ((a, b), pigment) in enumerate(zip(pairwise(forward), tones, strict=True)):
        top = 3.03
        c.box(a, -1.20, b, top, pigment, 128, 108 + i % 4 * 3)
        c.box(a, -1.20, b, 0.32, tint(pigment, 12), 120, 113)
        if a < 6.18:
            c.box(a, -1.21, b, -0.158, tint(pigment, 21), 114, 120)
    # Broken transverse shoulder panels, measured around the three openings.
    for s, z, t, finish in (
        (1.90, 1.39, 2.39, STONE),
        (2.39, 1.42, 2.95, WARM),
        (2.95, 1.78, 3.46, STONE),
        (3.54, 1.75, 4.43, WARM),
        (4.43, 1.725, 4.596, ASH),
        (4.596, 2.08, 5.24, IVORY),
        (5.24, 2.07, 6.183, NEW),
        (6.183, 1.84, 6.55, WARM),
        (6.55, 2.11, 7.071, WARM),
        (7.071, 1.83, 7.412, IVORY),
        (7.72, 1.66, 8.228, IVORY),
        (8.228, 1.91, 8.583, WARM),
        (8.583, 1.94, 8.98, WARM),
    ):
        c.box(s, z, t, 3.0, finish, 132, 115)
        c.join(s, z, t, z, 0.87)
    for s in forward:
        # The short belt above the long side glass stops at its gasket.
        if 3.135 < s < 4.403:
            c.join(s, -1.12, s, 1.128, 0.9)
            c.join(s, 1.434, s, 2.97, 0.91)
        elif 8.033 < s < 8.783:
            c.join(s, 0.47, s, 1.115, 0.81)
            c.join(s, 1.410, s, 2.95, 0.85)
        else:
            c.join(s, -1.12, s, 2.95, 1.07 if s in (2.95, 4.431, 7.412) else 0.95)
    for s, b, t, d in (
        (2.95, 0.921, 4.431, 0.921),
        (3.46, 1.77, 3.54, 1.77),
        (3.46, 1.87, 3.54, 1.87),
        (6.18, 0.947, 6.55, 0.947),
        (6.55, 1.11, 7.071, 1.11),
        (6.55, 1.60, 7.071, 1.60),
        (6.55, 1.67, 7.071, 1.67),
        (7.071, 1.08, 7.41, 1.08),
        (7.071, 1.17, 7.41, 1.17),
        (7.72, 1.55, 8.2, 1.55),
        (8.22, 1.73, 8.58, 1.73),
        (8.22, 1.81, 8.58, 1.81),
        (8.58, 1.58, 9.15, 1.58),
        (8.58, 2.035, 9.22, 2.035),
    ):
        c.join(s, b, t, d, 0.84)
    c.box(7.414, 0.64, 7.71, 2.88, (168, 166, 159), 110, 121)
    # Fine ridges on the narrow strip ahead of the short pane resolve
    # in the auction view. Their exact pitch is below the oblique view.
    for i in range(37):
        z = 0.722 + 0.045 * i
        c.line([(7.428, z), (7.688, z)], (137, 138, 132), 1.28, 90, 131)
    c.join(7.698, 0.64, 7.698, 2.9, 1.02)
    c.join(0.89, 0.754, 2.95, 0.813, 0.86)
    c.join(0.89, 0.351, 6.93, 0.351, 0.74)
    c.join(0.61, -0.136, 6.76, -0.136, 1.06)
    c.join(2.395, -0.497, 6.79, -0.497, 0.77)
    # A shallow access door sits inside the larger two-piece plate. The
    # ship-space projection is shared across the actual moving port leaf.
    c.box(4.785, 0.024, 5.939, 1.927, (195, 191, 178), 135, 114)
    path = [
        (4.774, 0.038),
        (4.774, 1.91),
        (4.801, 1.938),
        (5.916, 1.938),
        (5.948, 1.906),
        (5.948, 0.038),
        (4.774, 0.038),
    ]
    c.line(path, (146, 139, 123), 3.3, 85, 126)
    c.line(path, (116, 109, 98), 1.4, 61, 128)
    for s in (4.78, 5.94):
        c.join(s, 0.190, s, 0.305, 0.73)
    c.box(8.04, 0.728, 8.74, 0.94, STONE, 126)
    c.join(8.04, 0.702, 8.04, 0.94, 0.80)
    c.join(8.74, 0.702, 8.74, 0.94, 0.80)
    c.join(8.04, 0.94, 8.74, 0.94, 0.8)
    # Photograph 2 clearly resolves a red circle, white delta and the two
    # lines to the door. The upper red stripe continues to the waist.
    for h, end in ((0.443, 7.071), (0.681, 9.186)):
        c.line([(1.315, h), (end, h)], RED, 6.2, None, 97)
    c.badge(1.088, 0.562, 0.1635)
    c.decal("U.S.S. RIO GRANDE", (2.332, 0.564), 1.907, 0.100)
    c.box(9.351, -0.437, 9.798, 2.89, SLATE, 107, 134)
    c.join(9.307, -0.61, 9.307, 2.73)
    c.join(9.823, -0.72, 9.823, 2.73)
    # Under the wing the returns and equipment are modelled separately.
    # Continue the few long seams that reach across the exposed lower portion.
    mid = (
        9.85,
        10.31,
        10.82,
        11.27,
        12.11,
        12.75,
        13.52,
        14.58,
        15.23,
        16.4,
        16.91,
        17.55,
        18.20,
        19.17,
    )
    for i, (s, t) in enumerate(pairwise(mid)):
        c.box(s, -1.26, t, 0.62, (COLD, ASH, STONE, ASH)[i % 4], 121, 113)
        c.join(s, -1.17, s, 2.8, 0.90)
        if s < 17.5:
            c.join(s, 0.56, t, 0.56, 0.83)
        c.join(s, -0.14, t, -0.14, 0.82)
        if i in (2, 3, 4, 8, 11, 12):
            c.join(s, 1.89, t, 1.89, 0.86)
    # Polygonal access panels immediately either side of the collar.
    # The returns and fasteners cast their own shadows.
    c.box(9.852, 0.584, 10.394, 2.327, WARM, 125, 109)
    c.seam([(9.93, 0.587), (9.93, 1.996), (10.361, 1.821), (10.361, 0.587)], 0.81)
    c.join(9.93, 0.633, 10.361, 0.633, 0.81)
    c.join(9.93, 1.754, 10.361, 1.586, 0.77)
    c.box(11.102, 0.617, 11.946, 2.382, IVORY, 130, 112)
    c.seam(
        [
            (11.128, 0.63),
            (11.128, 1.816),
            (11.763, 2.129),
            (11.763, 0.63),
            (11.128, 0.63),
        ],
        0.90,
    )
    for z in (1.036, 1.552, 1.786):
        c.join(11.128, z, 11.763, z, 0.79)
    c.join(11.128, 2.27, 11.946, 2.27, 0.83)
    c.join(11.5, 0.279, 17.5, 0.279, 0.75)
    c.box(18.52, -1.06, 23.35, 0.485, (178, 175, 164), 123, 119)
    c.join(18.52, 0.485, 23.14, 0.485, 0.92)
    c.box(19.88, 1.927, 20.62, 2.59, STONE, 124)
    c.join(17.55, 1.914, 22.312, 1.914, 0.97)
    # End at the sloped seam of the last upper field on the shoulder return.
    c.join(17.55, 2.259, 21.26, 2.259, 0.88)
    c.join(18.20, 0.776, 22.69, 0.776, 0.85)
    c.join(17.55, 0.598, 23.16, 0.598, 1.04)
    c.join(21.196, 0.776, 20.951, 1.904, 0.75)
    c.join(20.436, 0.786, 20.148, 1.914, 0.80)
    for x in (18.203, 18.72, 19.143, 19.849, 20.35, 20.985, 21.30, 21.97, 22.312):
        if x <= 21.30:
            c.join(x, 1.914, x - 0.125, 2.986, 0.88)
        c.join(x, -0.99, x, 0.598, 0.77)
        c.join(x, 0.592, x, 0.780, 0.78)
    c.join(21.84, 0.787, 21.568, 1.914, 0.9)
    c.join(22.433, 0.790, 22.00, 1.914, 0.95)
    c.line([(22.738, 0.598), (22.590, 1.182), (22.312, 1.914)], SLATE, 1.31, 98)


def dorsal(c: Chart) -> None:
    """Terminate each joint at the measured foot, a true fitting or a panel edge."""
    c.box(4.405, -3.16, 23.18, 3.16, IVORY)

    # There are physical joints on the sloped flank and three raised breaks
    # across the top. Keep paint on either side of those fittings separate.
    def foot(s: float) -> float:
        if s < DECK[0][0]:
            return 1.534 + ((s - 4.46) / 0.46) * (1.532 - 1.534)
        if s > DECK[-1][0]:
            return 1.892 - 0.170 * (s - 21.35)
        return deck(s)[2] + 0.020

    turns = [4.46, *(pt[0] for pt in DECK), 22.18]

    def run(a: float, b: float) -> list[float]:
        return [a, *(s for s in turns if a < s < b), b]

    for h in (-1, 1):
        # The shoulder strip shares the wall's stations all the way down
        # the turn. This prevents separate lengths on the two UV islands.
        for a, b, shade in (
            (4.46, 4.596, ASH),
            (4.596, 5.24, IVORY),
            (5.24, 6.183, NEW),
            (6.183, 6.55, WARM),
            (6.55, 7.071, WARM),
            (7.071, 7.412, IVORY),
            (7.412, 7.72, (168, 166, 159)),
            (7.72, 8.228, IVORY),
            (8.228, 8.583, WARM),
            (8.583, 8.98, WARM),
            (8.98, 9.286, IVORY),
            (9.286, 9.85, SLATE),
            (9.85, 10.31, ASH),
            (10.31, 10.82, WARM),
            (10.82, 11.27, IVORY),
            (11.27, 12.11, NEW),
            (12.11, 12.75, ASH),
            (12.75, 13.52, IVORY),
            (13.52, 14.58, WARM),
            (14.58, 15.23, NEW),
            (15.23, 16.4, IVORY),
            (16.4, 16.91, ASH),
            (16.91, 17.55, IVORY),
            (17.55, 18.20, WARM),
        ):
            arc = [(s, h * foot(s)) for s in run(a, b)]
            c.poly([*arc, (b, h * 3.16), (a, h * 3.16)], shade, 128, 115)
            if a > 4.46:
                c.join(a, h * foot(a), a, h * 3.16, 0.91)
        # The lower ends of the crest ribs meet this one continuous break.
        c.seam([(s, h * foot(s)) for s in turns], 0.91)
        c.join(18.2, h * foot(18.2), 18.2, h * 3.16, 0.97)
        for s in (18.72, 19.143, 19.849, 20.35, 20.985, 21.30):
            start = s - 0.08
            c.join(start, h * 3.145, s - 0.11, h * foot(s - 0.11), 0.82)

        for a, b, shade in (
            (5.478, 6.218, NEW),
            (6.218, 6.808, ASH),
            (7.288, 8.703, WARM),
            (8.703, 8.944, STONE),
            (9.198, 9.833, ASH),
            (11.60, 12.325, WARM),
            (13.849, 14.215, ASH),
            (15.350, 15.867, NEW),
            (16.634, 17.601, STONE),
            (17.601, 18.471, IVORY),
        ):
            # Space left for the raised cheek joints separating these fields.
            edges = run(a, b)
            c.poly(
                [(s, h * (deck(s)[1] + 0.025)) for s in edges]
                + [(s, h * (foot(s) - 0.012)) for s in reversed(edges)],
                shade,
                128,
                112,
            )

        # The forward service tray occupies x=+/-1.057. The two shorter
        # returns land at the tray instead of leaving floating score marks.
        c.join(4.90, 0, 4.90, h * foot(4.90), 0.82)
        c.join(4.90, h * 1.057, 5.648, h * 1.057, 0.81)
        c.join(5.47, h * 1.057, 5.47, h * deck(5.47)[1], 0.74)
        c.join(6.831, h * 1.057, 7.012, h * 1.057, 0.81)
        c.join(7.012, h * 1.257, 7.012, h * deck(7.012)[1], 0.75)
        c.join(7.942, h * 1.257, 7.942, h * deck(7.942)[1], 0.75)
        c.join(18.463, h * 1.02, 18.463, h * deck(18.463)[1], 0.77)
        c.join(20.873, h * 1.326, 21.79, h * 1.337, 0.83)
        c.join(21.79, h * 1.337, 21.79, h * foot(21.79), 0.87)
        c.join(22.18, 0, 22.18, h * foot(22.18), 0.89)
    c.join(4.46, 0, 5.413, 0, 0.81)
    c.join(6.831, 0, 7.942, 0, 0.78)
    c.join(21.341, 0, 22.18, 0, 0.73)


def underside(c: Chart) -> None:
    c.box(-0.4, -3.61, 23.55, 3.61, (176, 175, 168), 121, 123)
    # The underside drawing corroborates the existing fore plate, its centre
    # mark and the double red tail. Keep the unseen cargo belly restrained.
    for side in (-1, 1):
        c.poly(
            [
                (s, x * side)
                for s, x in (
                    (3.39, 0),
                    (3.39, 1.52),
                    (3.72, 1.807),
                    (6.64, 1.83),
                    (6.81, 1.59),
                    (6.81, 0),
                )
            ],
            (181, 178, 165),
            129,
            119,
        )
        c.line(
            [
                (3.39, 0),
                (3.39, side * 1.52),
                (3.72, side * 1.807),
                (6.64, side * 1.83),
                (6.81, side * 1.59),
                (6.81, 0),
            ],
            STEEL,
            1.66,
            78,
        )
        c.join(0.825, side * 0.755, 3.43, side * 1.42, 0.92)
        c.join(1.943, side * 1.087, 1.943, side * 2.597, 0.87)
        c.join(2.953, side * 1.31, 2.953, side * 2.616, 0.88)
        for s in (4.59, 5.177, 6.192, 6.58):
            c.join(s, side * 1.805, s, side * 2.672, 0.79)
        c.join(3.766, side * 1.438, 6.5, side * 1.437, 0.78)
        c.join(4.03, side * 1.45, 4.03, side * 1.80, 0.93)
        c.join(5.835, side * 1.45, 5.835, side * 1.80, 0.93)
        c.line([(2.68, side * 0.091), (3.365, side * 0.091)], RED, 4.0, None, 94)
        c.join(7.37, side * 1.46, 9.165, side * 1.53, 0.85)
        c.join(10.04, side * 1.47, 19.315, side * 1.82, 0.90)
        c.join(19.314, side * 1.82, 22.6, side * 1.986, 0.88)
        for s in (
            7.4,
            7.95,
            8.634,
            9.303,
            9.79,
            10.038,
            10.818,
            12.12,
            13.532,
            16.923,
            19.312,
            21.341,
            22.492,
        ):
            c.join(s, 0, s, side * 3.43, 0.83)
        for s in (10.804, 13.548, 16.909, 19.318):
            c.join(s - 0.072, side * 1.52, s - 0.072, side * 2.64, 0.81)
    c.badge(2.353, 0, 0.245)


def maps() -> dict[str, Image.Image]:
    out = {
        "color": Image.new("RGB", (sheet.WIDTH, sheet.HEIGHT)),
        "normal": Image.new("RGB", (sheet.WIDTH, sheet.HEIGHT)),
        "roughness": Image.new("L", (sheet.WIDTH, sheet.HEIGHT)),
    }
    makers: dict[str, Callable[[Chart], None]] = {
        "bow": apron,
        "roof": dorsal,
        "port": flanks,
        "starboard": flanks,
        "keel": underside,
    }
    for idx, (name, draw) in enumerate(makers.items()):
        c = Chart(name)
        draw(c)
        x, _, _, v = RECT[name]
        for dst, image in zip(out.values(), c.maps(72452 + idx), strict=True):
            dst.paste(image, (x, sheet.HEIGHT - v))
    return out


def main(target: Path) -> None:
    target.mkdir()
    files = {}
    for key, img in maps().items():
        path = target / f"{key}.png"
        img.save(path, compress_level=6)
        files[key] = digest(path)
    spec = {
        "width": sheet.WIDTH,
        "height": sheet.HEIGHT,
        "files": files,
        "generator_sha256": digest(Path(__file__)),
        "layout_sha256": digest(Path(sheet.__file__)),
        "stencil_sha256": digest(HERE / "danube_livery.py"),
        "deck_sha256": digest(HERE / "danube_roofline.py"),
        "charts": sheet.CHARTS,
        "color_space": "sRGB pigment, linear roughness, OpenGL +Y normals",
    }
    (target / "Maps.json").write_text(json.dumps(spec, indent=2) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
