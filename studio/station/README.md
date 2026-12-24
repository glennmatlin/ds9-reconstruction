# Station surface fields and castings

These are editable construction sources for Station 118. They use model-coordinate dimensions, original authored masks and repeated profiles. The distributed `Station.blend` remains the carrier for the larger station assemblies and the placement of these parts.

## Rebuild the packed maps

From the repository root, set up a Python 3.12 environment with the pinned image libraries.

```sh
cd studio/station
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python -B src/rebuild_maps.py tmp/maps --check
```

The last command builds nine PNGs in a fresh directory and checks their SHA-256 values against the distributed baseline. The numeric arrays hold physical shader data and the Blender images use the Non-Color colorspace. The program refuses to replace existing output files.

| Map | Source | Channels and purpose |
|---|---|---|
| Pylon apron | `exterior113_apron_map.py` | Red coating, green roughness, blue relief, alpha coverage |
| Dorsal crossover | `exterior113_bridge_pattern.py` | Red plate pigment, green scores, blue coverage |
| Habitat shoulder | `exterior113_habitat_map.py` | Red pigment, green relief |
| Service grilles | `exterior113_pylon_weave.py` | Red wire pigment, green wire profile, blue roughness |
| Ventral crossover | `exterior115_crossover_field.py` | Red alloy gain, green shallow relief |
| Inboard crossover | `exterior116_link_field.py` | Red pigment, green relief, blue enamel |
| Pylon covers and foot (two maps) | `exterior116_plate_fields.py` | RGB pigment multipliers |
| Habitat pane returns | `exterior117_panes_field.py` | Grayscale positive height reduction |

The three stock input PNGs are original procedural maps kept at their distributed checksums to preserve the inherited parts of the fields. `stock_crossover.py` and `stock_shoulder.py` rebuild the first two byte-identically. The third, `exterior-habitat-plates.png`, is authored by the browser's `habitat-plate-map.js` and `exterior-plate-map.js` and can be regenerated with `stock_habitat.mjs`. The decoded RGB pixels match exactly even if a Node/zlib version emits different compressed bytes. Preserve the pinned stock PNG when reproducing the Station 118 field.

```sh
.venv/bin/python -B src/stock_crossover.py tmp/crossover-stock.png
.venv/bin/python -B src/stock_shoulder.py tmp/shoulder-stock.png
node src/stock_habitat.mjs --exterior tmp/habitat-stock.png
```

## Verify and edit the station copy

Use Blender 5.2 or a compatible version from inside this directory. The following verifies the packed maps and regenerated casting geometry against the published scene with scripts disabled.

```sh
blender --factory-startup --disable-autoexec -b ../../Station.blend \
  --python-exit-code 1 -P src/rebuild_scene.py -- --maps tmp/maps --component all
```

`station_shapes.py` assembles six independent component families from their source profiles. The baseline check covers each unique mesh, face connectivity, material names and face material slots. The service grille's woven UV layer is also rebuilt and compared. The script compares local mesh coordinates, so existing object transforms carry each installed instance.

| Component selector | Mesh datablocks | Editable shape source |
|---|---:|---|
| `service-grilles` | 1 shared by three pylons | `exterior113_pylon_parts.py` |
| `ventral-stacks` | 1 | `exterior115_stack_profile.py` |
| `grille-hoods` | 3 shared pressings | `exterior115_hood_profile.py` |
| `jaw-guides` | 18 | `exterior115_guide_profile.py` |
| `ventral-crossings` | 21 | `exterior115_crossover_profile.py` |
| `fairing-covers` | 12 | `exterior114_lid_profile.py` |

For a small paint or casting adjustment, edit the corresponding Python source in your working checkout. Use a fresh generated-map directory without `--check` and write a new scene. For example, the paired `21.64` crest heights in the grille's section can be raised by `0.30` m, and the periodic wire count in `sample()` can be changed from six to eight in the weave generator. This is a disposable development example.

```sh
.venv/bin/python -B src/rebuild_maps.py tmp/maps-edit
blender --factory-startup --disable-autoexec -b ../../Station.blend \
  --python-exit-code 1 -P src/rebuild_scene.py -- --maps tmp/maps-edit \
  --component service-grilles --output tmp/Station-edit.blend
blender --factory-startup --disable-autoexec -b tmp/Station-edit.blend \
  --python-exit-code 1 -P src/rebuild_scene.py -- --maps tmp/maps-edit --component service-grilles
```

The tool repacks same-sized edited maps and replaces their image datablocks while retaining shader references. It writes casting vertices into the named mesh with matching connectivity and material assignments. The resulting file retains the existing placement, other UV layers and scene materials. Changes that add or remove faces, alter material slots or require different UV parameterizations need an extended builder. Inspect the changed part for clearances, material response and contact before promoting any design change.

Additional profile files describe earlier seam, taper, rack, shoulder, crown and return adjustments. They can be evaluated independently in their metric coordinate systems. Applying those shape changes to a full earlier station mesh still needs the relevant carrier geometry.

## Checks

```sh
.venv/bin/python -B -m pytest -p no:cacheprovider tests
node --test tests/stock_habitat.test.mjs
ruff check src tests
ruff format --check src tests
pyright src tests
```

The Station 118 baseline rebuilt all nine generated PNGs byte for byte. Blender 5.2.2 matched 56 mesh datablocks with 29,947 vertices and 54,066 faces, including exact float32 coordinates and material assignments. The disposable grille and weave edit survived saving and reopening. In a scene-wide comparison, the other 1,019 mesh datablocks and 22 packed images retained their content, and all 1,168 scene object identities, mesh assignments, transforms and material assignments matched. No rendered appearance, attachment or clearance approval follows from that developer check.
