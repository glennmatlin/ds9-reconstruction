"""Three rough shapes for an original starship, rendered on one sheet.

Run in a fresh Blender background process with -- NEW_OUTPUT_DIRECTORY.
Bow is +X, port is +Y, up is +Z. Rows are ships; columns are top, side and three-quarter.
"""

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

HULL, TRIM, TEAL, AMBER, WINDOW = range(5)


class Mesh:
    def __init__(self):
        self.verts, self.faces, self.mats = [], [], []

    def rings(self, rings, mat):
        """Skin a stack of equal-length closed rings and cap both ends."""
        base, n = len(self.verts), len(rings[0])
        for ring in rings:
            self.verts.extend(ring)
        for r in range(len(rings) - 1):
            for i in range(n):
                a, b = base + r * n + i, base + r * n + (i + 1) % n
                self.faces.append((a, b, b + n, a + n))
                self.mats.append(mat)
        last = base + (len(rings) - 1) * n
        self.faces += [
            tuple(range(base + n - 1, base - 1, -1)),
            tuple(range(last, last + n)),
        ]
        self.mats += [mat, mat]

    def loft(self, sections, y=0.0, z=0.0, power=2.0, mat=HULL):
        """Sections are (x, half width, half height); a higher power is squarer."""
        rings = []
        for x, w, h in sections:
            ring = []
            for i in range(40):
                t = math.tau * i / 40
                c, s = math.cos(t), math.sin(t)
                ring.append(
                    (
                        x,
                        y + w * math.copysign(abs(c) ** (2 / power), c),
                        z + h * math.copysign(abs(s) ** (2 / power), s),
                    )
                )
            rings.append(ring)
        self.rings(rings, mat)

    def plate(self, outline, cx, half, z=0.0):
        """A hull seen from above: the plan outline, domed above and below."""
        levels = [
            (-0.9, 0.45),
            (-0.45, 0.9),
            (-0.12, 1.0),
            (0.12, 1.0),
            (0.45, 0.88),
            (0.8, 0.55),
            (1.0, 0.25),
        ]
        self.rings(
            [[(cx + (x - cx) * s, y * s, z + half * k) for x, y in outline] for k, s in levels],
            HULL,
        )

    def strut(self, root, tip, chord, thick, mat=TRIM):
        rings = []
        for point, scale in ((root, 1.0), (tip, 0.7)):
            p = Vector(point)
            run = Vector(tip) - Vector(root)
            side = run.cross(Vector((1, 0, 0))).normalized() * (thick / 2)
            fore = Vector((chord * scale / 2, 0, 0))
            rings.append([tuple(p + fore), tuple(p + side), tuple(p - fore), tuple(p - side)])
        self.rings(rings, mat)

    def box(self, centre, size, mat):
        x, y, z = centre
        dx, dy, dz = (v / 2 for v in size)
        self.rings(
            [
                [
                    (x - dx, y - dy, z + k),
                    (x + dx, y - dy, z + k),
                    (x + dx, y + dy, z + k),
                    (x - dx, y + dy, z + k),
                ]
                for k in (-dz, dz)
            ],
            mat,
        )

    def windows(self, outline, cx, z, seed):
        rng = random.Random(seed)
        for (ax, ay), (bx, by) in zip(outline, outline[1:] + outline[:1], strict=True):
            steps = max(1, int(math.hypot(bx - ax, by - ay) / 0.22))
            for i in range(steps):
                t = (i + 0.5) / steps
                x, y = ax + (bx - ax) * t, ay + (by - ay) * t
                for dz in (-0.05, 0.05):
                    if rng.random() < 0.65:
                        self.box(
                            (cx + (x - cx) * 1.005, y * 1.005, z + dz),
                            (0.05, 0.05, 0.035),
                            WINDOW,
                        )

    def engine(self, x0, x1, y, z, w, h):
        length = x1 - x0
        body = [
            (x0, 0.3),
            (x0 + 0.12 * length, 0.75),
            (x0 + 0.45 * length, 1.0),
            (x1 - 0.5, 1.0),
            (x1, 0.7),
        ]
        self.loft([(x, w * s, h * s) for x, s in body], y=y, z=z, power=4.0)
        self.loft(
            [(x1, w * 0.68, h * 0.68), (x1 + 0.22, w * 0.45, h * 0.45)],
            y=y,
            z=z,
            power=4.0,
            mat=TEAL,
        )
        out = math.copysign(w + 0.01, y)
        self.box((x0 + 0.55 * length, y + out, z), (0.6 * length, 0.05, h * 0.5), AMBER)
        self.box((x0 + 0.55 * length, y - out, z), (0.6 * length, 0.05, h * 0.5), AMBER)


def outline_of(half, smooth=False):
    """Mirror the port half (bow to stern) into a closed outline."""
    pts = half + [(x, -y) for x, y in reversed(half) if y > 0]
    if not smooth:
        return pts
    out, n = [], len(pts)
    for i in range(n):
        p0, p1, p2, p3 = (Vector(pts[(i + k - 1) % n]) for k in range(4))
        for j in range(6):
            t = j / 6
            q = 0.5 * (
                2 * p1
                + (p2 - p0) * t
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                + (3 * p1 - p0 - 3 * p2 + p3) * t**3
            )
            out.append((q.x, q.y))
    return out


def shield():
    """Closest in layout: a faceted forward hull over a squared drive hull, engines high."""
    m = Mesh()
    front = outline_of([(4.7, 0), (4.7, 2.3), (3.9, 3.05), (2.0, 2.75), (-0.5, 1.0), (-0.9, 0)])
    m.plate(front, 2.0, 0.55, z=0.3)
    m.windows(front, 2.0, 0.3, 1)
    m.loft(
        [(2.9, 0.15, 0.08), (2.4, 0.6, 0.25), (0.9, 0.7, 0.3), (0.3, 0.4, 0.15)],
        z=0.85,
        power=4,
    )
    m.strut((1.2, 0, 0.1), (-0.3, 0, -1.2), 2.2, 0.4, HULL)
    m.loft(
        [
            (-5.0, 0.15, 0.12),
            (-3.4, 0.55, 0.45),
            (-1.4, 0.9, 0.7),
            (0.6, 0.95, 0.75),
            (1.4, 0.75, 0.55),
        ],
        z=-1.5,
        power=3.5,
    )
    m.box((1.42, 0, -1.5), (0.08, 1.1, 0.3), TEAL)
    for side in (1, -1):
        m.strut((-2.3, 0.6 * side, -1.3), (-3.2, 2.6 * side, 0.75), 1.5, 0.22)
        m.engine(-5.9, -1.2, 2.65 * side, 0.85, 0.4, 0.3)
    return m


def arrowhead():
    """No neck: a swept forward hull runs into the drive hull, engines low and wide."""
    m = Mesh()
    front = outline_of(
        [
            (6.2, 0),
            (5.2, 0.5),
            (2.6, 1.35),
            (0.0, 3.4),
            (-1.3, 3.35),
            (-0.9, 1.4),
            (-1.6, 0),
        ]
    )
    m.plate(front, 1.2, 0.5)
    m.windows(front, 1.2, 0.0, 2)
    m.loft(
        [(2.8, 0.15, 0.1), (1.6, 0.55, 0.28), (-0.4, 0.65, 0.3), (-1.0, 0.4, 0.15)],
        z=0.5,
        power=3,
    )
    m.loft(
        [
            (-4.8, 0.3, 0.12),
            (-3.2, 1.0, 0.45),
            (-0.8, 1.2, 0.6),
            (1.8, 0.7, 0.35),
            (3.0, 0.2, 0.1),
        ],
        z=-0.5,
        power=3,
    )
    m.box((-4.82, 0, -0.5), (0.06, 0.55, 0.14), AMBER)
    for side in (1, -1):
        m.strut((-2.0, 0.9 * side, -0.55), (-3.0, 3.6 * side, -0.95), 1.9, 0.2)
        m.engine(-5.6, -0.9, 3.75 * side, -0.95, 0.34, 0.34)
    return m


def crescent():
    """Furthest from the source: a horned bow, a thin spine and engines on a hoop."""
    m = Mesh()
    front = outline_of(
        [
            (2.8, 0),
            (3.3, 1.0),
            (5.0, 2.15),
            (4.3, 2.9),
            (2.4, 3.25),
            (0.4, 2.4),
            (-0.4, 0.9),
            (-0.5, 0),
        ],
        smooth=True,
    )
    m.plate(front, 1.0, 0.45, z=0.2)
    m.windows(front, 1.0, 0.2, 3)
    m.loft(
        [(2.3, 0.15, 0.1), (1.5, 0.55, 0.3), (0.2, 0.55, 0.3), (-0.3, 0.2, 0.1)],
        z=0.6,
        power=2.5,
    )
    m.loft([(-3.0, 0.4, 0.3), (-0.2, 0.45, 0.35), (0.6, 0.3, 0.2)], z=-0.15, power=3)
    m.loft(
        [(-6.0, 0.2, 0.2), (-4.8, 0.75, 0.65), (-3.0, 0.9, 0.8), (-2.0, 0.55, 0.45)],
        z=-0.6,
        power=2.6,
    )
    m.box((-6.02, 0, -0.6), (0.06, 0.3, 0.3), AMBER)
    for side in (1, -1):
        m.strut((-3.9, 0.55 * side, -0.5), (-4.0, 1.85 * side, 1.35), 1.4, 0.22)
        m.engine(-6.2, -1.8, 1.9 * side, 1.45, 0.38, 0.32)
    m.strut((-4.3, -1.6, 1.55), (-4.3, 1.6, 1.55), 0.6, 0.12)
    return m


def material(name, colour, emit=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*colour, 1)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*colour, 1)
    shader.inputs["Roughness"].default_value = 0.5
    if emit:
        shader.inputs["Emission Color"].default_value = (*colour, 1)
        shader.inputs["Emission Strength"].default_value = emit
    return mat


def main() -> None:
    if not bpy.app.background or "--" not in sys.argv:
        raise SystemExit("Use background mode and supply -- NEW_OUTPUT_DIRECTORY")
    out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    out.mkdir(parents=True, exist_ok=False)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    mats = [
        material("hull", (0.36, 0.42, 0.48)),
        material("trim", (0.18, 0.21, 0.26)),
        material("teal", (0.04, 0.75, 0.65), 2.5),
        material("amber", (1.0, 0.33, 0.03), 2.5),
        material("window", (1.0, 0.75, 0.4), 4.0),
    ]
    views = [
        Matrix.Identity(4),
        Matrix.Rotation(math.radians(-90), 4, "X"),
        Matrix.Rotation(math.radians(-62), 4, "X") @ Matrix.Rotation(math.radians(-42), 4, "Z"),
    ]

    def add(obj, location):
        obj.location = location
        scene.collection.objects.link(obj)
        return obj

    def label(text, location, size):
        curve = bpy.data.curves.new(text, "FONT")
        curve.body, curve.size = text, size
        curve.materials.append(material(text, (0.8, 0.82, 0.85), 1.0))
        add(bpy.data.objects.new(text, curve), location).visible_shadow = False

    ships = [
        ("1  Shield", shield),
        ("2  Arrowhead", arrowhead),
        ("3  Crescent", crescent),
    ]
    for row, (name, build) in enumerate(ships):
        data = build()
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(data.verts, [], data.faces)
        for mat in mats:
            mesh.materials.append(mat)
        mesh.polygons.foreach_set("material_index", data.mats)
        mesh.update()
        y = (1 - row) * 10.0
        centre = Vector([(min(a) + max(a)) / 2 for a in zip(*data.verts, strict=True)])
        for col, rotation in enumerate(views):
            obj = bpy.data.objects.new(f"{name} {col}", mesh)
            scene.collection.objects.link(obj)
            slot = Vector(((col - 1) * 14.0, y, 0))
            obj.matrix_world = Matrix.Translation(slot - rotation @ centre) @ rotation
        label(name, (-21.0, y + 4.4, 0), 0.8)
    for col, text in enumerate(("Top", "Side", "Three-quarter")):
        label(text, ((col - 1) * 14.0 - 1.5, 15.6, 0), 0.7)

    camera = bpy.data.cameras.new("camera")
    camera.type, camera.ortho_scale = "ORTHO", 45.0
    scene.camera = add(bpy.data.objects.new("camera", camera), (0, 0.6, 60))
    for name, energy, angles in (
        ("key", 3.0, (-35, -40, 0)),
        ("fill", 0.7, (30, 45, 0)),
    ):
        sun = bpy.data.lights.new(name, "SUN")
        sun.energy = energy
        add(bpy.data.objects.new(name, sun), (0, 0, 20)).rotation_euler = [
            math.radians(a) for a in angles
        ]
    world = bpy.data.worlds.new("space")
    world.use_nodes = True
    sky = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    sky.inputs["Color"].default_value = (0.012, 0.016, 0.028, 1)
    scene.world = world

    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.render.resolution_x, scene.render.resolution_y = 2400, 1700
    scene.view_settings.view_transform = "Standard"
    scene.render.filepath = "//Concepts.png"
    scene.render.use_stamp_filename = False
    scene.render.use_stamp_date = False
    scene.render.use_stamp = False
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from study_file import save

    save(out / "Concepts.blend", 34)
    for name, _ in ships:
        obj = scene.objects[f"{name} 0"]
        original = obj.matrix_world.copy()
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        obj.matrix_world = Matrix.Identity(4)
        result = bpy.ops.export_scene.gltf(
            filepath=str(out / (name.split()[-1] + ".glb")),
            export_format="GLB",
            use_selection=True,
            export_animations=False,
            export_cameras=False,
            export_lights=False,
            export_yup=True,
        )
        obj.matrix_world = original
        if "FINISHED" not in result:
            raise RuntimeError(f"Export failed for {name}")
    if "--render" in sys.argv:
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
