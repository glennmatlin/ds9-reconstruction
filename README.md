# DS9 reconstruction studies

I built this independent student project to learn how to reconstruct miniature architecture in Blender and a web browser. You can adapt and share the work for free under the [noncommercial license](LICENSE.md). It has no affiliation with or endorsement from the owners of Star Trek or Deep Space Nine.

## A pair of docking jaws

From the front, the jaw tips look like narrow bars. An angled view shows where each casting flares out toward its mounting plate. I built the jaw from six cross sections, capped the end and added separate ribs along the inner face. The cut on the right shows how much material sits behind that narrow tip.

![Oblique view of the two docking jaws and a horizontal section through the same mesh. Amber marks the ribs.](models/jaws.svg)

**Open the model in Blender.** Download this repository and choose File > Import > Wavefront (.obj). Select [jaws.obj](models/jaws.obj) with Y up and negative Z forward. The file contains 408 triangles in six named objects. Each jaw has a flank, an end cap and an insert. The pieces share a common origin so they fit together after import. This is an isolated component for studying geometry. It has no assigned materials or textures.

**Rebuild the study.** Run these commands from the repository root with Node.js 22 or later. The example runs offline with the built-in Node.js modules.

```sh
node build.mjs
node --test
```

The build writes the OBJ and the illustration. The tests check that each cap meets its flank at all eight corners and that the centre stays open. They also verify the face indices and check the section against the same mesh.

## How I check a reconstruction

1. I fit a camera to a subset of landmarks and keep others in reserve. [The projection code](measurement/measure.mjs) reports both errors separately. The last [test](tests/study.test.mjs) shows how a perfect fit can still miss an unseen landmark by five pixels.
2. I compare [edges in an image](measurement/edges.mjs) with [visible edges in the mesh](measurement/surface-lines.mjs). A paint line or shadow can look like a joint. I check a second angle before cutting a groove.
3. I [cut the triangles](measurement/profiles.mjs) at a known height to see the profile and the gap between parts. The [drawing code](src/plate.mjs) uses that same operation for the illustration above.

The measurement modules also include helpers from a runabout window study. The inputs for those specific views are outside this release. Only the optional `luminance` helper calls ImageMagick. Use it with your own trusted local images.

## What I’m sharing

I extracted the [jaw generator](src/jaws.mjs), [dimensions](src/primary-plan.mjs) and [section data](src/jaw-sections.json) from my reconstruction work. The [exporter](src/model.mjs) recentres the pair for inspection. The figure uses illustrative colours. The geometry represents a reconstruction from observation and includes estimates.

This repository starts with its own history. It contains selected original code, numerical inputs, a component mesh and its diagram. The full production files, research photographs, third-party models, recordings, footage and private notes stay outside it.

## Reuse and attribution

The [software license](LICENSE.md#original-software) allows free noncommercial use, copying, modification and redistribution with the notice and terms retained. Original documentation, artwork and geometry are licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Credit the project, link the applicable terms and describe changes. Commercial use is excluded.

A credit for the diagram or mesh can read “Docking jaw study, [DS9 reconstruction studies](https://github.com/glennmatlin/ds9-reconstruction), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).” Add a note describing any edits.

I can grant permission only for my original contributions. The underlying franchise, designs, trademarks and other third-party material remain with their rights holders. Check any additional permissions your use requires.
