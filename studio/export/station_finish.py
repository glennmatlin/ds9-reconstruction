"""Export checked pressure-blade tooth offsets and the receiver field to the explorer."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "models"))

import receiver_field as field  # noqa: E402
import station_rack as rack  # noqa: E402
import station_receiver as receiver  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--crest", type=float, default=rack.CREST)
    parser.add_argument("--valley", type=float, default=rack.VALLEY)
    parser.add_argument("--pigment", type=float, default=176.0)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    source = Path(bpy.data.filepath)
    if not bpy.app.background or not source.is_file() or bpy.data.is_dirty:
        raise ValueError("Reopen a saved station in a fresh background session")
    if not (0 < args.crest < 1 and -1 < args.valley < 0 and math.isfinite(args.pigment)):
        raise ValueError("Invalid rack relief or receiver pigment")
    checks = {
        "blade": rack.check(args.crest, args.valley),
        "seal": receiver.check(args.pigment),
    }
    # Encode only the proven numerical field. Leave image metadata in the source.
    png = field.png(field.rgb_rows(args.pigment))
    with source.open("rb") as handle:
        digest = hashlib.file_digest(handle, "sha256").hexdigest()
    output = {
        "format": "station-finish-1",
        "source_sha256": digest,
        "crest": args.crest,
        "valley": args.valley,
        "receiver": base64.b64encode(png).decode("ascii"),
    }
    with args.output.open("x", encoding="utf-8") as handle:
        json.dump(output, handle, allow_nan=False)
    print(json.dumps({"source_sha256": digest, **checks}))


if __name__ == "__main__":
    main()
