# Editable runabout builders

These scripts rebuild the pressure hull and glazing from section tables, the flight deck and entry threshold, roof and transom castings, service bays, brace fittings, nacelles and navigation lights in the shipped Danube scene. All coordinates are in metres in ship space, with positive Y forward, positive X to starboard and Z up.

Use Blender 5.2.2 or a compatible version. Start at the repository root with a fresh output directory. The baseline is `Danube.blend`, which supplies the shared materials, studio and retained hardware, including the operating cabin hatch and its fittings, retained corridor and hatch carrier, cabin furniture and impulse unit internals.

## Rebuild an editable copy

```sh
mkdir -p .scratch
blender --factory-startup --disable-autoexec -b Danube.blend \
  --python-exit-code 1 --python studio/danube/rebuild.py -- \
  --output .scratch/Danube-Rebuilt.blend
```

Select `--component hull`, `--component nacelles` or `--component details` to rebuild just one group. The output must be a new file. The builders retain object names and parent transforms, replacing geometry and UV assignments where the procedural construction covers them.

| Edit | Source |
| --- | --- |
| Pressure hull stations, windows | [danube_sections.py](danube_sections.py), [danube_loft.py](danube_loft.py) |
| Curved glazing and coaming | [danube_body_glass.py](danube_body_glass.py), [danube_body_fairing.py](danube_body_fairing.py) |
| Roof sections and fittings | [danube_roofline.py](danube_roofline.py), [danube_body_roof.py](danube_body_roof.py) |
| Stern, side and bow details | `danube_body_stern*.py`, `danube_body_flank.py`, `danube_body_bow.py` |
| Nacelle casing, windows and underside | [danube_engine_shell.py](danube_engine_shell.py), [danube_engine_optics.py](danube_engine_optics.py), [danube_engine_underside.py](danube_engine_underside.py) |
| Service bays, wing details and brace fittings | [danube_panel_relief.py](danube_panel_relief.py), [danube_detail_forms.py](danube_detail_forms.py), [danube_detail_brace.py](danube_detail_brace.py) |

The swept wing supports and landing plates have a separate [section replay](rebuild_wings.py) with attachment and clearance checks. Its section table is [danube_folds.py](danube_folds.py). The dedicated entry point also permits a small chord change.

## Generate the paint maps

The four atlases are procedural pigment, tangent-space normal and roughness images. Their original vector stencils and ship-space charts are included. Run the texture generators with Python 3.12 and NumPy 2.5.5, Pillow 12.3.0 and SciPy 1.18.1 for the tested byte-for-byte match.

```sh
uv venv --python 3.12 .scratch/maps-env
uv pip install --python .scratch/maps-env/bin/python numpy==2.5.5 Pillow==12.3.0 scipy==1.18.1
.scratch/maps-env/bin/python -B studio/danube/body_finish.py .scratch/body-maps
.scratch/maps-env/bin/python -B studio/danube/nacelle_finish.py .scratch/nacelle-maps
.scratch/maps-env/bin/python -B studio/danube/wing_finish.py .scratch/wing-maps
.scratch/maps-env/bin/python -B studio/danube/service_finish.py .scratch/service-maps
blender --factory-startup --disable-autoexec -b Danube.blend \
  --python-exit-code 1 --python studio/danube/rebuild.py -- \
  --output .scratch/Danube-Remapped.blend --body-maps .scratch/body-maps \
  --nacelle-maps .scratch/nacelle-maps --wing-maps .scratch/wing-maps --service-maps .scratch/service-maps --stencil
```

Each generator makes a new directory and records output hashes in its own manifest. The `--stencil` option also regenerates the shared vector registry mask in Blender. The rebuild verifies those hashes and packs the maps into the existing editable shader nodes. Chart and section edits can affect both meshes and paint, so inspect the updated surfaces together.

## Check a baseline replay

```sh
blender --factory-startup --disable-autoexec -b Danube.blend \
  --python-exit-code 1 --python studio/danube/verify.py -- \
  --candidate .scratch/Danube-Remapped.blend
```

The verifier reopens the generated file, then checks all 211 mesh objects, their hierarchy and transforms, vertex positions within 1 micrometre, polygon and material assignments, edge shading, UV corners and the 13 packed image hashes. The strict replay check is for unmodified construction inputs. When editing a component, compare the intended geometric change and its mounts separately. Rebuild the browser representation from the revised editable scene using the repository's browser export workflow.
