"""Five hull paint charts. Coordinates use metres along the existing pressure shell."""

from __future__ import annotations

from danube_sections import HALF_LENGTH, Point

WIDTH, HEIGHT = 4096, 3072
HATCH = "Port cabin hatch"
PREFIX = "Danube 09 / "
PAINT = PREFIX + "Hull enamel"
UV = "Hull panels"
# Horizontal coordinate and vertical coordinate in the painting, followed
# by u and v pixels per metre. Signed steps preserve the tangent frame.
CHARTS = {
    "port": (96, 201, 169, 152),
    "starboard": (4000, 865, -169, 152),
    "bow": (3540, 1375, -204, 215),
    "roof": (46 - 4.46 * 153, 1863, 153, 150),
    "keel": (115, 2720, 164, -95),
}


def pixel(chart: str, a: float, b: float) -> tuple[float, float]:
    origin_u, origin_v, du, dv = CHARTS[chart]
    return origin_u + a * du, origin_v + b * dv


def uv(chart: str, p: Point, *, turn: float = 0) -> tuple[float, float]:
    x, y, z = p
    # Continue the side paint onto the two narrow returns of each outer
    # hatch casting. Unfold at the outer corner, keeping the same height.
    if turn and (chart != "port" or abs(turn) > 0.03):
        raise ValueError(f"Unexpected hatch edge width {turn}")
    s = HALF_LENGTH - y + turn
    if chart in ("port", "starboard"):
        u, v = pixel(chart, s, z)
    elif chart == "bow":
        u, v = pixel(chart, x, s)
    else:
        u, v = pixel(chart, s, x)
    if not (0 < u < WIDTH and 0 < v < HEIGHT):
        raise ValueError(f"Off-sheet {chart} at {p}")
    return u / WIDTH, v / HEIGHT


def chart_at(u: float, v: float) -> str:
    y = v * HEIGHT
    if y < 664:
        return "port"
    if y < 1335:
        return "starboard"
    if y < 2360:
        return "bow" if u * WIDTH >= 2965 else "roof"
    return "keel"
