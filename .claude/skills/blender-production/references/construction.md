# Construction and camera checks

## Establish a scale

Identify the exact subject, version, date and provenance of the photographs. A partial miniature can have more detail than the main model. Keep the differences explicit. Use a known dimension or production drawing to establish units and a second independent span to check scale. Mark unknown dimensions as estimates.

Build the principal masses and negative spaces first. Compare widths, tapers, junctions, spacing and occluding edges before adding small panels. Record which repeating units are observed and which are inferred from symmetry. Use shared geometry for genuine repeats, with explicit exceptions for different hardware.

When the overall shape still looks wrong, compare the full outline at both ends before refining a local feature. Matching a few heights can hide a reversed taper or a smooth arc where flat faces meet. Reuse registered traces while the source and camera still match. With the same projection for both versions, overlay the saved mesh and proposed lines on the photograph. Follow the recess lip, opening and changes of slope in a second view to check depth. Use `trace-object` for missing measurements when available.

## Separate lens, pose and shape

- Record the uncropped gate, pixel aspect, principal point, focal length or field of view, camera transform and lens distortion assumptions. Moving a camera to compensate for a focal length changes the near-to-far size ratio.
- Fit landmarks at multiple depths. Keep a point near the silhouette and a second angle out of the fit. Compare signed image residuals on a common grid. A landmark placed by back-projecting through the candidate camera tests continuity but cannot validate that camera independently.
- If several rigid landmarks drift together, reproject the unchanged model through both cameras first. Test translation, roll, focal length and optical center separately. If one feature disagrees in independent calibrated views, inspect the mesh and its parent transforms.
- When changing the gate, compare the original center region with the same lens and pose. Check newly revealed edges, reflections, volume boundaries and clipping in the wider gate.

## Resolve a physical conflict

Trace the feature back to an object, material slot and visible face from the saved camera. Check for a reflection, blocked ray, flipped normal, light linking, buried geometry or mislabeled instance. A bright spot alone cannot identify a window.

For an interior claim, record the reference fit and its actual intersection with a room, clearance, sightline or circulation route. Check the rejected fit. Give the smallest offset in scene units and the visible cost. Keep unresolved contradictions open until evidence settles them.

Check transforms, face winding and scale after export. Fix shared geometry at its source and verify both consumers. A second importer correction can reverse an already fixed orientation. Use independent front, side and underside views with neutral light, then the intended shot. Check final shading normals and contact shadows across scale changes.

## Check physical attachments

I identify the support on the miniature, then isolate that surface in the reopened mesh. I run the attachment checks for every repeated fitting. I keep a known seated example and deliberately separate one part on a temporary copy to test the failure path. I check for actual triangle contact between a direct mount and its own seat. An overlapping bounding box or a nearby fitting can hide a gap. For a bracket assembly I trace actual contacts back through the bracket. I document deliberate clearances and test those separately. I still compare the physical silhouette, relief and materials in two neutral views.
