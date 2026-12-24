---
name: blender-production
description: Model from reference photos, match a Blender camera, diagnose a fake-looking render, or review a 3D shot across revisions. Use for measured reconstruction, hard surfaces, photo projection, UVs, texture baking, materials, lighting, animation, effects and playback comparisons in this project. Use trace-object for a drawing or silhouette study.
---

# Blender production

Start with the supplied files. For optional tools, check [installation and verification](references/specialists.md#verify-and-restore). If a specialist is missing, use the included construction and review guides and identify the checks that remain open. Keep private resources outside the checkout.

Start from the project instructions and the latest screening. Keep the reviewed version easy to reopen. Identify the current experiment separately by its saved scene and revision. If the owner asks for advice or review, stay in that mode.

## Choose one specialist when needed

For construction, photo measurement, surface work or export, use the [specialist routes](references/specialists.md) before choosing a technique. Run `node .claude/skills/blender-production/scripts/specialists.mjs route TASK` from the project root using the matching key. Read the returned prerequisite if present and the original lead skill for this step. Keep other packages out of the active instructions. The project controls evidence, approvals and delivery.

For a missing detail, first decide whether it changes the outline, parallax, occlusion or reflected light. Compare geometry, paint, roughness and relief options at the intended distance. Use the [surface checks](references/specialists.md#surface-decisions) before transferring any photographed detail or scaling up a test.

## Choose the evidence

| Question | First test |
| --- | --- |
| Is the shape, scale or surface wrong? | Follow [Construction and camera checks](references/construction.md) with neutral views of the same physical version. |
| Is an opening missing or does something collide? | Identify the first surface on the view ray, then test the occupied volume and the alternate fit. |
| Does each fitting reach its mount? | Run the [saved-project attachment checks](references/construction.md#check-physical-attachments) on the named supports and every repeated assembly. |
| Why does this look synthetic or move oddly? | Follow [Materials, motion and review](references/shot-review.md). Isolate the contribution that remains wrong. |
| Which cut is better? | Match source times, protect the previous strengths and compare the complete move at intended speed. |

## Run the smallest informative experiment

1. **Name the visible defect.** Give its component and time range, what should change, what must hold, and a competing explanation. Identify the reference and previous best result for each affected component.
2. **Separate causes.** Keep the scene fixed for a camera test. Lock camera, sampling, shutter, color transform and exposure for a geometry or finish test. If several changes have already landed, isolate the smallest useful pair before attributing a gain.
3. **Save evidence at the right scale.** Use the project's existing builders and scene checks. Reopen the saved file with scripts disabled where possible. Confirm the expected shot, objects, frame convention and dependencies. A viewport can suggest a fix. Verify it in the saved production path.
4. **Challenge the result.** Inspect at least one angle or landmark withheld from fitting. Compare a baseline, candidate and independent source using the same crop. Check before and after interpolation changes. Run the applicable project checks before treating a test as an improvement.
5. **Hand off a decision.** Report the visible gain, regression, remaining uncertainty and next discriminating test. Keep experimental, screened and owner-approved states distinct. Leave the previous best accessible when a candidate trades one feature for another.

Use this compact entry in the existing review record. Reuse its links and evidence rather than creating a separate diary.

```text
Shot and source range | baseline and candidate | evidence and held-out view
Suspected cause | controlled change | preserved features
Component | before and after | motion verdict | tradeoff or next test
Exact playback link | saved scene | technical checks | owner decision, if any
```
