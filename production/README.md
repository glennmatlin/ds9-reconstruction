# Portable Blender production tools

Use these scripts with your own scenes, cameras and image sequences. They contain general-purpose helpers for preparing frames, testing continuity and reproducing a controlled lighting comparison.

The Blender-specific modules were checked with Blender 5.2.2 and its bundled NumPy 2.3.4. NumPy is required for the image-array helpers and is normally available in Blender's bundled Python. For external Python use, Python 3.11 or later and NumPy 2 are sufficient. All utilities work on local inputs.

| Module | Function |
| --- | --- |
| `camera.py` | Set a perspective camera from calibrated world axes, a sensor, focal length and shift. Measure independent landmarks in pixels and bake pose and lens samples with compatible quaternions. |
| `timeline.py` | Interpolate exposure curves, translate source and render frame numbers, check frame-write events and compute drift-free segment durations at a rational frame rate. |
| `effects.py` | Build native glare streaks and combine an independently controllable optical contribution with the base image in Blender's compositor. |
| `render_frames.py` | Plan or render a selected range of frames from an existing Cycles scene into a fresh directory. Use an explicitly selected accelerator when needed. |
| `composite.py` | Crossfade RGB arrays and combine straight-alpha overlays. Round and clamp after layering. |
| `review.py` | Check PNG identity and envelope against a supplied checksum, and compute mean absolute error, maximum, percentile, PSNR and changed-pixel percentage on registered RGB images. |
| `lighting_guard.py` | Compare evaluated mesh properties, object pose, visibility and selected base-shader state in two saved scenes. Reopen with embedded scripts disabled. |

## Use

These are directly importable modules. Add the `production` directory to your Python import path for use in your own scripts, including scripts run by Blender. Camera axes are the camera's local X, Y and Z basis vectors in world coordinates. Reprojection landmarks are world points and image coordinates measured from the top left.

A dry render request checks the scene's frame range and output collision without initializing an accelerator or writing any images.

```sh
blender -b --factory-startup --disable-autoexec my-scene.blend \
  --python-exit-code 1 --python production/render_frames.py -- \
  fresh-frames --frames 1 2 3 --size 1280 720 --samples 32 --dry-run
```

Set the scene to Cycles in Blender. Remove `--dry-run` to render to a directory that does not yet exist. The loaded scene supplies the original device, picture size and quality settings unless overridden. Explicit device selection uses `--backend CPU|METAL|CUDA|OPTIX|HIP|ONEAPI` and requires that Blender supports the selected backend. Interrupted sequences can be split into new, discrete frame batches.

Check a lighting or camera experiment against its saved control at the same Blender frame number.

```sh
blender -b --factory-startup --disable-autoexec \
  --python-exit-code 1 --python production/lighting_guard.py -- \
  control.blend candidate.blend --scene Scene --frame 1
```

Pass `--collection` for an exact collection name when the review concerns a particular part. The command emits a JSON record and fails if the sampled mesh or base-shader state changes. Like any diagnostic, the guard has a defined boundary. It excludes emission inputs, checks selected node properties and evaluates meshes at the specified frame in the selected Blender build. Image files referenced by a material should be checked separately. Full material and scene correctness requires visual review and additional checks.

## Tests

From the repository root, run the numeric tests with Python and NumPy installed, and the API checks in Blender.

```sh
python -m unittest discover -s production/tests -p 'test_core.py'
blender -b --factory-startup --disable-autoexec -t 1 \
  --python-exit-code 1 --python production/tests/check_blender.py
ruff check --config production/pyproject.toml production
ruff format --check --config production/pyproject.toml production
pyright --project production/pyproject.toml
```

The tests construct numeric and simple geometric fixtures. They check frame counters, timing continuity, alpha blending, file identity, camera projection and keyframes, glare connections, render planning and positive and negative lighting controls. They perform no renders. PNG identity checks inspect compressed-byte hashes and the image envelope. Decode the full image with a trusted decoder before compositing. The array metrics assume the caller has already aligned image dimensions, channels and color space. Numerical pixel differences alone do not establish image quality.

The repository's terms for original software apply to these tools. See [the project license](../LICENSE.md).
