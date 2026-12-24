"""Render selected frames from a loaded Cycles scene into a fresh directory."""

from __future__ import annotations

import argparse
import json
import logging
import sys
from pathlib import Path

import bpy


def select_device(backend: str) -> None:
    """Enable a caller-selected Cycles accelerator and reject silent CPU fallback."""
    if backend == "CPU":
        return
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = backend
    prefs.refresh_devices()
    devices = [device for device in prefs.devices if device.type == backend]
    if not devices:
        raise RuntimeError(f"No {backend} device is available")
    for device in prefs.devices:
        device.use = device.type == backend
    logging.info("Using %s", [device.name for device in devices])


def destinations(output: Path, frames: list[int], first: int, last: int) -> list[tuple[int, Path]]:
    """Plan a complete non-overwriting render request."""
    if not frames or len(frames) != len(set(frames)):
        raise ValueError("Supply distinct frame numbers")
    if any(not first <= frame <= last for frame in frames):
        raise ValueError("All frames must be inside the scene's frame range")
    if output.exists() or output.is_symlink():
        raise ValueError("Choose a fresh output directory")
    return [(frame, output / f"frame-{frame:04d}.png") for frame in frames]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--frames", nargs="+", type=int)
    parser.add_argument("--samples", type=int)
    parser.add_argument("--size", nargs=2, type=int, metavar=("WIDTH", "HEIGHT"))
    parser.add_argument("--backend", choices=("CPU", "METAL", "CUDA", "OPTIX", "HIP", "ONEAPI"))
    parser.add_argument("--sharp", action="store_true", help="Disable motion blur")
    parser.add_argument(
        "--dry-run", action="store_true", help="Report frame plan without rendering"
    )
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    scene = bpy.context.scene
    render = scene.render
    if scene.render.engine != "CYCLES":
        parser.error("Open a Cycles scene")
    if args.samples is not None and args.samples < 1 or args.size and min(args.size) < 1:
        parser.error("Set positive sample counts and dimensions")
    frames = args.frames or list(range(scene.frame_start, scene.frame_end + 1))
    plan = destinations(args.output, frames, scene.frame_start, scene.frame_end)
    if args.dry_run:
        print(json.dumps({"frames": [f for f, _ in plan], "count": len(plan)}))
        return
    if args.backend is not None:
        select_device(args.backend)
        scene.cycles.device = "CPU" if args.backend == "CPU" else "GPU"
    if args.samples is not None:
        scene.cycles.samples = args.samples
    if args.size is not None:
        render.resolution_x, render.resolution_y = args.size
        render.resolution_percentage = 100
    if args.sharp:
        render.use_motion_blur = False
    render.image_settings.file_format = "PNG"
    render.use_file_extension = True
    render.use_overwrite = False
    args.output.mkdir()
    for frame, destination in plan:
        scene.frame_set(frame)
        render.filepath = str(destination.resolve())
        if destination.exists() or destination.is_symlink():
            raise RuntimeError(f"Refusing to overwrite {destination}")
        if "FINISHED" not in bpy.ops.render.render(write_still=True):
            raise RuntimeError(f"Could not render to {destination}")
        if not destination.is_file():
            raise RuntimeError(f"Missing render {destination}")


if __name__ == "__main__":
    main()
