"""Place and audit a calibrated camera, or bake an evaluated camera path."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass
from math import hypot, isfinite

from bpy.types import Object, Scene
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Quaternion, Vector

Point = tuple[float, float, float]
Pose = tuple[Vector, Quaternion, float]


@dataclass(frozen=True)
class Calibration:
    """Camera basis stored as its local X, Y and Z axes in world coordinates."""

    size: tuple[int, int]
    eye: Point
    axes: tuple[Point, Point, Point]
    lens_mm: float
    sensor_width_mm: float
    shift: tuple[float, float] = (0.0, 0.0)


def place(scene: Scene, camera: Object, calibration: Calibration) -> None:
    """Set the camera and film gate from a perspective calibration."""
    if camera.type != "CAMERA":
        raise ValueError("Supply a camera object")
    if min(*calibration.size, calibration.lens_mm, calibration.sensor_width_mm) <= 0:
        raise ValueError("Camera dimensions and lens must be positive")
    matrix = Matrix(calibration.axes).transposed().to_4x4()
    matrix.translation = Vector(calibration.eye)
    camera.matrix_world = matrix
    camera.data.type = "PERSP"
    camera.data.sensor_fit = "HORIZONTAL"
    camera.data.sensor_width = calibration.sensor_width_mm
    camera.data.lens = calibration.lens_mm
    camera.data.shift_x, camera.data.shift_y = calibration.shift
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = calibration.size
    scene.render.resolution_percentage = 100
    scene.render.pixel_aspect_x = scene.render.pixel_aspect_y = 1
    scene.view_layers[0].update()


def projection_errors(
    scene: Scene,
    checks: Iterable[tuple[Point, float, float]],
) -> list[float]:
    """Return reprojection errors in pixels with a top-left image origin."""
    camera = scene.camera
    if camera is None:
        raise ValueError("Scene has no active camera")
    render = scene.render
    width = int(render.resolution_x * render.resolution_percentage / 100)
    height = int(render.resolution_y * render.resolution_percentage / 100)
    errors = []
    for point, x, y in checks:
        px, py, depth = world_to_camera_view(scene, camera, Vector(point))
        error = hypot(px * width - x, (1.0 - py) * height - y)
        if depth <= 0 or not isfinite(error):
            raise ValueError("Check point is behind the camera or invalid")
        errors.append(error)
    return errors


def bake_path(camera: Object, frames: Iterable[int], pose: Callable[[int], Pose]) -> None:
    """Keyframe position, compatible quaternion and lens on caller-supplied frames."""
    if camera.type != "CAMERA":
        raise ValueError("Supply a camera object")
    selected = tuple(frames)
    if not selected or any(a >= b for a, b in zip(selected, selected[1:], strict=False)):
        raise ValueError("Supply an increasing sequence of frame numbers")
    camera.rotation_mode = "QUATERNION"
    previous = None
    for frame in selected:
        position, rotation, millimeters = pose(frame)
        rotation = rotation.copy()
        if previous is not None:
            rotation.make_compatible(previous)
        camera.location = position
        camera.rotation_quaternion = rotation
        camera.data.lens = millimeters
        camera.keyframe_insert("location", frame=frame)
        camera.keyframe_insert("rotation_quaternion", frame=frame)
        camera.data.keyframe_insert("lens", frame=frame)
        previous = rotation
