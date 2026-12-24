"""Generate the station's original surface maps into a fresh directory."""

from __future__ import annotations

import argparse
import hashlib
from pathlib import Path

from PIL import Image

import exterior113_apron_map as apron
import exterior113_bridge_pattern as bridge
import exterior113_habitat_map as shoulder
import exterior113_pylon_weave as weave
import exterior115_crossover_field as crossover
import exterior116_link_field as link
import exterior116_plate_fields as plates
import exterior117_panes_field as panes

HERE = Path(__file__).resolve().parent
EXPECTED = {
    apron.TARGET.name: "e58edb1921eceff2465ec5dd3f46d4d63a817ccb094bfa25d41723f7ed69db9c",
    bridge.MAP: bridge.SHA256,
    shoulder.TARGET.name: shoulder.TARGET_SHA,
    weave.IMAGE: weave.SHA256,
    crossover.FILE: crossover.SHA,
    link.MAP: link.SHA,
    **{path.name: digest for path, digest in plates.DIGESTS.items()},
    panes.MAP: panes.SHA,
}


def generate(folder: Path) -> dict[str, str]:
    """Create the nine maps. Existing output files are never overwritten."""
    folder.mkdir(parents=True, exist_ok=True)
    if any((folder / name).exists() for name in EXPECTED):
        raise FileExistsError("Choose a folder without existing generated maps")
    with (folder / apron.TARGET.name).open("xb") as stream:
        Image.fromarray(apron.data()).save(stream, format="PNG", compress_level=9)
    bridge.bake(folder, False)
    with (folder / shoulder.TARGET.name).open("xb") as stream:
        stream.write(shoulder.generate())
    with (folder / weave.IMAGE).open("xb") as stream:
        stream.write(weave.encode())
    crossover.build(folder, False)
    link.build(folder / link.MAP)
    for source in plates.SIZES:
        with (folder / source.name).open("xb") as stream:
            stream.write(plates.encode(source))
    panes.build(HERE / panes.SOURCE, folder / panes.MAP)
    return {name: hashlib.sha256((folder / name).read_bytes()).hexdigest() for name in EXPECTED}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument(
        "--check", action="store_true", help="require the distributed baseline bytes"
    )
    args = parser.parse_args()
    checksums = generate(args.output)
    for name, digest in checksums.items():
        print(f"{digest}  {name}")
    if args.check and checksums != EXPECTED:
        changed = [name for name in EXPECTED if checksums[name] != EXPECTED[name]]
        parser.error(f"Baseline checksums differed: {', '.join(changed)}")


if __name__ == "__main__":
    main()
