"""Exercise Blender-specific tools without rendering or saving a production scene."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from camera import Calibration, bake_path, place, projection_errors
from effects import Streaks, add, streaks
from lighting_guard import differences, snapshot
from render_frames import destinations


class BlenderTests(unittest.TestCase):
    def test_camera(self) -> None:
        scene = bpy.context.scene
        camera = scene.camera
        calibration = Calibration(
            (400, 200),
            (0, 0, 10),
            ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
            40,
            40,
        )
        place(scene, camera, calibration)
        errors = projection_errors(scene, [((0, 0, 0), 200, 100), ((1, 0, 0), 240, 100)])
        self.assertTrue(all(error < 0.001 for error in errors), errors)
        with self.assertRaises(ValueError):
            projection_errors(scene, [((0, 0, 20), 200, 100)])

        def sample(frame: int) -> tuple[Vector, Quaternion, float]:
            q = Quaternion((1, 0, 0, 0))
            if frame == 3:
                q.negate()
            return Vector((frame, 0, 10)), q, float(40 + frame)

        bake_path(camera, [1, 3], sample)
        scene.frame_set(3)
        self.assertAlmostEqual(camera.location.x, 3)
        self.assertAlmostEqual(camera.rotation_quaternion.w, 1)
        self.assertAlmostEqual(camera.data.lens, 43)
        camera.animation_data_clear()
        camera.data.animation_data_clear()

    def test_glare(self) -> None:
        tree = bpy.data.node_groups.new("Optical test", "CompositorNodeTree")
        tree.interface.new_socket(name="Image", in_out="INPUT", socket_type="NodeSocketColor")
        tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        source = tree.nodes.new("NodeGroupInput")
        result = tree.nodes.new("NodeGroupOutput")
        image = source.outputs["Image"]
        glare = streaks(tree, image, Streaks(4, 15.0, 0.9, 0.5))
        mix = add(tree, image, glare.outputs["Glare"])
        tree.links.new(mix.outputs[2], result.inputs["Image"])
        self.assertEqual(glare.inputs["Type"].default_value, "Streaks")
        self.assertEqual(glare.inputs["Streaks"].default_value, 4)
        self.assertEqual(mix.blend_type, "ADD")
        self.assertEqual(len(tree.links), 4)

    def test_lighting_guard(self) -> None:
        scene = bpy.context.scene
        cube = scene.objects["Cube"]
        material = bpy.data.materials.new("Enamel")
        material.use_nodes = True
        cube.data.materials.clear()
        cube.data.materials.append(material)
        tree = material.node_tree
        bsdf = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")

        def state() -> dict:
            bpy.context.view_layer.update()
            return snapshot(scene)

        base = state()
        scene.objects["Light"].data.energy = 300
        scene.camera.data.lens = 80
        bsdf.inputs["Emission Strength"].default_value = 9
        self.assertFalse(differences(base, state()))
        bsdf.inputs["Base Color"].default_value = (0.04, 0.04, 0.04, 1)
        self.assertEqual(differences(base, state()), {"Cube": ["base materials"]})
        color = tree.nodes.new("ShaderNodeRGB")
        tree.links.new(color.outputs[0], bsdf.inputs["Base Color"])
        linked = state()
        color.outputs[0].default_value = (0.2, 0.3, 0.5, 1)
        self.assertEqual(differences(linked, state()), {"Cube": ["base materials"]})
        cube.data.materials.append(material.copy())
        assigned = state()
        cube.data.polygons[0].material_index = 1
        cube.data.vertices[0].co.x += 0.25
        cube.data.update()
        cube.location.z += 0.5
        self.assertTrue(
            {"positions", "face slots", "pose"} <= set(differences(assigned, state())["Cube"])
        )
        self.assertEqual(differences(assigned, {}), {"Cube": ["removed"]})

    def test_render_plan(self) -> None:
        fresh = Path("test-never-write-031df6")
        self.assertEqual(
            destinations(fresh, [3, 7], 1, 10),
            [(3, fresh / "frame-0003.png"), (7, fresh / "frame-0007.png")],
        )
        for invalid in ([3, 3], [0], [11]):
            with self.assertRaises(ValueError):
                destinations(fresh, invalid, 1, 10)
        with self.assertRaises(ValueError):
            destinations(Path.cwd(), [3], 1, 10)
        self.assertFalse(fresh.exists())


if __name__ == "__main__":
    result = unittest.TextTestRunner(verbosity=2).run(
        unittest.defaultTestLoader.loadTestsFromTestCase(BlenderTests)
    )
    if not result.wasSuccessful():
        raise RuntimeError("Blender tool checks failed")
