"""Rebuild the pylon teeth, shoulder returns, and receiver finish on a station copy."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))

import station_rack as rack  # noqa: E402
import station_receiver as receiver  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Unused .blend destination")
    parser.add_argument("--crest", type=float, default=rack.CREST)
    parser.add_argument("--valley", type=float, default=rack.VALLEY)
    parser.add_argument("--pigment", type=float, default=176.0)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    if not bpy.data.filepath:
        raise ValueError("Open Station.blend before running the builder")
    result = {}
    path = args.output.resolve() if args.output is not None else None
    if path is not None:
        if path.suffix != ".blend" or path.exists() or not path.parent.is_dir():
            raise ValueError("Specify an unused .blend file in an existing directory")
        result["geometry"] = rack.rebuild(args.crest, args.valley)
        result["texture"] = receiver.rebuild(args.pigment, path.parent)
        bpy.context.view_layer.update()
    result["rack_check"] = rack.check(args.crest, args.valley)
    result["receiver_check"] = receiver.check(args.pigment)
    if path is not None:
        bpy.ops.wm.save_as_mainfile(
            filepath=str(path), relative_remap=False, compress=True, copy=True
        )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
