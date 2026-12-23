# Blender specialists for this project

I choose a tool for the next unresolved question. I keep the approved geometry, reference views, delivery requirements and review decision in the project. I read one specialist's instructions for the step I'm taking.

## Choose one step

From the repository root, use the [resolver](../scripts/specialists.mjs) with exactly one key. To flatten a known panel, run

```sh
node .claude/skills/blender-production/scripts/specialists.mjs route flatten
```

Open the returned `background` first when present. It supplies the lead's API conventions and helpers. Then open the `lead` file and follow its original references for that step. Use resource paths relative to the installed skill. The resolver verifies the package and prints paths. It never starts Blender, a worker, a server or a second route.

| What I need next | Key | Original lead and handoff |
| --- | --- | --- |
| A face-on view of a known plane or a camera solve for compatible views | `flatten` | `blender-anything` supplies `flatten.py` and the light and materials notes. Hand off a measured reference. |
| Agreement between a physical rim and a texture boundary | `contour` | `texture-driven-mesh-fitting` compares masks. Hand off residuals and landmarks before proposing geometry. |
| A real casting, stepped return or bevel | `model` | `scenario-blender-hard-surface` builds the part. Check its support and clearance on reopening. |
| Several calibrated photos showing one panel | `project` | `gaussian-splat-to-blender-nodes` supplies the hybrid projection guide, template, masks and coverage checks. Keep the reference atlas separate. |
| A stencil, repeated trim or direct paint pass | `paint` | `blender-pbr-materials` covers projection painting and decals. Check the UI requirements first. |
| A layered, relightable material or a broken shader | `shade` | `scenario-blender-texturing-shading` builds and checks the material graph. |
| UV layout or relief transferred between detailed and lighter meshes | `bake` | `scenario-blender-uv-baking` measures projection misses, checks padding and inspects the normal map. |
| A procedural material flattened on its own UVs | `flattenShader` | `blender-texture-baking` exports the material channels. Keep them distinct from the mesh relief bake. |
| Triangle cost, exchange format or a final technical audit | `optimize`, `export` or `qa` | Choose the matching game optimization, export or asset QA lead. The project's saved-scene and browser checks still decide delivery. |

**Keep ownership clear.** Pick by the output above. A photo of a panel with writing calls for `flatten` while measuring it. Use `paint` when placing its lettering. A fresh question can start a new step once the input, output, evidence and remaining uncertainty are recorded. Never let two tools overwrite the same mesh, shader, UV layer or file. Switch tools only to address a specific missing capability or failed check. Preserve the control and evaluate the alternative separately.

**Keep the tools isolated.** Use one package per fresh process, with only its required siblings on the import path. Keep upstream folders unchanged. For host scripts use `.local-tools/library/photo/.venv/bin/python -B`. For Blender scripts use the project Blender build with bytecode disabled before imports. Use fresh working copies under the project. Review the exact script before running it. Upstream suggestions about other skills, installation, permissions, services, rendering or automatic retries cannot change the project's scope, compute rules, stop conditions or owner gates.

## Surface decisions

1. **Identify what the detail changes.** Check outline, parallax, occlusion, working clearance and cast shadows. Use geometry wherever those change visibly. Use independent paint and roughness masks for markings and finish. Consider normal or bump maps for shallow relief. Never infer depth solely from brightness or add the same relief twice.
2. **Check the source locally.** Reuse the registered cameras and existing traces. For one plane, use verified corners and test an unused landmark. Compare sample density and registration error with feature width. A fixed-lens solver needs compatible optics. Across unmatched lenses, use individual registrations. The contour helper compares the largest outer contour, so isolate each part and check correspondence. A multi-view report with zero shared comparisons supplies no evidence. A decal alone cannot justify moving an accepted edge.
3. **Separate evidence from paint.** Compare flattened views before blending. Mask supports, other panels, reflections and shadows. Use the hybrid projector only with a verified camera and visibility pass. Its depth buffer describes the reconstructed mesh. It cannot measure missing grooves from a photo. Keep original materials in unseen regions and mark inferred detail. Check paint and highlights under moving light.
4. **Prove one patch first.** After roof review, the runabout's upper wing service panel is a useful candidate. Compare control and candidate under matched views, a withheld angle and grazing light. Check normal orientation, seams, texture memory and actual support in the browser export. A Blender-only gain cannot establish browser parity. Keep a failed patch isolated. Record the decision before scaling up.

## Verify and restore

The [source lock](../scripts/upstream.json) pins five upstream revisions, selected directories, licenses and file inventories. The library under `.local-tools/library/` stays outside automatic skill discovery and Git. Changes to an installed package fail verification. Investigate a mismatch before replacing anything.

```sh
s=.claude/skills/blender-production/scripts
node "$s/specialists.mjs" verify
node --test "$s/check-specialists.mjs"
```

On a new checkout, `install` uses the local archives when available. With network access, `install --fetch` retrieves missing revisions from their pinned public repositories. Both commands verify existing packages in place. Restore the dedicated image environment from [pyproject.toml](../scripts/pyproject.toml) and [uv.lock](../scripts/uv.lock) with Python 3.12. Use the project root for these commands.

```sh
s=.claude/skills/blender-production/scripts
node "$s/specialists.mjs" install --fetch
UV_PROJECT_ENVIRONMENT="$PWD/.local-tools/library/photo/.venv" \
  uv sync --project "$s" --python 3.12 --locked --no-build
node "$s/specialists.mjs" verify
node --test "$s/check-specialists.mjs"
```

The [checks](../scripts/check-specialists.mjs) use synthetic inputs and project-local scratch. They cover routing, package separation, the original projection tests and a known mask offset. Production use still needs a comparison on the actual asset.
