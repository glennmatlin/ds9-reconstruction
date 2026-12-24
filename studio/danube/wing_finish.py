"""Make one relightable finish for both wings from measured section coordinates.

The photograph notes constrain panel families, not individual scratches or depths.
Keep the original 72452 silhouette and change only its stroke weight. No photograph
is sampled into an image map. All three maps share one metre-scaled grid.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

import danube_detail_grid as grid
import numpy as np
from danube_livery import stencil_pixels
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter

WIDTH, HEIGHT = grid.SIZE
CREAM = (175, 171, 159)
STONE = (168, 165, 155)
PEARL = (182, 178, 166)
FOG = (165, 165, 162)
HEM = (180, 175, 160)
SILVER = (156, 157, 157)
TAN = (176, 161, 144)
Color = tuple[int, int, int]


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def letters(width: int, height: int) -> np.ndarray:
    field = np.rint(stencil_pixels()[::-1, :, 0] * 255).astype(np.uint8)
    if Image.fromarray(field).getbbox() != (128, 64, 1920, 192):
        raise ValueError("Expected the original narrow registry mask")
    bold = maximum_filter(field, size=(5, 9))
    word = Image.fromarray(bold[64:192, 128:1920]).resize((width, height), Image.Resampling.LANCZOS)
    return np.asarray(word, dtype=np.float32) / 255


class Paint:
    """Distance to the raised return drives colour, roughness and engraved relief."""

    def __init__(self) -> None:
        self.rgb = np.full((HEIGHT, WIDTH, 3), CREAM, dtype=np.float32)
        self.depth = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
        self.rough = np.full((HEIGHT, WIDTH), 0.464, dtype=np.float32)
        self.count = 0

    def lid(
        self,
        span: tuple[float, float],
        run: tuple[float, float],
        tint: Color,
        groove: float = 0.46,
        rise: float = 0.0011,
        rounding: float = 0.022,
    ) -> None:
        xa, ya = grid.pixel(run[0], span[0])
        xb, yb = grid.pixel(run[1], span[1])
        if not 5 < xa < xb < WIDTH - 5 or not 5 < ya < yb < HEIGHT - 5:
            raise ValueError("Panel outside the atlas")
        box = np.s_[int(ya) - 5 : int(yb) + 6, int(xa) - 5 : int(xb) + 6]
        y, x = np.mgrid[box]
        r = min(rounding * grid.DENSITY, (xb - xa) * 0.4, (yb - ya) * 0.4)
        dx = np.maximum(xa - x - 0.5, x + 0.5 - xb) + r
        dy = np.maximum(ya - y - 0.5, y + 0.5 - yb) + r
        d = r - np.minimum(np.maximum(dx, dy), 0) - np.hypot(np.maximum(dx, 0), np.maximum(dy, 0))
        mask = np.clip(d + 0.5, 0, 1)
        seam = groove * np.exp(-((d / 1.045) ** 2))
        bevel = groove * np.exp(-(((d - 1.68) / 0.846) ** 2))
        self.rgb[box] += mask[..., None] * (np.asarray(tint) - self.rgb[box])
        self.rgb[box] += (9 * bevel - 62 * seam)[..., None]
        self.rough[box] += (
            mask * (0.378 + 0.112 * (self.count % 7) / 6 - self.rough[box]) + seam * 0.082
        )
        self.depth[box] += rise * mask + 0.0016 * bevel - 0.0056 * seam
        self.count += 1

    def fore(self) -> None:
        # Stagger the three courses under the thin reveal. The sources resolve
        # the offsets and interrupted lines better than their exact spacing.
        self.lid((3.100, 3.705), (0.728, 2.530), STONE, 0.45)
        self.lid((3.156, 3.662), (0.782, 1.226), CREAM, 0.30)
        self.lid((3.145, 3.665), (1.282, 1.886), HEM, 0.27)
        self.lid((3.746, 4.875), (0.964, 2.520), CREAM, 0.48)
        for span, divisions, colors in (
            ((3.776, 4.025), (0.985, 1.428, 1.877, 2.493), (PEARL, CREAM, STONE)),
            ((4.032, 4.458), (0.985, 1.226, 1.810, 2.493), (CREAM, STONE, CREAM)),
            ((4.465, 4.845), (0.985, 1.523, 2.074, 2.493), (STONE, PEARL, HEM)),
        ):
            for a, b, color in zip(divisions[:-1], divisions[1:], colors, strict=True):
                self.lid(span, (a + 0.009, b - 0.009), color, 0.30, 0.0006, 0.009)
        self.lid((4.067, 4.393), (1.792, 2.413), STONE, 0.6)
        self.lid((4.496, 4.748), (2.178, 2.477), FOG, 0.38)
        self.lid((4.515, 4.644), (2.226, 2.443), HEM, 0.24)
        self.lid((4.661, 4.728), (2.271, 2.434), TAN, 0.24)

    def main(self) -> None:
        self.lid((2.441, 2.873), (0.935, 2.469), STONE, 0.66)
        self.lid((2.443, 2.882), (2.588, 4.290), FOG, 0.64)
        self.lid((2.461, 2.866), (4.354, 5.705), CREAM, 0.31)
        self.lid((2.487, 2.849), (5.768, 7.151), FOG, 0.47)
        self.lid((2.909, 4.907), (2.557, 4.349), STONE, 0.80)
        self.lid((4.840, 4.914), (4.414, 5.960), PEARL, 0.32)
        self.lid((4.917, 5.298), (1.041, 2.439), SILVER, 0.64)
        self.lid((4.944, 5.301), (2.452, 4.894), HEM, 0.46)
        self.lid((4.916, 5.305), (4.896, 5.961), SILVER, 0.59)

    def foot(self) -> None:
        self.lid((5.337, 5.765), (1.059, 2.609), CREAM, 0.44)
        for x0, x1, ends, palette in (
            (5.362, 5.514, (1.081, 1.852, 2.585), (CREAM, HEM)),
            (5.528, 5.706, (1.083, 1.534, 2.192, 2.585), (HEM, STONE, PEARL)),
            (5.713, 5.749, (1.085, 2.069, 2.585), (STONE, CREAM)),
        ):
            for a, b, color in zip(ends[:-1], ends[1:], palette, strict=True):
                self.lid((x0, x1), (a + 0.007, b - 0.007), color, 0.29, 0.0008, 0.012)
        self.lid((5.753, 5.881), (1.295, 2.319), HEM, 0.41, rounding=0.091)
        self.lid((5.347, 5.848), (2.682, 4.193), FOG, 0.33, rounding=0.128)
        self.lid((5.355, 5.512), (4.224, 6.007), CREAM, 0.37)
        self.lid((5.520, 5.721), (4.231, 6.752), PEARL, 0.32, 0.0006)
        for a, b in ((4.255, 4.855), (4.875, 5.397), (5.416, 6.007), (6.022, 6.720)):
            self.lid((5.672, 5.716), (a, b), CREAM, 0.30, 0.0006, 0.012)
        self.lid((5.728, 5.764), (4.308, 8.406), HEM, 0.47)
        self.lid((5.762, 5.845), (4.282, 8.310), STONE, 0.48)
        # Low pale reveal under the stencilled strip, with interrupted joints.
        for a, b, tint in (
            (4.358, 5.386, CREAM),
            (5.405, 6.797, STONE),
            (6.816, 8.305, PEARL),
        ):
            self.lid((5.738, 5.758), (a, b), tint, 0.28)
        for a, b in ((4.365, 5.525), (5.565, 6.791), (6.832, 7.974)):
            self.lid((5.849, 5.893), (a - 0.015, b + 0.015), FOG, 0.51, 0.0007)

    def print_registry(self) -> dict:
        # Copy an entire lower strip with bleed before printing. Only the
        # letters differ. Both seam boundaries keep identical normal samples.
        start = round(grid.pixel(0, grid.SPLIT)[1]) - 12
        self.rgb[start + grid.OFFSET :] = self.rgb[start : -grid.OFFSET]
        self.depth[start + grid.OFFSET :] = self.depth[start : -grid.OFFSET]
        self.rough[start + grid.OFFSET :] = self.rough[start : -grid.OFFSET]
        a, b, top, bottom = grid.REGISTRY
        u0, v0 = (round(t) for t in grid.pixel(a, grid.span_at_z(top)))
        u1, v1 = (round(t) for t in grid.pixel(b, grid.span_at_z(bottom)))
        mask = letters(u1 - u0, v1 - v0)
        for offset, word in ((0, mask), (grid.OFFSET, mask[:, ::-1])):
            box = np.s_[v0 + offset : v1 + offset, u0:u1]
            self.rgb[box] += word[..., None] * (np.array((33, 32, 34)) - self.rgb[box])
            self.rough[box] += word * (0.541 - self.rough[box])
        return {
            "rect": [u0, v0, u1, v1],
            "alternate_y": grid.OFFSET,
            "ink_samples": int((mask > 0.5).sum()),
        }

    def write(self, out: Path) -> None:
        self.fore()
        self.main()
        self.foot()
        rng = np.random.default_rng(72452)
        speckle = rng.standard_normal((HEIGHT, WIDTH), dtype=np.float32)
        haze = gaussian_filter(speckle, 6.5) * 19
        self.rgb += (0.68 * speckle + 1.68 * haze)[..., None]
        self.rough += 0.007 * speckle + 0.015 * haze
        registration = self.print_registry()
        # Differentiate a continuous rolled surface in metres. V points inboard.
        dv, du = np.gradient(gaussian_filter(self.depth, 0.59), 1 / grid.DENSITY)
        n = np.stack((-du, dv, np.ones_like(du)), axis=-1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        if n[:, :, 2].min() < 0.65 or self.rough.max() > 1 or self.rough.min() < 0:
            raise ValueError("Invalid tangents or varnish range")
        out.mkdir()
        files = {}
        for role, data in (
            ("color", self.rgb),
            ("roughness", 255 * self.rough),
            ("normal", 127.5 * (n + 1)),
        ):
            path = out / (role + ".png")
            pixels = np.rint(data).clip(0, 255).astype(np.uint8)
            Image.fromarray(pixels).save(path, compress_level=7)
            if not np.array_equal(np.asarray(Image.open(path)), pixels):
                raise ValueError("Lossy map write")
            files[role] = sha(path)
        spec = {
            "files": files,
            "width": WIDTH,
            "height": HEIGHT,
            "px_per_m": grid.DENSITY,
            "tangent": "OpenGL +Y, V points inboard. No photographic lighting.",
            "normal_z_min": float(n[:, :, 2].min()),
            "roughness_std": float(np.std(self.rough)),
            "registration": registration,
            "panel_masks": self.count,
            "generator_sha256": sha(Path(__file__)),
            "layout_sha256": sha(Path(grid.__file__)),
        }
        (out / "Maps.json").write_text(json.dumps(spec, indent=2) + "\n")


if __name__ == "__main__":
    Paint().write(Path(sys.argv[1]))
