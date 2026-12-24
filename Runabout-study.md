# How I shaped the runabout wings and nacelles

I had two different problems with the first runabout. The wing supports looked too smooth where they dropped toward the engines. The nacelles looked too round in cross section. Adding panel lines would have left both outlines unchanged.

I checked the slopes against photographs of the filming miniature and used the plan and side views to set the proportions. This example strips away the surface detail so I can see where the wing changes direction. I kept the hidden joint as an estimate.

![The finished runabout in the inspector](previews/runabout.jpg)

## Try the shape in Blender

Import [the four shells](models/runabout-sections.obj) as Wavefront OBJ with Y up, negative Z forward and splitting by object enabled. View the ship from the front to see the drop at the shoulder. From above, follow the leading edge back toward the casing. Select one casing and switch to wireframe to see the flat flanks between its beveled edges.

I used the browser model’s underlying section tables for this example. The four shells have 1,080 triangles in total. Each has its own end caps so I can inspect it separately. They overlap at the joint. The complete [editable runabout](Danube.blend) includes the fittings, surface finish and the rest of the ship.

## Change one section

1. Open [the section tables](src/runabout-sections.mjs). Each wing row gives the distance from the centerline, front and back positions, then the bottom and top heights in metres. Each casing row gives the longitudinal position, half-width and two heights.
2. In a practice copy, change the last number on the wing row beginning with `4.42` from `3.78` to `4.02`. This raises the top of that section 24 cm on both wings. Leave the bottom and the neighboring rows in place.
3. Run `node build.mjs` and `node --test` with Node.js 22 or later. Reimport the OBJ next to the original and compare the shoulder from the front. The tests check mirrored positions, closed surfaces and face orientation. I still judge the slope by eye.

[The builder](src/runabout.mjs) maps a perimeter onto each row. [The loft tool](src/loft.mjs) joins matching points on adjacent perimeters with triangles. I reverse the face order on the mirrored copy to keep the normals pointing out. To reuse the tool, supply consistently ordered rings with equal point counts and ends that can be capped from their center.

## Keep a public copy separate

I start from a fresh clone of this repository. I keep research files, other artists’ models, photos, production notes and private source history outside it. I check linked files and packed media in Blender before sharing a scene. For a code change, I stage individual paths, then review `git diff --cached --name-status` and `git diff --cached` before committing. Binary files need their own inspection. The [license](LICENSE.md) explains which contributions I can share.
