# Offline station and runabout explorers

Both pages are editable Three.js applications, with the compact station geometry, provisional walking routes, runabout cabin and piloting controls. The station is the distributed Station 118 exterior and the ship is Runabout 09.

## Build locally

Use Node.js 22.12 or later. From this directory:

```sh
npm ci --ignore-scripts
npm run check
```

Open `output/Explore.html` to walk and fly, or `output/Runabout.html` to inspect the ship. Both pages include their JavaScript, materials, texture maps, font and license notices. To place the rebuilt pages alongside the editable Blender scenes, use `node build.mjs --out ..` from this directory. This replaces the two HTML files in the parent folder, so keep a separate copy if you want to compare builds. By default the command builds under `output/`.

## Edit geometry and runtime behavior

- Station construction starts in `src/station.js` and `src/assembled-station.js`. Individual components own their profiles and dimensions. The shared model-coordinate tables used by both the native and browser builders are in `blender/src/`.
- `src/stage.js` and the surrounding plan modules define the provisional interior in local metres. `src/walk.js`, `src/navigation.js`, `src/hangar.js` and `src/flight.js` connect the rooms, boarding and piloting controls.
- `src/runabout-09-surface.json` holds evaluated exterior geometry, material parameters and texture maps. `src/runabout-09.js` combines them with the procedural cabin in `src/runabout.js` and the moving hatch in `src/runabout-slider.js`. To use a new compatible Blender export, run `node build.mjs --surface /path/to/Surface.json --out output`.
- `src/index.html` and `src/style.css` define the station interface. `src/runabout-inspector.html` and `src/runabout-inspector.js` define the inspection page and its camera views.

The installed exterior slopes below standing height at the bow. The walking boundary stops before the low plate between the two front seats. The seated pilot can still operate the ship.

The source tables and exterior payload use metres. The browser geometry is optimized for interactive viewing and has a different triangle budget from the Blender scenes.

## Dependencies

The lockfile pins Three.js, Barlow Condensed, esbuild, ESLint and Playwright. The bundled runtime includes Three.js and its fonts, Barlow Condensed and fflate. Their license texts are in `licenses/` and included in the generated pages. The original project contributions remain subject to the repository [license](../LICENSE.md).

## Replaying an edit

I use [the cross-application checks](../DEVELOPMENT.md#transfer-a-model-edit-to-the-browser) for a saved wing or rack edit. The installed runabout payload is generated from the distributed Blender scene. `node qa/surface.mjs` compares that payload with the vertices drawn in Chrome. Run `node qa/offline.mjs` after a build to verify both pages, and `node qa/enterprise.cjs` for the separate measurement viewer.

I kept ten alternative cast pedestal panels as a study. From the core builder, `buildCore(materials(), {castPedestalStudy:true})` opts into the detailed version. The default and compact preview retain their previous geometry. Run `node --test tests/pedestal-cast-panels.test.js` to check the original control, comparison surfaces and contacts.
