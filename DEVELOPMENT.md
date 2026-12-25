# Developing DS9 and TNG from a clean checkout

I keep the editable scenes, portable construction tools and tests together so a contributor can work on either project without my research archive. The offline viewers in the root and in `enterprise/` work immediately after extraction.

## First build

Use Node.js 22.12 or later, npm, Chrome with WebGL 2 and Blender 5.2.2. I use Python 3.12 for the separate image tools. The first dependency installation needs network access unless the packages are already cached. None of the model builds need a private login.

```sh
git clone --single-branch --branch development/portable-studio https://github.com/glennmatlin/star-trek-reconstruction.git
cd star-trek-reconstruction
shasum -a 256 -c SHA256SUMS
node --test tests/*.test.mjs enterprise/measure/*.test.mjs
node build.mjs
node enterprise/measure/measure.mjs validate
npm --prefix explorer ci --ignore-scripts --no-audit --no-fund
npm --prefix explorer run build
mkdir -p .scratch
```

I open `explorer/output/Explore.html` and `explorer/output/Runabout.html` for rebuilt work. The root HTML files are the ready-to-use distribution. To reproduce them, run `node explorer/build.mjs --out .` in a disposable clean checkout, then verify `SHA256SUMS` again. The development inspector has a different relative link to its Blender file. The root `node build.mjs` command regenerates the four study files in `models/` and leaves the Blender scenes alone.

| I want to work on | Starting point | What the builder needs |
| --- | --- | --- |
| Station 118 | [Pylons, receiver, lower core and habitat ring](studio/models/README.md), [casting profiles and surface fields](studio/station/README.md) | The editable station supplies carrier surfaces, topology and material graphs. Six casting families, nine finish maps, rack geometry, a receiver field and the lower core have local rebuilds. |
| Runabout 09 | [Body, glazing, nacelles and wing details](studio/danube/README.md), [structural wings](studio/models/README.md#danube-swept-wing-supports) | The editable ship supplies the hierarchy, shaders, cabin, hatch and retained parts. The main rebuild generates 163 mesh objects. The wing command handles both supports and their landing plates. |
| Browser | [Explorer source](explorer/README.md) | The compact station is a separate procedural model. The flight scene combines a Blender exterior with interactive cabin controls and a moving door. |
| Geometry studies | [Core](Station-core-study.md), [jaws](Docking-study.md), [wing sections](Runabout-study.md) | These independent studies leave the complete ship and station unchanged. |
| TNG | [Measurement tools](enterprise/measure/README.md) and [Blender builders](enterprise/README.md#rebuild-and-verify) | The nine sheets describe 75 points. The three original concept hulls are separate studies. I have yet to build an Enterprise-D hull. |
| Production utilities | [Camera, timeline, effects and verification](production/README.md) | The tests use synthetic examples. Private film inputs, recordings, comparisons and deployment settings stay separate. |

## Transfer a model edit to the browser

Here is a reversible test. Run from the checkout root after setup. Move the aft edge at the 3.184 m section by 20 mm, reopen the result to check the two mounts and landing plates, then export the evaluated exterior. Use a fresh folder for each experiment.

```sh
blender -b --factory-startup --disable-autoexec Danube.blend --python-exit-code 1 -P studio/danube/rebuild_wings.py -- --aft-offset 0.02 --output .scratch/Wing.blend
blender -b --factory-startup --disable-autoexec .scratch/Wing.blend --python-exit-code 1 -P studio/danube/rebuild_wings.py -- --aft-offset 0.02
blender -b --factory-startup --disable-autoexec .scratch/Wing.blend --python-exit-code 1 -P studio/export/danube_surface.py -- .scratch/Surface.json
node explorer/build.mjs --surface .scratch/Surface.json --out .scratch/wing
(cd explorer && node qa/surface.mjs ../.scratch/wing/Runabout.html ../.scratch/Surface.json)
```

The last command compares the displayed WebGL position buffers with the export after the first draw. The export includes the moving hatch separately. The procedural cabin and controls remain unchanged. The inspector's Blender link still points to the distributed master. Keep the edited scene beside your working files.

For station work I can pass the verified tooth offsets and machined receiver field directly to the compact model. This bridge covers those controls only. Other station changes require a corresponding edit in the [browser components](explorer/src) and a matched comparison.

```sh
blender -b --factory-startup --disable-autoexec Station.blend --python-exit-code 1 -P studio/models/rebuild_station.py -- --crest 0.38 --pigment 148 --output .scratch/Rack.blend
blender -b --factory-startup --disable-autoexec .scratch/Rack.blend --python-exit-code 1 -P studio/export/station_finish.py -- .scratch/Finish.json --crest 0.38 --pigment 148
node explorer/build.mjs --station .scratch/Finish.json --out .scratch/station
(cd explorer && node qa/station.mjs ../.scratch/Finish.json)
```

The exporter checks the reopened offsets, direct contacts, slot clearance and seal pixels. The browser check measures a fitted blade against its local pressure surface. Combine `--station` and `--surface` to review both changes in one viewer.

## Change a TNG study

To test a concept edit, change one section in [concepts.py](enterprise/src/concepts.py) on a working branch. Regenerate the three exports into an unused directory and package them into a new viewer. The comparison does not require a drawing or photo.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P enterprise/src/concepts.py -- .scratch/concepts
node enterprise/build.mjs --models .scratch/concepts --out .scratch/Study.html
(cd explorer && node qa/enterprise.cjs ../.scratch/Study.html)
```

For a clean replay, compare each GLB with its counterpart in `enterprise/` and the page with `enterprise/Study.html`. Keep the [scale assumptions](enterprise/README.md#scale-and-conflicting-dimensions) separate when changing a measured guide.

## Verify a contribution

From `explorer/`, use `npm run check` for lint, the browser geometry and navigation tests and the local build. The full suite includes long clearance checks. For a focused change, start with the relevant files under `tests/`. Use `node qa/offline.mjs` for both viewers, `node qa/flight.mjs` for the desktop route and `node qa/flight.mjs --touch` for the phone route. These Chrome checks run offline and save captures under `explorer/tmp/`.

Each Blender package above has its own numerical checks. The [project skills](.claude/skills) and [optional specialist library](.claude/skills/blender-production/references/specialists.md#verify-and-restore) cover visual work. I review any claim about the original model separately from whether a file builds. For an outside asset, follow the [source review](SOURCES.md) before including it in a commit.
