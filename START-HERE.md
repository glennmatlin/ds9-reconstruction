# Deep Space Nine reconstruction handoff

For *The Next Generation*, use [the Enterprise handoff](enterprise/README.md#continue-the-enterprise-study). The station review and film decisions below apply to Deep Space Nine only.

For a development task, follow [the clean build and test workflow](DEVELOPMENT.md). For a new visual review, start below.

## First session

I want to continue my independent, noncommercial student reconstruction of Deep Space Nine in Blender and the offline browser viewers. Work from the files in this checkout. Start by reading this handoff, README.md and LICENSE.md. Use the project skills for [measured outlines](.claude/skills/trace-object/SKILL.md) and [Blender production](.claude/skills/blender-production/SKILL.md). Use the original specialist guides when installed. Tell me which checks you can actually run.

Start with a read-only review. Confirm the checkout and run `shasum -a 256 -c SHA256SUMS` and `node --test tests/*.test.mjs`. Check the supplied scenes with auto-execution disabled and inspect the offline viewers in Chrome. Report missing inputs or tools precisely. Never search neighboring folders for the private production archive.

Show me the docking ring from below, the pylon shoulders and the runabout from the bow, upper quarter and stern. Use matched views of the supplied models, or label any view you could not match. Check recessed windows, wing joints, nacelle profiles and the curved aft glazing. Show the three differences most likely to matter at close range or in motion. Separate measured defects from guesses. If the evidence supports leaving an area alone, say so. Finish the review with a recommendation and the smallest decision I need to make. Keep the supplied files intact.

## Where I left the work

- **Station exterior, 1A.** I accepted Station 111. Station 118 is the later candidate in `Station.blend` and the explorer. The earlier fallback and its matched comparison are outside this download. I saw a modest gain from a separate longer docking receiver, but it failed dimensional checks. Keep it separate. I still need to decide whether 118 replaces 111.
- **Runabout, 1B.** I liked the revised Runabout 09 exterior. Check `Danube.blend` and `Runabout.html` as a reusable pair. Keep the recessed foredeck, glazing, roof slopes, faceted wing supports and nacelle detail. Confirm the exterior review separately from approval of the film.
- **Opening, 1B.** Prepare a plan for the opening after the model review. Wait for me to resume film production. The scenes are exterior assets. The [portable production tools](production/README.md) support camera, timeline, effects and continuity work. The editable film, source transfer, sound, titles, camera tracks and production settings remain separate. Rebuild the viewers explicitly after a scene change.
- **Interiors.** My main goal is a station I can walk through and use in the browser, with the same layout as the Blender model. This comes before the opening. The rooms are being fitted to the measured hull first. Then the first finished walkthrough runs from the Promenade through the bar to the upper gallery, followed by the other places seen on television.

## How I review changes

Once I approve a modeling task, use a working copy. Establish a neutral baseline, align the camera, trace the outline and internal edges, and reserve a second angle or landmark. Check attachment, clearance and material response in the reopened file. Test one patch before repeating it. Compare with the unchanged model in the browser, and disclose any missing export path. After two small changes with little visible improvement, keep the stronger version and move on.

Start with my supplied work. If a missing view could change a decision, identify the exact angle and why it matters. Use outside material only when needed, with a recorded source and appropriate permission for the intended use. Apply the [source review](SOURCES.md) before adding outside material. Keep private files and restricted media separate. Never upload those materials to another service without permission. A reference image can inform a measurement without becoming a texture or a distributable asset.

For the opening I want modern photographic realism. Prioritize the runabout, station lighting, comet and ice trail, then the wormhole. Judge the whole move at playback speed. Plan a full 1440 × 1080 review at 4:3 with synchronized comparison and scrubbing when I provide the required cleared inputs. Use placeholders for unavailable sound, credits or footage. I approve the rough before the 2880 × 2160 and 3840 × 2160 masters. Extend the sides to 16:9 without stretching the ship. I approve the finished opening separately.

Do not resume a previous timer, launch remote jobs, spend money, publish work or modify an approved model on the authority of this handoff. Leave a short record of evidence, open questions and next steps.
