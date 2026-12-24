"""Regenerate all surface fields from portable inputs and pin their output."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from rebuild_maps import EXPECTED, generate  # noqa: E402
from stock_crossover import png_bytes as crossover_stock  # noqa: E402
from stock_shoulder import png_bytes as shoulder_stock  # noqa: E402


def test_stock_crossover_rebuild() -> None:
    assert (
        crossover_stock()
        == (Path(__file__).resolve().parents[1] / "src/s1-crossover-plates.png").read_bytes()
    )


def test_stock_shoulder_rebuild() -> None:
    assert (
        shoulder_stock()
        == (Path(__file__).resolve().parents[1] / "src/exterior-habitat-shoulder.png").read_bytes()
    )


def test_original_maps_rebuild(tmp_path: Path) -> None:
    assert generate(tmp_path) == EXPECTED
    with pytest.raises(FileExistsError):
        generate(tmp_path)
