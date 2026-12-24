"""Paint two mirrored nacelle jackets from the unrolled section guide.

Generate pigment, normal and roughness maps from the unrolled surface chart.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

import danube_engine_shell as shell
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

WIDTH, HEIGHT = shell.WIDTH, shell.TALL


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def grain(rng: np.random.Generator, spacing: int) -> np.ndarray:
    coarse = rng.normal(0.0, 1.0, (HEIGHT // spacing, WIDTH // spacing)).astype("f")
    return np.asarray(Image.fromarray(coarse).resize((WIDTH, HEIGHT), Image.Resampling.BICUBIC))


def maps() -> dict[str, np.ndarray]:
    rng = np.random.default_rng(8017)
    x = (np.arange(WIDTH, dtype="f") + 0.5)[None, :]
    v = (np.arange(HEIGHT, dtype="f")[::-1] + 0.5 - HEIGHT / 2)[:, None]
    grainy = 0.92 * grain(rng, 53) + 0.54 * grain(rng, 12) + 0.48 * grain(rng, 3)
    coat = np.array([189, 184, 169], np.float32)
    # Adjacent panels vary a little in value and gloss. Avoid borrowing
    # the warm cast of the lighting or the shadow from the wing plate.
    tones = np.array(
        [
            [-1, 0, 2],
            [1, 1, 0],
            [0, 0, 0],
            [-4, -3, -1],
            [0, 1, 1],
            [-3, -3, -2],
            [-1, 0, 1],
            [-5, -4, -1],
            [1, 1, 0],
        ],
        np.float32,
    )
    seams = np.array([shell.u_at(s) * WIDTH for s in shell.LANDS])
    fields = np.searchsorted(seams, x)
    value = tones[fields]
    albedo = coat + value + grainy[:, :, None]
    rough = 111 + grainy * 3 + np.take([2, 0, -2, 3, 1, -2, 2], fields)
    depth = np.zeros_like(grainy)
    # Put the panel joint across the corners as one continuous groove.
    for i, u in enumerate(seams):
        width = 1.5 if i == 5 else 1.1
        d = np.abs(x - u)
        mid = np.exp(-0.5 * (d / width) ** 2)
        rim = np.exp(-0.5 * ((d - 2.15 * width) / 0.75) ** 2)
        under = np.exp(-0.5 * (d / 3.6) ** 2)
        albedo += (-43 * mid + 5 * rim - 7 * under)[:, :, None]
        rough += 14 * mid - 5 * rim
        depth += -0.47 * mid + 0.034 * rim
    # Paired lines travel off the end of the saddle onto the rounded cap.
    # Keep a constant physical separation as the shoulders taper. The
    # centre segment on the crown narrows with the last six sections.
    path = np.interp(
        x,
        np.asarray(shell.chart()[0]) * WIDTH,
        [0.375 * (shell.HALF - shell.RADIUS) / (row.w - row.r) for row in shell.STATIONS],
    )
    joint = np.exp(-0.5 * ((np.abs(v) - path * shell.DENSITY) / 1.28) ** 2)
    tail = np.clip((x - WIDTH * shell.u_at(10.13)) / 3, 0, 1) * joint
    depth -= 0.40 * tail
    albedo -= 51 * tail[:, :, None]
    rough += 10 * tail
    # Finish rolls over the lip. A weak dark edge on the cut itself keeps
    # the gold belt free of baked-in shadows in glancing light.
    for s in [-0.712, 0.419]:
        q = np.exp(-0.5 * ((x - WIDTH * shell.u_at(s)) / 1.4) ** 2)
        albedo -= 17 * q[:, :, None]
        rough += 6 * q
    depth += 0.012 * gaussian_filter(grainy, 1.2)
    # Close the underside seam before differentiating the height field.
    h = shell.chart()[1][0] * HEIGHT
    fade = np.clip(((HEIGHT / 2 - h) - abs(v)) / 12.0, 0.0, 1.0)
    for field in [depth, rough, albedo]:
        f = fade[:, :, None] if field.ndim == 3 else fade
        field[:] = field * f + (1 - f) * field.mean(axis=0, keepdims=True)
    dy, dx = np.gradient(depth)
    n = np.stack([-dx, dy, np.ones_like(depth)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return {"color": albedo, "normal": 127.5 * (n + 1), "roughness": rough}


def main(out: Path) -> None:
    out.mkdir()
    channels = {}
    for role, field in maps().items():
        if not np.isfinite(field).all() or field.min() < 0 or field.max() > 255.001:
            raise ValueError(f"Invalid channel {role}")
        path = out / f"{role}.png"
        Image.fromarray(np.rint(field).astype("u1")).save(path, compress_level=7)
        channels[role] = digest(path)
    data = {
        "width": WIDTH,
        "height": HEIGHT,
        "files": channels,
        "px_per_m": shell.DENSITY,
        "generator_sha256": digest(Path(__file__)),
        "layout_sha256": digest(Path(shell.__file__)),
        "seams_m_aft": list(shell.LANDS),
        "color_space": "sRGB pigment, linear roughness, OpenGL +Y normals",
    }
    (out / "Maps.json").write_text(json.dumps(data, indent=2) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
