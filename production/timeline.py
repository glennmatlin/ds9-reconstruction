"""Frame origins, exposure curves and exact timing of adjacent segments."""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from math import isfinite

Knots = tuple[tuple[int, float], ...]


def curve(frame: float, knots: Knots) -> float:
    """Linearly sample an exposure curve, holding the endpoints."""
    if (
        not knots
        or not isfinite(frame)
        or any(not isfinite(value) for _, value in knots)
        or any(a[0] >= b[0] for a, b in zip(knots, knots[1:], strict=False))
    ):
        raise ValueError("Exposure curve requires finite values and increasing frame knots")
    if frame <= knots[0][0]:
        return knots[0][1]
    for (start, first), (end, last) in zip(knots[:-1], knots[1:], strict=True):
        if frame <= end:
            return first + (last - first) * (frame - start) / (end - start)
    return knots[-1][1]


def ease(t: float) -> float:
    """Evaluate smoothstep, clamped to the unit interval."""
    u = min(max(t, 0.0), 1.0)
    return u * u * (3.0 - 2.0 * u)


def segment_micros(offset: int, length: int, fps: Fraction) -> int:
    """Round absolute boundaries so adjacent segments cannot accumulate drift."""
    if offset < 0 or length < 0 or fps <= 0:
        raise ValueError("Expected nonnegative frame numbers and positive frame rate")

    def endpoint(frame: int) -> int:
        numerator = frame * fps.denominator * 1_000_000
        denominator = fps.numerator
        return (numerator + denominator // 2) // denominator

    return endpoint(offset + length) - endpoint(offset)


@dataclass(frozen=True)
class Span:
    """Inclusive frame interval with configurable source-to-render offset."""

    label: str
    first: int
    last: int
    frame_offset: int = 0

    def __post_init__(self) -> None:
        if self.first > self.last or not self.label or any(c in self.label for c in "/\\"):
            raise ValueError("Invalid interval or frame name")

    @property
    def frames(self) -> range:
        return range(self.first, self.last + 1)

    def filename(self, source: int) -> str:
        if source not in self.frames:
            raise ValueError("Frame outside timing window")
        return f"{self.label}-{source + self.frame_offset:04d}.png"

    def intervals(self, start_ns: int, writes: list[tuple[int, int]]) -> list[dict]:
        """Pair render-write callbacks with expected frames and reject gaps."""
        if [number for number, _ in writes] != [i + self.frame_offset for i in self.frames]:
            raise ValueError("Unexpected frame sequence")
        samples = []
        for source, (number, end) in zip(self.frames, writes, strict=True):
            if end <= start_ns:
                raise ValueError("Non-monotone exposure clock")
            samples.append(
                {
                    "source": source,
                    "render_frame": number,
                    "file": self.filename(source),
                    "first_in_span": source == self.first,
                    "seconds": (end - start_ns) / 1e9,
                }
            )
            start_ns = end
        return samples
