# Build a line comparison

Use this helper when you have image picks and want reproducible measurements or editable line work. It requires Node.js 18+ and no packages. It draws supplied coordinates. Identify and verify landmarks visually or with a separate extractor first.

Run from the skill directory, using paths to the project's own working area. Choose a fresh destination under an existing parent. Use a separate input and output for each camera or drawing.

```sh
node scripts/sheet.mjs /path/to/picks.json /path/to/fresh-view
```

## Example input

This miniature example uses a model projection at half the reference resolution with a different origin. The front width is 24 mm in the reference and 36 mm on the model. The proposed 25.6 mm reduces the error to +1.6 mm. The withheld rear corner checks alignment away from the centreline.

```json
{
  "title": "Tapered enclosure · top view",
  "source": "Synthetic orthographic drawing, nose at left",
  "size": [600, 320],
  "view": "orthographic",
  "scale": {
    "points": [[50, 160], [550, 160]],
    "length": 100,
    "unit": "mm",
    "basis": "100 mm between the two end faces in plan."
  },
  "anchors": [
    {
      "name": "front datum",
      "model": [0, 0],
      "photo": [50, 160]
    },
    {
      "name": "rear datum",
      "model": [250, 0],
      "photo": [550, 160]
    }
  ],
  "checks": [
    {
      "name": "rear corner",
      "model": [250, 50],
      "photo": [550, 260]
    }
  ],
  "lines": [
    {
      "layer": "observed",
      "points": [[50, 100], [550, 60], [550, 260], [50, 220], [50, 100]]
    },
    {
      "layer": "model",
      "points": [[0, -45], [250, -50], [250, 50], [0, 45], [0, -45]]
    },
    {
      "layer": "proposal",
      "points": [[0, -32], [250, -50], [250, 50], [0, 32], [0, -32]]
    }
  ],
  "dimensions": [
    {
      "name": "Front width",
      "photo": [[50, 100], [50, 220]],
      "model": [[0, -45], [0, 45]],
      "proposal": [[0, -32], [0, 32]]
    }
  ],
  "note": "The proposed front still exceeds the measured width. Inspect the two corners before accepting the taper."
}
```

## Coordinate rules

- Supply a descriptive `source`, `title`, pixel `size` and `view`. Add `"image": "reference.png"` for an optional, local, orientation-normalized PNG relative to the input file. The viewer embeds a private copy. Omit it for a drawing only. Keep the original file unchanged.
- All points use x right and y down. Use original image coordinates for `photo`, `observed`, `inferred` and scale endpoints. Specify `model` and `proposal` in the **same projected model frame**. Without anchors every layer uses the reference frame. If drawing a proposal directly over an already registered model, express all layers on that aligned canvas and omit anchors.
- Use `perspective` for ordinary photographs. Only `orthographic` and `rectified` accept a scale. Omit scale to retain pixels. Supply a known length, unit, endpoints and an explanation of the measurement plane. Keep dimensions on that plane. Registration alone never rectifies a photo.
- Each optional anchor or check has a unique name and corresponding point pair. Use two or more distinct anchors for a least-squares 2D similarity with no reflection. Spread them around the subject. Supply checks from unused locations. No anchor count fixes a pose mismatch. When the camera differs, first project the model into the reference view using a suitable camera.
- Each polyline accepts a layer, points and optional name. Repeat the start point to close a loop. Split at occlusions. Draw inferred continuations separately. Trace short segments around corners instead of smoothing over them.
- Each dimension names one segment in the reference and can include corresponding model and proposal segments. Compare like endpoints at the same station. Values are straight-line lengths. A shifted feature can keep its length, so also measure position from a stable datum. Include caveats in `note`.

## Read the result

Open `Review.html` offline and toggle layers. Inspect the original at the picks and the drawing with the background hidden. `Drawing.svg` separates vector groups and omits the photo. `Measurements.json` retains raw picks, reference image hash when present, transformed paths, dimensions and residuals. The matrix [a,b,tx,ty] maps (x,y) to (ax-by+tx, bx+ay+ty). Residuals are projected minus observed in pixels. Table deltas are alternative length minus observed length in the listed units.

A perfect fit on two anchors can coexist with a poor shape. Inspect held-out residuals and any discrepancy outside the crop. Interpret these results with the [measurement guide](measurement.md).
