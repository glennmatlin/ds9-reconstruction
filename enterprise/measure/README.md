# Numerical measurement and cross-view checks

The command reads the nine measurement sheets and their 75 existing points in `enterprise/data/views.json`. It needs Node.js 22 or later, no packages or image files. Each command reports JSON to standard output. The input file is read-only.

Run from the repository root.

```sh
node enterprise/measure/measure.mjs validate
node enterprise/measure/measure.mjs summary --height 195.26
node enterprise/measure/measure.mjs points dorsal
node enterprise/measure/measure.mjs pair dorsal 15 16 --pick-px 1 --edge-px 1
node enterprise/measure/measure.mjs compare dorsal ventral --edge-px 1
node enterprise/measure/measure.mjs compare bow stern
node --test enterprise/measure/measure.test.mjs
```

The tool validates unique sheet keys, basis sizes, box coordinates, measurement axes, assumed scales, landmark identities and point positions. `points` lists the existing features with one-based indices, original pixels, normalized image coordinates and projected metres. Use the same numbers in `pair` to calculate their distance. The `compare` command reports the signed difference between two sheets using the same dimension ratio. The `summary` command groups dimension ratios, reports differences between the separate beam assumptions and calculates the height that would follow from applying either plan's implied beam to an end elevation. Passing `--height` also compares the projected heights to a supplied reference value.

## Coordinates and units

The box is `[left, top, right, bottom]` in the original image basis, with pixels increasing to the right and down. The horizontal reference span is `right - left`; the secondary span is `bottom - top`. For a vertical view, these two spans exchange roles and coordinates rotate clockwise so the original bottom edge becomes the left edge.

The reference metres divided by the reference span in pixels gives the sheet's metres-per-pixel scale. The secondary span times that scale gives the implied dimension. The normalized coordinates are original pixel coordinates divided by the original basis dimensions. The projected positions have their origin at the lower left of the rotated measurement box, with right and up positive. Pair measurements use Euclidean separation in these two dimensions, matching the viewer's projected distance. Each sheet has an independent scale and origin. These measurements cannot be combined into spatial distances without additional registration evidence.

## Reading the results

At the 642.51 m length assumption, the starboard height is approximately 138.49 m, the dorsal beam 467.90 m and the ventral beam 467.21 m. The separate bow and stern box measurements both imply 139.19 m height under their 463.73 m beam assumption. Their matching ratios follow from their matching measured box sizes. Compare the individual points for additional evidence.

Applying either plan's implied beam to the bow's ratio gives approximately 140.45 m or 140.24 m. These are alternative scale assumptions. The `--height 195.26` example uses the stated class-table height recorded in the parent study. The resulting differences quantify the disagreement with projected measurements. Establishing a physical hull dimension would require additional evidence.

## Pixel tolerances

Both tolerance options are optional user-supplied sensitivity scenarios, in pixels of the original image basis.

- `--edge-px` gives a maximum absolute perturbation at each box endpoint. The reference and secondary spans can each change by twice that value. The ratio, scale and implied dimension intervals use the smallest numerator with the largest denominator and vice versa.
- `--pick-px` gives a maximum absolute perturbation of each selected landmark coordinate independently along the two image axes. The pair distance interval first bounds each coordinate difference and then applies the smallest and largest possible scale. Unspecified tolerance components are held fixed in that scenario.

These intervals are conservative arithmetic bounds under the supplied perturbation assumptions. The nominal reference metres remain fixed. Confidence levels, empirical annotation errors, different miniature versions, artistic interpretation, projection skew, uncertain scale and different intended endpoints remain unquantified. The alternate-beam height calculations and group ranges use nominal values. Evaluate those unresolved source differences independently before making construction decisions.

The tests exercise the actual distributed data, rotated coordinates, distances, zero-width and malformed input rejection, bounded perturbations, cross-view comparisons and the CLI. They require no reference imagery.
