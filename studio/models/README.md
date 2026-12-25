# Rebuilding selected parts in the full exterior scenes

These component builders work directly with the editable Station and Danube scenes at the repository root. They use the installed Blender Python environment and numerical source inputs in this directory and [the Danube builder](../danube/). The supplied scenes also provide the retained carrier meshes, material graphs, textures and component corner indices. The rebuilds preserve each object and its annotations. A contributor can change a dimension, save a separate full scene, inspect it and compare that scene against the original.

All commands below run from the repository root with Blender 5.2.2. A new output directory protects the downloaded masters.

```sh
mkdir -p studio/output
python3 -m unittest discover -s studio/models -p 'test_*.py'
```

## Station pylon racks and receiver

The [section table](station_sections.py) gives the radial shoulder position, inner and outer tangential edges and seating depth. [The rack builder](station_rack.py) forms the 60 teeth between the end returns of each half of the three pylons. It generates their pitch and width from the editable profile and projects every crest and valley onto the retained titanium pressure blade.

```sh
blender -b --factory-startup --disable-autoexec Station.blend \
  --python-exit-code 4 --python studio/models/rebuild_station.py -- \
  --output studio/output/Station-rebuilt.blend
```

The [receiver field](receiver_field.py) generates the entire 512 by 512 linear pigment and relief map. The builder packs the new image into the existing receiver material, so the three inserts remain independently editable along with their surrounding geometry.

For an example edit, raise the crests from 0.33 m to 0.38 m above the pressure blade and reduce pigment attenuation from 176 to 148 (on the 8-bit scale). The valley depth remains 0.39 m. The following command saves that edit separately.

```sh
blender -b --factory-startup --disable-autoexec Station.blend \
  --python-exit-code 4 --python studio/models/rebuild_station.py -- \
  --crest 0.38 --pigment 148 --output studio/output/Station-edited.blend
```

Open the saved edit and repeat the inspection with the same settings. The checker confirms each tooth's radial seat, 24 shoulder attachments, 156 outer edge seats, 216 slot clearance rays and 24 registered texture samples across the three inserts.

```sh
blender -b --factory-startup --disable-autoexec studio/output/Station-edited.blend \
  --python-exit-code 4 --python studio/models/rebuild_station.py -- \
  --crest 0.38 --pigment 148
```

Run the builder on this edit with the default parameters and a fresh output name to restore the original geometry and receiver pixels.

## Station lower core

The [section tables](lower_core_sections.py) hold the steps, stage, drum, neck, saucer, columns and window positions as radius and height in metres. [The solid builder](lower_core_solids.py) turns them into 15 new objects. [The rebuild command](rebuild_lower_core.py) moves the supplied columns, louvre panels and probe to their measured places, and hides the parts it replaces.

```sh
blender -b --factory-startup --disable-autoexec Station.blend \
  --python-exit-code 4 --python studio/models/rebuild_lower_core.py -- \
  --output studio/output/Station-lower-core.blend
```

Open the saved file with the same script and no output to repeat the checks. They cover closed parts, 27 joints between the main parts and columns, and the seating of 1284 small pieces. Start again from `Station.blend` after changing a table, because the command refuses a file that already has the new lower core. [The core study](../../Station-core-study.md#lower-core) gives the measurements and their errors.

## Station habitat ring

The [section tables](habitat_ring_sections.py) pair each supplied height or radius with its new value in metres. [The command](raise_habitat_ring.py) moves existing points only, so every object, material and part count stays the same. It raises the underside, lower sails and lifeboat wells, extends the arm ends that used to be hidden inside the ring, and carries the painted window lights with the wall.

```sh
blender -b --factory-startup --disable-autoexec Station.blend \
  --python-exit-code 4 --python studio/models/raise_habitat_ring.py -- \
  --output studio/output/Station-habitat-ring.blend
```

It also accepts a file that already has the new lower core. Open the saved file with the same script and no output to repeat the checks: the height of the underside, and that the core links, castings, saddles and wells still meet the hull. The command refuses a ring that is already raised. [The core study](../../Station-core-study.md#habitat-ring) gives the measurements and their errors.

## Danube swept wing supports

The [wing section table](../danube/danube_folds.py) defines lateral position, upper and underside height and fore and aft extent in ship metres. The rounded edges join the entire sweep from the wings' load-bearing roots through the elbow to the engine rails. [The wing builder](../danube/rebuild_wings.py) regenerates every vertex of both 640-vertex supports and the combined 140-vertex landing plates on the shipped full model.

An example edit lengthens the aft chord at span 3.184 m by 0.02 m. The script retains the edge and surface UV layers, materials, vertex groups and attachments. Both supports remain mirrored.

```sh
blender -b --factory-startup --disable-autoexec Danube.blend \
  --python-exit-code 4 --python studio/danube/rebuild_wings.py -- \
  --aft-offset 0.02 --output studio/output/Danube-edited.blend

blender -b --factory-startup --disable-autoexec studio/output/Danube-edited.blend \
  --python-exit-code 4 --python studio/danube/rebuild_wings.py -- \
  --aft-offset 0.02
```

Run without an offset and give a new output path to restore the default source geometry. The checks compare all generated coordinates, ensure closed surfaces and inspect each wing's direct contact with the hull, landing plate and engine. The glazing and boarding surfaces are checked for obstruction.

## Compare the rest of an edited scene

[The inspection script](compare_models.py) hashes every mesh's positions, corner indices, face sizes, material assignments, UV layers, explicit custom normals and vertex groups, plus all object transforms and packed images. Use it to verify the scope of edits in a saved copy. Allow position changes only on the mesh objects you intentionally edited.

```sh
blender -b --factory-startup --disable-autoexec Danube.blend \
  --python-exit-code 4 --python studio/models/compare_models.py -- \
  studio/output/Danube-edited.blend \
  --mesh 'Port swept nacelle fairing' --mesh 'Starboard swept nacelle fairing'
```

For a Station edit, allow each of the three `Docking pylon axis N / Pale alloy` and `Docking pylon axis N / Titanium` meshes and the packed image `exterior118_receiver.png` using `--image`. The default receiver has exactly the original RGB values, although its PNG compression differs.

## Scope of regeneration

The builders reuse the saved mesh topology to retain material assignments, weights and UV charts. They check correspondence before changing coordinates. A new section that alters topology or the blade profile's rack row locations requires updating that component's corner layout and UV chart as well.

Each rebuild depends on the complete shipped scene and its retained carrier surfaces. The checks establish numerical parity and physical assembly on that scene. Independent historical reconstruction evidence and judging a new design require separate work.
