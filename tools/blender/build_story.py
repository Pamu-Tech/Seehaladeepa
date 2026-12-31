"""Builds the places and objects of the story missions in Blender: library, ship, trees, camp, animals.

Usage: blender --background --python build_story.py -- OUT_DIR [GROUP ...] [--sheet]
Groups: library ship nature camp animals props cave town. Everything is made here from simple shapes, with colours on the points and
soft shade baked in, so no texture files are needed. All designs are invented. Nothing copies a real artefact.
Units are metres. In Blender: x is east, y is north and z is up.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = Path(ARGS[0])
GROUPS = [a for a in ARGS[1:] if not a.startswith("--")] or ["library", "ship", "nature", "camp", "animals", "props", "cave", "town"]
rng = np.random.default_rng(7)
TAU = 2 * math.pi

WOOD, DARK, PALE = (0.30, 0.150, 0.065), (0.130, 0.060, 0.030), (0.52, 0.34, 0.18)
STONE, SAND, GOLD = (0.62, 0.45, 0.28), (0.74, 0.58, 0.36), (0.80, 0.48, 0.10)
LEAF, FRESH, DRY = (0.075, 0.205, 0.050), (0.19, 0.36, 0.07), (0.52, 0.42, 0.17)
BLUE, RED, CREAM, CLAY = (0.035, 0.085, 0.21), (0.42, 0.06, 0.035), (0.78, 0.68, 0.48), (0.50, 0.19, 0.085)


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Shape:
    """A pile of parts that becomes one mesh with colours."""

    def __init__(self):
        self.v, self.f, self.c, self.n = [], [], [], 0

    def add(self, v, f, colour, vary=0.10, matrix=None):
        v = np.asarray(v, float).reshape(-1, 3)
        if matrix is not None:
            m = np.array(matrix)
            v = v @ m[:3, :3].T + m[:3, 3]
        c = np.asarray(colour, float)
        if c.ndim == 1:
            c = np.tile(c * (1 + vary * (rng.random() * 2 - 1)), (len(v), 1))
        self.f += [tuple(int(i) + self.n for i in q) for q in f]
        self.v.append(v)
        self.c.append(c)
        self.n += len(v)
        return self

    def box(self, at, size, colour, turn=0.0, bevel=0.02, vary=0.12, tilt=(0, 0)):
        """A box with rounded edges. `turn` is around z, and `tilt` around x and y, in radians."""
        s = np.array(size, float) / 2
        b = min(bevel, *(s * 0.49))
        if bevel <= 0.012:  # Small parts get plain corners, which saves many triangles
            v = [(x * s[0], y * s[1], z * s[2]) for z in (-1, 1) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
            f = [(3, 2, 1, 0), (4, 5, 6, 7)] + [(j, (j + 1) % 4, (j + 1) % 4 + 4, j + 4) for j in range(4)]
            return self.add(self.turned(v, turn, tilt) + np.array(at), f, colour, vary)
        v = []
        for z, k in ((-s[2], b), (-s[2] + b, 0), (s[2] - b, 0), (s[2], b)):
            x, y = s[0] - k, s[1] - k
            v += [(x, y - b + k, z), (x - b + k, y, z), (-x + b - k, y, z), (-x, y - b + k, z), (-x, -y + b - k, z), (-x + b - k, -y, z), (x - b + k, -y, z), (x, -y + b - k, z)]
        f = [tuple(range(7, -1, -1)), tuple(range(24, 32))]
        for r in range(3):
            for j in range(8):
                k = (j + 1) % 8
                f.append((r * 8 + j, r * 8 + k, r * 8 + 8 + k, r * 8 + 8 + j))
        return self.add(self.turned(v, turn, tilt) + np.array(at), f, colour, vary)

    @staticmethod
    def turned(v, turn, tilt):
        v = np.array(v, float)
        for axis, a in ((0, tilt[0]), (1, tilt[1]), (2, turn)):
            if a:
                i, j = [(1, 2), (2, 0), (0, 1)][axis]
                x, y = v[:, i].copy(), v[:, j].copy()
                v[:, i], v[:, j] = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
        return v

    def lathe(self, at, profile, colour, sides=16, vary=0.08, squash=1.0):
        """Turned shapes. The profile is a list of (radius, height)."""
        a = np.linspace(0, TAU, sides, endpoint=False)
        rows = np.array([np.c_[np.cos(a) * r, np.sin(a) * r * squash, np.full(sides, z)] for r, z in profile])
        return self.grid(rows + np.array(at), colour, vary=vary, closed=True)

    def grid(self, rows, colour, vary=0.0, closed=False, flip=False):
        r, c = rows.shape[:2]
        f = []
        for i in range(r - 1):
            for j in range(c if closed else c - 1):
                k = (j + 1) % c
                q = (i * c + j, i * c + k, (i + 1) * c + k, (i + 1) * c + j)
                f.append(q[::-1] if flip else q)
        colour = np.asarray(colour, float)
        return self.add(rows.reshape(-1, 3), f, colour.reshape(-1, 3) if colour.ndim > 1 else colour, vary)

    def tube(self, path, radius, colour, sides=8, vary=0.08):
        p = np.asarray(path, float)
        radius = np.broadcast_to(radius, len(p))
        t = np.gradient(p, axis=0)
        t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
        up = np.array([0, 0, 1.0]) if abs(t[0][2]) < 0.9 else np.array([1.0, 0, 0])
        a = np.linspace(0, TAU, sides, endpoint=False)
        rows = []
        for q, d, r in zip(p, t, radius):
            s = np.cross(up, d)
            s /= np.linalg.norm(s) + 1e-9
            up = np.cross(d, s)
            rows.append(q + r * (np.cos(a)[:, None] * s + np.sin(a)[:, None] * up))
        n = self.n
        self.grid(np.array(rows), colour, vary, closed=True)
        self.f += [tuple(range(n + sides - 1, n - 1, -1)), tuple(range(self.n - sides, self.n))]
        return self

    def blob(self, at, size, colour, rough=0.12, seg=12, rows=8, seed=None, top=None):
        """An uneven ball: leaves, stones, bundles. `top` colours the upper side."""
        r = np.random.default_rng(seed if seed is not None else rng.integers(1 << 30))
        ph = r.random(6) * TAU
        pts = []
        for i in range(rows + 1):
            t = math.pi * i / rows
            a = np.linspace(0, TAU, seg, endpoint=False)
            d = np.c_[math.sin(t) * np.cos(a), math.sin(t) * np.sin(a), np.full(seg, math.cos(t))]
            k = 1 + rough * (np.sin(d[:, 0] * 4 + ph[0]) * np.sin(d[:, 1] * 4 + ph[1]) + 0.6 * np.sin(d[:, 2] * 6 + ph[2] + d[:, 0] * 5))
            pts.append(d * k[:, None])
        p = np.array(pts)
        c = np.asarray(colour, float) * (1 + 0.10 * (r.random() * 2 - 1))
        cols = np.tile(c, (rows + 1, seg, 1))
        if top is not None:
            w = smooth(-0.3, 0.9, p[:, :, 2])[..., None]
            cols = cols * (1 - w) + np.array(top) * w
        return self.grid(p * np.array(size) + np.array(at), cols, closed=True, flip=True)

    def object(self, name, soft=False, shade=True, keep=False, rough=0.85, metal=0.0, both=False, glow=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(q) for q in np.concatenate(self.v)], [], self.f)
        me.validate()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        c = np.concatenate(self.c)
        a = me.color_attributes.new("Col", "BYTE_COLOR", "POINT")
        a.data.foreach_set("color", np.c_[np.clip(c, 0, 1), np.ones(len(c))].ravel().astype(np.float32))
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        if not soft:
            me.set_sharp_from_angle(angle=math.radians(38))
        me.materials.append(material(rough, metal, both, glow))
        o["shade"] = shade
        return o


MATS = {}


def material(rough, metal, both, glow):
    k = (rough, metal, both, glow)
    if k in MATS:
        return MATS[k]
    m = bpy.data.materials.new(f"m{len(MATS)}{'_glow' if glow else ''}")
    m.use_nodes = True
    n = m.node_tree
    b = n.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
    a = n.nodes.new("ShaderNodeVertexColor")
    a.layer_name = "Col"
    n.links.new(a.outputs["Color"], b.inputs["Base Color"])
    if glow:
        b.inputs["Emission Color"].default_value = (*glow, 1)
        b.inputs["Emission Strength"].default_value = 1.0
    m.use_backface_culling = not both
    MATS[k] = m
    return m


def shade(distance=1.2, strength=0.75):
    """Bakes soft shade between the parts into the colours."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 24
    if sc.world is None:
        sc.world = bpy.data.worlds.new("w")
    sc.world.light_settings.distance = distance
    for o in [o for o in sc.collection.objects if o.type == "MESH" and o.get("shade")]:
        me = o.data
        ao = me.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
        me.color_attributes.active_color = ao
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        n = len(me.vertices)
        a, c = np.empty(n * 4, np.float32), np.empty(n * 4, np.float32)
        me.color_attributes["AO"].data.foreach_get("color", a)
        me.color_attributes["Col"].data.foreach_get("color", c)
        a, c = a.reshape(-1, 4), c.reshape(-1, 4)
        k = 1 - strength * (1 - np.clip(a[:, :1], 0, 1))
        c[:, :3] *= k * np.array([1.0, 0.97, 0.94]) ** (1 - k)  # Shade is a little warmer than black
        me.color_attributes["Col"].data.foreach_set("color", c.ravel())
        me.color_attributes.remove(me.color_attributes["AO"])
        me.color_attributes.active_color = me.color_attributes["Col"]


def save(name):
    for o in bpy.context.scene.collection.objects:
        if "shade" in o:
            del o["shade"]
    bpy.ops.export_scene.gltf(filepath=str(OUT / f"{name}.glb"), export_format="GLB", export_yup=True, export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_texcoords=False, export_extras=False)


# --- The library -----------------------------------------------------------------------------------------------

def leafbook(s, at, turn, long, wide, high, cover, leaves=CREAM, wrap=None, ribbons=()):
    """A palm-leaf book: long thin leaves between two boards, held by a cord. The leaves are blank."""
    c, q = math.cos(turn), math.sin(turn)
    put = lambda x, y, z: (at[0] + x * c - y * q, at[1] + x * q + y * c, at[2] + z)
    n = max(4, int(high / 0.014))
    s.box(put(0, 0, 0.012), (long, wide, 0.024), cover, turn, 0.006)
    for i in range(n):
        s.box(put(rng.normal(0, 0.002), rng.normal(0, 0.0015), 0.026 + (i + 0.5) * high / n), (long * 0.975, wide * 0.93, high / n * 0.78), leaves, turn, 0.001, 0.14)
    s.box(put(0, 0, 0.040 + high), (long, wide, 0.024), cover, turn, 0.006)
    for x in (-long * 0.22, long * 0.22):
        s.box(put(x, 0, 0.026 + high / 2), (0.014, wide * 1.04, high + 0.062), wrap or RED, turn, 0.003)
    for i, col in enumerate(ribbons):
        s.box(put(long * (0.5 + 0.03), wide * (-0.3 + 0.2 * i), 0.03 + high * (0.2 + 0.18 * i)), (0.09, 0.014, 0.003), col, turn, 0.001)


def lamp(s, at, height=1.25):
    """A standing brass oil lamp."""
    s.lathe(at, [(0, 0), (0.17, 0), (0.17, 0.03), (0.06, 0.07), (0.028, 0.14), (0.028, height * 0.45), (0.055, height * 0.47), (0.028, height * 0.5), (0.024, height - 0.12), (0.05, height - 0.10), (0.15, height - 0.03), (0.155, height), (0.13, height - 0.005), (0.03, height - 0.05), (0.022, height + 0.10), (0.03, height + 0.13), (0, height + 0.17)], GOLD, 18)


def library():
    w, d, h = 6.4, 5.2, 4.6  # Half width, half depth, height
    room = Shape()
    # Floor boards, cut small enough to take the shade.
    for i, x in enumerate(np.arange(-w, w, 0.32)):
        y = -d + (i * 1.7) % 1.3 - 1.3
        while y < d:
            a, b = max(y, -d), min(y + 1.3, d)
            if b - a > 0.05:
                room.box((x + 0.16, (a + b) / 2, -0.03), (0.312, b - a - 0.006, 0.06), WOOD, 0, 0.006, 0.22)
            y += 1.3
    # Stone walls in courses. The gaps are the windows, the time door and the way in.
    def wall(length, place, holes):
        course = 0.46
        for r in range(int(h / course) + 1):
            x = -length - (r % 2) * 0.4
            while x < length:
                a, b = max(x, -length), min(x + 0.8, length)
                z = (r + 0.5) * course
                x += 0.8
                parts = [(a, b)]
                for hx, hw, z0, z1, arch in holes:
                    half = hw
                    if z > z1 - arch and arch:
                        half = hw * math.sqrt(max(0, 1 - ((z - (z1 - arch)) / arch) ** 2))
                    if not z0 < z < z1 or half <= 0:
                        continue
                    parts = [q for (p0, p1) in parts for q in ((p0, min(p1, hx - half)), (max(p0, hx + half), p1)) if q[1] - q[0] > 0.03]
                for p0, p1 in parts:
                    place((p0 + p1) / 2, z, p1 - p0 - 0.012, course - 0.012)
    tone = lambda z: tuple(np.array(SAND) * (0.86 + 0.05 * z / h) * (0.94 + 0.12 * rng.random()))
    wall(w, lambda x, z, a, b: room.box((x, d + 0.2, z), (a, 0.4, b), tone(z), 0, 0.03, 0.05), [(0, 1.45, -1, 3.75, 1.45)])
    wall(w, lambda x, z, a, b: room.box((x, -d - 0.2, z), (a, 0.4, b), tone(z), 0, 0.03, 0.05), [])
    side = [(-2.6, 0.62, 1.5, 3.6, 0.62), (0.0, 0.62, 1.5, 3.6, 0.62), (2.6, 0.62, 1.5, 3.6, 0.62)]
    wall(d, lambda y, z, a, b: room.box((w + 0.2, y, z), (0.4, a, b), tone(z), 0, 0.03, 0.05), side)
    wall(d, lambda y, z, a, b: room.box((-w - 0.2, y, z), (0.4, a, b), tone(z), 0, 0.03, 0.05), [])
    # Dark mortar behind the stones, so that no light comes through the joints.
    mortar = tuple(np.array(SAND) * 0.42)
    back = lambda at, size: room.box(at, size, mortar, 0, 0.001, 0)
    back((0, -d - 0.24, h / 2), (2 * w + 1, 0.3, h + 0.5))
    back((-w - 0.24, 0, h / 2), (0.3, 2 * d + 1, h + 0.5))
    for k in (-1, 1):
        back((k * (1.45 + w + 0.5) / 2, d + 0.24, h / 2), (w + 0.5 - 1.45, 0.3, h + 0.5))
    back((0, d + 0.24, (3.75 + h + 0.25) / 2), (3.0, 0.3, h + 0.25 - 3.75))
    back((w + 0.24, 0, 0.75), (0.3, 2 * d + 1, 1.5))
    back((w + 0.24, 0, (3.6 + h + 0.25) / 2), (0.3, 2 * d + 1, h + 0.25 - 3.6))
    for a, b in ((-d - 0.5, -3.22), (-1.98, -0.62), (0.62, 1.98), (3.22, d + 0.5)):
        back((w + 0.24, (a + b) / 2, 2.55), (0.3, b - a, 2.2))
    back((0, 0, h + 0.14), (2 * w + 1, 2 * d + 1, 0.06))
    # Ceiling: boards on heavy beams.
    for x in np.arange(-w, w, 0.8):
        room.box((x + 0.4, 0, h + 0.05), (0.79, 2 * d, 0.08), DARK, 0, 0.01, 0.2)
    for y in np.linspace(-d + 0.7, d - 0.7, 5):
        room.box((0, y, h - 0.13), (2 * w, 0.26, 0.28), WOOD, 0, 0.03)
        for x in (-w + 0.14, w - 0.14):
            room.box((x, y, h - 0.62), (0.2, 0.2, 0.9), WOOD, 0, 0.03)
            room.box((x * 0.955, y, h - 0.40), (0.55, 0.16, 0.16), WOOD, 0, 0.03, tilt=(0, 0.7 if x > 0 else -0.7))
    for y in (-d, d):
        room.box((0, y - np.sign(y) * 0.06, 0.12), (2 * w, 0.12, 0.24), WOOD, 0, 0.02) if y < 0 else None
    # Window bars
    for y in (-2.6, 0, 2.6):
        for k in (-0.31, 0, 0.31):
            room.box((w + 0.2, y + k, 2.5), (0.05, 0.05, 2.2), DARK, 0, 0.01)
        room.box((w + 0.12, y, 1.46), (0.62, 1.4, 0.09), WOOD, 0, 0.02)
    room.object("room")

    shelf = Shape()
    cloths = [(0.55, 0.12, 0.05), (0.08, 0.16, 0.30), (0.72, 0.42, 0.10), (0.13, 0.27, 0.16), (0.40, 0.10, 0.20), (0.70, 0.60, 0.42)]
    def shelves(x, y, turn, wide):
        c, q = math.cos(turn), math.sin(turn)
        put = lambda a, b, z: (x + a * c - b * q, y + a * q + b * c, z)
        for a in (-wide / 2, 0, wide / 2):
            shelf.box(put(a, 0, 1.55), (0.07, 0.42, 3.1), WOOD, turn, 0.012)
        for k, z in enumerate(np.arange(0.15, 3.2, 0.49)):
            shelf.box(put(0, 0, z), (wide + 0.07, 0.42, 0.045), WOOD, turn, 0.01)
            if z > 3:
                continue
            for half in (-1, 1):
                a = -wide / 4 + 0.02
                while a < wide / 4 - 0.12:
                    b = 0.13 + 0.12 * rng.random()
                    if rng.random() < 0.90:
                        high = 0.10 + 0.24 * rng.random()
                        col = cloths[rng.integers(len(cloths))]
                        at = put(half * wide / 4 + a + b / 2, 0.02, z + 0.023 + high / 2)
                        if rng.random() < 0.62:  # Wrapped bundles, seen from the end
                            for m in range(int(high / 0.075)):
                                up = z + 0.06 + m * 0.075  # A roll with six sides, seen from its end
                                ends = [[(at[0] + u * b * c - e * q, at[1] + u * b * q + e * c, up + k) for u, k in ((0.46, 0), (0.33, 0.035), (-0.33, 0.035), (-0.46, 0), (-0.33, -0.035), (0.33, -0.035))] for e in (0.185, -0.185)]
                                shelf.add(ends[0] + ends[1], [tuple(range(6)), tuple(range(11, 5, -1))] + [(j, j + 6, (j + 1) % 6 + 6, (j + 1) % 6) for j in range(6)], cloths[rng.integers(len(cloths))], 0.25)
                        else:
                            shelf.lathe((at[0], at[1], z + 0.023), [(0, 0), (b * 0.30, 0), (b * 0.46, high * 0.4), (b * 0.26, high * 0.8), (b * 0.32, high)], CLAY, 10, 0.3)
                    a += b
        shelf.box(put(0, 0.02, 3.18), (wide + 0.2, 0.5, 0.09), WOOD, turn, 0.02)
    shelves(-w + 0.23, -2.3, math.pi / 2, 4.2)
    shelves(-w + 0.23, 2.5, math.pi / 2, 4.2)
    shelves(-4.1, -d + 0.23, 0, 3.6)
    shelves(4.1, -d + 0.23, 0, 3.6)
    shelf.object("shelves")

    # The time door: three stone rings with waves, leaves and stars. Plain shapes, not copied from any monument.
    door = Shape()
    for r0, r1, y, col in ((1.42, 1.72, 0.12, STONE), (1.72, 1.98, 0.05, SAND), (1.98, 2.20, -0.02, STONE)):
        for side_ in (-1, 1):
            for z in np.arange(0, 2.3, 0.46):
                door.box((side_ * (r0 + r1) / 2, d - y - 0.06, z + 0.23), (r1 - r0 - 0.01, 0.34, 0.45), col, 0, 0.03)
        n = 15
        for i in range(n):
            a = math.pi * (i + 0.5) / n
            r = (r0 + r1) / 2
            door.box((r * math.cos(a), d - y - 0.06, 2.3 + r * math.sin(a)), (r1 - r0 - 0.01, 0.34, math.pi * r / n * 1.0), col, 0, 0.03, tilt=(0, -a))
    for i in range(13):
        a = math.pi * i / 12
        door.lathe((1.85 * math.cos(a), d - 0.34, 2.3 + 1.85 * math.sin(a)), [(0, 0)], GOLD, 6)
        door.blob((1.85 * math.cos(a), d - 0.30, 2.3 + 1.85 * math.sin(a)), (0.062, 0.05, 0.062), GOLD, 0.0, 10, 6)
    for k in range(3):
        door.box((0, d - 0.10 - 0.32 * k, 0.30 - 0.12 * k), (3.0 + 0.5 * k, 0.36, 0.12), SAND, 0, 0.03)
    door.object("door")

    # Table in the middle with a raised frame for the map, and four stands for the books.
    t = Shape()
    t.box((0, 0.2, 0.74), (2.9, 1.9, 0.10), WOOD, 0, 0.03)
    for x in (-1.45, 1.45):
        t.box((x, 0.2, 0.83), (0.10, 1.98, 0.12), DARK, 0, 0.02)
    for y in (-0.75, 1.15):
        t.box((0, y, 0.83), (2.9, 0.10, 0.12), DARK, 0, 0.02)
    for x in (-1.2, 1.2):
        for y in (-0.5, 0.9):
            t.lathe((x, y, 0), [(0, 0), (0.09, 0), (0.11, 0.08), (0.06, 0.16), (0.10, 0.36), (0.06, 0.56), (0.09, 0.70)], WOOD, 12)
    t.object("table")
    stand = Shape()
    for x, y, a in ((-3.1, 1.9, 0.5), (3.1, 1.9, -0.5), (-3.1, -1.9, math.pi - 0.5), (3.1, -1.9, math.pi + 0.5)):
        stand.lathe((x, y, 0), [(0, 0), (0.30, 0), (0.30, 0.06), (0.14, 0.12), (0.08, 0.30), (0.12, 0.52), (0.07, 0.74), (0.20, 0.88)], WOOD, 14)
        stand.box((x, y, 0.92), (0.98, 0.46, 0.07), WOOD, a, 0.02)
    stand.object("stands")

    # Four different books. The stand is at the origin of each.
    b = Shape(); leafbook(b, (0, 0, 0), 0, 0.50, 0.085, 0.055, DARK, (0.62, 0.48, 0.28), (0.10, 0.17, 0.28)); b.object("book_dipavamsa", shade=False)
    b = Shape(); leafbook(b, (0, 0, 0), 0, 0.72, 0.115, 0.12, GOLD, CREAM, RED)
    for x in (-0.3, -0.1, 0.1, 0.3):
        b.blob((x, 0, 0.183), (0.03, 0.03, 0.008), RED, 0, 10, 6)
    b.object("book_mahavamsa", shade=False)
    b = Shape(); leafbook(b, (0, 0, 0), 0, 0.62, 0.115, 0.20, (0.10, 0.20, 0.17), CREAM, GOLD, ((0.6, 0.1, 0.05), (0.75, 0.5, 0.1), (0.1, 0.25, 0.45), (0.2, 0.4, 0.15))); b.object("book_commentary", shade=False)
    b = Shape(); leafbook(b, (0, 0, 0), 0, 0.46, 0.10, 0.09, WOOD, CREAM, GOLD)
    b.box((0, 0, 0.075), (0.30, 0.125, 0.15), (0.45, 0.10, 0.14), 0, 0.03)
    b.object("book_stories", shade=False)

    more = Shape()
    for x, y in ((-2.3, 4.35), (2.3, 4.35), (-5.7, 0.1), (5.6, -4.4)):
        lamp(more, (x, y, 0), 1.35)
    more.object("lamps", rough=0.35, metal=0.75)
    extra = Shape()
    for x, y, r in ((-5.6, 4.6, 0.34), (5.75, 1.3, 0.30), (5.7, -1.3, 0.26), (-1.6, -4.7, 0.32)):
        extra.lathe((x, y, 0), [(0, 0), (r * 0.55, 0), (r * 0.98, r * 0.6), (r, r * 0.95), (r * 0.55, r * 1.6), (r * 0.62, r * 1.8), (r * 0.5, r * 1.78), (r * 0.4, r * 1.4)], CLAY, 18)
    for x, y, r in ((-5.6, 4.6, 0.34), (5.75, 1.3, 0.30)):  # Plants
        for i in range(11):
            a, l = i * 2.4, 0.7 + 0.4 * rng.random()
            path = [(x + math.cos(a) * l * t_, y + math.sin(a) * l * t_ * 0.8, r * 1.6 + l * 1.1 * t_ - 0.75 * l * t_ ** 2.4) for t_ in np.linspace(0, 1, 7)]
            p = np.array(path)
            side_ = np.array([-math.sin(a), math.cos(a), 0])
            wide = 0.10 * np.sin(np.linspace(0.25, math.pi, 7))[:, None]
            extra.grid(np.stack([p - side_ * wide, p + [0, 0, 0.012], p + side_ * wide], 1), LEAF if i % 2 else FRESH)
    # A stool, rolled mats and a low writing desk
    extra.lathe((-2.0, -3.4, 0), [(0, 0.42), (0.24, 0.42), (0.26, 0.38), (0.16, 0.30), (0.12, 0.18), (0.20, 0.0), (0, 0)][::-1], WOOD, 14)
    extra.box((2.2, -3.9, 0.36), (1.2, 0.6, 0.06), WOOD, 0.15, 0.02)
    for a, b_ in ((-0.5, -0.22), (0.5, -0.22), (-0.5, 0.22), (0.5, 0.22)):
        extra.box((2.2 + a, -3.9 + b_, 0.17), (0.07, 0.07, 0.34), WOOD, 0.15, 0.01)
    leafbook(extra, (2.05, -3.9, 0.39), 0.4, 0.5, 0.08, 0.05, DARK)
    for k in range(4):
        extra.tube([(5.95 - 0.02 * k, -2.9 + 0.17 * k, 0), (6.15, -2.9 + 0.17 * k, 1.1 + 0.12 * k)], 0.065, cloths[k], 10)
    extra.object("extras", both=True)
    rug = Shape()
    n = 40
    for r0, r1, col in ((0, 1.6, (0.33, 0.05, 0.04)), (1.6, 1.75, GOLD), (1.75, 2.35, BLUE), (2.35, 2.5, GOLD), (2.5, 2.7, (0.33, 0.05, 0.04))):
        a = np.linspace(0, TAU, n, endpoint=False)
        rug.grid(np.array([np.c_[np.cos(a) * r * 1.35, 0.2 + np.sin(a) * r, np.full(n, 0.012)] for r in np.linspace(r1, max(r0, 0.01), 4)]), col, closed=True, flip=True)
    rug.object("rug", rough=1.0, both=True)
    # A simple shape that stops the player.
    solid = Shape()
    for at, size in (((0, d + 0.1, 2), (2 * w, 0.4, 4)), ((0, -d + 0.05, 2), (2 * w, 0.9, 4)), ((w + 0.1, 0, 2), (0.4, 2 * d, 4)), ((-w + 0.2, 0, 2), (0.9, 2 * d, 4)), ((0, 0.2, 0.5), (3.0, 2.0, 0.9))):
        solid.box(at, size, STONE, 0, 0.001, 0)
    solid.object("library_solid", shade=False)
    shade(1.6, 0.85)
    save("library")


# --- The ship --------------------------------------------------------------------------------------------------

def ship():
    L, B = 7.2, 2.15  # Half length and half width
    n = 34
    def section(t):
        """Half outline at a place along the ship, from the keel to the rail. t runs from -1, stern, to 1, bow."""
        full = (1 - abs(t) ** (2.6 if t > 0 else 3.6)) ** 0.75
        width = B * max(full, 0.02)
        keel = -1.15 + 1.5 * abs(t) ** 5
        rail = 1.25 + 1.15 * max(t, 0) ** 2.4 + 0.85 * max(-t, 0) ** 3
        u = np.linspace(0, 1, 10)
        y = width * np.sin(u * math.pi / 2) ** 0.62
        z = keel + (rail - keel) * (1 - np.cos(u * math.pi / 2)) ** 0.85
        x = t * L + (0.75 if t > 0 else -0.25) * abs(t) ** 6 * u
        return np.c_[np.full(10, 1.0) * x, y, z]
    ts = np.sin(np.linspace(-math.pi / 2, math.pi / 2, n))
    half = np.array([section(t) for t in ts])
    s = Shape()
    for sign in (1, -1):
        p = half * [1, sign, 1]
        inner = p * [0.985, 0.94, 1]
        cols = np.zeros((n, 10, 3))
        for k in range(10):
            cols[:, k] = np.array(WOOD if k % 2 else (0.36, 0.19, 0.085)) * (1 if k < 9 else 0.8)
        cols[:, 7] = RED
        cols[:, 8] = GOLD
        s.grid(p, cols, flip=sign < 0)
        s.grid(inner, np.tile(np.array(WOOD) * 0.8, (n, 10, 1)), flip=sign > 0)
        s.tube(p[:, 9] + [0, -0.03 * sign, 0.02], 0.085, DARK, 8)
        for k in (3, 5, 6):  # Rubbing strakes
            s.tube(p[2:-2, k] * [1, 1.008, 1], 0.035, DARK, 6)
    # Deck
    deck = 0.62
    for y in np.arange(-B, B, 0.27):
        xs = [t * L for t in np.linspace(-0.97, 0.95, 60) if np.interp(deck, section(t)[:, 2], section(t)[:, 1]) * 0.95 > abs(y + 0.135) + 0.1]
        if xs:
            a = min(xs)
            while a < max(xs) - 0.1:
                b = min(a + 2.3, max(xs))
                s.box(((a + b) / 2, y + 0.135, deck - 0.03), (b - a - 0.01, 0.262, 0.06), PALE, 0, 0.008, 0.2)
                a = b
    # Bow and stern posts, with a plain curl
    s.tube([(L * 0.93, 0, 0.2), (L * 1.03, 0, 1.4), (L * 1.10, 0, 2.6), (L * 1.10, 0, 3.15), (L * 1.055, 0, 3.4), (L * 1.02, 0, 3.22), (L * 1.04, 0, 3.05)], [0.20, 0.19, 0.16, 0.14, 0.12, 0.09, 0.05], DARK, 10)
    s.tube([(-L * 0.95, 0, 0.3), (-L * 1.02, 0, 1.6), (-L * 1.06, 0, 2.7), (-L * 1.03, 0, 3.1)], [0.18, 0.17, 0.13, 0.07], DARK, 10)
    # A raised place for the helmsman
    s.box((-5.2, 0, 0.92), (1.9, 2.2, 0.08), PALE, 0, 0.02)
    s.box((-4.2, 0, 0.77), (0.24, 1.5, 0.24), WOOD, 0, 0.02)
    # Mast, ropes, steering oar
    s.tube([(0.7, 0, 0.0), (0.7, 0, 4.0), (0.72, 0, 8.3)], [0.15, 0.13, 0.08], WOOD, 12)
    s.blob((0.72, 0, 8.4), (0.14, 0.14, 0.14), GOLD, 0, 10, 6)
    s.tube([(0.86, -3.0, 7.35), (0.86, 0, 7.55), (0.86, 3.0, 7.35)], [0.05, 0.09, 0.05], WOOD, 8)
    s.tube([(0.92, -2.8, 2.75), (0.92, 0, 2.68), (0.92, 2.8, 2.75)], [0.045, 0.07, 0.045], WOOD, 8)
    for x, y, z in ((6.9, 0, 2.7), (-6.9, 0, 2.5), (-1.9, 1.95, 1.28), (-1.9, -1.95, 1.28), (2.9, 1.8, 1.34), (2.9, -1.8, 1.34)):
        a = np.linspace(0, 1, 8)[:, None]
        p = np.array([0.72, 0, 8.0]) * (1 - a) + np.array([x, y, z]) * a
        p[:, 2] -= 0.22 * np.sin(a[:, 0] * math.pi)
        s.tube(p, 0.018, DRY, 5)
    s.tube([(-6.5, 1.55, 1.9), (-6.75, 1.72, 0.3), (-6.95, 1.85, -0.9)], 0.055, WOOD, 8)
    s.box((-6.93, 1.84, -0.75), (0.34, 0.05, 1.1), WOOD, 0, 0.02)
    s.tube([(-6.5, 1.55, 1.9), (-5.6, 0.9, 1.95)], 0.035, DARK, 6)
    # Cargo
    for x, y, r in ((2.6, 0.9, 0.30), (3.1, 0.45, 0.26), (3.2, 1.0, 0.22), (-1.6, -1.3, 0.28)):
        s.lathe((x, y, deck), [(0, 0), (r * 0.5, 0), (r, r * 0.9), (r * 0.9, r * 1.4), (r * 0.45, r * 1.8), (r * 0.55, r * 2.0), (r * 0.4, r * 1.95)], CLAY, 14)
    for x, y, z, a in ((2.7, -0.9, 0.25, 0.2), (3.35, -0.75, 0.22, -0.3), (2.85, -0.85, 0.66, 0.5)):
        s.box((x, y, deck + z), (0.62, 0.5, 0.42), WOOD, a, 0.02)
        s.box((x, y, deck + z), (0.10, 0.52, 0.44), DARK, a, 0.01)
    for k in range(5):
        a = np.linspace(0, TAU, 20)
        s.tube(np.c_[-2.6 + 0.30 * np.cos(a), 1.0 + 0.30 * np.sin(a), np.full(20, deck + 0.03 + 0.055 * k)], 0.032, DRY, 6)
    for x, y, c in ((-0.6, 1.45, (0.55, 0.12, 0.05)), (-0.1, 1.55, (0.1, 0.2, 0.32)), (4.4, 0.0, (0.60, 0.42, 0.2))):
        s.blob((x, y, deck + 0.17), (0.38, 0.27, 0.19), c, 0.10, 12, 7)
    s.object("ship")
    shade(1.4, 0.8)
    # The sail moves in the game, so it is a separate sheet. Its sun is cut as rings, so that its edge is round.
    sail = Shape()

    def cloth(u, v, out=0.0):
        return (0.95 + 1.0 * math.sin(v * math.pi) * (1 - 0.55 * u * u) + out, u * (2.85 - 0.12 * math.sin(v * math.pi)), 7.38 - 4.62 * v - 0.12 * u * u)

    m, k = 20, 43
    p = np.array([[cloth(u, v) for u in np.linspace(-1, 1, k)] for v in np.linspace(0, 1, m)])
    c = np.array([[np.array((0.80, 0.66, 0.42)) * (0.93 + 0.07 * math.cos(j * math.pi / 3.5)) for j in range(k)] for _ in range(m)])
    sail.grid(p, c)
    around = np.linspace(0, TAU, 40, endpoint=False)
    for out in (0.015, -0.015):
        for inner, outer, colour in ((0.02, 1.12, (0.62, 0.10, 0.04)), (1.12, 1.34, GOLD)):
            rows = [[cloth(r * math.cos(a) / 2.8, 0.46 + r * math.sin(a) / 4.6, out) for a in around] for r in np.linspace(inner, outer, 7 if inner < 1 else 2)]
            sail.grid(np.array(rows), colour, closed=True)
    sail.object("sail", soft=True, shade=False, both=True)
    save("ship")


# --- Trees and plants ------------------------------------------------------------------------------------------

def frond(s, base, a, lift, length, colour, parts=9, wide=0.34, drop=1.0):
    t = np.linspace(0, 1, parts)
    out = np.array([math.cos(a), math.sin(a), 0])
    side = np.array([-math.sin(a), math.cos(a), 0])
    p = np.array(base) + out * (length * t * (1 - 0.18 * t))[:, None] + np.array([0, 0, 1.0]) * (length * (lift * t - drop * t ** 2.2))[:, None]
    w = wide * np.sin(np.clip(t * 1.05 + 0.10, 0, 1) * math.pi) ** 0.7
    w[1::2] *= 0.72  # A toothed edge reads as leaflets
    sag = np.array([0, 0, -1.0]) * (w * 0.62)[:, None]
    c = np.array(colour)
    cols = np.stack([np.tile(c * 0.86, (parts, 1)), np.tile(c * 1.22, (parts, 1)), np.tile(c * 0.86, (parts, 1))], 1)
    s.grid(np.stack([p - side * w[:, None] + sag, p, p + side * w[:, None] + sag], 1), cols)


def palm(name, height, bend, fronds, sides, parts):
    s = Shape()
    k = 13 if sides > 6 else 6
    t = np.linspace(0, 1, k)
    path = np.c_[bend * t ** 1.8, 0.12 * bend * np.sin(t * 3), height * t]
    s.tube(path, 0.19 - 0.08 * t + 0.10 * (1 - t) ** 6, np.array((0.36, 0.24, 0.145)), sides)
    if sides > 6:
        for q in np.linspace(0.06, 0.95, 15):
            c = [np.interp(q, t, path[:, i]) for i in range(3)]
            r = 0.205 - 0.08 * q + 0.10 * (1 - q) ** 6
            s.lathe(c, [(r, -0.03), (r + 0.022, 0.0), (r, 0.03)], (0.27, 0.17, 0.10), sides)
    top = path[-1]
    for i in range(fronds):
        a = i * 2.399 + 0.3
        ring = i / fronds
        frond(s, top, a, 0.75 - 0.85 * ring, 2.7 + 0.5 * math.sin(i * 1.7), (LEAF, FRESH, (0.12, 0.27, 0.06))[i % 3], parts, 0.42, 0.80)
    if sides > 6:
        for i in range(5):
            a = i * 1.3
            s.blob((top[0] + 0.24 * math.cos(a), 0.24 * math.sin(a), top[2] - 0.22), (0.14, 0.14, 0.16), (0.24, 0.26, 0.07), 0, 8, 6)
    return s.object(name, soft=True, both=True)


def tree(name, height, crown, seed, detail):
    """A round broad-leaved tree. The species is not named, because none is claimed."""
    global rng
    rng = np.random.default_rng(seed)
    s = Shape()
    sides = 9 if detail else 5
    lean = rng.normal(0, 0.25, 2)
    trunk = np.array([[0, 0, -0.2], [0.05, 0, height * 0.2], [lean[0] * 0.5, lean[1] * 0.5, height * 0.45], [lean[0], lean[1], height * 0.70]])
    s.tube(trunk, [0.42, 0.25, 0.20, 0.13], (0.23, 0.135, 0.08), sides)
    if detail:
        for i in range(5):  # Roots
            a = i * TAU / 5 + rng.random()
            s.tube([(0.12 * math.cos(a), 0.12 * math.sin(a), 0.5), (0.4 * math.cos(a), 0.4 * math.sin(a), 0.16), (0.8 * math.cos(a), 0.8 * math.sin(a), -0.1)], [0.13, 0.11, 0.04], (0.21, 0.125, 0.075), 6)
    n = 9 if detail else 5
    for i in range(n):
        a, r = i * 2.4, crown * (0.62 if i else 0) * (0.75 + 0.35 * rng.random())
        c = (lean[0] + r * math.cos(a), lean[1] + r * math.sin(a), height * (0.92 if not i else 0.68 + 0.18 * rng.random()))
        size = crown * (0.62 if not i else 0.42 + 0.16 * rng.random())
        if detail:
            s.tube([trunk[2] + (trunk[3] - trunk[2]) * rng.random(), np.array(c) - [0, 0, size * 0.3]], [0.09, 0.04], (0.23, 0.135, 0.08), 5)
        s.blob(c, (size, size, size * 0.72), np.array(LEAF) * 0.72, 0.17, 13 if detail else 8, 9 if detail else 5, top=np.array(FRESH) * (0.85 + 0.35 * rng.random()))
        if detail:  # Leaf clumps that break the outline
            for k in range(13):
                d = rng.normal(0, 1, 3)
                d[2] = abs(d[2]) * 0.8 - 0.15
                d /= np.linalg.norm(d)
                q = np.array(c) + d * size * [1, 1, 0.72]
                s.blob(q, np.array([0.24, 0.24, 0.17]) * crown * 0.42 * (0.7 + 0.6 * rng.random()), np.array(LEAF) * (0.9 + 0.5 * rng.random()), 0.22, 7, 5, top=np.array(FRESH) * (0.8 + 0.5 * rng.random()))
    return s.object(name, soft=True)


def nature():
    palm("palm_a_LOD0", 6.6, 1.7, 15, 9, 9)
    palm("palm_a_LOD1", 6.6, 1.7, 9, 5, 5)
    palm("palm_b_LOD0", 5.0, -0.9, 14, 9, 9)
    palm("palm_b_LOD1", 5.0, -0.9, 9, 5, 5)
    for k, (h, c, seed) in {"a": (7.5, 3.0, 3), "b": (10.5, 3.7, 8), "c": (5.4, 2.4, 21)}.items():
        tree(f"tree_{k}_LOD0", h, c, seed, True)
        tree(f"tree_{k}_LOD1", h, c, seed, False)
    # The old tree of the holy man: wide, with hanging roots.
    s = Shape()
    bark = (0.27, 0.17, 0.11)
    for i in range(9):
        a = i * TAU / 9
        s.tube([(1.7 * math.cos(a), 1.7 * math.sin(a), -0.15), (0.75 * math.cos(a + 0.15), 0.75 * math.sin(a + 0.15), 0.42), (0.42 * math.cos(a + 0.3), 0.42 * math.sin(a + 0.3), 1.6), (0.34 * math.cos(a + 0.7), 0.34 * math.sin(a + 0.7), 3.6)], [0.13, 0.30, 0.34, 0.30], bark, 8)
    r2 = np.random.default_rng(4)
    for i in range(11):
        a, l = i * 2.4, 3.2 + 2.2 * r2.random()
        end = np.array([l * math.cos(a), l * math.sin(a), 4.9 + 1.5 * r2.random()])
        mid = end * [0.45, 0.45, 0.86]
        s.tube([(0, 0, 3.2), mid, end], [0.26, 0.17, 0.07], bark, 7)
        for k in range(3):
            q = mid + (end - mid) * (0.2 + 0.35 * k)
            low = 1.9 + 1.4 * r2.random()
            s.tube([q, (q[0] + 0.06, q[1], (q[2] + low) / 2), (q[0], q[1] + 0.05, low)], [0.03, 0.02, 0.008], (0.34, 0.23, 0.14), 4)
        s.blob(end + [0, 0, 0.5], (1.9, 1.9, 1.15), np.array(LEAF) * 0.75, 0.16, 13, 8, top=np.array(FRESH) * 0.95)
        for k in range(13):
            d = r2.normal(0, 1, 3)
            d[2] = abs(d[2]) * 0.8 - 0.2
            d /= np.linalg.norm(d)
            s.blob(end + [0, 0, 0.5] + d * [1.8, 1.8, 1.1], np.array([0.62, 0.62, 0.42]) * (0.7 + 0.6 * r2.random()), np.array(LEAF) * (0.9 + 0.5 * r2.random()), 0.22, 7, 5, top=np.array(FRESH) * (0.8 + 0.5 * r2.random()))
    s.object("old_tree", soft=True)
    s = Shape()
    for i in range(6):
        a = i * 2.4
        s.blob((0.4 * math.cos(a), 0.4 * math.sin(a), 0.34 + 0.1 * (i % 2)), (0.42, 0.42, 0.36), np.array(LEAF) * 0.9, 0.2, 9, 6, top=np.array(FRESH) * (0.9 + 0.06 * i))
    s.object("bush", soft=True)
    s = Shape()
    for i in range(12):
        frond(s, (0, 0, 0), i * 2.4, 1.15 - 0.05 * i, 0.75 + 0.03 * i, FRESH if i % 2 else (0.13, 0.30, 0.07), 6, 0.12, 0.95)
    s.object("fern", soft=True, both=True)
    s = Shape()
    for i in range(16):
        a, r, l = i * 2.4, 0.03 * i ** 0.6, 0.30 + 0.22 * rng.random()
        q = np.array([r * 2.3 * math.cos(a), r * 2.3 * math.sin(a), 0])
        o = np.array([math.cos(a), math.sin(a), 0])
        w = np.array([-math.sin(a), math.cos(a), 0]) * 0.016
        s.add([q - w, q + w, q + o * 0.05 + w * 0.8 + [0, 0, l * 0.6], q + o * 0.05 - w * 0.8 + [0, 0, l * 0.6], q + o * 0.17 + [0, 0, l]], [(0, 1, 2, 3), (3, 2, 4)], np.array([np.array(LEAF) * 0.8] * 2 + [np.array(FRESH)] * 2 + [np.array(FRESH) * 1.4]))
    s.object("grass", soft=True, both=True, shade=False)
    s = Shape()
    for i in range(9):
        a = i * 2.4
        q = np.array([0.09 * i ** 0.5 * math.cos(a), 0.09 * i ** 0.5 * math.sin(a), 0])
        s.tube([q, q + [0.05 * math.cos(a), 0.05 * math.sin(a), 0.22]], 0.008, FRESH, 4)
        for k in range(5):
            b = k * TAU / 5
            s.blob(q + [0.05 * math.cos(a) + 0.035 * math.cos(b), 0.05 * math.sin(a) + 0.035 * math.sin(b), 0.235], (0.028, 0.028, 0.012), [(0.85, 0.35, 0.08), (0.86, 0.80, 0.66), (0.70, 0.14, 0.18)][i % 3], 0, 6, 4)
        s.blob(q + [0.05 * math.cos(a), 0.05 * math.sin(a), 0.24], (0.018, 0.018, 0.014), GOLD, 0, 6, 4)
    s.object("flowers", soft=True, shade=False)
    for k, (size, seed) in enumerate((((1.0, 0.8, 0.62), 5), ((1.5, 1.2, 1.25), 11), ((0.7, 0.75, 0.38), 15))):
        s = Shape()
        s.blob((0, 0, size[2] * 0.5), size, (0.36, 0.30, 0.245), 0.24, 14, 9, seed=seed, top=(0.50, 0.42, 0.32))
        s.object(f"rock_{'abc'[k]}")
    s = Shape()  # A shell and driftwood for the beach
    s.tube([(-0.9, 0, 0.1), (-0.2, 0.12, 0.16), (0.5, 0.05, 0.12), (1.1, 0.25, 0.22)], [0.10, 0.12, 0.09, 0.03], (0.50, 0.40, 0.29), 8)
    s.tube([(0.1, 0.1, 0.14), (0.45, -0.3, 0.3), (0.7, -0.45, 0.28)], [0.06, 0.04, 0.015], (0.50, 0.40, 0.29), 6)
    s.object("driftwood")
    shade(1.6, 0.62)
    save("nature")


# --- Camp and things to carry ----------------------------------------------------------------------------------

def camp():
    # The shelter grows in three stages. Each stage is added to the one before.
    s = Shape()
    pole = (0.33, 0.20, 0.10)
    for x in (-1.6, 1.6):
        for y in (-1.25, 1.25):
            s.tube([(x, y, -0.2), (x * 1.01, y, 1.5), (x, y, 1.95 if y < 0 else 2.55)], 0.055, pole, 8)
    for a, b in (((-1.8, -1.25, 1.9), (1.8, -1.25, 1.9)), ((-1.8, 1.25, 2.5), (1.8, 1.25, 2.5))):
        s.tube([a, b], 0.05, pole, 8)
    for x in np.linspace(-1.7, 1.7, 7):
        s.tube([(x, -1.65, 1.86), (x, 1.6, 2.64)], 0.032, pole, 6)
    s.object("shelter_1")
    s = Shape()
    for r in range(7):
        t = r / 6
        for x in np.linspace(-1.75, 1.75, 12):
            y0 = 1.65 - 3.0 * t + rng.normal(0, 0.03)
            z0 = 2.72 - 0.72 * t + 0.03
            p = np.array([[x + rng.normal(0, 0.03), y0 - u * 0.95, z0 - 0.235 * u + 0.05 * math.sin(u * 3)] for u in np.linspace(0, 1, 5)])
            w = 0.21 * np.sin(np.linspace(0.6, 2.9, 5))[:, None] * np.array([1, 0, 0])
            c = np.array([LEAF, FRESH, DRY][rng.integers(3)]) * (0.8 + 0.4 * rng.random())
            s.grid(np.stack([p - w - [0, 0, 0.05], p, p + w - [0, 0, 0.05]], 1), c)
    s.object("shelter_2", both=True)
    s = Shape()
    for x in (-1.6, 1.6):
        for y, z in ((-1.25, 1.88), (1.25, 2.48)):
            for k in range(4):
                a = np.linspace(0, TAU, 12)
                s.tube(np.c_[x + 0.075 * np.cos(a), y + 0.075 * np.sin(a), np.full(12, z - 0.09 + 0.045 * k)], 0.016, DRY, 5)
    for x, c in ((-0.95, (0.45, 0.12, 0.06)), (0.0, (0.10, 0.18, 0.30)), (0.95, (0.60, 0.40, 0.14))):
        p = np.array([[[x + u, v, 0.05 + 0.03 * math.sin(u * 9 + v * 3)] for u in np.linspace(-0.36, 0.36, 6)] for v in np.linspace(-1.0, 0.9, 10)])
        s.grid(p, np.array(c))
        s.blob((x, 0.82, 0.13), (0.24, 0.14, 0.09), CREAM, 0.05, 10, 6)
    s.object("shelter_3", both=True)

    s = Shape()  # Fireplace
    for i in range(9):
        a = i * TAU / 9
        s.blob((0.42 * math.cos(a), 0.42 * math.sin(a), 0.07), (0.13, 0.11, 0.10), (0.34, 0.30, 0.27), 0.15, 8, 6)
    for i in range(5):
        a = i * TAU / 5
        s.tube([(0.30 * math.cos(a), 0.30 * math.sin(a), 0.05), (0.02, 0.02, 0.32)], 0.04, DARK, 7)
    s.object("fireplace")
    s = Shape()
    for i, (y, z) in enumerate(((-0.10, 0.06), (0.03, 0.06), (0.15, 0.06), (-0.04, 0.16), (0.09, 0.16), (0.03, 0.25))):
        l = 0.55 + 0.06 * math.sin(i * 2)
        s.tube([(-l, y, z), (0, y + 0.015, z + 0.008), (l, y - 0.01, z)], 0.052, (0.34, 0.20, 0.10), 8)
    for x in (-0.3, 0.3):
        s.box((x, 0.025, 0.155), (0.03, 0.40, 0.33), DRY, 0, 0.012)
    s.object("wood")
    s = Shape()
    for i in range(16):
        frond(s, (-0.5, 0.02 * (i % 5) - 0.04, 0.06 + 0.012 * i), rng.normal(0, 0.16), 0.10, 1.15, (LEAF, FRESH, (0.14, 0.30, 0.07))[i % 3], 7, 0.16, 0.10)
    s.box((-0.1, 0, 0.14), (0.03, 0.28, 0.22), DRY, 0, 0.012)
    s.object("leaves", both=True)
    s = Shape()
    for k in range(5):
        a = np.linspace(0, TAU, 22)
        r = 0.24 + 0.014 * (k % 2)
        s.tube(np.c_[r * np.cos(a), r * np.sin(a), np.full(22, 0.03 + 0.05 * k)], 0.030, (0.62, 0.47, 0.24), 7)
    s.tube([(0.24, 0, 0.24), (0.33, 0.12, 0.10), (0.42, 0.10, 0.03)], 0.028, (0.62, 0.47, 0.24), 7)
    s.object("rope")
    s = Shape()
    r = 0.24
    s.lathe((0, 0, 0), [(0, 0), (r * 0.5, 0), (r * 0.98, r * 0.65), (r, r), (r * 0.52, r * 1.55), (r * 0.62, r * 1.75), (r * 0.5, r * 1.73), (r * 0.42, r * 1.45), (0, r * 1.4)], CLAY, 18)
    s.object("pot")
    s = Shape()  # The holy man's small water pot with a spout
    s.lathe((0, 0, 0), [(0, 0), (0.05, 0), (0.095, 0.06), (0.10, 0.10), (0.045, 0.16), (0.05, 0.20), (0.035, 0.20), (0, 0.16)], GOLD, 16)
    s.tube([(0.085, 0, 0.09), (0.15, 0, 0.13), (0.165, 0, 0.18)], [0.022, 0.016, 0.013], GOLD, 8)
    s.object("water_pot", rough=0.35, metal=0.7)
    s = Shape()
    a = np.linspace(0, TAU, 28)
    s.tube(np.c_[0.045 * np.cos(a), 0.045 * np.sin(a), 0.006 * np.sin(a * 3)], 0.0055, (0.86, 0.70, 0.30), 6)
    s.object("thread", shade=False)
    s = Shape()  # A mat to sit on
    p = np.array([[[u, v, 0.02 + 0.008 * math.sin(u * 20)] for u in np.linspace(-0.6, 0.6, 14)] for v in np.linspace(-0.45, 0.45, 9)])
    c = np.array([[np.array((0.62, 0.48, 0.24)) * (1 if (i + j) % 2 else 0.78) for j in range(14)] for i in range(9)])
    s.grid(p, c)
    s.object("mat", both=True)
    shade(0.8, 0.7)
    save("camp")


# --- Animals ---------------------------------------------------------------------------------------------------

def animals():
    """Legs, wings and tails are separate parts, so that the game can move them."""
    fur, belly = (0.56, 0.33, 0.14), (0.76, 0.58, 0.36)
    def part(name, at, build, soft=True, both=False):
        s = Shape()
        build(s)
        # The joint is an empty of its own, because packing for the web moves the origin of a mesh.
        joint = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(joint)
        joint.location = at
        s.object(name + "_mesh", soft=soft, shade=False, both=both).parent = joint
        return joint
    def dog(s):
        t = np.linspace(0, 1, 9)
        s.tube(np.c_[-0.36 + 0.74 * t, 0 * t, 0.50 + 0.035 * np.sin(t * 4)], [0.07, 0.115, 0.125, 0.12, 0.118, 0.13, 0.145, 0.13, 0.07], fur, 12)
        s.blob((0.05, 0, 0.46), (0.27, 0.10, 0.10), belly, 0, 12, 8)
        s.tube([(0.32, 0, 0.54), (0.42, 0, 0.64), (0.48, 0, 0.72)], [0.10, 0.085, 0.08], fur, 10)
    part("dog_body", (0, 0, 0), dog)
    def dog_head(s):
        s.blob((0.03, 0, 0.02), (0.115, 0.095, 0.095), fur, 0, 14, 10)
        s.tube([(0.08, 0, 0.0), (0.17, 0, -0.015), (0.225, 0, -0.02)], [0.068, 0.050, 0.036], belly, 10)
        s.blob((0.236, 0, -0.004), (0.02, 0.024, 0.018), (0.02, 0.015, 0.015), 0, 8, 6)
        for y in (-1, 1):
            s.blob((0.095, 0.052 * y, 0.045), (0.018, 0.016, 0.022), (0.015, 0.01, 0.01), 0, 8, 6)
            s.blob((0.108, 0.058 * y, 0.052), (0.005, 0.005, 0.006), (0.9, 0.9, 0.9), 0, 6, 4)
            s.add([(-0.03, 0.045 * y, 0.075), (0.035, 0.085 * y, 0.065), (-0.01, 0.10 * y, 0.185), (-0.035, 0.085 * y, 0.075)], [(0, 1, 2), (1, 3, 2), (3, 0, 2)], np.array(fur) * 0.62)
    part("dog_head", (0.50, 0, 0.76), dog_head, both=True)
    for n, x, y in (("fl", 0.27, 0.075), ("fr", 0.27, -0.075), ("bl", -0.27, 0.075), ("br", -0.27, -0.075)):
        def leg(s, back=n[0] == "b"):
            k = -0.05 if back else 0.02
            s.tube([(0, 0, 0.03), (k * 0.4, 0, -0.17), (k, 0, -0.30), (0.0, 0, -0.45)], [0.062, 0.046, 0.030, 0.028], fur, 8)
            s.blob((0.02, 0, -0.462), (0.045, 0.034, 0.024), belly, 0, 8, 6)
        part(f"dog_{n}", (x, y, 0.485), leg)
    part("dog_tail", (-0.36, 0, 0.53), lambda s: s.tube([(0, 0, 0), (-0.14, 0, 0.08), (-0.20, 0, 0.20), (-0.13, 0, 0.29)], [0.036, 0.034, 0.03, 0.012], fur, 8))
    white, grey = (0.84, 0.82, 0.78), (0.32, 0.35, 0.40)
    def bird(s):
        s.tube([(-0.26, 0, 0.0), (-0.14, 0, 0), (0, 0, 0), (0.13, 0, 0.02), (0.20, 0, 0.045), (0.25, 0, 0.045)], [0.012, 0.045, 0.062, 0.050, 0.040, 0.014], white, 9)
        s.tube([(0.24, 0, 0.044), (0.31, 0, 0.036)], [0.014, 0.003], (0.85, 0.42, 0.06), 6)
        for y in (-1, 1):
            s.blob((0.215, 0.030 * y, 0.055), (0.008, 0.006, 0.008), (0.02, 0.02, 0.02), 0, 6, 4)
    part("bird_body", (0, 0, 0), bird)
    for n, k in (("l", 1), ("r", -1)):
        def wing(s, k=k):
            t = np.linspace(0, 1, 7)
            lead = np.c_[0.07 + 0.05 * np.sin(t * 3) - 0.10 * t ** 3, k * 0.62 * t, 0.02 * np.sin(t * 3)]
            back = np.c_[-0.09 + 0.02 * t - 0.03 * t ** 2, k * 0.62 * t, 0 * t]
            back[-1] = lead[-1]
            c = np.array([[white if q < 0.72 else grey] * 2 for q in t])
            s.grid(np.stack([lead, back], 1), c)
        part(f"bird_{n}", (0, 0.03 * k, 0.02), wing, both=True)
    part("fish", (0, 0, 0), lambda s: (s.tube([(-0.16, 0, 0), (-0.08, 0, 0), (0.02, 0, 0), (0.10, 0, 0), (0.16, 0, 0)], [0.008, 0.032, 0.05, 0.036, 0.01], (0.30, 0.45, 0.55), 8), s.add([(-0.15, 0, 0), (-0.25, 0, 0.07), (-0.21, 0, 0), (-0.25, 0, -0.07)], [(0, 1, 2), (0, 2, 3)], (0.75, 0.42, 0.12))), both=True)
    for n, k in (("l", 1), ("r", -1)):
        part(f"butterfly_{n}", (0, 0, 0), lambda s, k=k: s.add([(0, 0, 0), (0.045, 0.02 * k, 0), (0.062, 0.062 * k, 0), (0.012, 0.055 * k, 0), (-0.045, 0.048 * k, 0), (-0.032, 0.012 * k, 0)], [(0, 1, 2, 3), (0, 3, 4, 5)], np.array([(0.10, 0.05, 0.03), (0.9, 0.55, 0.08), (0.12, 0.06, 0.04), (0.95, 0.65, 0.12), (0.12, 0.06, 0.04), (0.9, 0.5, 0.08)])), both=True)
    save("animals")


# --- Parts 2 to 5: small things, the chamber under the ground, and the towns ------------------------------------

COPPER, INDIGO, TURMERIC, WHITE = (0.62, 0.26, 0.12), (0.05, 0.075, 0.23), (0.72, 0.40, 0.06), (0.80, 0.76, 0.66)
FLAME = (1.0, 0.45, 0.10)


def ring(r, z, n=20, wave=0.0, at=(0, 0)):
    a = np.linspace(0, TAU, n)
    return np.c_[at[0] + r * np.cos(a), at[1] + r * np.sin(a), z + wave * np.sin(a * 5)]


def flame(name, at, size=1.0):
    s = Shape()
    s.lathe(at, [(0, 0), (0.030 * size, 0.030 * size), (0.034 * size, 0.055 * size), (0.018 * size, 0.11 * size), (0, 0.17 * size)], (1.0, 0.62, 0.18), 8, 0)
    s.object(name, soft=True, shade=False, glow=FLAME)


def props():
    """Things to hold, find and give."""
    s = Shape()  # A small clay oil lamp with a spout. The wick burns at the spout.
    s.lathe((0, 0, 0), [(0, 0), (0.045, 0), (0.085, 0.025), (0.095, 0.05), (0.080, 0.06), (0.070, 0.045), (0, 0.035)], CLAY, 14)
    s.tube([(0, -0.07, 0.045), (0, -0.12, 0.052), (0, -0.145, 0.06)], [0.03, 0.022, 0.014], CLAY, 8)
    s.object("lamp")
    flame("lamp_flame", (0, -0.145, 0.06), 0.8)
    s = Shape()
    s.tube([(0, 0, -0.42), (0.004, 0, 0.1), (0, 0, 0.30)], [0.018, 0.022, 0.028], WOOD, 8)
    for k in range(4):
        s.tube(ring(0.036, 0.20 + 0.035 * k, 10), 0.016, (0.30, 0.20, 0.10), 5)
    s.object("torch")
    flame("torch_flame", (0, 0, 0.30), 2.1)
    s = Shape()  # A letter on palm leaves, tied with a red cord. No writing can be read on it.
    for i in range(4):
        s.box((0, 0, 0.008 + i * 0.010), (0.34, 0.052, 0.007), CREAM, rng.normal(0, 0.015), 0.002, 0.1)
    for x in (-0.09, 0.09):
        s.box((x, 0, 0.023), (0.012, 0.060, 0.050), RED, 0, 0.002)
    s.tube([(0.09, -0.03, 0.045), (0.12, -0.06, 0.03), (0.15, -0.07, 0.005)], 0.005, RED, 5)
    s.object("letter")
    s = Shape()
    s.box((0, 0, 0.006), (0.40, 0.055, 0.008), CREAM, 0, 0.002, 0.05)
    s.object("palm_leaf")
    s = Shape()
    s.tube([(-0.12, 0, 0.012), (0.06, 0, 0.012), (0.13, 0, 0.012)], [0.007, 0.008, 0.001], (0.25, 0.22, 0.20), 7)
    s.blob((-0.13, 0, 0.014), (0.016, 0.012, 0.012), COPPER, 0, 8, 6)
    s.object("stylus", rough=0.4, metal=0.6)
    s = Shape()
    for k in range(4):
        s.tube(ring(0.05 + 0.006 * (k % 2), 0.01 + 0.012 * k, 14), 0.007, RED, 5)
    s.object("cord")
    s = Shape()  # A hand spindle: a stick with a round weight and thread. Spinning wheels came much later.
    s.tube([(0, 0, -0.16), (0, 0, 0.16)], [0.004, 0.006], WOOD, 6)
    s.lathe((0, 0, -0.10), [(0, 0), (0.034, 0), (0.040, 0.010), (0.034, 0.020), (0, 0.020)], CLAY, 14)
    s.lathe((0, 0, -0.07), [(0.006, 0), (0.024, 0.03), (0.026, 0.07), (0.008, 0.13)], (0.86, 0.70, 0.30), 12, 0.02)
    s.object("spindle")
    s = Shape()  # A basket of raw cotton
    s.lathe((0, 0, 0), [(0, 0), (0.15, 0), (0.20, 0.10), (0.205, 0.17), (0.185, 0.17), (0.17, 0.10), (0, 0.06)], (0.55, 0.38, 0.17), 18, 0.2)
    for k in range(3):
        s.tube(ring(0.195 + 0.004 * k, 0.07 + 0.045 * k, 18), 0.010, (0.40, 0.25, 0.10), 5)
    for i in range(9):
        a = i * 2.4
        s.blob((0.045 * i ** 0.5 * math.cos(a), 0.045 * i ** 0.5 * math.sin(a), 0.165), (0.06, 0.06, 0.045), WHITE, 0.12, 8, 6)
    s.object("cotton")
    for name, r, h in (("drum", 0.17, 0.52), ("drum_big", 0.42, 0.95)):  # Barrel drums, lying on their side
        s = Shape()
        a = np.linspace(0, TAU, 18, endpoint=False)
        rows = np.array([np.c_[np.full(18, x * h / 2), np.cos(a) * r * k, r * 1.12 + np.sin(a) * r * k] for x, k in ((-1, 0.0), (-1, 0.80), (-0.9, 0.86), (-0.4, 1.08), (0.4, 1.08), (0.9, 0.86), (1, 0.80), (1, 0.0))])
        c = np.array([[(0.82, 0.70, 0.50)] * 18, [(0.82, 0.70, 0.50)] * 18, [RED] * 18, [(0.33, 0.13, 0.05)] * 18, [(0.33, 0.13, 0.05)] * 18, [RED] * 18, [(0.82, 0.70, 0.50)] * 18, [(0.82, 0.70, 0.50)] * 18])
        s.grid(rows, c, closed=True)
        for i in range(9):
            b = i * TAU / 9
            q = lambda x, k, e=0: (x * h / 2, math.cos(b + e) * r * k, r * 1.12 + math.sin(b + e) * r * k)
            s.tube([q(-0.92, 0.90), q(0, 1.12, 0.17), q(0.92, 0.90, 0.34)], 0.006 * (1 + h), CREAM, 4)
        s.object(name)
    dark = (0.10, 0.055, 0.03)
    s = Shape()  # A few steps of bare feet, pressed into the earth. They walk towards -y.
    for i in range(4):
        x, y = (0.12 if i % 2 else -0.12), 0.95 - 0.62 * i
        for dx, dy, a, b in ((0, 0.075, 0.042, 0.045), (0.004, -0.02, 0.034, 0.075), (0, -0.09, 0.050, 0.045)):
            t = np.linspace(0, TAU, 12, endpoint=False)
            s.add([(x + dx, y + dy, 0.03)] + [(x + dx + a * math.cos(q), y + dy + b * math.sin(q), 0.024) for q in t], [(0, 1 + j, 1 + (j + 1) % 12) for j in range(12)], dark, 0.05)
        for k in range(5):
            t = np.linspace(0, TAU, 8, endpoint=False)
            cx, cy, a = x + (0.040 - 0.020 * k) * (1 if i % 2 else -1), y - 0.150 - 0.012 * math.sin(k * 0.9 + 0.5), 0.013 - 0.0014 * k
            s.add([(cx, cy, 0.03)] + [(cx + a * math.cos(q), cy + a * math.sin(q), 0.026) for q in t], [(0, 1 + j, 1 + (j + 1) % 8) for j in range(8)], dark, 0.05)
    s.object("footprints", shade=False, both=True)
    s = Shape()
    for i in range(5):
        x, y = (0.09 if i % 2 else -0.09), 0.9 - 0.42 * i
        for dx, dy, a in ((0, 0, 0.035), (-0.036, -0.048, 0.015), (-0.012, -0.062, 0.016), (0.014, -0.062, 0.016), (0.038, -0.048, 0.015)):
            t = np.linspace(0, TAU, 9, endpoint=False)
            s.add([(x + dx, y + dy, 0.03)] + [(x + dx + a * math.cos(q), y + dy + a * math.sin(q), 0.025) for q in t], [(0, 1 + j, 1 + (j + 1) % 9) for j in range(9)], dark, 0.05)
    s.object("pawprints", shade=False, both=True)
    s = Shape()  # A dropped sash
    t = np.linspace(0, 1, 16)
    mid = np.c_[-0.45 + 0.9 * t, 0.16 * np.sin(t * 6), 0.035 + 0.03 * np.abs(np.sin(t * 9))]
    side = np.c_[0.05 * np.cos(t * 6), np.full(16, 0.09), 0.02 * np.sin(t * 13)]
    s.grid(np.stack([mid - side, mid - side * 0.3 + [0, 0, 0.03], mid + side * 0.3, mid + side], 1), np.array((0.70, 0.62, 0.45)))
    s.object("sash", both=True)
    s = Shape()
    s.tube([(-0.22, 0, 0.02), (0.22, 0, 0.02)], 0.014, (0.62, 0.42, 0.16), 9)
    for i in range(6):
        s.blob((-0.05 + 0.04 * i, 0, 0.034), (0.006, 0.006, 0.002), DARK, 0, 6, 4)
    s.box((-0.16, 0, 0.02), (0.02, 0.032, 0.032), RED, 0, 0.004)
    s.object("flute")
    s = Shape()
    s.lathe((0, 0, 0), [(0, 0), (0.05, 0.005), (0.095, 0.06), (0.095, 0.11), (0.045, 0.17), (0.030, 0.22), (0.042, 0.27), (0.036, 0.30), (0, 0.30)], (0.50, 0.30, 0.10), 14)
    s.tube(ring(0.036, 0.225, 12), 0.008, CREAM, 5)
    s.object("gourd")
    s = Shape()  # Rice in a basket, and rice served on a leaf
    s.lathe((0, 0, 0), [(0, 0), (0.17, 0), (0.24, 0.13), (0.25, 0.20), (0.23, 0.20), (0.21, 0.15), (0, 0.15)], (0.55, 0.38, 0.17), 18, 0.2)
    s.blob((0, 0, 0.15), (0.20, 0.20, 0.10), WHITE, 0.05, 14, 8)
    s.object("rice")
    s = Shape()
    p = np.array([[[u * 0.26 * (1 - 0.5 * abs(v) ** 2), v * 0.17, 0.015 + 0.03 * v * v] for u in np.linspace(-1, 1, 8)] for v in np.linspace(-1, 1, 6)])
    s.grid(p, np.array(FRESH) * 0.9)
    s.blob((0, 0, 0.04), (0.085, 0.075, 0.045), WHITE, 0.05, 10, 7)
    s.blob((0.10, 0.03, 0.035), (0.04, 0.035, 0.022), (0.55, 0.25, 0.04), 0.1, 8, 6)
    s.blob((-0.10, -0.02, 0.035), (0.04, 0.035, 0.020), (0.16, 0.30, 0.05), 0.1, 8, 6)
    s.object("leaf_plate", both=True)
    s = Shape()
    for r in range(3):
        for i in range(7):
            a = i * TAU / 7 + r * 0.3
            q = np.array([0.10 * math.cos(a), 0.10 * math.sin(a), 0.06 + 0.09 * r])
            s.tube([q * [0.4, 0.4, 1], q + [0.03 * math.cos(a), 0.03 * math.sin(a), 0.015], q + [0.02 * math.cos(a), 0.02 * math.sin(a), 0.10]], [0.012, 0.026, 0.010], (0.80, 0.58, 0.07), 7)
    s.tube([(0, 0, 0.02), (0, 0, 0.38)], 0.02, (0.25, 0.33, 0.06), 6)
    s.object("bananas")
    s = Shape()  # Gifts: a box of pearls, jewels, and rolls of cloth
    s.box((0, 0, 0.09), (0.42, 0.28, 0.17), WOOD, 0, 0.012)
    for x in (-0.15, 0.15):
        s.box((x, 0, 0.09), (0.025, 0.29, 0.18), GOLD, 0, 0.003)
    s.box((0, 0.20, 0.27), (0.42, 0.03, 0.26), WOOD, 0, 0.012, tilt=(-0.25, 0))
    for i in range(34):
        a = i * 2.4
        r = 0.022 * i ** 0.5
        s.blob((r * 1.35 * math.cos(a), r * 0.85 * math.sin(a), 0.19 + 0.012 * (i % 3)), (0.021, 0.021, 0.021), (0.90, 0.86, 0.80), 0, 7, 5)
    s.object("pearls", rough=0.35)
    s = Shape()
    s.lathe((0, 0, 0), [(0, 0), (0.12, 0), (0.05, 0.05), (0.05, 0.08), (0.17, 0.13), (0.18, 0.15), (0, 0.13)], GOLD, 16)
    for i, c in enumerate(((0.45, 0.02, 0.05), (0.02, 0.10, 0.42), (0.02, 0.30, 0.14), (0.55, 0.30, 0.03), (0.45, 0.02, 0.05), (0.30, 0.05, 0.35), (0.02, 0.10, 0.42))):
        a = i * 2.4
        s.blob((0.06 * (i > 0) * math.cos(a) * (1 + i / 9), 0.06 * (i > 0) * math.sin(a) * (1 + i / 9), 0.17), (0.028, 0.028, 0.024), c, 0, 6, 4)
    s.object("jewels", rough=0.25, metal=0.35)
    s = Shape()
    for i, (y, z, c) in enumerate(((-0.09, 0.07, RED), (0.09, 0.07, INDIGO), (0.0, 0.20, TURMERIC))):
        s.tube([(-0.30, y, z), (0.30, y, z)], 0.075, c, 12)
        for e in (-0.302, 0.302):
            s.tube([(e, y, z), (e * 1.005, y, z)], 0.055, np.array(c) * 1.5, 10)
    s.object("cloth_rolls")
    s = Shape()  # A wedding garland that somebody dropped
    for i, q in enumerate(ring(0.26, 0.035, 34, 0.012)):
        s.blob(q * [1, 0.72, 1], (0.034, 0.034, 0.026), [(0.86, 0.80, 0.66), (0.85, 0.42, 0.05), (0.86, 0.80, 0.66), (0.60, 0.08, 0.10)][i % 4], 0.12, 7, 5)
    s.object("garland")
    s = Shape()  # A child's clay animal on wheels
    s.blob((0, 0, 0.13), (0.11, 0.065, 0.07), CLAY, 0.03, 12, 8)
    s.blob((0.12, 0, 0.17), (0.055, 0.05, 0.055), CLAY, 0.03, 10, 7)
    s.tube([(0.16, 0, 0.16), (0.20, 0, 0.11), (0.19, 0, 0.06)], [0.026, 0.018, 0.012], CLAY, 7)
    for y in (-1, 1):
        s.blob((0.10, 0.06 * y, 0.17), (0.028, 0.008, 0.038), np.array(CLAY) * 0.8, 0, 8, 6)
        for x in (-0.07, 0.07):
            s.tube([(x, 0.055 * y, 0.035), (x, 0.080 * y, 0.035)], 0.035, WOOD, 12)
    s.object("toy")
    s = Shape()  # A spade and a measuring cord for the builders
    s.tube([(0, 0, 0.0), (0, 0, 1.15)], 0.022, PALE, 8)
    s.box((0, 0, 0.05), (0.20, 0.025, 0.30), (0.20, 0.17, 0.15), 0, 0.01)
    s.object("spade")
    shade(0.4, 0.6)
    save("props")


def cave():
    """The chamber under the ground, and the hidden way in."""
    rock, pale = (0.40, 0.32, 0.25), (0.58, 0.46, 0.33)
    s = Shape()  # The mound in the forest, with a doorway in front (towards -y)
    for (x, y, z), size, seed in (((-2.3, 0.6, 0.9), (1.5, 1.9, 1.9), 3), ((2.3, 0.5, 0.8), (1.6, 1.8, 1.8), 5), ((0, 1.5, 1.3), (2.6, 1.7, 2.3), 8), ((0, 0.4, 2.95), (2.1, 1.3, 0.75), 11), ((-3.6, 1.2, 0.3), (1.0, 1.0, 0.8), 13), ((3.7, 1.0, 0.3), (0.9, 1.1, 0.7), 17)):
        s.blob((x, y, z), size, rock, 0.13, 18, 12, seed=seed, top=(0.20, 0.28, 0.09))
    for x in (-1.0, 1.0):
        for k in range(4):
            s.box((x, -0.62, 0.32 + k * 0.62), (0.52, 0.62, 0.60), np.array(pale) * (0.9 + 0.05 * k), 0.04 * math.sin(k * 3 + x), 0.05)
    s.box((0, -0.62, 2.68), (2.75, 0.70, 0.44), pale, 0, 0.06)
    r2 = np.random.default_rng(5)
    for i in range(17):  # Roots that hang over the stones
        x = -2.5 + 5.0 * i / 16 + r2.normal(0, 0.1)
        low = 0.1 + 1.2 * r2.random() if abs(x) > 1.0 else 2.1 + 0.3 * r2.random()
        s.tube([(x * 0.7, 0.6, 3.75), (x * 0.95, -0.55, 3.2), (x, -1.02, 2.6), (x + r2.normal(0, 0.12), -1.05, (2.6 + low) / 2), (x + r2.normal(0, 0.1), -1.0, low)], [0.10, 0.08, 0.055, 0.04, 0.012], (0.27, 0.17, 0.11), 6)
    s.object("mound")
    s = Shape()  # The slab that closes it, with a thread pattern cut into it
    s.box((0, -0.62, 1.20), (1.50, 0.30, 2.42), np.array(pale) * 0.95, 0, 0.06)
    t = np.linspace(0, 5.2 * math.pi, 70)
    s.tube(np.c_[0.034 * t * np.cos(t), np.full(70, -0.785), 1.45 + 0.034 * t * np.sin(t)], 0.020, np.array(rock) * 0.55, 5)
    s.object("slab")
    s = Shape()  # A post with three hanks of thread
    for x in (-0.75, 0.75):
        s.tube([(x, 0, -0.2), (x * 1.02, 0, 1.75)], 0.045, WOOD, 8)
    s.tube([(-0.95, 0, 1.68), (0.95, 0, 1.68)], 0.035, WOOD, 8)
    s.object("rail")
    for name, c in (("red", (0.62, 0.05, 0.03)), ("white", WHITE), ("gold", (0.88, 0.58, 0.08))):
        s = Shape()
        for i in range(9):
            a = np.linspace(0, TAU, 20)
            k = (i - 4) * 0.018
            s.tube(np.c_[0.105 * np.sin(a) + k, 0.02 * np.cos(a * 2 + i) + 0.012 * math.sin(i), -0.36 + 0.37 * np.cos(a)], 0.013, np.array(c) * (0.85 + 0.05 * (i % 4)), 5)
        s.tube(ring(0.075, -0.38, 12), 0.018, np.array(c) * 0.7, 5)
        s.object(f"hank_{name}")
    s = Shape()  # Her weaving on a frame: red, white, gold, from top to bottom
    for x in (-0.55, 0.55):
        s.tube([(x, 0, -0.1), (x, 0, 1.55)], 0.035, WOOD, 8)
    for z in (0.35, 1.42):
        s.tube([(-0.68, 0, z), (0.68, 0, z)], 0.03, WOOD, 8)
    p = np.array([[[u, -0.02 + 0.012 * math.sin(u * 16 + z * 7), z] for u in np.linspace(-0.44, 0.44, 12)] for z in np.linspace(1.38, 0.42, 22)])
    c = np.array([[(0.62, 0.05, 0.03) if r < 7 else (0.06, 0.05, 0.05) if r in (7, 14) else WHITE if r < 14 else (0.88, 0.58, 0.08)] * 12 for r in range(22)])
    s.grid(p, c)
    s.object("weaving", both=True)
    s = Shape()  # Under the ground: pillar, arch, sliding gate
    s.lathe((0, 0, 0), [(0, 0), (0.62, 0), (0.62, 0.22), (0.46, 0.34), (0.40, 0.8), (0.38, 2.2), (0.46, 2.7), (0.66, 2.95), (0.72, 3.3), (0, 3.3)], pale, 12, 0.05)
    s.object("pillar")
    s = Shape()
    for x in (-1.42, 1.42):
        for k in range(5):
            s.box((x, 0, 0.30 + k * 0.58), (0.62, 0.70, 0.56), np.array(pale) * (0.88 + 0.04 * (k % 3)), 0.03 * math.sin(k * 2 + x), 0.05)
    s.box((0, 0, 3.02), (3.6, 0.78, 0.46), pale, 0, 0.06)
    s.object("arch")
    s = Shape()
    s.box((0, 0.10, 1.38), (2.30, 0.26, 2.78), np.array(rock) * 0.9, 0, 0.07)
    for k in range(3):
        s.tube(np.c_[ring(0.62 - 0.17 * k, 0, 30)[:, 0], np.full(30, -0.05), 1.55 + ring(0.62 - 0.17 * k, 0, 30)[:, 1]], 0.028, pale, 5)
    s.object("gate")
    s = Shape()  # The stand of a turning stone. The gold mark shows where the picture's top belongs.
    s.box((0, 0.14, 0.26), (1.25, 0.46, 0.52), np.array(rock) * 0.95, 0, 0.05)
    s.box((0, 0.24, 1.15), (1.36, 0.20, 1.60), np.array(rock) * 0.75, 0, 0.06)
    s.add([(-0.11, -0.02, 1.98), (0.11, -0.02, 1.98), (0, -0.02, 1.80), (-0.11, 0.16, 1.98), (0.11, 0.16, 1.98), (0, 0.16, 1.80)], [(0, 1, 2)[::-1], (3, 4, 5), (0, 3, 4, 1), (0, 2, 5, 3), (1, 4, 5, 2)], GOLD, 0)
    s.object("stand")
    def disc(name, draw):
        s = Shape()
        a = np.linspace(0, TAU, 28, endpoint=False)
        rows = np.array([np.c_[np.cos(a) * r, np.full(28, y), np.sin(a) * r] for r, y in ((0.0, 0.10), (0.56, 0.10), (0.60, 0.06), (0.60, -0.05), (0.56, -0.09), (0.50, -0.09), (0.47, -0.06), (0.0, -0.06))])
        s.grid(rows, np.array(pale), closed=True, flip=True)
        s.add([(-0.07, -0.10, 0.47), (0.07, -0.10, 0.47), (0, -0.10, 0.57)], [(0, 1, 2)], GOLD, 0)
        draw(s)
        s.object(name)
    line = lambda s, pts, r=0.022, c=(0.42, 0.07, 0.03): s.tube(np.c_[np.array(pts)[:, 0], np.full(len(pts), -0.07), np.array(pts)[:, 1]], r, c, 6)
    def fish(s):
        t = np.linspace(0, TAU, 22)
        line(s, np.c_[0.24 * np.cos(t) - 0.03, 0.12 * np.sin(t)])
        line(s, [(0.20, 0.0), (0.34, 0.11), (0.34, -0.11), (0.20, 0.0)])
        s.blob((-0.17, -0.08, 0.03), (0.022, 0.012, 0.022), DARK, 0, 8, 6)
        for x in (-0.05, 0.05):
            line(s, [(x, 0.08), (x + 0.035, 0), (x, -0.08)], 0.012)
        line(s, [(-0.22, -0.26), (-0.11, -0.22), (0, -0.26), (0.11, -0.22), (0.22, -0.26)], 0.016, INDIGO)
    def lotus(s):
        for k in range(5):
            b = math.pi / 2 + (k - 2) * 0.52
            tip, side = np.array([math.cos(b), math.sin(b)]), np.array([-math.sin(b), math.cos(b)])
            line(s, [np.array([0, -0.12]), tip * 0.20 + side * 0.075 + [0, -0.12], tip * 0.40 + [0, -0.12], tip * 0.20 - side * 0.075 + [0, -0.12], np.array([0, -0.12])], 0.018)
        line(s, [(0, -0.12), (0.02, -0.25), (0, -0.37)], 0.02, (0.10, 0.25, 0.05))
    def bird(s):
        line(s, [(-0.30, -0.02), (-0.12, -0.10), (0.06, -0.10), (0.18, 0.02), (0.20, 0.14), (0.27, 0.17), (0.34, 0.13)])
        line(s, [(0.27, 0.17), (0.18, 0.22), (0.11, 0.13), (0.02, 0.06), (-0.30, -0.02)])
        line(s, [(-0.16, 0.0), (-0.06, 0.24), (0.06, 0.05)], 0.018)
        line(s, [(-0.02, -0.10), (-0.02, -0.27), (0.05, -0.27)], 0.014)
        line(s, [(0.05, -0.10), (0.05, -0.27), (0.12, -0.27)], 0.014)
        s.blob((0.21, -0.08, 0.165), (0.018, 0.012, 0.018), DARK, 0, 8, 6)
    disc("disc_fish", fish)
    disc("disc_lotus", lotus)
    disc("disc_bird", bird)
    s = Shape()  # The threads across the last arch. They shine, and nobody can cut them.
    r2 = np.random.default_rng(9)
    for i in range(15):
        x = -1.1 + 2.2 * i / 14
        s.tube([(x, 0, 0.0), (x + r2.normal(0, 0.05), 0.04, 1.4), (x * 0.96, 0, 2.8)], 0.009, (0.95, 0.72, 0.28), 4, 0)
    for i in range(12):
        z = 0.2 + 2.5 * i / 11
        s.tube([(-1.12, 0.01, z), (0, -0.05, z + 0.12 * math.sin(i * 2)), (1.12, 0.01, z + r2.normal(0, 0.12))], 0.009, (0.95, 0.72, 0.28), 4, 0)
    s.object("threads", shade=False, glow=(0.55, 0.34, 0.08))
    s = Shape()
    s.lathe((0, 0, 0), [(0, 0), (0.24, 0), (0.46, 0.35), (0.50, 0.62), (0.36, 0.95), (0.25, 1.04), (0.31, 1.13), (0.26, 1.13), (0.20, 1.02), (0, 1.0)], CLAY, 18)
    for z, k in ((0.62, 0.505), (0.70, 0.485)):
        s.tube(ring(k, z, 22), 0.012, (0.30, 0.10, 0.05), 5)
    s.object("jar")
    s = Shape()
    s.blob((0, 0, 0.27), (0.27, 0.22, 0.30), (0.55, 0.42, 0.24), 0.08, 12, 8)
    s.tube([(0, 0, 0.50), (0, 0, 0.60), (0.03, 0, 0.68)], [0.09, 0.05, 0.10], (0.55, 0.42, 0.24), 8)
    s.object("sack")
    s = Shape()
    for i in range(12):
        a, r = i * 2.4, 0.12 * i ** 0.5
        l = 0.7 + 0.9 * r2.random()
        q = np.array([r * math.cos(a), r * math.sin(a), 0])
        s.tube([q, q + [0.08, 0.05, -l * 0.5], q + [0.02 * i - 0.1, 0.03, -l]], [0.045, 0.028, 0.006], (0.30, 0.20, 0.13), 5)
    s.object("hanging_roots")
    s = Shape()  # Three small glowing mushrooms, so that nobody is ever in full dark
    for x, y, h in ((0, 0, 0.17), (0.11, 0.04, 0.11), (-0.08, 0.07, 0.09)):
        s.lathe((x, y, 0), [(0.012, 0), (0.014, h * 0.8), (0.055, h * 0.78), (0.045, h), (0, h * 1.18)], (0.25, 0.75, 0.62), 10, 0.05)
    s.object("glow_caps", shade=False, glow=(0.05, 0.32, 0.26))
    # The pond
    s = Shape()
    for i in range(11):
        a, r, k = i * 2.4, 0.42 * i ** 0.5, 0.22 + 0.10 * r2.random()
        x, y = r * math.cos(a), r * math.sin(a)
        t = np.linspace(0.18, TAU - 0.18, 13) + a
        s.add([(x, y, 0.02)] + [(x + k * math.cos(q), y + k * math.sin(q), 0.028 + 0.012 * math.sin(q * 3)) for q in t], [(0, 1 + j, 2 + j) for j in range(12)], np.array(FRESH) * (0.55 + 0.35 * r2.random()), 0.1)
        if i % 4 == 1:
            for tier, (n, l, up) in enumerate(((8, 0.15, 0.35), (7, 0.13, 0.75), (5, 0.10, 1.3))):
                for j in range(n):
                    b = j * TAU / n + tier * 0.4
                    d, w = np.array([math.cos(b), math.sin(b), up]), np.array([-math.sin(b), math.cos(b), 0]) * 0.035
                    o = np.array([x, y, 0.12])
                    s.add([o, o + d * l * 0.55 + w, o + d * l, o + d * l * 0.55 - w], [(0, 1, 2, 3)], np.array([(0.90, 0.72, 0.74), (0.86, 0.42, 0.52), (0.78, 0.20, 0.36), (0.86, 0.42, 0.52)]), 0)
            s.blob((x, y, 0.15), (0.035, 0.035, 0.03), GOLD, 0, 8, 6)
    s.object("lotus", both=True, shade=False)
    s = Shape()
    for i in range(20):
        a, r, h = i * 2.4, 0.07 * i ** 0.5, 0.8 + 0.6 * r2.random()
        q, d = np.array([r * math.cos(a), r * math.sin(a), -0.1]), np.array([math.cos(a), math.sin(a), 0])
        w = np.array([-d[1], d[0], 0]) * 0.018
        s.add([q - w, q + w, q + d * 0.08 + w + [0, 0, h * 0.6], q + d * 0.08 - w + [0, 0, h * 0.6], q + d * 0.26 + [0, 0, h]], [(0, 1, 2, 3), (3, 2, 4)], np.array([np.array(LEAF)] * 2 + [np.array(FRESH)] * 2 + [np.array(DRY)]))
        if i % 5 == 0:
            s.tube([q + [0, 0, h * 0.9], q + [0.02, 0, h * 1.15]], 0.022, DARK, 6)
    s.object("reeds", both=True, soft=True, shade=False)
    shade(1.0, 0.7)
    save("cave")


def thatch(s, half, eave, top, ridge, layers=6, over=0.45, colour=(0.46, 0.33, 0.13), n=28, power=8):
    """A roof in shaggy rows. `half` is half the width and depth of the walls, and `ridge` half the length of the ridge (0 for a cone)."""
    a = np.linspace(0, TAU, n, endpoint=False)
    def outline(t):  # From the eaves (0) to the ridge (1)
        k = (abs(np.cos(a)) ** power + abs(np.sin(a)) ** power) ** (-1 / power)
        w, d = half[0] + over, half[1] + over
        return np.c_[np.cos(a) * k * (w * (1 - t) + ridge * t), np.sin(a) * k * (d * (1 - t) + 0.05 * t)]
    for i in range(layers):
        t0, t1 = i / layers, min(1, (i + 1.35) / layers)
        z = lambda t: eave + (top - eave) * (t ** 0.86)
        low, mid, high = outline(t0), outline(t0 + 0.02), outline(t1)
        rag = rng.normal(0, 0.045, n)
        level = lambda v: np.full(n, v)
        rows = np.stack([np.c_[low * 0.985, z(t0) - 0.13 + rag], np.c_[low * 1.012, z(t0) - 0.05 + rag * 0.6], np.c_[mid * 1.012, level(z(t0) + 0.06)], np.c_[high * 1.0, level(z(t1))]])
        shades = np.array(colour) * (0.80 + 0.35 * rng.random((n, 1))) * (0.92 + 0.04 * (i % 3))
        s.grid(rows, np.stack([shades * 0.55, shades * 0.95, shades * 1.1, shades * 0.85]), closed=True)
    s.tube([(-ridge - 0.12, 0, top + 0.02), (0, 0, top + 0.06), (ridge + 0.12, 0, top + 0.02)], 0.10, np.array(colour) * 0.75, 7)


def wattle(s, half, height, colour, doors=((0, -1),), wide=0.95, power=10, n=40):
    """An earthen wall around a house with a door on the side -y."""
    a = np.linspace(-math.pi / 2, 1.5 * math.pi, n + 1)
    k = (abs(np.cos(a)) ** power + abs(np.sin(a)) ** power) ** (-1 / power)
    p = np.c_[np.cos(a) * k * half[0], np.sin(a) * k * half[1]]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    t = np.linspace(wide / 2, d[-1] - wide / 2, n)
    p = np.c_[np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])]
    rows, cols = [], []
    for z, w, c in ((0, 1.05, 0.62), (0.18, 1.02, 0.80), (0.20, 1.0, 1.0), (height * 0.55, 1.0, 1.04), (height, 1.0, 0.95), (height, 0.94, 0.7), (0, 0.94, 0.5)):
        rows.append(np.c_[p * w, np.full(n, z) + (0.012 * np.sin(np.arange(n) * 1.7) if 0 < z < height else 0)])
        cols.append(np.tile(np.array(colour) * c, (n, 1)))
    s.grid(np.array(rows), np.array(cols), closed=False)


def town():
    """Houses, the royal hall, the wedding place and boats. All designs are invented: no building of this age is known."""
    earth, pole = (0.56, 0.36, 0.20), (0.33, 0.20, 0.10)
    s = Shape()  # A house that grows in three stages
    for x in (-1.9, 0, 1.9):
        for y in (-1.4, 1.4):
            if x or y > 0:
                s.tube([(x, y, -0.3), (x, y, 2.15)], 0.075, pole, 8)
    for x in (-0.55, 0.55):
        s.tube([(x, -1.4, -0.3), (x, -1.4, 2.15)], 0.07, pole, 8)
    for y in (-1.4, 1.4):
        s.tube([(-2.2, y, 2.12), (2.2, y, 2.12)], 0.065, pole, 8)
    for x in (-1.9, 0, 1.9):
        s.tube([(x, -1.75, 1.98), (x * 0.55, 0, 3.55)], 0.05, pole, 7)
        s.tube([(x, 1.75, 1.98), (x * 0.55, 0, 3.55)], 0.05, pole, 7)
    s.tube([(-1.2, 0, 3.55), (1.2, 0, 3.55)], 0.06, pole, 8)
    s.object("hut_1")
    s = Shape()
    wattle(s, (1.95, 1.45), 2.05, earth)
    s.box((0, -1.62, 0.06), (1.3, 0.42, 0.14), (0.44, 0.30, 0.18), 0, 0.04)
    for x in (-1.25, 1.25):
        for k in range(4):
            s.box((x - 0.21 + 0.14 * k, -1.475, 1.25), (0.035, 0.05, 0.46), pole, 0, 0.004)
        s.box((x, -1.47, 1.00), (0.62, 0.07, 0.05), pole, 0, 0.004)
        s.box((x, -1.47, 1.50), (0.62, 0.07, 0.05), pole, 0, 0.004)
    s.object("hut_2")
    s = Shape()
    thatch(s, (1.95, 1.45), 1.95, 3.65, 1.05)
    s.object("hut_3")
    s = Shape()  # The same house in one piece, for places seen from further away
    wattle(s, (1.95, 1.45), 2.05, (0.60, 0.42, 0.26), n=24)
    s.box((0, -1.40, 1.0), (0.94, 0.06, 2.0), (0.07, 0.04, 0.025), 0, 0.004)
    thatch(s, (1.95, 1.45), 1.95, 3.65, 1.05, 4, n=18)
    s.object("hut")
    s = Shape()  # A long house with a porch
    wattle(s, (3.1, 1.6), 2.2, (0.66, 0.50, 0.33), n=34)
    s.box((0, -1.55, 1.05), (0.94, 0.06, 2.1), (0.07, 0.04, 0.025), 0, 0.004)
    for x in np.linspace(-3.0, 3.0, 5):
        s.tube([(x, -2.75, 0), (x, -2.75, 1.95)], 0.07, pole, 8)
    s.box((0, -2.2, 0.10), (6.6, 1.35, 0.22), (0.44, 0.30, 0.18), 0, 0.05)
    thatch(s, (3.1, 2.55), 1.95, 4.1, 2.0, 6, 0.4)
    s.object("long_house")
    for name, wall, band, h in (("yhouse_a", (0.60, 0.40, 0.23), RED, 3.0), ("yhouse_b", (0.36, 0.22, 0.13), WHITE, 2.6)):
        s = Shape()  # Round Yakkha houses with painted walls and two roofs
        r = 2.1 if h == 3.0 else 1.7
        wattle(s, (r, r), h * 0.72, wall, power=2, n=30)
        s.box((0, -r + 0.02, 0.98), (0.92, 0.10, 1.96), (0.30, 0.12, 0.04), 0, 0.01)
        for x in (-0.55, 0.55):
            s.box((x, -r * 0.965, 1.05), (0.14, 0.24, 2.1), pole, 0, 0.02)
        s.box((0, -r * 0.965, 2.12), (1.34, 0.26, 0.16), pole, 0, 0.03)
        a = np.linspace(-math.pi / 2 + 0.36, 1.5 * math.pi - 0.36, 60)
        for z in (0.95, 1.55):
            s.tube(np.c_[r * 1.012 * np.cos(a), r * 1.012 * np.sin(a), np.full(60, z)], 0.030, band, 5)
        s.tube(np.c_[r * 1.012 * np.cos(a), r * 1.012 * np.sin(a), 1.25 + 0.20 * np.abs(((np.arange(60) / 3) % 2) - 1) * 2 - 0.20], 0.026, band, 5)
        thatch(s, (r, r), h * 0.66, h * 1.18, r * 0.42, 4, 0.55, (0.34, 0.25, 0.12), 26, 2)
        thatch(s, (r * 0.42, r * 0.42), h * 1.16, h * 1.72, 0.06, 3, 0.36, (0.40, 0.29, 0.13), 20, 2)
        s.lathe((0, 0, h * 1.70), [(0.10, 0), (0.05, 0.12), (0.14, 0.22), (0.10, 0.34), (0.03, 0.42), (0, 0.72)], COPPER, 10)
        s.object(name)
    s = Shape()  # The royal hall: a raised floor, carved posts and a double roof, open to the front
    s.box((0, 0, 0.28), (11.6, 7.8, 0.56), (0.50, 0.32, 0.18), 0, 0.10)
    for k in range(3):
        s.box((0, -4.15 - 0.36 * k, 0.42 - 0.15 * k), (3.4, 0.42, 0.16), (0.56, 0.40, 0.25), 0, 0.04)
    for i in range(24):
        s.box((-5.52 + 0.48 * i, 0, 0.58), (0.465, 7.6, 0.05), WOOD, 0, 0.008, 0.22)
    for x in (-5.1, -3.0, -1.4, 1.4, 3.0, 5.1):
        for y in (-3.4, -0.9, 3.4):
            if y == -0.9 and abs(x) < 2:
                continue
            s.lathe((x, y, 0.58), [(0.22, 0), (0.22, 0.24), (0.15, 0.32), (0.13, 1.2), (0.18, 1.3), (0.13, 1.4), (0.13, 2.5), (0.20, 2.66), (0.26, 2.9)], (0.36, 0.13, 0.055), 10)
            s.box((x, y, 3.55), (0.9, 0.24, 0.20), (0.44, 0.17, 0.06), 0, 0.04)
    for y in (-3.4, -0.9, 3.4):
        s.box((0, y, 3.72), (11.2, 0.24, 0.24), WOOD, 0, 0.03)
    for x in (-5.1, 5.1):
        s.box((x, 0, 3.74), (0.24, 7.6, 0.24), WOOD, 0, 0.03)
        s.box((x, 1.4, 1.3), (0.12, 4.0, 1.4), (0.60, 0.43, 0.27), 0, 0.02)
    s.box((0, 3.4, 2.0), (10.3, 0.14, 2.9), (0.66, 0.50, 0.33), 0, 0.02)
    thatch(s, (5.4, 3.7), 3.65, 6.0, 2.6, 7, 0.8, n=44)
    s.box((0, 0, 6.0), (4.6, 1.5, 0.7), WOOD, 0, 0.04)
    thatch(s, (2.3, 0.75), 6.2, 7.6, 1.7, 4, 0.75, n=30)
    for x in (-1.9, 1.9):
        s.lathe((x, 0, 7.55), [(0.09, 0), (0.05, 0.14), (0.13, 0.26), (0.03, 0.42), (0, 0.66)], GOLD, 10)
    s.object("hall")
    s = Shape()  # Cloth and lamps in the hall
    for x, c in ((-3.4, RED), (0, TURMERIC), (3.4, RED)):
        p = np.array([[[x + u, 3.30 - 0.05 * math.sin(u * 7), z] for u in np.linspace(-0.55, 0.55, 9)] for z in np.linspace(3.35, 1.05, 7)])
        s.grid(p, np.array([[np.array(c) if 0 < r < 5 else np.array(GOLD)] * 9 for r in range(7)]), flip=True)
    s.object("hall_cloth", both=True)
    s = Shape()  # The king's seat
    s.box((0, 0, 0.16), (1.9, 1.35, 0.30), (0.36, 0.13, 0.055), 0, 0.04)
    s.box((0, 0.1, 0.48), (1.35, 0.85, 0.34), (0.44, 0.17, 0.06), 0, 0.05)
    s.box((0, 0.08, 0.69), (1.22, 0.76, 0.11), RED, 0, 0.05)
    s.box((0, 0.52, 1.18), (1.35, 0.13, 1.10), (0.44, 0.17, 0.06), 0, 0.05)
    s.box((0, 0.44, 1.18), (1.0, 0.05, 0.80), RED, 0, 0.02)
    for x in (-0.68, 0.68):
        s.lathe((x, 0.52, 1.70), [(0.08, 0), (0.05, 0.05), (0.09, 0.12), (0, 0.22)], GOLD, 10)
        s.tube([(x, 0.45, 0.92), (x, -0.25, 0.92), (x, -0.34, 0.66)], 0.05, (0.44, 0.17, 0.06), 8)
    s.object("seat")
    s = Shape()  # The wedding canopy
    for x in (-1.7, 1.7):
        for y in (-1.3, 1.3):
            s.tube([(x, y, 0), (x, y, 2.75)], 0.07, (0.44, 0.17, 0.06), 8)
            for k in range(11):
                a = k * 1.1
                s.blob((x + 0.09 * math.cos(a), y + 0.09 * math.sin(a), 0.3 + 0.22 * k), (0.055, 0.055, 0.045), [(0.86, 0.80, 0.66), (0.85, 0.42, 0.05)][k % 2], 0.1, 7, 5)
    p = np.array([[[u * 1.95, v * 1.55, 2.80 + 0.55 * (1 - max(abs(u), abs(v))) - 0.10 * (abs(u) > 0.99 or abs(v) > 0.99)] for u in np.linspace(-1, 1, 13)] for v in np.linspace(-1, 1, 13)])
    c = np.array([[(np.array(RED) if (i // 2 + j // 2) % 2 else np.array(TURMERIC)) if 0 < i < 12 and 0 < j < 12 else np.array(GOLD) for j in range(13)] for i in range(13)])
    s.grid(p, c)
    for y in (-1.45, 1.45):
        for x0 in (-1.7, -0.85, 0, 0.85):
            for k in range(9):
                t = k / 8
                s.blob((x0 + 0.85 * t, y, 2.72 - 0.30 * math.sin(t * math.pi)), (0.045, 0.045, 0.040), [(0.86, 0.80, 0.66), (0.85, 0.42, 0.05), (0.60, 0.08, 0.10)][k % 3], 0.1, 6, 4)
    s.box((0, 0, 0.10), (3.0, 2.2, 0.20), (0.50, 0.32, 0.18), 0, 0.05)
    s.object("canopy", both=True)
    s = Shape()  # A post with a lantern
    s.tube([(0, 0, -0.3), (0.02, 0, 1.2), (0, 0, 2.3), (0, -0.25, 2.5)], [0.06, 0.05, 0.045, 0.03], pole, 8)
    s.tube([(0, -0.25, 2.5), (0, -0.25, 2.32)], 0.010, DARK, 5)
    for z in (1.92, 2.30):
        s.lathe((0, -0.25, z), [(0, 0), (0.12, 0), (0.12, 0.025), (0, 0.03)], COPPER, 10)
    s.object("lamp_post")
    s = Shape()
    s.lathe((0, -0.25, 1.95), [(0, 0), (0.09, 0.02), (0.115, 0.17), (0.09, 0.33), (0, 0.35)], (1.0, 0.66, 0.26), 10, 0)
    s.object("lantern", shade=False, glow=(1.0, 0.42, 0.10))
    s = Shape()  # A fence, 3 metres long
    for i in range(13):
        x = -1.44 + 0.24 * i
        s.tube([(x, 0, -0.15), (x + rng.normal(0, 0.015), rng.normal(0, 0.015), 0.95 + 0.10 * rng.random())], 0.030, PALE, 5, 0.25)
    for z in (0.35, 0.78):
        s.tube([(-1.55, 0.03, z), (0, -0.02, z + 0.02), (1.55, 0.03, z)], 0.022, pole, 5)
    s.object("fence")
    s = Shape()  # A store for grain on legs
    for x in (-0.95, 0.95):
        for y in (-0.8, 0.8):
            s.tube([(x, y, -0.2), (x, y, 1.0)], 0.08, pole, 8)
            s.lathe((x, y, 0.82), [(0.08, 0), (0.24, 0.03), (0.08, 0.08)], CLAY, 10)
    s.box((0, 0, 1.02), (2.4, 2.1, 0.12), WOOD, 0, 0.02)
    wattle(s, (1.05, 0.9), 1.25, (0.55, 0.38, 0.17), wide=0.02, n=22)
    n = len(s.v) - 1
    s.v[n] = s.v[n] + [0, 0, 1.06]
    thatch(s, (1.05, 0.9), 2.2, 3.3, 0.4, 4, 0.4, n=20)
    s.object("granary")
    s = Shape()  # A rice field: water with young plants in rows
    p = np.array([[[x, y, 0.05 + 0.10 * (max(abs(x), abs(y)) > 2.75)] for x in (-3, -2.8, -2.7, 2.7, 2.8, 3)] for y in (-3, -2.8, -2.7, 2.7, 2.8, 3)])
    s.grid(p, np.array([[(0.30, 0.19, 0.09) if i in (0, 1, 4, 5) or j in (0, 1, 4, 5) else (0.16, 0.24, 0.20) for j in range(6)] for i in range(6)]))
    for x in np.linspace(-2.45, 2.45, 11):
        for y in np.linspace(-2.45, 2.45, 11):
            for k in range(4):
                a = k * 2.0 + x * 3 + y
                q, d = np.array([x, y, 0.05]), np.array([math.cos(a), math.sin(a), 0])
                w = np.array([-d[1], d[0], 0]) * 0.018
                s.add([q - w, q + w, q + d * 0.11 + [0, 0, 0.42]], [(0, 1, 2)], np.array([np.array(LEAF), np.array(LEAF), np.array(FRESH) * 1.5]))
    s.object("field", both=True, shade=False)
    s = Shape()  # A plant with broad leaves, like a banana
    s.tube([(0, 0, -0.1), (0.03, 0, 0.8), (0, 0.02, 1.5)], [0.12, 0.10, 0.07], (0.24, 0.30, 0.10), 8)
    for i in range(9):
        a, l = i * 2.4, 1.5 + 0.3 * math.sin(i)
        t = np.linspace(0, 1, 7)
        d, e = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        m = np.array([0, 0, 1.45]) + d * (l * 0.8 * t)[:, None] + np.array([0, 0, 1]) * (l * (0.85 * t - 0.95 * t ** 2.1))[:, None]
        w = 0.27 * np.sin(np.clip(t * 0.95 + 0.06, 0, 1) * math.pi) ** 0.6
        s.grid(np.stack([m - e * w[:, None] - [0, 0, 0.05], m, m + e * w[:, None] - [0, 0, 0.05]], 1), np.stack([np.tile(np.array(FRESH) * q, (7, 1)) for q in (0.75, 1.15, 0.75)], 1))
    s.object("broadleaf", both=True, soft=True)
    s = Shape()  # A small boat with a side float. It points along +x.
    t = np.linspace(-1, 1, 15)
    rows = []
    for u in (-1, -0.72, -0.3, 0, 0.3, 0.72, 1):
        w = 0.42 * (1 - abs(t) ** 2.6)
        rows.append(np.c_[2.6 * t, u * (w + 0.02), 0.12 + 0.55 * abs(u) ** 2.2 + 0.42 * abs(t) ** 3])
    s.grid(np.array(rows), np.array(WOOD) * 1.1)
    for x in (-0.9, 0.9):
        s.tube([(x, -0.3, 0.66), (x, 0.7, 0.80), (x, 1.55, 0.28)], 0.032, pole, 6)
        s.box((x * 0.6, 0, 0.52), (0.22, 0.78, 0.04), PALE, 0, 0.01)
    s.tube([(-1.7, 1.55, 0.26), (0, 1.55, 0.20), (1.7, 1.55, 0.26)], [0.05, 0.10, 0.05], PALE, 8)
    s.object("boat", both=True)
    s = Shape()  # A landing stage of planks, 6 metres long, towards -y
    for i in range(15):
        s.box((0, -0.2 - 0.4 * i, 0.55), (1.7, 0.36, 0.06), WOOD, rng.normal(0, 0.012), 0.01, 0.25)
    for y in (-0.4, -2.2, -4.0, -5.8):
        for x in (-0.8, 0.8):
            s.tube([(x, y, -1.6), (x, y, 0.95)], 0.07, pole, 7)
    s.object("jetty")
    s = Shape()  # Marker posts with a cloth: a place that can be chosen
    s.tube([(0, 0, -0.2), (0, 0, 1.5)], 0.04, pole, 7)
    p = np.array([[[0.04 + u, 0.03 * math.sin(u * 9), 1.42 - v] for u in np.linspace(0, 0.55, 7)] for v in np.linspace(0, 0.36, 4)])
    s.grid(p, np.array(TURMERIC))
    s.object("marker", both=True)
    s = Shape()  # A cooking hearth and a pot stand for houses
    s.blob((0, 0, 0.14), (0.5, 0.42, 0.2), (0.44, 0.30, 0.18), 0.1, 12, 7)
    s.lathe((0, 0, 0.26), [(0.05, 0), (0.18, 0.06), (0.24, 0.18), (0.14, 0.32), (0.17, 0.36), (0.13, 0.35), (0, 0.3)], CLAY, 14)
    s.object("hearth")
    shade(1.6, 0.68)
    save("town")


def picture(name, eye, look, out, lens=35, size=(900, 560)):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 10
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size
    w = sc.world or bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.7, 0.8, 0.95, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    if "sun" not in bpy.data.objects:
        sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        sun.data.energy = 3
        sun.rotation_euler = (0.7, 0.3, 0.6)
        sc.collection.objects.link(sun)
        sc.collection.objects.link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")))
    cam = bpy.data.objects["cam"]
    sc.camera = cam
    cam.data.lens = lens
    cam.location = eye
    cam.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(OUT / "sheet" / f"{out}.png")
    bpy.ops.render.render(write_still=True)


for g in GROUPS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    rng = np.random.default_rng(7)
    globals()[g]()
    print("made", g, sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons), "triangles", flush=True)
    if "--sheet" in ARGS:
        if g == "library":
            for n in ("library_solid",):
                bpy.data.objects.remove(bpy.data.objects[n])
            for n, x, y, a in (("book_dipavamsa", -3.1, 1.9, 0.5), ("book_mahavamsa", 3.1, 1.9, -0.5), ("book_commentary", -3.1, -1.9, 2.64), ("book_stories", 3.1, -1.9, 3.64)):
                bpy.data.objects[n].location, bpy.data.objects[n].rotation_euler = (x, y, 0.96), (0, 0, a)
            bpy.data.scenes[0].collection.objects.link(l := bpy.data.objects.new("l", bpy.data.lights.new("l", "POINT")))
            l.data.energy, l.location = 900, (0, 0, 3.6)
            picture(g, (0.6, -4.6, 1.9), (0, 3, 1.6), "library_a", 20)
            picture(g, (3.2, 3.6, 2.0), (-4, -2, 1.2), "library_b", 20)
        else:
            if g != "ship":
                x = 0
                for o in [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith(("dog", "bird", "butterfly", "shelter"))]:
                    x += max(o.dimensions.x, 0.3) / 2 + 0.4
                    o.location.x = x
                    x += max(o.dimensions.x, 0.3) / 2
            if g == "ship":
                picture(g, (9, -13, 6), (0, 0, 2.8), "ship_a", 35)
                picture(g, (-9.5, 3, 5.0), (3, 0, 1), "ship_b", 28)
            elif g == "nature":
                picture(g, (x / 2, -44, 7), (x / 2, 0, 3.5), "nature_a", 28, (1500, 420))
                picture(g, (6, -14, 3), (9, 0, 4), "nature_b", 30)
            elif g == "camp":
                picture(g, (3.2, -6.5, 2.6), (2.5, 0, 0.7), "camp_a", 32)
            elif g == "animals":
                picture(g, (1.2, -1.9, 1.0), (0.1, 0, 0.45), "animals_a", 40)
            else:  # In four strips, or the small things could not be seen
                for i in range(4):
                    picture(g, (x * (i + 0.5) / 4, -x / 4 * 1.55, x / 4 * 0.55), (x * (i + 0.5) / 4, 0, x / 4 * 0.12), f"{g}_{i}", 50, (1300, 520))
