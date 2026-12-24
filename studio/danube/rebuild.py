"""Rebuild the runabout's pressure hull, outer castings, nacelles and finishes."""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))

import danube_body_belly as belly  # noqa: E402
import danube_body_bow as bow  # noqa: E402
import danube_body_cove as cove  # noqa: E402
import danube_body_fairing as fairing  # noqa: E402
import danube_body_flank as flank  # noqa: E402
import danube_body_glass as glass  # noqa: E402
import danube_body_paint as paint  # noqa: E402
import danube_body_roof as fittings  # noqa: E402
import danube_body_stern as stern  # noqa: E402
import danube_body_stern_arch as arch  # noqa: E402
import danube_body_uv as sheet  # noqa: E402
import danube_detail as details  # noqa: E402
import danube_detail_grid as grid  # noqa: E402
import danube_engine_parts as engines  # noqa: E402
import danube_engine_shell as shell  # noqa: E402
import danube_fit as fit  # noqa: E402
import danube_livery as livery  # noqa: E402
import danube_loft as loft  # noqa: E402
import danube_panel_relief as relief  # noqa: E402
import danube_roof as roof  # noqa: E402

SHIP = "Danube passenger runabout"


def regenerate(root: bpy.types.Object, component: str = "all") -> set[str]:
    """Generate new meshes from local sections, preserving retained ship objects."""
    names = set()
    if component in {"all", "details"}:
        names.update(details.install(root))
    if component in {"all", "nacelles"}:
        names.update(engines.install(root))
    if component in {"all", "hull"}:
        fit.floor(root)
        names.update((fit.FLOOR, fit.DECK, fit.GUIDE, fit.SILL))
        names.update(loft.build_skin(root))
        roof_info = roof.install(root)
        names.update(roof_info["mounts"])
        skin = paint.plan(root)
        glass.reshape(root)
        fairing.fair(skin)
        for zone in (fittings, stern, flank, bow, belly, cove):
            names.update(zone.install(root))
        arch.install(root, skin)
        paint.apply(root, bpy.data.materials[sheet.PAINT], skin)
    bpy.context.view_layer.update()
    return names


def install_maps(material_name: str, folder: Path, width: int, height: int) -> None:
    """Update the existing shader's packed maps using a generated manifest."""
    material = bpy.data.materials[material_name]
    manifest = json.loads((folder / "Maps.json").read_text())
    if (manifest["width"], manifest["height"]) != (width, height):
        raise ValueError("Unexpected paint chart size")
    textures = {
        node.image.name.rsplit(" / ", 1)[-1]: node
        for node in material.node_tree.nodes
        if node.type == "TEX_IMAGE"
    }
    for role in ("color", "normal", "roughness"):
        data = (folder / f"{role}.png").read_bytes()
        if hashlib.sha256(data).hexdigest() != manifest["files"][role]:
            raise ValueError(f"Invalid paint map {role}")
        node = textures[role]
        old = node.image
        new = bpy.data.images.load(str(folder / f"{role}.png"), check_existing=False)
        if tuple(new.size) != (width, height):
            raise ValueError(f"Wrong image size on {role}")
        new.colorspace_settings.name = old.colorspace_settings.name
        new.filepath_raw = f"//{material_name.split(' / ')[0]}-maps/{role}.png"
        new.pack(data=data, data_len=len(data))
        name = old.name
        node.image = new
        if not old.users:
            bpy.data.images.remove(old)
        new.name = name


def regenerate_stencil() -> None:
    name = "Danube 72452 / stencil"
    old = bpy.data.images[name]
    image = bpy.data.images.new(name, *livery.SIZE, alpha=False, is_data=True)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(livery.stencil_pixels().ravel())
    image.update()
    image.pack()
    old.user_remap(image)
    bpy.data.images.remove(old)
    image.name = name


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument(
        "--component", choices=("all", "hull", "nacelles", "details"), default="all"
    )
    parser.add_argument("--body-maps", type=Path)
    parser.add_argument("--nacelle-maps", type=Path)
    parser.add_argument("--wing-maps", type=Path)
    parser.add_argument("--service-maps", type=Path)
    parser.add_argument("--stencil", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    output = args.output.resolve()
    if output.exists() or output.suffix != ".blend":
        raise ValueError("Choose a new .blend output path")
    root = bpy.data.objects[SHIP]
    names = regenerate(root, args.component)
    if args.body_maps:
        install_maps(sheet.PAINT, args.body_maps, sheet.WIDTH, sheet.HEIGHT)
    if args.nacelle_maps:
        install_maps(shell.ENAMEL, args.nacelle_maps, shell.WIDTH, shell.TALL)
    if args.wing_maps:
        install_maps(grid.MATERIAL, args.wing_maps, *grid.SIZE)
    if args.service_maps:
        install_maps("Danube 06 / Paint and relief", args.service_maps, relief.SIZE, relief.SIZE)
    if args.stencil:
        regenerate_stencil()
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True, relative_remap=False)
    print(f"Rebuilt {len(names)} mesh objects in {output.name}")


if __name__ == "__main__":
    main()
