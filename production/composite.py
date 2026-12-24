"""Array-based crossfades and straight-alpha overlays in a shared color space."""

from __future__ import annotations

import numpy as np


def _level(value: float) -> None:
    if not 0 <= value <= 1:
        raise ValueError("Opacity or crossfade level must lie in [0, 1]")


def _rgb(image: np.ndarray) -> None:
    if image.ndim != 3 or image.shape[2] != 3 or not image.size:
        raise ValueError("Expected a nonempty three-channel image")


def crossfade(
    first: np.ndarray,
    second: np.ndarray,
    level: float,
) -> np.ndarray:
    """Interpolate equally sized RGB images without integer accumulation."""
    _level(level)
    _rgb(first)
    if first.shape != second.shape:
        raise ValueError("Inputs must have matching dimensions")
    return first.astype(np.float32) * (1 - level) + second.astype(np.float32) * level


def over(background: np.ndarray, top: np.ndarray, level: float = 1.0) -> np.ndarray:
    """Combine straight RGBA uint8 over an RGB image measured on the same 0-255 scale."""
    _level(level)
    _rgb(background)
    if top.shape != (*background.shape[:2], 4) or top.dtype != np.uint8:
        raise ValueError("Expected an equally sized straight RGBA uint8 image")
    alpha = top[:, :, 3:4].astype(np.float32) * (level / 255.0)
    return background.astype(np.float32) * (1 - alpha) + top[:, :, :3] * alpha


def uint8(image: np.ndarray) -> np.ndarray:
    """Round and clamp once, at the end of compositing."""
    return np.rint(np.clip(image, 0, 255)).astype(np.uint8)
