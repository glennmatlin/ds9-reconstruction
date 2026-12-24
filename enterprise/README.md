# Enterprise-D measurements and original ship concepts

[Download the project ZIP](https://github.com/glennmatlin/star-trek-reconstruction/archive/refs/heads/development/portable-studio.zip), extract it and open **enterprise/Study.html** in Chrome. For just the viewer, [download Study.html](https://github.com/glennmatlin/star-trek-reconstruction/raw/refs/heads/development/portable-studio/enterprise/Study.html) and open it locally. It includes the measurements, deck index and three interactive designs. You can use it offline straight from the folder.

## Explore the Enterprise-D

I measured 75 landmarks across nine drawings. The editable [Blender guides](Enterprise-D-guides.blend) contain nine separate two-dimensional sheets. An Enterprise-D hull has yet to be built in this project.

1. **Measure a feature.** In *Measurements*, select the dorsal plan and choose the two nacelle aft ends. The distance is a projection in that view. Switch to the bow and check the nacelle axes separately. Selecting points in the menus works even where markers overlap.
2. **Inspect a pick in Blender.** Open the guides in top orthographic view. Expand a collection in the Outliner and select a numbered sphere. Use Frame Selected to inspect it. The custom properties preserve the feature and the original pixel coordinates. Each frame is the parent of its markers. Moving a sheet preserves their relative positions.
3. **Look up a room.** In *Deck index*, try “shuttle” or “36”. My notes cover all 42 decks. The hull sections share numbers 8-16. The season four writers' guide puts the gym on 11 in its set list and 12 in the deck table. I keep that assignment open. These notes don't describe a walkable interior.

Use the [measurement tools](measure/README.md) to check the nine projections, test a different scale assumption or put bounds on the error from picking two endpoints. The [reference guide](../SOURCES.md) lists public links and separate reuse terms.

## Scale and conflicting dimensions

The first five views come from the 1996 blueprint portfolio, sheets 1-3. The bow and stern on sheet 3 use a different scale from the profile below them. I also measured an independent profile, a design patent (D307923, figure 2), a photographed construction sheet and the class illustration on page 151 of the station technical manual. I keep them separate because skew, different designs and different endpoints can change the result.

| View | Measured span | Working interpretation |
|---|---|---|
| Starboard | 183 / 849 | At an assumed 642.51 m length, the height is 138.49 m. |
| Dorsal | 619 / 850 | The same assumption gives a beam of 467.90 m. |
| Ventral | 621 / 854 | The second reading gives 467.21 m. |
| Bow and stern | 184 / 613 | With a separate 463.73 m beam assumption, the height is 139.19 m. |

I use the ratios for comparisons. The published class table lists 195.26 m in height, while the illustration on that page implies about 139 m at the assumed length. Stretching the profile to meet the printed number would distort the ship. I would test the gap under the saucer, the pylon knees and the deflector against neutral photos of the same filming miniature before settling the height.

[views.json](data/views.json) stores each basis size, a left/top/right/bottom pixel box and named picks measured from the upper left. Subtract endpoints to get the span. The patent elevation runs vertically, so the study rotates it clockwise for display. The original pixel values remain in the file. The grid uses tenths of the horizontal reference. Distances between landmarks can differ from the overall limits. [decks.json](data/decks.json) stores the deck number and my short notes for the two hull sections.

## Compare three original designs

I tried three silhouettes for a student project. These are alternatives to each other. None is an Enterprise-D model or an approved design.

![Shield, Arrowhead and Crescent in top, side and three-quarter views](Concepts.png)

Open [Concepts.blend](Concepts.blend) for the complete sheet. Each row has three linked instances of one mesh. In *Ship concepts* you can drag to orbit, zoom with the wheel or buttons, and change designs without resetting the viewing angle. The GLBs each contain one ship, with no external textures.

| Editable export | Triangles | Design question |
|---|---:|---|
| [Shield](Shield.glb) | 3,332 | How much space should the neck leave beneath a broad bow? |
| [Arrowhead](Arrowhead.glb) | 3,720 | Can a swept hull meet the drive section without a neck? |
| [Crescent](Crescent.glb) | 4,572 | How does the split bow read against a high engine crossbar? |

These are early blockouts. Each has one inward-facing shell, hidden paired faces and no UV map. The browser shades both sides. Check the normals before culling back faces, baking textures or building detail. The Blender scene uses positive X forward, positive Y to port and positive Z up. The GLBs use positive Y up. The concepts have no assigned physical scale.

## Continue the Enterprise study

> Work on the Enterprise-D study in this checkout. Read this guide and the project license, then use the [tracing](../.claude/skills/trace-object/SKILL.md) and [Blender production](../.claude/skills/blender-production/SKILL.md) guides. Start with a read-only check of the saved measurements. Show the agreement and conflicts between the five portfolio views, reserving the stern as a check. Tell me which landmarks still need photographic evidence and which filming miniature each proposed change targets. Keep the three independent designs separate. Preserve all originals. Ask me which route to pursue before building or changing a hull. Keep outside references private. Stay out of the station, runabout, film and interior work.

I would compare the six-foot, four-foot and small filming miniatures separately. Panel relief and window patterns can differ between them. A restored exhibit or a third-party reconstruction can help interpret a fitting, but it cannot settle a conflict between the primary views.

## Rebuild and verify

From the repository root, use Node and Blender 5.2 in background mode. The Blender scripts require fresh output folders and leave the published scenes untouched. The optional `--render` flag after the output path renders the concept sheet or six gray inspection views. The inspector assumes one ship facing positive X. On the comparison scene its bounds cover the whole grid.

```sh
shasum -a 256 -c SHA256SUMS
node --test tests/*.test.mjs enterprise/measure/*.test.mjs
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P enterprise/src/guides.py -- .scratch/guides
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P enterprise/src/concepts.py -- .scratch/concepts
blender -b --factory-startup --disable-autoexec enterprise/Concepts.blend --python-exit-code 1 -P enterprise/src/inspect_model.py -- .scratch/report
node enterprise/build.mjs --models .scratch/concepts --out .scratch/Study.html
```

The Node builder recreates the standalone viewer from the checked-in GLBs, data and viewer source. The Blender builders regenerate the scenes separately. Inspection reports can contain local object and image names. Keep them in the ignored scratch directory.

The [student project license](../LICENSE.md) covers my original contributions. This unofficial, noncommercial study includes no reference photographs, scans, footage, music or third-party models. The underlying designs and names remain with their rights holders.
