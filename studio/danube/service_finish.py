"""Make three small relightable maps from a dimensioned relief profile.

The upper surfaces are height fields in their individual unfolded domains.
Differentiate the high surface in metres before filtering into tangent space.
No JPEG pixels, shadows, or ambient occlusion enter the maps.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

import danube_panel_relief as relief
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

SAMPLES = 4
IVORY = (196, 187, 167)
SLATE = (79, 89, 96)
BLUE = (45, 59, 72)
OXIDE = (96, 55, 40)
GRAPHITE = (41, 47, 57)
BRASS = (
    (126, 95, 66),
    (136, 104, 72),
    (140, 110, 74),
    (144, 116, 76),
    (147, 117, 77),
)


def ramp(a: np.ndarray, lo: float, hi: float) -> np.ndarray:
    f = np.clip((a - lo) / (hi - lo), 0, 1)
    return f * f * (3 - 2 * f)


def mix(a: tuple | np.ndarray, b: tuple, t: np.ndarray) -> np.ndarray:
    return np.asarray(a) + (np.asarray(b) - np.asarray(a)) * t[..., None]


def margin(u: np.ndarray, v: np.ndarray, w: float, h: float, r: float) -> np.ndarray:
    x = np.abs(u - w / 2) - w / 2 + r
    y = np.abs(v - h / 2) - h / 2 + r
    return r - np.hypot(np.maximum(x, 0), np.maximum(y, 0)) - np.minimum(np.maximum(x, y), 0)


def lid(i: int, u: np.ndarray, v: np.ndarray, w: float, h: float) -> tuple:
    # An ivory rolled rim and a narrow bedding seam around a shallow ochre inset.
    # The corner radius, depths and brushed finish are inferred.
    d = margin(u, v, w, h, 0.034)
    panel = ramp(d, 0.011, 0.023)
    cushion = ramp(d, 0.026, 0.041)
    join = np.exp(-(((d - 0.022) / 0.004) ** 2))
    seat = ramp(d, 0.003, 0.012)
    z = 0.0022 * seat - 0.0085 * panel - 0.001 * join + 0.004 * cushion
    color = mix(IVORY, BRASS[i], panel)
    color = mix(color, (90, 68, 50), 0.56 * join)
    rough = 0.39 + 0.097 * panel + 0.048 * join
    return color, rough, z


def trough(name: str, u: np.ndarray, v: np.ndarray, w: float, h: float) -> tuple:
    edge = margin(u, v, w, h, 0.024)
    bed = ramp(edge, 0.009, 0.025)
    x, y = u / w, v / h
    if name == "forward":
        # The colour break and dark pocket sit opposite the fourth cover.
        pocket = ramp(y, 0.619, 0.627) * (1 - ramp(y, 0.807, 0.819))
        metal = mix(SLATE, BLUE, ramp(y, 0.765, 0.885))
        metal = mix(metal, (40, 36, 41), pocket)
        line = np.exp(-(((x - 0.095) / 0.043) ** 2))
        z = -0.004 * bed - 0.005 * pocket * bed - 0.0015 * line
        paint = mix(metal, GRAPHITE, 0.72 * line)
        # A second, darker return appears under the lower edge of photo 2.
        paint = mix(paint, (24, 30, 39), 0.92 * ramp(y, 0.929, 0.937))
        rough = 0.51 + 0.094 * pocket
    else:
        band = ramp(x, 0.74, 0.77) * (1 - ramp(x, 0.88, 0.91))
        sleeve = ramp(y, 0.185, 0.201) * (1 - ramp(y, 0.565, 0.585))
        paint = mix(BLUE, OXIDE, sleeve * band)
        z = -0.004 * bed + 0.0038 * band * sleeve
        rough = 0.54 - 0.13 * band
    return mix(paint, GRAPHITE, 1 - bed), rough, z


def finish(size: tuple[int, int], rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    """Small finish variation. No claim that the photos resolve individual scratches."""

    def grain(scale: tuple[float, float]) -> np.ndarray:
        values = gaussian_filter(rng.normal(size=size), scale)
        return values / np.std(values)

    return grain((4, 23)), grain((1.1, 9))


def down(a: np.ndarray, patch: relief.Island) -> np.ndarray:
    return a.reshape(patch.height, SAMPLES, patch.width, SAMPLES, -1).mean(axis=(1, 3))


def normals(z: np.ndarray, w: float, h: float) -> np.ndarray:
    # Array rows increase outboard, the opposite of Blender's +V direction.
    dy, dx = np.gradient(z, h / z.shape[0], w / z.shape[1])
    n = np.stack((-dx, dy, np.ones_like(dx)), axis=2)
    return n / np.linalg.norm(n, axis=2, keepdims=True)


def fields(patch: relief.Island, rng: np.random.Generator) -> tuple:
    w, h = patch.metres
    y, x = np.mgrid[0 : patch.height * SAMPLES, 0 : patch.width * SAMPLES]
    u = (x + 0.5) * w / x.shape[1]
    v = (y + 0.5) * h / y.shape[0]
    if patch.name.startswith("cover"):
        rgb, r, z = lid(int(patch.name[-1]), u, v, w, h)
    else:
        rgb, r, z = trough(patch.name, u, v, w, h)
    mottling, brush = finish(z.shape, rng)
    color = down(rgb + (1.55 * mottling + 0.72 * brush)[..., None], patch)
    rough = down((r + 0.021 * mottling + 0.014 * brush) * 255, patch)
    # The finish is tens of microns. It perturbs highlights, never the outline.
    normal = down(normals(z + 0.000038 * brush, w, h), patch)
    unit = normal / np.linalg.norm(normal, axis=2, keepdims=True)
    return color, rough, (unit + 1) * 127.5


def write(out: Path) -> None:
    out.mkdir()
    n = relief.SIZE
    rng = np.random.default_rng(72452)
    image = np.zeros((n, n, 7), dtype=np.uint8)
    labels = np.zeros((n, n), dtype=np.uint8)
    islands = relief.build().islands
    for i, patch in enumerate(islands, 1):
        x, y = patch.left, patch.top
        region = np.s_[y : y + patch.height, x : x + patch.width]
        if labels[region].any():
            raise ValueError("Overlapping service islands")
        labels[region] = i
        image[region] = np.uint8(np.clip(np.rint(np.dstack(fields(patch, rng))), 0, 255))
    closest = distance_transform_edt(labels == 0, return_indices=True, return_distances=False)
    if not isinstance(closest, np.ndarray) or closest.shape != (2, n, n):
        raise ValueError("Incomplete UV padding")
    padded = image[closest[0], closest[1]]
    files = {}
    for name, data in zip(
        ("color", "roughness", "normal"),
        (padded[:, :, :3], padded[:, :, 3], padded[:, :, 4:]),
        strict=True,
    ):
        path = out / f"{name}.png"
        Image.fromarray(data).save(path)
        files[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    record = {
        "files": files,
        "generator_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "width": n,
        "height": n,
        "coverage": float((labels > 0).mean()),
        "samples": SAMPLES**2,
        "islands": [i._asdict() for i in islands],
        "rims": list(relief.RIMS),
        "tangent": "OpenGL +Y, top row at v=1",
        "micron_finish": 38,
    }
    (out / "Maps.json").write_text(json.dumps(record, indent=2) + "\n")


if __name__ == "__main__":
    write(Path(sys.argv[1]))
