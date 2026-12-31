"""Builds the people of the story missions in Blender: bodies, faces that can move, hair, clothes and movements.

Usage: blender --background --python build_people.py -- SRC_DIR OUT_DIR [--only ID,ID] [--moves] [--sheet]
SRC_DIR holds Male.glb, Female.glb (Quaternius, Universal Base Characters, Standard) and UAL1_Standard.glb
(Quaternius, Universal Animation Library, Standard). Both are CC0; see assets-source/manifest.json for addresses and checksums.
Units are metres. In Blender: the people face -y, and z is up. Every face, hairstyle and garment is invented.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

ARGS = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = Path(ARGS[0]), Path(ARGS[1])
OUT.mkdir(parents=True, exist_ok=True)
ONLY = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else None

SKIN = {"light": (0.80, 0.60, 0.47), "warm": (0.66, 0.46, 0.34), "brown": (0.54, 0.36, 0.26), "deep": (0.42, 0.27, 0.19)}
BLACK, GREY, WHITE = (0.022, 0.016, 0.014), (0.30, 0.28, 0.27), (0.80, 0.78, 0.74)
GOLD, COPPER = (0.86, 0.55, 0.14), (0.72, 0.28, 0.12)
PEOPLE = {
    # The player. A young prince in worn finery.
    "vijaya": dict(base="M", skin="warm", height=1.0, head=1.24, eyes=1.46, slim=0.86, chest=0.90, jaw=0.95, hair="long", band=GOLD, cloth=(0.50, 0.055, 0.05), trim=GOLD, sash=(0.78, 0.40, 0.09), hem=0.42, jewels=True),
    "follower1": dict(base="M", skin="brown", height=0.99, head=1.22, eyes=1.34, slim=0.94, chest=0.97, jaw=1.06, hair="topknot", moustache=BLACK, cloth=(0.075, 0.13, 0.30), trim=(0.75, 0.68, 0.52), sash=(0.70, 0.62, 0.45), hem=0.48),
    "follower2": dict(base="M", skin="warm", height=0.93, head=1.28, eyes=1.44, slim=0.98, chest=1.02, belly=0.085, jaw=1.12, hair="curly", cloth=(0.66, 0.36, 0.07), trim=(0.42, 0.10, 0.05), hem=0.46),
    "follower3": dict(base="M", skin="deep", height=0.96, head=1.28, eyes=1.50, slim=0.78, chest=0.84, jaw=0.88, hair="short", cloth=(0.12, 0.29, 0.17), trim=(0.80, 0.70, 0.42), hem=0.55),
    "follower4": dict(base="M", skin="brown", height=1.04, head=1.24, eyes=1.36, slim=1.02, chest=1.03, jaw=1.08, hair="bald", beard=(BLACK, 0.05), cloth=(0.62, 0.56, 0.44), trim=(0.40, 0.12, 0.06), sash=(0.36, 0.13, 0.08), hem=0.50),
    "follower5": dict(base="M", skin="warm", height=0.98, head=1.22, eyes=1.36, slim=0.88, chest=0.92, jaw=1.0, hair="tied", hairColour=GREY, moustache=GREY, cloth=(0.33, 0.12, 0.23), trim=(0.74, 0.62, 0.40), hem=0.44),
    "holyman": dict(base="M", skin="brown", height=0.97, head=1.24, eyes=1.34, slim=0.80, chest=0.86, jaw=0.96, hair="jata", hairColour=WHITE, beard=(WHITE, 0.24), brows=WHITE, cloth=(0.80, 0.36, 0.06), trim=(0.62, 0.24, 0.04), sash=(0.80, 0.36, 0.06), hem=0.30),
    "guide": dict(base="F", skin="warm", height=0.97, head=1.24, eyes=1.36, slim=0.98, chest=1.0, jaw=1.0, hair="bun", blouse=(0.70, 0.42, 0.10), cloth=(0.05, 0.20, 0.26), trim=GOLD, sash=(0.05, 0.20, 0.26), hem=0.10, earrings=True),
    # Kuveni and the Yakkha people of Sirisavatthu. Leaf, bark and indigo colours, copper, and flowers. People with homes, not monsters.
    # The upper cloth has one colour, so that it reads as a wrapped cloth. Sewn blouses came much later.
    "kuveni": dict(base="F", skin="deep", height=1.0, head=1.23, eyes=1.44, slim=0.94, chest=0.98, jaw=0.94, hair="long", band=COPPER, blouse=(0.36, 0.090, 0.150), cloth=(0.045, 0.200, 0.115), trim=COPPER, sash=(0.36, 0.090, 0.150), hem=0.12, jewels=True, metal=COPPER),
    "yakkha1": dict(base="M", skin="deep", height=1.05, head=1.22, eyes=1.32, slim=1.02, chest=1.04, jaw=1.08, hair="topknot", beard=(BLACK, 0.05), cloth=(0.060, 0.070, 0.210), trim=COPPER, sash=(0.55, 0.32, 0.08), hem=0.40, jewels=True, metal=COPPER),
    "yakkha2": dict(base="F", skin="brown", height=0.96, head=1.25, eyes=1.40, slim=1.0, chest=1.0, jaw=1.0, hair="bun", blouse=(0.060, 0.070, 0.210), cloth=(0.060, 0.070, 0.210), trim=(0.75, 0.60, 0.30), sash=(0.060, 0.070, 0.210), hem=0.12, earrings=True, metal=COPPER),
    "yakkha3": dict(base="M", skin="deep", height=0.97, head=1.28, eyes=1.46, slim=0.84, chest=0.88, jaw=0.92, hair="curly", cloth=(0.40, 0.20, 0.05), trim=(0.06, 0.16, 0.12), hem=0.52, earrings=True, metal=COPPER),
    # Vijaya after many years as king, his chaplain Upatissa, the queen from Madhura, and the man who carries the last letter.
    "vijaya_old": dict(base="M", skin="warm", height=0.99, head=1.24, eyes=1.38, slim=0.95, chest=0.95, jaw=1.0, hair="long", hairColour=(0.44, 0.42, 0.40), beard=((0.50, 0.48, 0.46), 0.06), brows=(0.38, 0.36, 0.34), band=GOLD, cloth=(0.62, 0.55, 0.42), trim=GOLD, sash=(0.42, 0.050, 0.045), hem=0.24, jewels=True),
    "upatissa": dict(base="M", skin="brown", height=0.99, head=1.23, eyes=1.32, slim=0.90, chest=0.92, jaw=1.0, hair="tied", beard=(BLACK, 0.12), cloth=(0.76, 0.72, 0.62), trim=(0.62, 0.36, 0.08), sash=(0.76, 0.72, 0.62), hem=0.28),
    "queen": dict(base="F", skin="warm", height=0.98, head=1.24, eyes=1.44, slim=0.96, chest=0.98, jaw=0.96, hair="bun", blouse=(0.80, 0.46, 0.08), cloth=(0.55, 0.05, 0.07), trim=GOLD, sash=(0.80, 0.46, 0.08), hem=0.10, jewels=True),
    "messenger": dict(base="M", skin="deep", height=1.0, head=1.24, eyes=1.38, slim=0.88, chest=0.92, jaw=0.98, hair="short", moustache=BLACK, cloth=(0.10, 0.24, 0.27), trim=(0.78, 0.62, 0.34), sash=(0.72, 0.42, 0.10), hem=0.52),
    # Kuveni's son and daughter.
    "son": dict(base="M", skin="brown", height=0.68, head=1.56, eyes=1.56, slim=0.90, chest=0.80, jaw=0.96, hair="curly", cloth=(0.40, 0.20, 0.05), trim=COPPER, hem=0.50),
    "daughter": dict(base="F", skin="brown", height=0.60, head=1.62, eyes=1.56, slim=0.94, chest=0.84, jaw=0.94, hair="bun", blouse=(0.36, 0.090, 0.150), cloth=(0.36, 0.090, 0.150), trim=COPPER, sash=(0.36, 0.090, 0.150), hem=0.30),
    # The young visitor whom the player moves in the library.
    "visitor": dict(base="M", skin="warm", height=0.80, head=1.42, eyes=1.45, slim=0.86, chest=0.80, jaw=0.88, hair="parted", shirt=(0.88, 0.62, 0.20), shorts=(0.10, 0.17, 0.30), satchel=(0.33, 0.16, 0.07)),
}
# Our name: (name in the library, seconds to keep or None, changes on top)
MOVES = {
    "idle": ("Idle_Loop", {}), "walk": ("Walk_Loop", {}), "run": ("Jog_Fwd_Loop", {}), "talk": ("Idle_Talking_Loop", {}),
    "pickup": ("PickUp_Table", {}), "reach": ("Interact", {}), "work": ("Fixing_Kneeling", {}), "cheer": ("Dance_Loop", {}), "brace": ("Crouch_Idle_Loop", {}),
    "carry": ("Idle_Loop", {"arms": "carry"}), "carrywalk": ("Walk_Loop", {"arms": "carry"}),
    "point": ("Idle_Loop", {"arms": "point"}), "hands": ("Idle_Loop", {"arms": "hands"}), "steer": ("Idle_Loop", {"arms": "steer"}),
    "sit": ("Idle_Loop", {"legs": "crossed", "arms": "knees"}), "tired": ("Idle_Loop", {"legs": "slump", "arms": "slump"}), "sad": ("Idle_Loop", {"arms": "sad"}),
    "lamp": ("Idle_Loop", {"arms": "lamp"}), "lampwalk": ("Walk_Loop", {"arms": "lamp"}), "sneak": ("Crouch_Fwd_Loop", {}), "push": ("Push_Loop", {}), "bow": ("Idle_Loop", {"arms": "bow"}),
    "spin": ("Idle_Loop", {"legs": "crossed", "arms": "spin"}), "sitwork": ("Fixing_Kneeling", {"legs": "crossed"}), "eat": ("Idle_Loop", {"legs": "crossed", "arms": "eat"}),
}


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30


def load(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(SRC / name))
    new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.name.startswith("Icosphere")]:
        new.remove(o)
        bpy.data.objects.remove(o)
    return next(o for o in new if o.type == "ARMATURE"), [o for o in new if o.type == "MESH"]


def coords(o):
    a = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", a)
    m = np.array(o.matrix_world)
    return a.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]


def put(o, co):
    inv = np.array(o.matrix_world.inverted())
    o.data.vertices.foreach_set("co", (co @ inv[:3, :3].T + inv[:3, 3]).ravel())
    o.data.update()


def weights(o):
    out = {g.name: np.zeros(len(o.data.vertices)) for g in o.vertex_groups}
    names = [g.name for g in o.vertex_groups]
    for v in o.data.vertices:
        for g in v.groups:
            out[names[g.group]][v.index] = g.weight
    return out


def material(name, colour, rough=0.8, metal=0.0, image=None, vertex=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Base Color"].default_value = (*colour, 1)
    if image:
        t = n.new("ShaderNodeTexImage")
        t.image = image
        mix = n.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = 1
        l.new(t.outputs["Color"], mix.inputs[6])
        mix.inputs[7].default_value = (*colour, 1)
        l.new(mix.outputs[2], b.inputs["Base Color"])
    elif vertex:
        a = n.new("ShaderNodeVertexColor")
        a.layer_name = "Col"
        l.new(a.outputs["Color"], b.inputs["Base Color"])
    return m


def make(name, verts, faces, mat, rig, groups=None, colours=None, soft=True):
    """A new skinned mesh. `groups` is one dict of bone weights for each vertex."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    me.materials.append(mat)
    me.polygons.foreach_set("use_smooth", [soft] * len(me.polygons))
    if colours is not None:
        c = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        c.data.foreach_set("color", np.c_[np.asarray(colours, float), np.ones(len(verts))].ravel())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if groups is not None:
        by = {}
        for i, g in enumerate(groups):
            total = sum(g.values()) or 1
            for b, w in g.items():
                if w / total > 0.01:
                    by.setdefault(b, []).append((i, w / total))
        for b, list_ in by.items():
            vg = o.vertex_groups.new(name=b)
            for i, w in list_:
                vg.add([i], w, "REPLACE")
    o.parent = rig
    o.modifiers.new("Armature", "ARMATURE").object = rig
    return o


def rings(points, closed=True):
    """Faces between rows of points. `points` is rows x columns x 3."""
    r, c = points.shape[:2]
    f = []
    for i in range(r - 1):
        for j in range(c if closed else c - 1):
            k = (j + 1) % c
            f.append((i * c + j, i * c + k, (i + 1) * c + k, (i + 1) * c + j))
    return points.reshape(-1, 3), f


def tube(path, radius, sides=8):
    """A tube along a path. `radius` is one number or one for each point. The ends are closed."""
    p = np.asarray(path, float)
    radius = np.broadcast_to(radius, len(p))
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
    up = np.array([0, 0, 1.0]) if abs(t[0][2]) < 0.9 else np.array([1.0, 0, 0])
    rows = []
    for q, d, r in zip(p, t, radius):
        a = np.cross(up, d)
        a /= np.linalg.norm(a) + 1e-9
        b = np.cross(d, a)
        up = np.cross(a, d) * -1 if False else b
        ang = np.linspace(0, 2 * np.pi, sides, endpoint=False)
        rows.append(q + r * (np.cos(ang)[:, None] * a + np.sin(ang)[:, None] * b))
    v, f = rings(np.array(rows))
    f += [tuple(range(sides))[::-1], tuple(range(len(v) - sides, len(v)))]
    return v, f


def ball(centre, radius, seg=10, rows=7, squash=(1, 1, 1)):
    v = [(0, 0, 1)]
    for i in range(1, rows):
        a = math.pi * i / rows
        v += [(math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)) for b in np.linspace(0, 2 * math.pi, seg, endpoint=False)]
    v.append((0, 0, -1))
    f = [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)]
    for i in range(rows - 2):
        for j in range(seg):
            k = (j + 1) % seg
            f.append((1 + i * seg + j, 1 + (i + 1) * seg + j, 1 + (i + 1) * seg + k, 1 + i * seg + k))
    last, s = len(v) - 1, 1 + (rows - 2) * seg
    f += [(last, s + (j + 1) % seg, s + j) for j in range(seg)]
    return np.array(v) * radius * np.array(squash) + np.array(centre), f


def merge(parts):
    v, f, at = [], [], 0
    for pv, pf in parts:
        v.append(np.asarray(pv))
        f += [tuple(i + at for i in q) for q in pf]
        at += len(pv)
    return np.concatenate(v), f


class Body:
    """One base body, reshaped, with the tools for fitting things on it."""

    def __init__(self, spec):
        self.s = spec
        self.male = spec["base"] == "M"
        self.rig, meshes = load("Male.glb" if self.male else "Female.glb")
        find = lambda k: next(o for o in meshes if k in o.name)
        self.body, self.eyes, self.lashes, self.brows, self.hair = (find(k) for k in ("Human_Body", "_Eyes", "Eyelashes", "Eyebrows", "Hair"))
        self.w = weights(self.body)
        self.pivot = np.array(self.rig.data.bones["Head"].head_local)
        self.lips()
        self.shape()

    def lips(self):
        """Finds the line where the lips touch, and which side of it each point is on."""
        co, me = coords(self.body), self.body.data
        guess = 1.6175 if self.male else 1.5481
        area = np.flatnonzero((abs(co[:, 0]) < 0.045) & (abs(co[:, 2] - guess) < 0.02) & (co[:, 1] < self.pivot[1] - 0.03))
        middle = {i: [] for i in area}
        for p in me.polygons:
            for i in p.vertices:
                if i in middle:
                    middle[i].append(np.mean([co[j][2] for j in p.vertices]))
        up = {i: np.mean(m) - co[i][2] > 0 for i, m in middle.items() if m}
        tree = KDTree(len(area))
        for k, i in enumerate(area):
            tree.insert(co[i], k)
        tree.balance()
        seam = [i for i in area if i in up and any(area[k] in up and up[area[k]] != up[i] for _, k, d in tree.find_range(Vector(co[i]), 2e-4))]
        front = [i for i in seam if co[i][1] < co[seam][:, 1].min() + 0.03]
        x, z = abs(co[front][:, 0]), co[front][:, 2]
        self.xm = float(x.max())  # Half the width of the mouth
        fit = np.polyfit(x, z, 2)
        self.zm = float(np.polyval(fit, 0))
        line = np.polyval(fit, np.minimum(abs(co[:, 0]), self.xm))
        self.lower = co[:, 2] < line
        for i in area:
            if i in up and abs(co[i][2] - line[i]) < 0.0016:
                self.lower[i] = not up[i]
        self.zc = float(np.polyval(fit, self.xm)) - self.zm  # How much higher the corners are
        print("lips", len(front), "half width", round(self.xm, 4), "height", round(self.zm, 4), "corner", round(self.zc, 4))

    def bone(self, name):
        b = self.rig.data.bones[name]
        return np.array(b.head_local), np.array(b.tail_local)

    def shape(self):
        s = self.s
        co = coords(self.body)
        # Softer, less heroic bodies: limbs and chest closer to the bones.
        for side in "lr":
            for a, b, k in (("upperarm", "lowerarm", 1.0), ("lowerarm", "hand", 0.8), ("thigh", "calf", 0.7), ("calf", "foot", 0.7)):
                p, q = self.bone(f"{a}_{side}")[0], self.bone(f"{b}_{side}")[0]
                d = (q - p) / np.linalg.norm(q - p)
                on = p + ((co - p) @ d)[:, None] * d
                keep = 1 + (s["slim"] - 1) * k * self.w[f"{a}_{side}"]
                co = on + (co - on) * keep[:, None]
        torso = sum(self.w[g] for g in ("spine_01", "spine_02", "spine_03"))
        for i, centre in ((0, 0.0), (1, 0.01)):
            co[:, i] = centre + (co[:, i] - centre) * (1 + (s["chest"] - 1) * torso)
        if s.get("belly"):
            r = np.hypot((co[:, 0]) / 0.17, (co[:, 2] - 1.08) / 0.16)
            co[:, 1] -= s["belly"] * smooth(1.15, 0.1, r) * (co[:, 1] < 0.02) * torso.clip(0, 1) ** 0.3
            co[:, 0] *= 1 + 0.18 * smooth(1.3, 0.2, abs(co[:, 2] - 1.08) / 0.16) * (torso + self.w["pelvis"]).clip(0, 1) * (abs(co[:, 0]) < 0.25)
        parts = {self.body: co, self.eyes: coords(self.eyes), self.lashes: coords(self.lashes), self.brows: coords(self.brows), self.hair: coords(self.hair)}
        e = parts[self.eyes]
        self.eye = {sgn: (e[e[:, 0] * sgn > 0].min(0) + e[e[:, 0] * sgn > 0].max(0)) / 2 for sgn in (1, -1)}
        self.er = (e[e[:, 0] > 0].max(0) - e[e[:, 0] > 0].min(0))[2] / 2
        # Bigger eyes, with the lids and brows around them.
        k = s["eyes"] - 1
        for o, c in parts.items():
            if o is self.hair:
                continue
            total = np.zeros_like(c)
            for sgn, at in self.eye.items():
                d = np.hypot(c[:, 0] - at[0], (c[:, 2] - at[2]))
                f = np.ones(len(c)) * (c[:, 0] * sgn > 0) if o is self.eyes else smooth(0.046, self.er * 1.25, d) * (c[:, 1] < at[1] + 0.03)
                total += (c - at) * (k * f)[:, None] * ([1, 1, 1] if o is self.eyes else [1, 0.55, 1])
            c += total
            if o is self.eyes:
                c[:, 1] += 0.0035 * k / 0.3
            if o is self.lashes:
                c[:, 1] += 0.001
        self.er *= s["eyes"]
        # Friendly brows: the inner ends go up, the outer ends down.
        b = parts[self.brows]
        b[:, 2] += 0.0085 * (1 - smooth(0.006, 0.040, abs(b[:, 0]))) - 0.0035 * smooth(0.035, 0.06, abs(b[:, 0])) + 0.003
        b[:, 0] += np.sign(b[:, 0]) * 0.0035 * (1 - smooth(0.0, 0.05, abs(b[:, 0])))
        middle = b[:, 2].mean()
        b[:, 2] = middle + 0.004 + (b[:, 2] - middle) * 0.86  # A little higher and finer
        b[:, 1] -= 0.0012
        # Wide-open upper lids
        for o in (self.body, self.lashes):
            c = parts[o]
            for sgn, at in self.eye.items():
                dx, dz = (c[:, 0] - at[0]) / self.er, (c[:, 2] - at[2]) / self.er
                c[:, 2] += 0.22 * self.er * smooth(-0.1, 0.35, dz) * smooth(1.7, 0.9, dz) * smooth(1.5, 0.7, abs(dx)) * (c[:, 1] < at[1] + 0.3 * self.er)
        # Jaw, and a small smile at rest.
        c = parts[self.body]
        head = self.w["Head"]
        c[:, 0] *= 1 + (s["jaw"] - 1) * head * smooth(self.zm + 0.05, self.zm - 0.02, c[:, 2])
        self.smile(c, 0.0022)
        # A bigger head, as in an animated film.
        for o, c in parts.items():
            f = (head if o is self.body else np.ones(len(c)))[:, None]
            c[:] = c + (c - self.pivot) * (s["head"] - 1) * f
            put(o, c)
        grow = lambda p: self.pivot + (p - self.pivot) * s["head"]
        self.eye = {k: grow(v) for k, v in self.eye.items()}
        self.er *= s["head"]
        self.zm = grow(np.array([0, 0, self.zm]))[2]
        self.co = parts[self.body]
        self.head_w = head
        self.tree = BVHTree.FromPolygons([Vector(v) for v in self.co], [tuple(p.vertices) for p in self.body.data.polygons])
        self.kd = KDTree(len(self.co))
        for i, v in enumerate(self.co):
            self.kd.insert(v, i)
        self.kd.balance()

    def smile(self, c, amount):
        self.wide(c, amount, 1.0, self.w["Head"])

    def expressions(self):
        """Shape keys: blink, open (mouth), smile, worry and raise (brows). Faces are in the file once, and move in the game."""
        h = self.s["head"]
        base = {o: coords(o) for o in (self.body, self.lashes, self.brows)}
        for o in base:
            o.shape_key_add(name="Basis", from_mix=False)

        def key(name, changed):
            for o, c in base.items():
                n = changed.get(o)
                if n is None:
                    continue
                k = o.shape_key_add(name=name, from_mix=False)
                inv = np.array(o.matrix_world.inverted())
                k.data.foreach_set("co", (n @ inv[:3, :3].T + inv[:3, 3]).ravel())

        # Blink: the upper lid comes down over the front of the eyeball.
        done = {}
        for o in (self.body, self.lashes):
            c = base[o].copy()
            for sgn, at in self.eye.items():
                dx, dz = (c[:, 0] - at[0]) / self.er, (c[:, 2] - at[2]) / self.er
                lid = (dz > -0.15) & (np.hypot(dx, dz * 0.8) < 1.75) & (c[:, 1] < at[1] + 0.2 * self.er)
                f = smooth(1.75, 0.80, dz) * smooth(1.75, 1.15, abs(dx)) * lid
                z = c[:, 2] + (at[2] - 0.42 * self.er - c[:, 2]) * f
                inside = np.clip(1.13 ** 2 - dx ** 2 - ((z - at[2]) / self.er) ** 2, 0, None)
                front = at[1] - self.er * np.sqrt(inside)
                c[:, 1] = np.where((f > 0.05) & (inside > 0), np.minimum(c[:, 1], front), c[:, 1])
                c[:, 2] = z
            done[o] = c
        key("blink", done)
        # Open mouth: everything below the lips turns around the jaw joint.
        c = base[self.body].copy()
        hinge = np.array([0, self.pivot[1] + 0.005, self.zm + 0.03 * h])
        x = abs(c[:, 0])
        corner = 1 - np.clip(x / (self.xm * h), 0, 1) ** 2.2
        chin = smooth(self.zm - 0.004 * h, self.zm - 0.030 * h, c[:, 2]) * smooth(0.075 * h, 0.03 * h, x)
        f = self.lower * self.head_w * np.maximum(corner, chin) * smooth(self.pivot[1] + 0.03, self.pivot[1] - 0.045 * h, c[:, 1]) * smooth(self.zm - 0.085 * h, self.zm - 0.045 * h, c[:, 2])
        a = 0.17 * f
        y, z = c[:, 1] - hinge[1], c[:, 2] - hinge[2]
        c[:, 1], c[:, 2] = hinge[1] + y * np.cos(a) - z * np.sin(a), hinge[2] + y * np.sin(a) + z * np.cos(a)
        key("open", {self.body: c})
        c = base[self.body].copy()
        self.wide(c, 0.0065 * h, h)
        key("smile", {self.body: c})
        c, b = base[self.body].copy(), base[self.brows].copy()
        self.wide(c, -0.0045 * h, h)
        inner = lambda q: 1 - smooth(0.006 * h, 0.05 * h, abs(q[:, 0]))
        b[:, 2] += (0.0075 * inner(b) - 0.002) * h
        key("worry", {self.body: c, self.brows: b})
        b = base[self.brows].copy()
        b[:, 2] += 0.009 * h
        c = base[self.body].copy()
        brow = b[:, 2].mean()
        c[:, 2] += 0.005 * h * smooth(0.03 * h, 0.0, abs(c[:, 2] - brow)) * self.head_w * (c[:, 1] < self.pivot[1] - 0.03)
        key("raise", {self.body: c, self.brows: b})

    def wide(self, c, amount, h, head=None):
        """Pulls the corners of the mouth up and out, or down."""
        x = abs(c[:, 0])
        near = smooth(0.030 * h, 0.003 * h, np.hypot(x - self.xm * h, c[:, 2] - self.zm - self.zc * h)) * (c[:, 1] < self.pivot[1] - 0.03 * h) * (self.head_w if head is None else head)
        c[:, 2] += amount * near
        c[:, 0] += np.sign(c[:, 0]) * abs(amount) * 0.55 * near * (1 if amount > 0 else 0.1)

    def near(self, p, n=3):
        g = {}
        for _, i, d in self.kd.find_n(Vector(p), n):
            for b, w in self.w.items():
                if w[i] > 0:
                    g[b] = g.get(b, 0) + w[i] / (d + 0.004)
        return g

    def out(self, origin, direction, far=1.0):
        """The outermost point of the body in a direction."""
        d = Vector(direction).normalized()
        hit = self.tree.ray_cast(Vector(origin) + d * far, -d, far)
        return None if hit[0] is None else np.array(hit[0])

    def shell(self, name, mask, offset, mat, colours=None, extra=None):
        """A copy of part of the skin, moved outwards: tight cloth or short hair."""
        me = self.body.data
        nor = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("normal", nor)
        nor = nor.reshape(-1, 3)
        faces = [tuple(p.vertices) for p in me.polygons if all(mask[i] for i in p.vertices)]
        used = sorted({i for f in faces for i in f})
        at = {v: k for k, v in enumerate(used)}
        off = np.broadcast_to(offset, len(mask))
        v = np.array([self.co[i] + nor[i] * off[i] for i in used])
        if extra is not None:
            v = extra(v)
        g = [{b: w[i] for b, w in self.w.items() if w[i] > 0} for i in used]
        return make(name, v, [tuple(at[i] for i in f) for f in faces], mat, self.rig, g)

    def fine(self, name, inside, offset, mat, cuts=3):
        """Like `shell` for the head, but cut finely first, so that its edge is a clean line. Both functions take points."""
        bm = bmesh.new()
        v = [bm.verts.new(q) for q in self.co]
        rough = inside(self.co) > -0.02 * self.s["head"]
        for p in self.body.data.polygons:
            if self.head_w[list(p.vertices)].min() > 0.5 and any(rough[i] for i in p.vertices):
                try:
                    bm.faces.new([v[i] for i in p.vertices])
                except ValueError:
                    pass
        bmesh.ops.delete(bm, geom=[q for q in bm.verts if not q.link_faces], context="VERTS")
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=cuts, use_grid_fill=True, smooth=0.6)
        bm.normal_update()
        bm.verts.index_update()
        co = np.array([q.co for q in bm.verts])
        nor = np.array([q.normal for q in bm.verts])
        d = inside(co)
        faces = [[q.index for q in f.verts] for f in bm.faces if min(d[q.index] for q in f.verts) > 0]
        bm.free()
        used = sorted({i for f in faces for i in f})
        at = {i: k for k, i in enumerate(used)}
        pts = co[used] + nor[used] * offset(co[used], np.clip(d[used], 0, None))[:, None]
        return make(name, pts, [[at[i] for i in f] for f in faces], mat, self.rig, [{"Head": 1.0}] * len(pts))

    def drop(self, mask):
        """Skin that cloth always hides."""
        bm = bmesh.new()
        bm.from_mesh(self.body.data)
        bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(mask[v.index] for v in f.verts)], context="FACES")
        bm.to_mesh(self.body.data)
        bm.free()


def cloth(b, top, hem, colour, trim, flare=1.0, pleats=17, depth=0.010):
    """A wrapped cloth from the waist to the hem, with folds and a border."""
    cols, rows = 72, 22
    ang = np.linspace(0, 2 * np.pi, cols, endpoint=False)
    p = np.zeros((rows, cols, 3))
    hull = []
    for r in range(rows):
        z = top + (hem - top) * r / (rows - 1)
        row = []
        for a in ang:
            d = (math.cos(a), math.sin(a), 0)
            best = 0.0
            for ox in (0.0,) if z > 0.93 else (-0.085, 0.085):
                hit = b.out((ox, 0.01, z), d, 0.5)
                if hit is not None:
                    best = max(best, (hit[0]) * d[0] + (hit[1] - 0.01) * d[1])
            row.append(best)
        row = np.array(row)
        hull.append(np.maximum.reduce([np.roll(row, k) * math.cos(k * 2 * math.pi / cols) for k in range(-9, 10)]))
    hull = np.array(hull)
    for r in range(1, rows):  # Cloth hangs: it does not go back in under the hips.
        hull[r] = np.maximum(hull[r], hull[r - 1] * (0.988 if b.male else 0.985))
    for r in range(rows):
        t = r / (rows - 1)
        z = top + (hem - top) * t
        front = 0.5 + 0.5 * np.cos(ang + math.pi / 2)
        fold = np.sin(ang * pleats + 0.6 * np.sin(ang * 3 + t * 2)) * depth * smooth(0.0, 0.5, t) * (0.5 + front)
        rad = hull[r] * (1 + (flare - 1) * t) + 0.012 + 0.010 * t + fold
        p[r] = np.c_[np.cos(ang) * rad, 0.01 + np.sin(ang) * rad, z + 0.012 * np.sin(ang * 2 + 1) * t]
    v, f = rings(p)
    f = [q[::-1] for q in f]
    col = np.tile(np.array(colour), (len(v), 1))
    row = np.arange(len(v)) // cols
    col[row >= rows - 3] = trim
    col[row == rows - 5] = trim
    shade = 0.86 + 0.14 * np.sin(np.tile(ang, rows) * pleats)
    col = col * shade[:, None]
    g = []
    hip = b.bone("thigh_l")[0][2]
    knee = b.bone("calf_l")[0][2]
    for x, y, z in v:
        s = float(smooth(-0.10, 0.10, x))
        leg = float(smooth(hip + 0.06, hip - 0.22, z)) * 0.92
        low = float(smooth(knee + 0.08, knee - 0.22, z)) * 0.62
        g.append({"pelvis": 1 - leg, "thigh_l": leg * s * (1 - low), "thigh_r": leg * (1 - s) * (1 - low), "calf_l": leg * s * low, "calf_r": leg * (1 - s) * low})
    m = material("cloth", colour, 0.92, vertex=True)
    m.use_backface_culling = False
    o = make("cloth", v, f, m, b.rig, g, col)
    # The rolled waist.
    ring = p[0] * [1.02, 1.02, 1] + [0, 0, 0.004]
    path = np.r_[ring, ring[:1]]
    tv, tf = tube(path, 0.015, 6)
    make("waist", tv, tf, material("trim", trim, 0.7), b.rig, [{"pelvis": 1.0}] * len(tv))
    return o


def strip(b, points, width, colour, trim, name="sash", offset=0.011, tail=None):
    """A band of cloth laid over the body along points around it. Each point is an angle, a height and a centre x."""
    path = []
    for ang, z, ox in points:
        a = math.radians(ang)
        hit = b.out((ox, 0.01, z), (math.cos(a), math.sin(a), 0.0), 0.5)
        path.append(hit if hit is not None else np.array([ox, 0.01, z]))
    path = np.array(path)
    n = 40
    t = np.linspace(0, len(path) - 1, n)
    path = np.array([np.interp(t, np.arange(len(path)), path[:, i]) for i in range(3)]).T
    for _ in range(3):
        path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
    tan = np.gradient(path, axis=0)
    tan /= np.linalg.norm(tan, axis=1)[:, None]
    cols = 7
    p = np.zeros((n, cols, 3))
    for i in range(n):
        near, normal, _, _ = b.tree.find_nearest(Vector(path[i]))
        nrm = np.array(normal)
        side = np.cross(tan[i], nrm)
        side /= np.linalg.norm(side) + 1e-9
        for j in range(cols):
            q = path[i] + side * width * (j / (cols - 1) - 0.5)
            near, normal, _, _ = b.tree.find_nearest(Vector(q))
            lift = offset + 0.0035 * math.sin(j * 2.1 + i * 0.12)
            p[i, j] = np.array(near) + np.array(normal) * lift
    for _ in range(2):
        p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    v, f = rings(p, closed=False)
    col = np.tile(np.array(colour), (len(v), 1))
    j = np.arange(len(v)) % cols
    col[(j == 0) | (j == cols - 1)] = trim
    col *= (0.88 + 0.12 * np.cos(j * 2.1))[:, None]
    o = make(name, v, f, material(name, colour, 0.92, vertex=True), b.rig, [b.near(q) for q in v], col)
    s = o.modifiers.new("Thick", "SOLIDIFY")
    s.thickness = 0.006
    s.offset = 1
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_move_to_index(modifier="Thick", index=0)
    bpy.ops.object.modifier_apply(modifier="Thick")
    return o


def headed(name, parts, mat, b):
    v, f = merge(parts)
    return make(name, v, f, mat, b.rig, [{"Head": 1.0}] * len(v))


def hair(b):
    s, h = b.s, b.s["head"]
    kind = s["hair"]
    colour = s.get("hairColour", BLACK)
    mat = material("hair", colour, 0.62)
    P = b.pivot
    top = b.co[b.head_w > 0.9][:, 2].max()
    at = lambda x, y, z: np.array([x * h, P[1] + y * h, P[2] + z * h])
    rel = (b.co - P) / h
    # The hairline: high on the forehead, down in front of the ears, low at the back.
    def inside(co):
        q = (co - P) / h
        line = 0.132 - 0.075 * smooth(-0.075, -0.012, q[:, 1]) - 0.070 * smooth(0.0, 0.05, q[:, 1]) - 0.006 * np.cos(q[:, 0] * 75) * (q[:, 1] < -0.04)
        if not b.male:
            line = line - 0.004
        ear = np.hypot((q[:, 1] - 0.004) / 0.030, (q[:, 2] - 0.066) / 0.042) - 1  # Hair goes around the ears
        d = q[:, 2] - line
        return np.where(abs(q[:, 0]) > 0.055, np.minimum(d, ear * 0.03), d) * h

    scalp = (b.head_w > 0.6) & (inside(b.co) > 0)
    keep = kind in ("parted", "long", "bun_base")
    if kind == "long":
        # The free pack's long hair, fitted on this head, with a gold band.
        bpy.data.objects.remove(b.hair)
        rig2, meshes = load("Female.glb")
        src = next(o for o in meshes if "Hair" in o.name)
        c = coords(src)
        p2 = np.array(rig2.data.bones["Head"].head_local)
        faces = [tuple(p.vertices) for p in src.data.polygons]
        v = (c - p2) * np.array([1.06, 1.10, 1.03]) * h + P + np.array([0, -0.030, 0.030]) * h
        for o in meshes + [rig2]:
            bpy.data.objects.remove(o)
        make("hair", v, faces, mat, b.rig, [{"Head": 1.0}] * len(v))
        b.fine("hair_under", inside, lambda c, d: np.full(len(c), 0.004 * h), mat, 1)
    elif kind == "parted":
        b.hair.data.materials.clear()
        b.hair.data.materials.append(mat)
        c = coords(b.hair)
        put(b.hair, P + (c - P) * [1.03, 1.03, 1.02])
        b.fine("hair_under", inside, lambda c, d: np.full(len(c), 0.003 * h), mat, 1)
    else:
        bpy.data.objects.remove(b.hair)
        if kind != "bald":
            thick = {"short": 0.010, "curly": 0.012, "topknot": 0.010, "tied": 0.011, "jata": 0.012, "bun": 0.012}[kind] * h
            edge = smooth(0.0, 0.022 * h, inside(b.co))
            knot = {"topknot": (0, 0.03, 0.2), "jata": (0, 0.022, 0.19), "tied": (0, 0.12, 0.09), "bun": (0, 0.115, 0.045)}.get(kind)

            def lift(c, d):
                q = (c - P) / h
                if knot is None:
                    wave = np.sin(q[:, 0] * 150 + 3 * np.sin(q[:, 1] * 40)) * 0.0012
                elif kind in ("tied", "bun"):  # Combed strands that run to the knot
                    wave = np.sin(np.arctan2(q[:, 0], q[:, 2] - knot[2]) * 26) * 0.0014
                else:
                    wave = np.sin(np.arctan2(q[:, 0], q[:, 1] - knot[1]) * 26) * 0.0016
                e = smooth(0.0, 0.016 * h, d)
                return 0.0012 * h + thick * e + wave * h * e

            b.fine("hair", inside, lift, mat, 2)
        if kind == "curly":
            r = np.random.default_rng(5)
            parts = []
            for i in np.flatnonzero(scalp & (edge > 0.45)):
                if r.random() < 0.34:
                    n = np.array(b.body.data.vertices[int(i)].normal)
                    parts.append(ball(b.co[i] + n * 0.013 * h, (0.013 + 0.007 * r.random()) * h, 7, 5))
            headed("curls", parts, mat, b)
        if kind == "topknot":
            headed("knot", [ball(at(0, 0.03, 0.225), 0.040 * h, 14, 9, (1, 1, 0.9)), ball(at(0, 0.03, 0.262), 0.022 * h, 12, 7)], mat, b)
            ring = [at(0.026 * math.cos(a), 0.03 + 0.026 * math.sin(a), 0.196) for a in np.linspace(0, 2 * math.pi, 17)]
            headed("tie", [tube(ring, 0.006 * h, 6)], material("tie", s["trim"], 0.7), b)
        if kind == "tied":
            tail = [at(0, 0.10, 0.10), at(0, 0.135, 0.075), at(0, 0.142, 0.02), at(0.004, 0.130, -0.045), at(0.0, 0.122, -0.09)]
            headed("tail", [tube(tail, np.array([0.018, 0.027, 0.025, 0.017, 0.004]) * h, 9)], mat, b)
        if kind == "jata":
            parts = []
            for z, r, k in ((0.185, 0.050, 0.020), (0.213, 0.040, 0.019), (0.240, 0.028, 0.017)):
                parts.append(tube([at(r * math.cos(a), 0.022 + r * math.sin(a), z + 0.006 * math.sin(a * 2)) for a in np.linspace(0, 2 * math.pi, 19)], k * h, 8))
            parts.append(ball(at(0, 0.022, 0.258), 0.022 * h))
            for x in (-0.07, -0.035, 0.0, 0.035, 0.07):  # Locks down the back
                y = 0.085 - abs(x) * 0.35
                parts.append(tube([at(x, y, 0.09), at(x * 1.15, y + 0.018, 0.02), at(x * 1.25, y + 0.014, -0.07), at(x * 1.2, y + 0.01, -0.13)], np.array([0.017, 0.017, 0.013, 0.004]) * h, 7))
            headed("locks", parts, mat, b)
        if kind == "bun":
            headed("bunn", [ball(at(0, 0.115, 0.045), 0.046 * h, 14, 9, (1.05, 0.8, 1))], mat, b)
            r = [ball(at(0.047 * math.cos(a), 0.108, 0.045 + 0.047 * math.sin(a)), 0.0095 * h, 7, 5) for a in np.linspace(0, 2 * math.pi, 13, endpoint=False)]
            headed("flowers", r, material("flowers", (0.92, 0.88, 0.78), 0.8), b)
    if s.get("band"):
        ring = []
        for a in np.linspace(0, 2 * math.pi, 49):
            z = P[2] + (0.128 + 0.010 * math.cos(a + math.pi / 2)) * h
            hit = b.out((0, P[1], z), (math.cos(a), math.sin(a), 0), 0.4)
            ring.append(np.array([hit[0], hit[1], z]) + np.array([math.cos(a), math.sin(a), 0]) * (0.007 + 0.016 * float(smooth(-0.6, 0.2, math.sin(a)))) * h)
        g = material("gold", s["band"], 0.32, 0.85)
        front = ring[36] + np.array([0, -0.004, 0.006])
        headed("band", [tube(ring, 0.0058 * h, 6), ball(front, 0.012 * h, 10, 7, (0.9, 0.5, 1.3))], g, b)
    if s.get("beard"):
        c, length = s["beard"]
        bm = material("beard", c, 0.8)
        def chinned(co):
            x, d, y = abs(co[:, 0]) / h, (co[:, 2] - b.zm) / h, (co[:, 1] - P[1]) / h
            high = -0.0125 + 1.15 * np.clip(x - 0.027, 0, 0.06)
            return np.minimum(np.minimum(high - d, d + 0.062 - 0.35 * np.clip(y + 0.09, 0, 0.1)), 0.004 - y) * h

        face = (b.head_w > 0.5) & (chinned(b.co) > 0)
        b.fine("beard", chinned, lambda c, d: (0.001 + 0.009 * smooth(0, 0.012 * h, d)) * h, bm, 2)
        if length > 0.1:
            chin = np.array([0, b.co[face][:, 1].min() + 0.022 * h, b.zm - 0.026 * h])
            parts = []
            for x0, k in ((0, 1.0), (-0.02, 0.86), (0.02, 0.86), (-0.036, 0.62), (0.036, 0.62)):
                pts = [chin + np.array([x0 * h * (1 - 0.35 * t), (0.004 + abs(x0) * 0.45 - 0.012 * math.sin(t * 2.6)) * h, -length * k * t]) for t in np.linspace(0, 1, 8)]
                parts.append(tube(pts, np.interp(np.linspace(0, 1, 8), [0, 0.25, 0.7, 1], [0.017, 0.021, 0.014, 0.002]) * h, 9))
            headed("beard_long", parts, bm, b)
    if s.get("moustache") or s.get("beard"):
        c = s.get("moustache") or s["beard"][0]
        parts = []
        for sg in (1, -1):
            pts = []
            for t in np.linspace(0, 1, 9):
                x, z = sg * (0.002 + 0.036 * t) * h, b.zm + (0.0135 - 0.012 * t + 0.009 * t ** 4) * h
                hit = b.out((x, P[1], z), (0, -1, 0), 0.4)
                pts.append(hit + np.array([0, -0.003 * h, 0]))
            parts.append(tube(pts, np.interp(np.linspace(0, 1, 9), [0, 0.3, 1], [0.0045, 0.0062, 0.0012]) * h, 7))
        headed("moustache", parts, material("moustache", c, 0.8), b)


def dress(b):
    s = b.s
    P = b.pivot
    hide = np.zeros(len(b.co), bool)
    z, x = b.co[:, 2], abs(b.co[:, 0])
    arm = sum(b.w[f"{k}_{q}"] for k in ("upperarm", "lowerarm", "hand") for q in "lr")
    trunk = (b.head_w < 0.15) & (b.w["neck_01"] < 0.45)
    if "shirt" in s:
        shoulder = b.bone("upperarm_l")[0][0]
        body = (b.head_w < 0.15) & (b.w["neck_01"] < 0.9) & (z > 0.90) & (z < 1.56) & (x < shoulder + 0.13)

        def neckline(v):
            """A clean round neck, higher at the back."""
            return 1.50 + 0.5 * (v[:, 1] - 0.06)
        folds = 0.013 + 0.010 * smooth(1.25, 0.95, z) + 0.003 * np.sin(b.co[:, 0] * 60 + z * 25)
        b.shell("shirt", body, folds, material("shirt", s["shirt"], 0.9), extra=lambda v: np.c_[v[:, :2], np.where(v[:, 2] < 0.965, 0.925, np.minimum(v[:, 2], neckline(v)))])
        ring = []
        for a in np.linspace(0, 2 * math.pi, 41):
            q = np.array([[0.085 * math.cos(a), 0.03 + 0.09 * math.sin(a), 0.0]])
            near, normal, _, _ = b.tree.find_nearest(Vector((q[0, 0], q[0, 1], float(neckline(q)[0]))))
            ring.append(np.array(near) + np.array(normal) * 0.012)
        ring[-1] = ring[0]
        v, f = tube(ring, 0.010, 7)
        make("collar", v, f, material("collar", tuple(k * 0.8 for k in s["shirt"]), 0.9), b.rig, [{"spine_03": 1.0}] * len(v))
        leg = trunk & (z < 1.02) & (z > 0.52) & (arm < 0.1)
        b.shell("shorts", leg, 0.012 + 0.016 * smooth(0.95, 0.55, z), material("shorts", s["shorts"], 0.9))
        foot = z < 0.075
        b.shell("sandals", (z < 0.045), 0.004, material("sandals", (0.17, 0.08, 0.04), 0.8))
        hide |= (trunk & (z > 0.94) & (x < shoulder + 0.09) & (z < 1.40)) | (leg & (z > 0.58))
        c = s["satchel"]
        H = b.bone("clavicle_l")[0][2]
        strip(b, [(-160, 1.0, 0.0), (-130, 1.05, 0.0), (-105, 1.17, 0.0), (-88, 1.29, 0.05), (-85, H - 0.07, 0.10), (-70, H - 0.01, 0.13), (70, H - 0.01, 0.13), (85, H - 0.10, 0.10), (110, 1.18, 0.02), (150, 1.0, 0.0)], 0.04, c, tuple(v * 0.6 for v in c), "strap", 0.024)
        bx = np.array([[sx, sy, sz] for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)], float) * [0.045, 0.11, 0.085] + [0.235, 0.02, 0.87]
        o = make("bag", bx, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], material("bag", c, 0.85), b.rig, [{"pelvis": 1.0}] * 8)
        m = o.modifiers.new("Round", "BEVEL")
        m.width, m.segments = 0.02, 3
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_move_to_index(modifier="Round", index=0)
        bpy.ops.object.modifier_apply(modifier="Round")
    else:
        top = 1.085 if b.male else 1.09
        cloth(b, top, s["hem"], s["cloth"], s["trim"], 1.02 if s["hem"] > 0.2 else 1.12, 17 if b.male else 21)
        hide |= (z < top - 0.06) & (z > s["hem"] + 0.16) & (arm < 0.1)
        if "blouse" in s:
            shoulder = b.bone("upperarm_l")[0][0]
            body = trunk & (z > 1.13) & (x < shoulder + 0.10) & (z < 1.455)
            b.shell("blouse", body, 0.006, material("blouse", s["blouse"], 0.85))
            hide |= body & (x < shoulder + 0.06) & (z > 1.17) & (z < 1.37)
        if "sash" in s:
            wide = 0.24 if "blouse" in s else 0.12
            H = b.bone("clavicle_l")[0][2]
            pts = [(-20, 1.02, 0.03), (-55, 1.08, 0.03), (-80, 1.19, 0.03), (-92, 1.30, 0.04), (-85, H - 0.07, 0.09), (-70, H - 0.01, 0.12), (70, H - 0.01, 0.12), (85, H - 0.10, 0.10), (92, 1.24, 0.07), (95, 1.10, 0.06)]
            if b.male:
                pts = [(-160, 1.03, 0.0), (-130, 1.07, 0.0), (-105, 1.17, 0.0), (-88, 1.29, 0.05), (-85, H - 0.07, 0.10), (-70, H - 0.01, 0.13), (70, H - 0.01, 0.13), (85, H - 0.10, 0.10), (110, 1.2, 0.02), (150, 1.04, 0.0)]
            strip(b, pts, wide, s["sash"], s["trim"], offset=0.012 if "blouse" not in s else 0.016)
    if s.get("jewels"):
        g = material("gold", s.get("metal", GOLD), 0.32, 0.85)
        ring = []
        for a in np.linspace(0, 2 * math.pi, 41):
            front = 0.5 - 0.5 * math.sin(a)
            near, normal, _, _ = b.tree.find_nearest(Vector((0.082 * math.cos(a), 0.025 + 0.085 * math.sin(a), 1.525 - 0.095 * front ** 1.5)))
            ring.append(np.array(near) + np.array(normal) * 0.007)
        ring[-1] = ring[0]
        v, f = tube(ring, 0.0062, 6)
        make("necklace", v, f, g, b.rig, [{"spine_03": 1.0}] * len(v))
        for side in "lr":
            for bone, t in (("upperarm", 0.55), ("lowerarm", 0.86)):
                p, q = b.bone(f"{bone}_{side}")[0], b.bone({"upperarm": "lowerarm", "lowerarm": "hand"}[bone] + f"_{side}")[0]
                c = p + (q - p) * t
                ring = []
                for a in np.linspace(0, 2 * math.pi, 25):
                    d = (0, math.cos(a), math.sin(a))
                    hit = b.out(c, d, 0.12)
                    ring.append((hit if hit is not None else c + np.array(d) * 0.04) + np.array(d) * 0.004)
                v, f = tube(ring, 0.007, 6)
                make("armband", v, f, g, b.rig, [{f"{bone}_{side}": 1.0}] * len(v))
    if s.get("jewels") or s.get("earrings"):
        g = material("gold2", s.get("metal", GOLD), 0.32, 0.85)
        lobe = b.co[(b.head_w > 0.9) & (abs(b.co[:, 0]) > b.co[b.head_w > 0.9][:, 0].max() * 0.90) & (b.co[:, 2] < b.eye[1][2] - 0.01 * s["head"])]
        if len(lobe):
            q = lobe[lobe[:, 2].argmin()]
            headed("earrings", [ball((sg * abs(q[0]), q[1], q[2] - 0.009), 0.0085, 9, 7) for sg in (1, -1)], g, b)
    b.hide = hide


def skin(b):
    s = b.s
    me = b.body.data
    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE" and "BaseColor" in n.image.name)
    img.scale(512, 512)
    me.materials.clear()
    me.materials.append(material("skin", SKIN[s["skin"]], 0.68, image=img))
    eye = next(n.image for n in b.eyes.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE" and "Normal" not in n.image.name)
    eye.scale(128, 128)
    b.eyes.data.materials.clear()
    b.eyes.data.materials.append(material("eyes", (1, 1, 1), 0.18, image=eye))
    for o, c in ((b.lashes, (0.01, 0.008, 0.008)), (b.brows, s.get("brows") or s.get("hairColour", BLACK))):
        o.data.materials.clear()
        o.data.materials.append(material(o.name, c, 0.8))


def person(name):
    clear()
    b = Body(PEOPLE[name])
    skin(b)
    hair(b)
    dress(b)
    b.expressions()
    b.drop(b.hide)
    for o in bpy.data.objects:
        for a in list(getattr(o.data, "color_attributes", [])):
            if a.name != "Col":
                o.data.color_attributes.remove(a)
    b.body.name, b.eyes.name, b.lashes.name, b.brows.name = "body", "eyes", "lashes", "brows"
    # One mesh for each kind of moving part, so that each person takes few draw calls.
    still = [o for o in bpy.data.objects if o.type == "MESH" and o not in (b.body, b.lashes, b.brows)]
    bpy.ops.object.select_all(action="DESELECT")
    for o in still:
        o.select_set(True)
    bpy.context.view_layer.objects.active = next(o for o in still if o.name == "eyes")
    bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = "things"
    b.rig.name = "rig"
    b.rig.scale = (b.s["height"],) * 3
    return b


def save(name, **more):
    bpy.ops.export_scene.gltf(filepath=str(OUT / f"{name}.glb"), export_format="GLB", export_yup=True, export_apply=False, export_image_format="WEBP", **more)


# --- Movements -------------------------------------------------------------------------------------------------

def turn(a, b):
    return Vector(a).rotation_difference(Vector(b)).to_matrix().to_4x4()


#: Directions of bones for poses. x is the person's left, -y the front, z up.
ARMS = {
    "carry": {"upperarm_l": (0.30, -0.30, -0.9), "lowerarm_l": (-0.35, -0.90, 0.10), "upperarm_r": (-0.30, -0.30, -0.9), "lowerarm_r": (0.35, -0.90, 0.10)},
    "point": {"upperarm_r": (-0.18, -0.95, 0.10), "lowerarm_r": (-0.05, -0.99, 0.12), "hand_r": (-0.02, -1, 0.05)},
    "hands": {"upperarm_l": (0.30, -0.55, -0.75), "lowerarm_l": (-0.18, -0.70, 0.62), "upperarm_r": (-0.30, -0.55, -0.75), "lowerarm_r": (0.18, -0.70, 0.62), "Head": (0, -0.35, 0.92)},
    "steer": {"upperarm_l": (0.20, -0.70, -0.65), "lowerarm_l": (-0.10, -0.98, 0.0), "upperarm_r": (-0.20, -0.70, -0.65), "lowerarm_r": (0.10, -0.98, 0.0)},
    "knees": {"upperarm_l": (0.42, -0.30, -0.85), "lowerarm_l": (0.10, -0.85, -0.40), "upperarm_r": (-0.42, -0.30, -0.85), "lowerarm_r": (-0.10, -0.85, -0.40)},
    "slump": {"upperarm_l": (0.25, -0.62, -0.72), "lowerarm_l": (-0.30, -0.85, -0.25), "upperarm_r": (-0.25, -0.62, -0.72), "lowerarm_r": (0.30, -0.85, -0.25), "spine_02": (0, -0.35, 0.93), "neck_01": (0, -0.65, 0.75), "Head": (0, -0.45, 0.88)},
    "lamp": {"upperarm_r": (-0.30, -0.55, -0.78), "lowerarm_r": (-0.02, -0.88, 0.48)},
    "bow": {"upperarm_l": (0.28, -0.50, -0.82), "lowerarm_l": (-0.42, -0.62, 0.66), "upperarm_r": (-0.28, -0.50, -0.82), "lowerarm_r": (0.42, -0.62, 0.66), "spine_02": (0, -0.38, 0.92), "neck_01": (0, -0.55, 0.83), "Head": (0, -0.40, 0.91)},
    "spin": {"upperarm_l": (0.40, -0.72, -0.15), "lowerarm_l": (-0.20, -0.55, 0.80), "upperarm_r": (-0.35, -0.45, -0.82), "lowerarm_r": (0.15, -0.95, -0.10), "Head": (0.05, -0.28, 0.95)},
    "eat": {"upperarm_r": (-0.35, -0.62, -0.68), "lowerarm_r": (0.35, -0.30, 0.88), "upperarm_l": (0.40, -0.40, -0.82), "lowerarm_l": (-0.45, -0.88, 0.05)},
    "sad": {"neck_01": (0, -0.55, 0.83), "Head": (0, -0.35, 0.93)},
}
LEGS = {
    "crossed": ({"thigh_l": (0.72, -0.68, -0.08), "calf_l": (-0.90, -0.20, -0.22), "foot_l": (-0.75, -0.6, -0.2), "thigh_r": (-0.72, -0.68, -0.08), "calf_r": (0.88, 0.05, -0.20), "foot_r": (0.75, -0.6, -0.2)}, 0.13),
    "slump": ({"thigh_l": (0.22, -0.80, 0.52), "calf_l": (0.02, -0.38, -0.92), "thigh_r": (-0.26, -0.84, 0.44), "calf_r": (-0.02, -0.50, -0.86)}, 0.13),
}


def moves(base):
    clear()
    S, extra = load("UAL1_Standard.glb")
    clips = {a.name.split("|")[-1].replace("_Armature", ""): a for a in bpy.data.actions}
    T, more = load("Male.glb" if base == "M" else "Female.glb")
    for o in extra + more:
        bpy.data.objects.remove(o)
    order = []
    def walk(x):
        order.append(x.name)
        for c in x.children:
            walk(c)
    walk(T.data.bones["root"])
    order = [n for n in order if "leaf" not in n and n in S.data.bones]
    rs = {n: S.data.bones[n].matrix_local.to_3x3() for n in order}
    rt = {n: T.data.bones[n].matrix_local for n in order}
    ratio = T.data.bones["pelvis"].head_local.z / S.data.bones["pelvis"].head_local.z
    if S.animation_data is None:
        S.animation_data_create()
    for t in list(S.animation_data.nla_tracks):
        S.animation_data.nla_tracks.remove(t)
    T.animation_data_create()
    for pb in T.pose.bones:
        pb.rotation_mode = "QUATERNION"
    axis = {n: (T.data.bones[n].tail_local - T.data.bones[n].head_local).normalized() for n in order}
    made = []
    for name, (source, change) in MOVES.items():
        act = next(a for k, a in clips.items() if k == source)
        S.animation_data.action = act
        if hasattr(act, "slots") and len(act.slots):
            S.animation_data.action_slot = act.slots[0]
        first, last = (int(round(v)) for v in act.frame_range)
        new = bpy.data.actions.new(name)
        T.animation_data.action = new
        aims = dict(ARMS.get(change.get("arms"), {}))
        legs, low = LEGS.get(change.get("legs"), ({}, None))
        aims.update(legs)
        for frame in range(first, last + 1, 1 if name == "run" else 2):
            bpy.context.scene.frame_set(frame)
            glob = {}
            for n in order:
                ps = S.pose.bones[n].matrix
                rot = ps.to_3x3() @ rs[n].inverted() @ rt[n].to_3x3()
                if n in aims:
                    # The pose decides where the bone points. A little of the breathing stays.
                    now = (rot @ rt[n].to_3x3().inverted() @ axis[n]).normalized()
                    want = (Vector(aims[n]).normalized() + (now * 0.05)).normalized()
                    rot = now.rotation_difference(want).to_matrix() @ rot
                parent = T.data.bones[n].parent
                if parent and parent.name in glob:
                    local = rt[parent.name].inverted() @ rt[n]
                    head = glob[parent.name] @ local.translation
                    basis = (glob[parent.name].to_3x3() @ local.to_3x3()).inverted() @ rot
                else:
                    head, basis = rt[n].translation, rt[n].to_3x3().inverted() @ rot
                pb = T.pose.bones[n]
                if n == "pelvis":
                    move = (S.pose.bones[n].head - S.data.bones[n].head_local) * ratio
                    head = rt[n].translation + move
                    if low is not None:
                        head = Vector((0, head.y, low + move.z * 0.3))
                    pb.location = (glob[parent.name].to_3x3() @ local.to_3x3()).inverted() @ (head - glob[parent.name] @ local.translation)
                    pb.keyframe_insert("location", frame=frame - first)
                m = rot.to_4x4()
                m.translation = head
                glob[n] = m
                pb.rotation_quaternion = basis.to_quaternion()
                pb.keyframe_insert("rotation_quaternion", frame=frame - first)
        made.append((name, new))
    T.animation_data.action = None
    for name, a in made:
        track = T.animation_data.nla_tracks.new()
        track.name = name
        st = track.strips.new(name, 0, a)
        if hasattr(a, "slots") and len(a.slots):
            st.action_slot = a.slots[0]
    bpy.data.objects.remove(S)
    T.name = "rig"
    save(f"moves_{base.lower()}", export_animations=True, export_animation_mode="NLA_TRACKS", export_optimize_animation_size=True, export_force_sampling=False)


def sheet(name, b):
    """A picture for looking at the result: the whole person, the face, and the face talking."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 8
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 420, 620
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.82, 0.95, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    sun = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN"))
    sun.data.energy = 3.2
    sun.data.color = (1, 0.93, 0.82)
    sun.rotation_euler = (0.8, 0.15, 0.55)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    sc.collection.objects.link(sun)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 70
    # Arms down
    for side, sg in (("l", 1), ("r", -1)):
        pb = b.rig.pose.bones[f"upperarm_{side}"]
        r = b.rig.data.bones[f"upperarm_{side}"].matrix_local.to_3x3()
        q = Matrix.Rotation(sg * math.radians(68), 3, "Y")
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (r.inverted() @ q @ r).to_quaternion()
    k = b.s["height"]
    eye = b.eye[1][2] * k
    shots = [((0.9, -4.6, 1.1 * k + 0.1), (0, 0, 0.93 * k), {}), ((0.22, -1.15, eye + 0.03), (0, 0, eye - 0.02), {}), ((-0.35, -1.10, eye), (0, 0, eye - 0.02), {"open": 0.8, "raise": 0.7}), ((0.0, -1.15, eye), (0, 0, eye - 0.02), {"smile": 1.0, "blink": 1.0}), ((0.0, -1.15, eye), (0, 0, eye - 0.02), {"worry": 1.0, "open": 0.3}), ((1.4, 3.9, 1.3 * k), (0, 0, 0.98 * k), {})]
    for i, (p, t, keys) in enumerate(shots):
        for o in (b.body, b.lashes, b.brows):
            for kb in o.data.shape_keys.key_blocks[1:]:
                kb.value = keys.get(kb.name, 0)
        cam.location = p
        cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = str(OUT / "sheet" / f"{name}_{i}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    if "--moves" in ARGS:
        for base in "MF":
            moves(base)
    for name in ONLY if ONLY is not None else ([] if "--moves" in ARGS else PEOPLE):
        b = person(name)
        save(name, export_animations=False, export_morph=True, export_morph_normal=False, export_try_sparse_sk=True)
        if "--sheet" in ARGS:
            sheet(name, b)
        print("made", name)
