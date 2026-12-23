---
name: trace-object
description: Trace a 3D object from reference photos or drawings, estimate dimensions, compare silhouettes and internal edges against a model, or make measured sketches, sections and blueprint views for modeling. Use for shape analysis and pre-build decisions. For lighting, animation or mesh construction alone, use the production workflow.
---

# Trace an object for 3D modeling

Start with the decision the drawing should settle. For example, does the front look short because of the lens, the position of the glass, or the missing shelf underneath it? If the user requests review first, finish with drawings and proposed corrections. Preserve the source assets.

## Read the shape

- Inspect each source at native resolution. Identify the physical version, view, provenance and usable regions. Keep photographs of the actual object, design drawings, secondary reconstructions and the working model distinct. Avoid averaging different variants.
- Mark the main axes, extrema, ground or mounting plane and a few recognisable intersections. Record coordinates in the oriented original frame, including any crop or resize mapping. Pick comparison landmarks **before** fitting. Reserve the disputed feature and an independent check when possible.
- Trace the silhouette **and interior lines**. Follow plane breaks, aperture corners, returns, recess lips, joints, panel boundaries and repeated features. Inspect where each edge ends, turns or disappears behind another surface. Separate observed edges from shadows, highlights, markings and inferred continuations. An edge detector can suggest candidates. Inspect the actual crop to decide what each line means.
- Compare from large to small. Check overall proportions, widths at matching distances along the body, changes of slope, and negative space. Then compare feature spacing, corner radii, seams, paint and fittings. Keep useful parts of the existing shape as controls. If a mismatch persists with trim hidden, investigate the underlying body.

## Measure and challenge

Use [the measurement guide](references/measurement.md) for perspective, camera matching, conflicting sources or turning traces into coordinated plans and sections. Use image ratios when scale is absent. A known length alone cannot recover depth from a perspective photo.

For repeatable line work, [the sheet helper](references/sheets.md) converts picked points into an offline layer viewer, editable vector lines and a measurement record. It also registers a projected model to a reference using a uniform scale, rotation and translation. Use existing project measurements or camera solvers when they cover the task better. Do not warp the model to make the overlay agree.

Compare the current and proposed lines under the **same transform**. Record errors at unused landmarks and inspect another angle. Test a plausible alternative pose, focal length or edge pick when it could reverse the decision. If it does, mark the dimension provisional and identify the view or measurement that would settle it.

## Deliver a modeling decision

Match the output to the request. A local defect may need one crop and section. A whole-object study benefits from a source overlay, aligned plan and elevations, and sections where the geometry changes. Draw the actual proposed lines. Make observed, current, proposed and hidden geometry distinguishable with labels and line styles. Keep a clean view with the photograph hidden.

For each important change, give the source, current value, supported estimate or range, geometric correction, feature to preserve and how to check it. Flag inferred surfaces and possible conflicts with occupied space, moving parts, mounts or sightlines. A crossing in plan calls for a section or clearance test.

Inspect the finished drawings at reading size and zoom in on decisive details. Check the scale against a separate dimension, align shared stations across views, and confirm that annotations point to the intended edges. Link the most revealing comparison first. Carry unresolved questions into the modeling handoff without claiming a physical fit or owner approval.
