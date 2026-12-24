# From image coordinates to construction lines

## Choose what can be measured

| Evidence | Useful measurement | Limit |
| --- | --- | --- |
| One ordinary photograph | Pixel positions, projected angles and ratios, occlusion order | Size and depth can trade off. Keep projected values in image space. |
| A known flat face seen obliquely | Rectify from at least four well-distributed coplanar correspondences in known plane coordinates. Check an unused landmark. | Only features on that plane inherit its scale. A raised handle or recessed pane needs another view. |
| Calibrated orthographic drawing | Establish a scale from a known span. Check an independent axis for stretching. | Drawing variants, scan distortion and inconsistent views can dominate picking error. |
| Multiple photos of the same rigid object | Match common hard corners. With adequate baseline, solve camera poses and triangulate or test a parametric profile in each view. | Apparent silhouette points can slide across a curved surface between angles. They need not represent the same physical point. |

Record the known dimension's endpoints, units and source. Distinguish miniature measurements from full-size equivalents. A ratio to overall length measured on a tilted photograph is a projected proportion. If converting that ratio using an assumed length for planning, label it as a scenario and show sensitivity to the assumption.

## Match an existing model

1. Use a saved revision and its actual units, axes and origin. Check handedness, orientation, lens shift, crop, pixel aspect and distortion. Prefer the original camera and a hidden-surface projection of the model. Preserve the original fit as a control.
2. Fit only the permitted parameters. For identical viewpoints at different image scales, a 2D similarity is sufficient. For different viewpoints, fit a perspective camera from distributed 3D landmarks with depth variation. Leave the measurement target out. If a camera was originally fitted with that target, solve again without it.
3. Compare the residual vectors on controls and held-out points separately. Two exact correspondences can fit a similarity perfectly. A zero fit error there tells little about the rest. Broad systematic drift suggests registration error. A local discrepancy surviving multiple plausible fits and angles is stronger evidence of shape error.
4. For a suspected slope, fit one edge in the first view and project the same 3D direction into the second. Never transfer a screen angle directly into the mesh. Compare the endpoints, spacing and position as well as direction.
5. Perturb uncertain picks by the width of the blurred boundary and vary uncertain camera assumptions. Report the observed spread, which view disagrees and whether the proposed change still has the same sign. Do not quote a statistical confidence interval from a handful of hand picks.

## Turn contours into a blueprint

Choose one longitudinal datum, a transverse centreline and a height datum. Label positive directions. Keep plan and elevation on a shared length axis. Transfer each station to the end views and cross sections with the same scale. Record full widths separately from half-widths. Avoid imposing symmetry on asymmetric details.

Place sections at maximum width, each change in slope, the lip and back wall of a recess, and interfaces with other pieces. Record left and right extents, top and bottom levels, cutouts, panel depth and visible tangent breaks as evidence permits. A top envelope misses an undercut. Inspect the lower contour and the gaps as well.

For example, an arched support can match a row of crown heights while looking much too round. Trace upper and lower edges and mark the corners where the highlight changes direction. Compare a smooth arc with a few planar faces joined by small radii. Check both alternatives against an unused rear view and the space underneath the support.

To propose an inset window, draw the outer frame, reveal, lower ledge, glass plane and surrounding shell as distinct lines. Test the foreground occluder before attributing a short visible ledge to insufficient depth. If the corrected body outline crosses an existing floor, compare both at the same height and station before proposing any interior change.

For the handoff give the proposed profile coordinates in object space only where supported. For the rest, supply annotated image picks, plausible alternatives and the missing evidence. Keep presentation drawings and fabrication-ready dimensions clearly distinguished.
