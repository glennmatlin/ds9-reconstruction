"""Check frame identity and measure the pixel differences of registered pictures."""

from __future__ import annotations

import hashlib
import math
import re
import struct
import zlib
from pathlib import Path

import numpy as np


def digest(path: Path) -> str:
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def check_png(path: Path, sha256: str, alpha: bool, size: tuple[int, int]) -> None:
    """Check exact file bytes and PNG envelope, dimensions and channels before decoding."""
    if not path.is_file() or path.is_symlink():
        raise ValueError(f"Expected a regular PNG file: {path.name}")
    data = path.read_bytes()
    if not (
        re.fullmatch(r"[0-9a-f]{64}", sha256)
        and hashlib.sha256(data).hexdigest() == sha256
        and len(data) >= 45
        and data[:16] == b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR"
        and data[-12:] == b"\0\0\0\0IEND\xaeB`\x82"
    ):
        raise ValueError(f"Unexpected PNG or hash {path.name}")
    width, height, depth, color, compression, filter_mode, interlace = struct.unpack(
        ">IIBBBBB", data[16:29]
    )
    if not (
        (width, height, depth, color, compression, filter_mode)
        == (*size, 8, 6 if alpha else 2, 0, 0)
        and interlace in (0, 1)
        and zlib.crc32(data[12:29]) == struct.unpack(">I", data[29:33])[0]
    ):
        raise ValueError(f"Wrong size or channels in {path.name}")


def differences(first: np.ndarray, second: np.ndarray) -> dict[str, float | int | None]:
    """Compute per-channel error and percentage of pixels differing by over eight code values."""
    if (
        first.shape != second.shape
        or first.ndim != 3
        or first.shape[2] != 3
        or not first.size
        or first.dtype != np.uint8
        or second.dtype != np.uint8
    ):
        raise ValueError("Expected matching nonempty RGB uint8 images")
    delta = np.abs(first.astype(np.int16) - second.astype(np.int16))
    mean_square = float(np.square(delta.astype(np.float32)).mean())
    return {
        "mean_abs": round(float(delta.mean()), 5),
        "p99": int(np.percentile(delta, 99)),
        "max": int(delta.max()),
        "psnr_db": round(10 * math.log10(255**2 / mean_square), 3) if mean_square else None,
        "pixels_over_8_percent": round(float((delta.max(axis=2) > 8).mean() * 100), 5),
    }
