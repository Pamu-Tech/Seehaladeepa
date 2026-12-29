"""Builds every model for the game in Blender, the same way each time.

Usage: python build_assets.py OUT_DIR [GROUP ...]   (Python with the `bpy` module, Blender 5.3)
   or: blender --background --python build_assets.py -- OUT_DIR GROUP ...
Blender's own Python has no Pillow, so with the second form OUT_DIR/textures must be there already (textures.py makes it).
Writes GLB for the game, the .blend source and an asset list with triangle counts.
Units are metres. In Blender: x east, y north, z up.
"""
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
OUT = Path(ARGS[0]).resolve()
TEX = OUT / "textures"
TEX.mkdir(parents=True, exist_ok=True)
if len(ARGS) == 1 or not (TEX / "wood_normal.png").exists():
    import textures

    textures.build(TEX)  # slow, so remaking single groups uses the last set
rng = np.random.default_rng(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 24
scene.render.fps = 30


def material(name, color=None, normal=None, rgb=(0.5, 0.5, 0.5), rough=0.9, cutout=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    b.inputs["Base Color"].default_value = (*rgb, 1)
    if color:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(TEX / color))
        nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if cutout:
            r = nt.nodes.new("ShaderNodeMath")
            r.operation = "ROUND"  # exported as an alpha-mask material
            nt.links.new(t.outputs["Alpha"], r.inputs[0])
            nt.links.new(r.outputs[0], b.inputs["Alpha"])
    if normal:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(TEX / normal))
        t.image.colorspace_settings.name = "Non-Color"
        n = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(t.outputs["Color"], n.inputs["Color"])
        nt.links.new(n.outputs["Normal"], b.inputs["Normal"])
    m.use_backface_culling = not cutout
    return m


ROCK = material("rock", "rock_color.png", "rock_normal.png", rough=0.92)
BARK = material("bark", "bark_color.png", "bark_normal.png", rough=0.95)
LEAF = material("leaves", "leaves.png", rough=0.7, cutout=True)
EARTH = material("earth", rgb=(0.17, 0.1, 0.055), rough=1)
BURNT = material("burnt", rgb=(0.03, 0.026, 0.024), rough=1)
ASH = material("ash", rgb=(0.33, 0.3, 0.27), rough=1)
CANVAS = material("canvas", rgb=(0.36, 0.33, 0.22), rough=0.9)
STEEL = material("steel", rgb=(0.5, 0.5, 0.48), rough=0.4)
YELLOW = material("marker", rgb=(0.85, 0.55, 0.05), rough=0.6)
SKIN = material("skin", rgb=(0.27, 0.13, 0.07), rough=0.6)
SHIRT = material("shirt", rgb=(0.42, 0.36, 0.22), rough=0.9)
SHIRT2 = material("shirt-blue", rgb=(0.07, 0.17, 0.25), rough=0.9)
TROUSERS = material("trousers", rgb=(0.1, 0.085, 0.06), rough=0.95)
HAIR = material("hair", rgb=(0.012, 0.01, 0.009), rough=0.7)
WOOD = material("wood", "wood_color.png", "wood_normal.png", rough=0.6)
PLASTER = material("plaster", rgb=(0.36, 0.33, 0.27), rough=0.95)
DARK = material("dark-wood", rgb=(0.07, 0.04, 0.022), rough=0.55)
PAPER = material("paper", rgb=(0.62, 0.55, 0.4), rough=0.9)
PALM = material("palm-leaf", rgb=(0.42, 0.29, 0.13), rough=0.7)
SEA = material("sea", rgb=(0.035, 0.11, 0.13), rough=0.8)
BRASS = material("brass", rgb=(0.55, 0.36, 0.1), rough=0.35)
SPINES = [material(f"box-{i}", rgb=c, rough=0.9) for i, c in enumerate([(0.2, 0.05, 0.035), (0.05, 0.12, 0.1), (0.3, 0.22, 0.11), (0.06, 0.075, 0.13)])]
CLOTH = material("undyed-cloth", rgb=(0.5, 0.43, 0.31), rough=0.95)
CLOTH_RED = material("red-cloth", rgb=(0.27, 0.07, 0.035), rough=0.95)
CLOTH_OCHRE = material("ochre-cloth", rgb=(0.36, 0.2, 0.055), rough=0.95)
RED_EARTH = material("red-earth", rgb=(0.4, 0.095, 0.03), rough=0.95)
THATCH = material("thatch", rgb=(0.22, 0.15, 0.07), rough=1)
PALM_GREEN = material("palm-green", rgb=(0.13, 0.19, 0.05), rough=0.75)
CLAY = material("clay", rgb=(0.3, 0.13, 0.065), rough=0.95)
FLAX = material("spun-thread", rgb=(0.62, 0.56, 0.44), rough=0.95)
HAT = material("hat", rgb=(0.3, 0.22, 0.12), rough=0.95)


def mesh(name, verts, faces, uvs=None, mats=(), smooth=True, slots=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    if uvs is not None:
        layer = me.uv_layers.new(name="UVMap")
        for loop in me.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    for m in mats:
        me.materials.append(m)
    for i, p in enumerate(me.polygons):
        p.use_smooth = smooth
        if slots is not None:
            p.material_index = slots[i]
    me.update()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


def grid_faces(rows, cols, flip=False):
    f = []
    for r in range(rows - 1):
        for c in range(cols - 1):
            a, b, d, e = r * cols + c, r * cols + c + 1, (r + 1) * cols + c + 1, (r + 1) * cols + c
            f.append((a, e, d, b) if flip else (a, b, d, e))
    return f


def only(*obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def shade_corners(ob, alone=False):
    """Soft contact shadows stored in the corners of the mesh, so they cost no texture.
    alone: leave out everything else that stands on the same spot."""
    for o in scene.objects if alone else ():
        o.hide_render = o is not ob
    ob.data.color_attributes.new("Color", "BYTE_COLOR", "CORNER")
    only(ob)
    scene.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.bake(type="AO")


def lod(ob, name, ratio):
    d = ob.copy()
    d.data = ob.data.copy()
    d.name = name
    scene.collection.objects.link(d)
    only(d)
    m = d.modifiers.new("d", "DECIMATE")
    m.ratio = ratio
    bpy.ops.object.modifier_apply(modifier="d")
    return d


def join(name, obs):
    only(*obs)
    bpy.ops.object.join()
    obs[0].name = name
    return obs[0]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# --- The rock shelter -------------------------------------------------------------------------
# Proportions from Wedage et al. 2019, Methods: a gneiss cliff, an east-facing mouth about 30 m by
# 20 m, about 10 m deep, two main chambers. Everything else about the shape is invented.
def shelter():
    cols, rows = 150, 92
    y = np.linspace(-46, 46, cols)
    z = np.linspace(-6, 40, rows)
    Y, Z = np.meshgrid(y, z)
    w = lambda sy, sz, s: textures.noise(256, 8, s)[(np.abs(Z * sz) % 256).astype(int), (np.abs((Y + 60) * sy) % 256).astype(int)]
    arch = np.sqrt((Y / 15.5) ** 2 + (np.maximum(Z, 0) / 19.5) ** 2)
    inside = 1 - smoothstep(0.80, 1.05, arch + w(4, 4, 3) * 0.10)
    rooms = 0.72 + 0.28 * np.maximum(np.exp(-(((Y - 7.5) / 5.5) ** 2)), np.exp(-(((Y + 7.5) / 5.5) ** 2)))
    X = -inside * 10.5 * rooms
    X += (w(2, 2.6, 5) * 2.6 + w(5, 6, 9) * 1.0) * (1 - 0.55 * inside)
    X += 0.5 * np.sin(Z * 1.15 + w(2, 1, 21) * 5) * (1 - 0.6 * inside)  # the bands of the gneiss
    X -= smoothstep(26, 46, np.abs(Y)) * 22 + smoothstep(25, 41, Z) ** 1.5 * 26
    X += smoothstep(1.0, 1.5, arch) * smoothstep(34, 16, Z) * 1.6
    v = np.column_stack([X.ravel(), Y.ravel(), Z.ravel()])
    uv = np.column_stack([Y.ravel() / 9, (Z.ravel() - X.ravel() * 0.8) / 9])
    ob = mesh("shelter_LOD0", v, grid_faces(rows, cols), uv, [ROCK])
    shade_corners(ob)
    return [ob, lod(ob, "shelter_LOD1", 0.25)]


def boulder(name, seed, detail=4, alone=False):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, radius=1, calc_uvs=True)
    ob = bpy.context.object
    ob.name = name
    ob.data.name = name
    r = np.random.default_rng(seed)
    cuts = [(d / np.linalg.norm(d), r.uniform(0.55, 0.85)) for d in r.normal(size=(9, 3))]
    for vert in ob.data.vertices:
        p = np.array(vert.co)
        for d, k in cuts:
            over = p @ d - k
            if over > 0:
                p = p - d * over * 0.88
        vert.co = p * (1.15, 0.95, 0.75)
    ob.data.materials.append(ROCK)
    for p in ob.data.polygons:
        p.use_smooth = True
    shade_corners(ob, alone)
    return ob


# --- Plants -----------------------------------------------------------------------------------
# The paper names no trees, so these are general lowland rainforest shapes and not real species.
def trunk(height, radius, seed, sides=10, rings=12, buttress=1.0):
    r = np.random.default_rng(seed)
    lean = r.uniform(-0.5, 0.5, 2)
    v, uv = [], []
    for i in range(rings):
        t = (i / (rings - 1)) ** 1.5
        centre = np.array([*(lean * np.sin(t * 2.2)), t * height])
        for j in range(sides + 1):
            a = 2 * math.pi * j / sides
            root = buttress * math.exp(-t * height / 1.3) * (0.35 + 1.5 * max(0, math.cos(a * 4 + seed)) ** 2)
            rad = radius * (1 - 0.68 * t) * (1 + root)
            v.append(centre + [rad * math.cos(a), rad * math.sin(a), 0])
            uv.append((2 * j / sides, t * height / 2.2))
    return v, grid_faces(rings, sides + 1), uv, np.array([*(lean * np.sin(2.2)), height])


def cards(centres, sizes, ups, seed, cells=(0, 0.5)):
    r = np.random.default_rng(seed)
    v, f, uv = [], [], []
    for c, s, up in zip(centres, sizes, ups):
        up = up / np.linalg.norm(up)
        side = np.cross(up, r.normal(size=3))
        side /= np.linalg.norm(side)
        other = np.cross(up, side)
        k = len(v)
        droop = up * -0.22 * s
        for a, b, u, w in ((-1, -1, 0, 0), (1, -1, 1, 0), (1, 1, 1, 1), (-1, 1, 0, 1)):
            v.append(c + side * a * s + other * b * s + droop)
            uv.append((cells[0] + u * (cells[1] - cells[0]), w))
        v.append(c + up * 0.12 * s)
        uv.append(((cells[0] + cells[1]) / 2, 0.5))
        f += [(k, k + 1, k + 4), (k + 1, k + 2, k + 4), (k + 2, k + 3, k + 4), (k + 3, k, k + 4)]
    return v, f, uv


def round_normals(ob, centre, first):
    """Light the crown as one soft volume and not as separate cards."""
    n = []
    for vert in ob.data.vertices:
        d = np.array(vert.co) - centre if vert.index >= first else np.array(vert.normal)
        n.append(tuple(d / (np.linalg.norm(d) or 1)))
    ob.data.normals_split_custom_set_from_vertices(n)


def tree(name, height, radius, spread, seed):
    out = []
    for level, (sides, rings, count, scale) in enumerate([(10, 12, 150, 1.0), (6, 6, 42, 1.75), (4, 3, 12, 2.9)]):
        r = np.random.default_rng(seed)
        v, f, uv, top = trunk(height, radius, seed, sides, rings)
        bark = len(f)
        first = len(v)
        d = r.normal(size=(count, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        d[:, 2] = np.abs(d[:, 2]) * 0.9 - 0.25
        lobes = r.normal(size=(5, 3)) * [spread * 0.45, spread * 0.45, spread * 0.14]
        pts = top + lobes[r.integers(0, 5, count)] + d * [spread * 0.62, spread * 0.62, spread * 0.42] * r.uniform(0.7, 1, (count, 1))
        cv, cf, cuv = cards(pts, r.uniform(0.75, 1.15, count) * scale * spread * 0.19, d + [0, 0, 0.7], seed)
        v += cv
        f += [tuple(i + first for i in q) for q in cf]
        uv += cuv
        ob = mesh(f"{name}_LOD{level}", v, f, uv, [BARK, LEAF], slots=[0] * bark + [1] * len(cf))
        round_normals(ob, top - [0, 0, spread * 0.5], first)
        out.append(ob)
    return out


def fern(name, seed):
    r = np.random.default_rng(seed)
    v, f, uv = [], [], []
    for i in range(11):
        a, length, lift = 2 * math.pi * i / 11 + r.uniform(-0.2, 0.2), r.uniform(0.7, 1.1), r.uniform(1.3, 2.2)
        out, side, k = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0]), len(v)
        for s in range(5):
            t = s / 4
            p = out * length * t + [0, 0, lift * (t - 0.85 * t * t)]
            for e in (-1, 1):
                v.append(p + side * e * 0.24)
                uv.append((0.75 + e * 0.23, 0.02 + t * 0.95))
        f += [(k + 2 * s, k + 2 * s + 1, k + 2 * s + 3, k + 2 * s + 2) for s in range(4)]
    ob = mesh(name, v, f, uv, [LEAF])
    round_normals(ob, np.array([0, 0, -0.8]), 0)
    return ob


def shrub(name, seed):
    r = np.random.default_rng(seed)
    d = r.normal(size=(16, 3))
    d[:, 2] = np.abs(d[:, 2])
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    v, f, uv = cards(d * [0.7, 0.7, 0.8] + [0, 0, 0.15], r.uniform(0.4, 0.62, 16), d + [0, 0, 0.4], seed)
    ob = mesh(name, v, f, uv, [LEAF])
    round_normals(ob, np.array([0, 0, -0.5]), 0)
    return ob


# --- The modern dig ---------------------------------------------------------------------------
def box(name, size, at, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    ob = bpy.context.object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(location=True, scale=True)
    if bevel:
        m = ob.modifiers.new("b", "BEVEL")
        m.width = bevel
        m.segments = 2
        bpy.ops.object.modifier_apply(modifier="b")
    ob.data.materials.append(mat)
    return ob


def rod(name, a, b, radius, mat, sides=8):
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=radius, depth=np.linalg.norm(d), location=(a + b) / 2)
    ob = bpy.context.object
    ob.name = name
    ob.rotation_euler = (0, math.acos(d[2] / np.linalg.norm(d)), math.atan2(d[1], d[0]))
    bpy.ops.object.transform_apply(location=True, rotation=True)
    ob.data.materials.append(mat)
    return ob


def dig():
    """A plain 2 m by 3 m trench edge with coloured layers. The order of layers is not a copy of the real section."""
    parts = []
    for i, (h, m) in enumerate([(0.34, EARTH), (0.07, ASH), (0.1, BURNT), (0.2, EARTH), (0.06, BURNT), (0.28, ASH), (0.25, EARTH)]):
        z = 1.3 - sum([0.34, 0.07, 0.1, 0.2, 0.06, 0.28, 0.25][: i + 1]) + h / 2
        parts.append(box("layer", (0.5 + 0.02 * (i % 3), 3, h), (-1.2, 0, z), m, 0.015))
    for y in (-1.6, 1.6):
        parts.append(box("wall", (2.4, 0.22, 0.32), (-0.1, y, 0.16), EARTH, 0.05))
    for x, y in ((1.2, -1.75), (1.2, 1.75), (-0.95, -1.75), (-0.95, 1.75)):
        parts.append(rod("peg", (x, y, 0), (x, y, 0.62), 0.018, YELLOW, 6))
    for y in (-1.75, 1.75):
        parts.append(rod("string", (-0.95, y, 0.55), (1.2, y, 0.55), 0.005, YELLOW, 4))
    parts.append(rod("string", (1.2, -1.75, 0.55), (1.2, 1.75, 0.55), 0.005, YELLOW, 4))
    for i in range(5):
        parts.append(box("scale", (0.012, 0.05, 0.2), (-0.93, 1.05, 0.1 + i * 0.2), YELLOW if i % 2 else CANVAS))
    trench = join("dig_trench", parts)
    shade_corners(trench)
    parts = [box("top", (0.8, 1.7, 0.04), (0, 0, 0.78), CANVAS, 0.01)]
    parts += [rod("leg", (x, y, 0), (x * 0.9, y * 0.95, 0.77), 0.018, STEEL, 6) for x in (-0.34, 0.34) for y in (-0.76, 0.76)]
    parts += [box("tray", (0.34, 0.42, 0.07), (0, y, 0.84), STEEL, 0.012) for y in (-0.52, 0.02)]
    parts += [rod("tube", (x, 0.55, 0.8), (x, 0.55, 0.95), 0.022, YELLOW, 10) for x in (-0.12, 0, 0.12)]
    table = join("dig_table", parts)
    shade_corners(table)
    lamp = [rod("leg", (math.cos(a) * 0.45, math.sin(a) * 0.45, 0), (0, 0, 1.25), 0.016, STEEL, 6) for a in (0, 2.1, 4.2)]
    lamp += [rod("post", (0, 0, 1.2), (0, 0, 1.95), 0.016, STEEL, 6), box("head", (0.1, 0.34, 0.2), (0.02, 0, 2.0), STEEL, 0.015)]
    return [trench, table, join("dig_lamp", lamp)]


# --- The archive ------------------------------------------------------------------------------
def outline():
    """The island's outline from the website's own map, centred, one unit tall."""
    data = json.loads((Path(__file__).parents[2] / "web/content/fixtures/map.json").read_text())
    rings = []
    for path in (data["land"], data["island"]):
        for ring in path.replace("Z", "").split("M")[1:]:
            rings.append(np.array([[float(v) for v in p.split(",")] for p in ring.split("L")]))

    def holds(ring, p):
        a, b = ring, np.roll(ring, -1, 0)
        cross = (a[:, 1] > p[1]) != (b[:, 1] > p[1])
        with np.errstate(divide="ignore", invalid="ignore"):
            at = (b[:, 0] - a[:, 0]) * (p[1] - a[:, 1]) / (b[:, 1] - a[:, 1]) + a[:, 0]
        return (cross & (p[0] < at)).sum() % 2 == 1

    ring = next(r for r in rings if len(r) > 20 and holds(r, data["points"]["cave"]))
    ring = (ring - (ring.max(0) + ring.min(0)) / 2) / np.ptp(ring[:, 1])
    return ring * (1, -1)


def archive():
    """An invented reading room in the present. Its objects are stand-ins and copy no real document."""
    W, D, H = 6.0, 4.5, 4.0  # half width, half depth, height
    floor = mesh("floor", [(-W, -D, 0), (W, -D, 0), (W, D, 0), (-W, D, 0)], [(0, 1, 2, 3)], [(0, 0), (W, 0), (W, D), (0, D)], [WOOD])
    parts = [floor, box("ceiling", (2 * W, 2 * D, 0.1), (0, 0, H + 0.05), PLASTER)]
    parts += [box("wall", (2 * W, 0.2, H), (0, y, H / 2), PLASTER) for y in (-D - 0.1, D + 0.1)]
    parts += [box("wall", (0.2, 2 * D, H), (x, 0, H / 2), PLASTER) for x in (-W - 0.1, W + 0.1)]
    parts += [box("beam", (0.2, 2 * D, 0.24), (x, 0, H - 0.12), DARK, 0.02) for x in (-4, -1.4, 1.4, 4)]
    parts += [box("post", (0.2, 0.2, H), (x, y, H / 2), DARK, 0.02) for x in (-4, 4) for y in (-D + 0.1, D - 0.1)]
    parts += [box("skirting", (2 * W, 0.04, 0.18), (0, y, 0.09), DARK) for y in (-D + 0.02, D - 0.02)]
    parts += [box("door", (1.3, 0.08, 2.4), (0, -D + 0.04, 1.2), DARK, 0.02), box("knob", (0.06, 0.1, 0.06), (0.5, -D + 0.1, 1.1), BRASS, 0.01)]
    r = np.random.default_rng(31)
    solid = [box("s", (2 * W, 0.4, H), (0, y, H / 2), PLASTER) for y in (-D - 0.2, D + 0.2)] + [box("s", (0.4, 2 * D, H), (x, 0, H / 2), PLASTER) for x in (-W - 0.2, W + 0.2)]
    solid += [box("s", (2 * W, 2 * D, 0.2), (0, 0, H + 0.1), PLASTER)]

    def shelf(x, y, side):
        """Shelves along a side wall, two metres long, filled with record boxes."""
        out = [box("back", (0.03, 2.0, 2.5), (x + side * 0.2, y, 1.25), DARK)]
        out += [box("end", (0.42, 0.04, 2.5), (x, y + e, 1.25), DARK) for e in (-1, 1)]
        for k in range(6):
            z = 0.08 + k * 0.48
            out.append(box("board", (0.42, 2.0, 0.035), (x, y, z), DARK))
            at = -0.95
            while k < 5 and at < 0.85:
                w = r.uniform(0.05, 0.14)
                h = r.uniform(0.26, 0.38)
                if r.random() > 0.12:
                    out.append(box("record", (0.27, w * 0.93, h), (x + side * 0.03, y + at + w / 2, z + h / 2 + 0.02), SPINES[r.integers(4)] if r.random() > 0.18 else PAPER))
                at += w
        solid.append(box("s", (0.5, 2.05, 2.6), (x, y, 1.3), PLASTER))
        return out

    for x, side in ((-W + 0.24, -1), (W - 0.24, 1)):
        for y in (-2.9, -0.8, 1.3, 3.3):
            parts += shelf(x, y, side)

    # The wall map: sea, land and a frame.
    parts.append(box("sea", (2.7, 0.04, 3.1), (0, D - 0.03, 1.95), SEA))
    parts += [box("frame", s, a, BRASS, 0.01) for s, a in (((2.8, 0.09, 0.07), (0, D - 0.05, 3.52)), ((2.8, 0.09, 0.07), (0, D - 0.05, 0.38)), ((0.07, 0.09, 3.2), (-1.38, D - 0.05, 1.95)), ((0.07, 0.09, 3.2), (1.38, D - 0.05, 1.95)))]
    ring = outline() * 2.75
    import mathutils

    pts = [mathutils.Vector((float(x), float(z), 0)) for x, z in ring]
    tris = mathutils.geometry.tessellate_polygon([pts])
    front = [(x, D - 0.1, z + 1.95) for x, z in ring]
    back = [(x, D - 0.05, z + 1.95) for x, z in ring]
    k = len(ring)
    faces = []
    for a, b, c in tris:
        p = [np.array(front[i]) for i in (a, b, c)]
        faces.append((a, b, c) if np.cross(p[1] - p[0], p[2] - p[0])[1] < 0 else (a, c, b))
    faces += [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    land = mesh("land", front + back, faces, mats=[PALM], smooth=False)
    only(land)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    parts.append(land)

    def table(x, y):
        solid.append(box("s", (1.5, 0.8, 1.0), (x, y, 0.5), PLASTER))
        return [box("top", (1.5, 0.8, 0.06), (x, y, 0.86), DARK, 0.012), box("mat", (1.1, 0.55, 0.01), (x, y, 0.895), SPINES[1])] + [box("leg", (0.07, 0.07, 0.84), (x + a, y + b, 0.42), DARK, 0.01) for a in (-0.66, 0.66) for b in (-0.32, 0.32)]

    parts += table(-2.9, 0.6) + table(2.9, 0.6)
    # A bundle of blank palm leaves between two boards.
    parts += [box("leaf", (0.62, 0.075, 0.005), (-2.9 + r.uniform(-0.01, 0.01), 0.55 + r.uniform(-0.006, 0.006), 0.925 + i * 0.0065), PALM) for i in range(14)]
    parts += [box("cover", (0.66, 0.085, 0.014), (-2.9, 0.55, z), DARK, 0.004) for z in (0.912, 1.024)]
    parts += [rod("cord", (-2.9 + a, 0.5, 1.035), (-2.9 + a, 0.6, 1.035), 0.006, SPINES[0], 6) for a in (-0.14, 0.14)]
    parts += [box("leaf", (0.62, 0.07, 0.004), (-2.85, 0.76, 0.904), PALM)]
    # A drawing of soil layers on paper. The layers are a pattern and not the real section.
    parts.append(box("sheet", (0.84, 0.5, 0.006), (2.9, 0.6, 0.904), PAPER))
    at = 0.4
    for h, m in ((0.09, EARTH), (0.025, ASH), (0.06, PALM), (0.03, BURNT), (0.08, EARTH), (0.04, ASH)):
        parts.append(box("band", (0.66, h, 0.002), (2.9, at + h / 2, 0.909), m))
        at += h + 0.004
    # Hanging lamps.
    for x in (-2.9, 0.0, 2.9):
        parts += [rod("wire", (x, 0.6, 2.75), (x, 0.6, H), 0.008, DARK, 5), rod("shade", (x, 0.6, 2.62), (x, 0.6, 2.78), 0.2, BRASS, 20)]
    # No corner shading here: the walls have too few corners, and packed shelves would turn black.
    room = join("archive_room", parts)
    return [room, join("archive_solid", solid)]


# --- People -----------------------------------------------------------------------------------
# Both are fictional people of today, not historical figures. Placeholder models.
J = {
    "hips": (0, 0, 0.98), "spine": (0, 0, 1.16), "chest": (0, 0, 1.36), "neck": (0, 0, 1.52), "head": (0, -0.01, 1.6), "crown": (0, -0.01, 1.8),
    "arm.L": (0.185, 0, 1.45), "fore.L": (0.25, 0.01, 1.18), "hand.L": (0.28, -0.03, 0.93), "tip.L": (0.285, -0.05, 0.83),
    "leg.L": (0.095, 0, 0.94), "shin.L": (0.105, -0.01, 0.51), "foot.L": (0.11, 0.02, 0.09), "toe.L": (0.12, -0.15, 0.03),
}
J |= {k[:-1] + "R": (-x, y, z) for k, (x, y, z) in list(J.items()) if k.endswith(".L")}
BONES = [("hips", "spine", None), ("spine", "chest", "hips"), ("chest", "neck", "spine"), ("neck", "head", "chest"), ("head", "crown", "neck")]
for s in "LR":
    BONES += [(f"arm.{s}", f"fore.{s}", "chest"), (f"fore.{s}", f"hand.{s}", f"arm.{s}"), (f"hand.{s}", f"tip.{s}", f"fore.{s}")]
    BONES += [(f"leg.{s}", f"shin.{s}", "hips"), (f"shin.{s}", f"foot.{s}", f"leg.{s}"), (f"foot.{s}", f"toe.{s}", f"shin.{s}")]


def ball(at, size, mat, seg=14):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2 + 2, radius=1, location=at)
    ob = bpy.context.object
    ob.scale = size
    bpy.ops.object.transform_apply(location=True, scale=True)
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def limb(points, radii, mat, sides=12, flat=1.0):
    pts = np.array(points, float)
    t = np.linspace(0, len(pts) - 1, (len(pts) - 1) * 4 + 1)
    i = np.minimum(t.astype(int), len(pts) - 2)
    u = (t - i)[:, None]
    mid = pts[i] * (1 - u) + pts[i + 1] * u
    rad = np.interp(t, range(len(radii)), radii)
    d = np.gradient(mid, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.cross(d, [0, 1, 0])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    fwd = np.cross(side, d)
    v = [m + r * (math.cos(a) * s + flat * math.sin(a) * f) for m, r, s, f in zip(mid, rad, side, fwd) for a in np.linspace(0, 2 * math.pi, sides, endpoint=False)]
    n = len(mid)
    f = [(r * sides + c, r * sides + (c + 1) % sides, (r + 1) * sides + (c + 1) % sides, (r + 1) * sides + c) for r in range(n - 1) for c in range(sides)]
    f += [tuple(range(sides))[::-1], tuple((n - 1) * sides + k for k in range(sides))]
    ob = mesh("limb", v, f, None, [mat])
    only(ob)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    return ob


def garment(name, obs, triangles, bones, puff=0.0):
    """Melts overlapping shapes into one smooth surface, and lets nearby bones share it so that joints bend softly."""
    ob = join(name, obs)
    mat = ob.data.materials[0]
    only(ob)
    ob.data.remesh_voxel_size = 0.011
    bpy.ops.object.voxel_remesh()
    m = ob.modifiers.new("s", "SMOOTH")
    m.factor, m.iterations = 0.6, 14
    bpy.ops.object.modifier_apply(modifier="s")
    ob.data.calc_loop_triangles()
    m = ob.modifiers.new("d", "DECIMATE")
    m.ratio = min(1, triangles / len(ob.data.loop_triangles))
    bpy.ops.object.modifier_apply(modifier="d")
    co = np.array([v.co for v in ob.data.vertices])
    if puff:  # shallow folds in the cloth
        n = np.array([v.normal for v in ob.data.vertices])
        co = co + n * (puff * np.sin(co[:, 2] * 74 + np.sin(co[:, 0] * 40) * 1.5 + np.sin(co[:, 1] * 31)))[:, None]
        for v, c in zip(ob.data.vertices, co):
            v.co = c
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    for q in ob.data.polygons:
        q.use_smooth = True
    w = []
    for b in bones:
        a, e = np.array(J[b], float), np.array(J[next(t for n, t, _ in BONES if n == b)], float)
        t = np.clip(((co - a) @ (e - a)) / ((e - a) @ (e - a)), 0, 1)[:, None]
        w.append(1 / (np.linalg.norm(co - (a + t * (e - a)), axis=1) + 0.012) ** 5)
        if "spine" in bones and b[:4] in ("fore", "hand"):
            w[-1][np.abs(co[:, 0]) < 0.195] = 0  # a hanging forearm is close to the belly, but must not pull it
    w = np.array(w) / np.sum(w, axis=0)
    w[w < 0.04] = 0
    w /= w.sum(0)
    for b, row in zip(bones, w):
        g = ob.vertex_groups.new(name=b)
        for i in np.nonzero(row)[0]:
            g.add([int(i)], float(row[i]), "REPLACE")
    return ob


def person(name, shirt, hat):
    parts = []  # (object, bone that carries it, or None when the bones are already set)
    torso = [(0, 0, 0.93), (0, 0, 1.02), (0, 0, 1.16), (0, 0, 1.32), (0, 0, 1.44), (0, 0, 1.51)]
    top = [limb(torso, [0.158, 0.16, 0.152, 0.176, 0.15, 0.062], shirt, 18, 0.64)]
    legs = [limb([(0, 0, 0.88), (0, 0, 1.0)], [0.15, 0.15], TROUSERS, 18, 0.66)]
    for s in (".L", ".R"):
        elbow = np.array(J["arm" + s]) * 0.12 + np.array(J["fore" + s]) * 0.88
        top += [ball(J["arm" + s], (0.064, 0.06, 0.062), shirt, 14), limb([J["arm" + s], elbow], [0.06, 0.055], shirt, 14)]
        x, y, z = J["foot" + s]
        legs += [limb([J["leg" + s], J["shin" + s], (x, y, z + 0.02)], [0.09, 0.064, 0.056], TROUSERS, 14, 1.05)]
        arm = [limb([J["arm" + s], J["fore" + s], J["hand" + s]], [0.042, 0.043, 0.029], SKIN, 12)]
        hand, tip = np.array(J["hand" + s]), np.array(J["tip" + s])
        arm += [ball(hand * 0.45 + tip * 0.55, (0.022, 0.038, 0.062), SKIN, 12), limb([hand + (0, -0.02, -0.01), hand + (-0.012 * np.sign(x), -0.052, -0.055)], [0.014, 0.01], SKIN, 8)]
        parts.append((garment("arm", arm, 420, ["arm" + s, "fore" + s, "hand" + s]), None))
    parts.append((garment("top", top, 1700, ["spine", "chest", "neck", "arm.L", "arm.R"], 0.0022), None))
    parts.append((garment("legs", legs, 1500, ["hips", "leg.L", "shin.L", "leg.R", "shin.R"], 0.002), None))
    parts.append((limb([J["neck"], (0, -0.01, 1.62)], [0.058, 0.055], SKIN), "neck"))
    head = "head"
    parts += [(ball((0, -0.012, 1.69), (0.083, 0.1, 0.122), SKIN, 18), head), (ball((0, -0.112, 1.675), (0.014, 0.022, 0.022), SKIN, 8), head)]
    parts += [(ball((x, -0.098, 1.708), (0.011, 0.008, 0.008), HAIR, 8), head) for x in (-0.034, 0.034)]
    parts += [(ball((x, -0.005, 1.685), (0.014, 0.022, 0.032), SKIN, 8), head) for x in (-0.084, 0.084)]
    parts.append((ball((0, 0.018, 1.722), (0.091, 0.103, 0.108), HAIR, 16), head))
    if hat:
        parts += [(ball((0, 0, 1.775), (0.1, 0.118, 0.085), HAT, 16), head), (ball((0, 0, 1.765), (0.2, 0.215, 0.012), HAT, 20), head)]
    for s in (".L", ".R"):
        x, y, z = J["foot" + s]
        parts.append((garment("shoe", [ball((x, y - 0.075, 0.05), (0.047, 0.13, 0.048), HAT, 14), ball((x, y, 0.075), (0.045, 0.055, 0.065), HAT, 12)], 220, ["foot" + s]), None))
    return rigged(name, parts)


def rigged(name, parts, clips=("idle", "walk", "run", "talk")):
    """Joins the parts, adds the skeleton and the wanted movements."""
    for ob, bone in parts:
        if bone:
            ob.vertex_groups.new(name=bone).add(range(len(ob.data.vertices)), 1, "REPLACE")
    body = join(f"{name}_body", [p[0] for p in parts])

    arm = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, arm)
    scene.collection.objects.link(rig)
    only(rig)
    bpy.ops.object.mode_set(mode="EDIT")
    for b, tail, parent in BONES:
        e = arm.edit_bones.new(b)
        e.head, e.tail = J[b], J[tail]
        e.roll = 0
        if parent:
            e.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="POSE")
    body.parent = rig
    body.modifiers.new("rig", "ARMATURE").object = rig

    from mathutils import Matrix, Quaternion

    def pose(frame, turns, lift=0.0):
        """turns: bone -> degrees about the person's own left-right axis (x), and optionally up (z)."""
        for b, _, _ in BONES:
            pb = rig.pose.bones[b]
            pb.rotation_mode = "QUATERNION"
            ax, az = turns.get(b, (0, 0))
            rest = arm.bones[b].matrix_local.to_3x3()
            q = Quaternion((0, 0, 1), math.radians(az)) @ Quaternion((1, 0, 0), math.radians(ax))
            pb.rotation_quaternion = (rest.inverted() @ q.to_matrix() @ rest).to_quaternion()
            pb.keyframe_insert("rotation_quaternion", frame=frame)
        hips = rig.pose.bones["hips"]
        hips.location = arm.bones["hips"].matrix_local.to_3x3().inverted() @ Matrix.Translation((0, 0, lift)).to_translation()
        hips.keyframe_insert("location", frame=frame)

    def clip(label, frames, make):
        if label not in clips:
            return
        rig.animation_data_create()
        act = bpy.data.actions.new(f"{label}")
        rig.animation_data.action = act
        for k in range(0, frames + 1, 3):
            pose(k, *make(k / frames * 2 * math.pi))
        track = rig.animation_data.nla_tracks.new()
        track.name = label
        track.strips.new(label, 0, act)
        rig.animation_data.action = None

    def stride(speed_leg, bend, swing, lean, bob):
        def make(p):
            t = {"spine": (lean, 0), "chest": (0, 5 * math.sin(p)), "head": (-lean * 0.6, -4 * math.sin(p))}
            for s, q in (("L", p), ("R", p + math.pi)):
                t[f"leg.{s}"] = (-speed_leg * math.sin(q), 0)
                t[f"shin.{s}"] = (bend * max(0.08, math.cos(q)) ** 1.0, 0)
                t[f"foot.{s}"] = (-10 * math.sin(q), 0)
                t[f"arm.{s}"] = (swing * math.sin(q), 0)
                t[f"fore.{s}"] = (-swing * 0.6 - 8, 0)
            return t, -bob + bob * abs(math.cos(p))
        return make

    clip("idle", 90, lambda p: ({"chest": (1.2 * math.sin(p), 0), "head": (-1.5 * math.sin(p), 5 * math.sin(p)), "fore.L": (-10, 0), "fore.R": (-10, 0), "arm.L": (2 * math.sin(p), 0), "arm.R": (2 * math.sin(p), 0)}, 0))
    clip("walk", 30, stride(27, 48, 22, 3, 0.03))
    clip("run", 21, stride(42, 85, 42, 11, 0.06))
    clip("talk", 90, lambda p: ({"head": (2 * math.sin(2 * p), 6 * math.sin(p)), "arm.R": (-22 - 6 * math.sin(p), 0), "fore.R": (-58 - 14 * math.sin(2 * p), 0), "fore.L": (-14, 0), "chest": (1.5 * math.sin(p), 0)}, 0))
    seat = {f"{b}.{s}": (a, 0) for s in "LR" for b, a in (("leg", -84), ("shin", 84))}
    # Seated and spinning: one hand draws the thread up, the other turns the spindle.
    clip("spin", 90, lambda p: ({**seat, "spine": (5, 0), "head": (13, 0), "arm.R": (-26 - 12 * math.sin(p), 0), "fore.R": (-74 - 14 * math.sin(p), 0), "arm.L": (-14, 0), "fore.L": (-62 + 3 * math.sin(4 * p), 0)}, -0.5))
    clip("spin-talk", 90, lambda p: ({**seat, "spine": (1, 0), "head": (-3 + 2 * math.sin(2 * p), 6 * math.sin(p)), "arm.R": (-22 - 6 * math.sin(p), 0), "fore.R": (-58 - 14 * math.sin(2 * p), 0), "arm.L": (-12, 0), "fore.L": (-55, 0)}, -0.5))
    # On hands and knees, as both arms carry some weight.
    clip("crawl", 90, lambda p: ({"spine": (66, 0), "chest": (1.5 * math.sin(p), 0), "head": (-34 + 4 * math.sin(p), 5 * math.sin(p)), **{f"arm.{s}": (-82, 0) for s in "LR"}, **{f"fore.{s}": (-4, 0) for s in "LR"}, **{f"leg.{s}": (-6, 0) for s in "LR"}, **{f"shin.{s}": (94, 0) for s in "LR"}, **{f"foot.{s}": (35, 0) for s in "LR"}}, -0.46))
    bpy.ops.object.mode_set(mode="OBJECT")
    return [rig, body]


def figure(name, cloth, robe=False, sash=None, bun=(0, 0.075, 1.8), red_hands=False, clips=("idle", "talk")):
    """A figure from the chronicles' story. No portrait or description of clothing exists, so the face is
    the same plain stand-in for everyone and the clothes are simple wrapped cloth. Not a model of any community."""
    parts = []
    torso = [(0, 0, 0.93), (0, 0, 1.02), (0, 0, 1.16), (0, 0, 1.32), (0, 0, 1.44), (0, 0, 1.51)]
    top = [limb(torso, [0.146, 0.148, 0.138, 0.165, 0.142, 0.066], cloth if robe else SKIN, 18, 0.62)]
    carried = ["spine", "chest", "neck", "arm.L", "arm.R"]
    hem = 0.12 if robe else 0.46
    wrap = [limb([(0, 0, 1.06), (0, 0, 0.94), (0, 0, 0.5), (0, 0, hem)] if robe else [(0, 0, 1.05), (0, 0, 0.94), (0, 0, hem)], [0.158, 0.172, 0.18, 0.19] if robe else [0.158, 0.172, 0.19], cloth, 22, 0.78)]
    for s in (".L", ".R"):
        side = np.sign(J["arm" + s][0])
        elbow = np.array(J["arm" + s]) * 0.45 + np.array(J["fore" + s]) * 0.55
        top += [ball(np.array(J["arm" + s]) + (-0.02 * side, 0, -0.012), (0.056, 0.052, 0.052), cloth if robe else SKIN, 14)]
        if robe:
            top += [limb([J["arm" + s], elbow], [0.056, 0.055], cloth, 14)]
        arm = limb([J["arm" + s], J["fore" + s], np.array(J["hand" + s]) + (0, 0, -0.012)], [0.05, 0.043, 0.03], SKIN, 12)
        if robe:
            parts.append((garment("arm", [arm], 340, ["arm" + s, "fore" + s, "hand" + s]), None))
        else:
            top.append(arm)
            carried += ["fore" + s, "hand" + s]
        hand, tip = np.array(J["hand" + s]), np.array(J["tip" + s])
        parts.append((garment("hand", [ball(hand * 0.5 + tip * 0.5, (0.025, 0.041, 0.074), RED_EARTH if red_hands else SKIN, 12), ball(hand, (0.031, 0.033, 0.045), RED_EARTH if red_hands else SKIN, 12), limb([hand + (0, -0.02, -0.01), hand + (-0.012 * side, -0.052, -0.055)], [0.014, 0.01], RED_EARTH if red_hands else SKIN, 8)], 160, ["fore" + s, "hand" + s]), None))
        x, y, z = J["foot" + s]
        parts.append((garment("leg", [limb([J["leg" + s], J["shin" + s], (x, y, z)], [0.08, 0.056, 0.038], SKIN, 14, 1.05)], 340, ["leg" + s, "shin" + s, "foot" + s]), None))
        parts.append((garment("foot", [ball((x, y - 0.075, 0.035), (0.042, 0.115, 0.034), SKIN, 14), ball((x, y, 0.06), (0.038, 0.045, 0.055), SKIN, 12)], 180, ["foot" + s]), None))
    parts.append((garment("top", top, 1300 if robe else 1900, carried, 0.002 if robe else 0), None))
    parts.append((garment("wrap", wrap, 1300, ["hips", "leg.L", "leg.R", "shin.L", "shin.R"] if robe else ["hips", "leg.L", "leg.R"], 0.003), None))
    parts.append((limb([(0, -0.0, 1.05), (0, 0, 1.0)], [0.166, 0.168], sash or cloth, 20, 0.7), "hips"))
    if sash:  # a cloth over one shoulder
        front = [(x, -0.112 + 0.02 * x / 0.125, z) for x, z in zip(np.linspace(-0.08, 0.14, 13), np.linspace(1.08, 1.49, 13))]
        back = [(x, 0.105, z) for x, _, z in front]
        over = [front[-1], (0.145, -0.07, 1.512), (0.147, 0, 1.527), (0.145, 0.07, 1.512), back[-1]]
        for line in (front, over, back):
            strip = [(np.array(q) + (sx * 0.036, 0, sz * 0.012)) for q in line for sx, sz in ((-1, 1), (1, -1))]
            g = grid_faces(len(line), 2)
            parts.append((mesh("sash", strip + strip, g + [tuple(k + len(strip) for k in q[::-1]) for q in g], None, [sash]), "chest"))
    parts.append((limb([(0, 0, 1.44), (0, -0.01, 1.62)], [0.058, 0.053], SKIN), "neck"))
    head = "head"
    parts += [(ball((0, -0.012, 1.69), (0.081, 0.098, 0.12), SKIN, 18), head), (ball((0, -0.11, 1.675), (0.013, 0.021, 0.021), SKIN, 8), head)]
    parts += [(ball((x, -0.096, 1.708), (0.011, 0.008, 0.008), HAIR, 8), head) for x in (-0.034, 0.034)]
    parts += [(ball((x, -0.005, 1.685), (0.014, 0.022, 0.032), SKIN, 8), head) for x in (-0.082, 0.082)]
    parts += [(ball((0, 0.02, 1.724), (0.091, 0.104, 0.108), HAIR, 16), head), (ball(bun, (0.05, 0.05, 0.045), HAIR, 12), head)]
    return rigged(name, parts, clips)


# --- The shore ---------------------------------------------------------------------------------
# The chronicles describe no ship, building or object well enough to copy, so all of these are invented.
def palm(name, height, seed, fronds, folds, sides, rings):
    """A plain feather palm without a leaf texture. Not an identified species."""
    r = np.random.default_rng(seed)
    v, f, uv, top = trunk(height, 0.17, seed, sides, rings, 0.5)
    bark = len(f)
    for i in range(fronds):
        a = 2.4 * i + r.uniform(-0.2, 0.2)
        lift, length = r.uniform(-0.15, 1.25), r.uniform(2.5, 3.3)
        out, side = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        k = len(v)
        for q in range(folds + 1):
            t = q / folds
            mid = top + out * length * t * (1 - 0.18 * t) + np.array([0, 0, lift * t * 1.7 - 2.6 * t * t])
            w = 0.4 * math.sin(math.pi * min(1, t * 0.86 + 0.1)) ** 0.7
            for e, d in ((-1, -0.32), (0, 0), (1, -0.32)):
                v.append(mid + side * e * w + np.array([0, 0, d * w]))
                uv.append((e, t))
        f += [tuple(k + 3 * q + c for c in (e, e + 1, e + 4, e + 3)) for q in range(folds) for e in (0, 1)]
        # The other face, with corners of its own, because plain materials are drawn from one side only.
        b = len(v)
        v += v[k:b]
        uv += uv[k:b]
        f += [tuple(b + 3 * q + c for c in (e + 3, e + 4, e + 1, e)) for q in range(folds) for e in (0, 1)]
    ob = mesh(name, v, f, uv, [BARK, PALM_GREEN], slots=[0] * bark + [1] * (len(f) - bark))
    return ob


def shore():
    # The ship: a plain open hull, bow towards +x, resting on its keel.
    n, m = 26, 9
    v, uv = [], []
    for skin in (0, 0.09):  # outside, then inside
        for i in range(n):
            t = i / (n - 1) * 2 - 1
            full = max(0.02, (1 - abs(t) ** 2.6)) ** 0.75
            beam, keel = 1.35 * full, 0.10 + 1.05 * abs(t) ** 4
            rail = 1.45 + 0.75 * abs(t) ** 2.4
            for j in range(m * 2 - 1):
                s = (j - (m - 1)) / (m - 1)
                y = math.copysign(abs(s) ** 0.72, s) * max(0.03, beam - skin)
                z = keel + skin * 1.2 + (rail - keel - skin * 1.2 * (1 - abs(s))) * abs(s) ** 2.1
                v.append((t * (4.6 - skin), y, z))
                uv.append((s * 0.9, t * 2.2))
    w = m * 2 - 1
    outer = grid_faces(n, w, True)
    inner = [tuple(q + n * w for q in g[::-1]) for g in outer]
    edge = []
    for i in range(n - 1):
        for j in (0, w - 1):
            a, b = i * w + j, (i + 1) * w + j
            g = (a, b, b + n * w, a + n * w)
            edge.append(g if j else g[::-1])
    hull = mesh("hull", v, outer + inner + edge, uv, [WOOD])
    only(hull)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    parts = [hull] + [box("bench", (0.28, 2.2, 0.06), (x, 0, 1.12), DARK, 0.01) for x in (-2.2, -0.9, 1.6)]
    parts += [rod("mast", (0.4, 0, 0.3), (0.4, 0, 5.6), 0.075, DARK, 10), rod("yard", (0.4, -2.3, 4.7), (0.4, 2.3, 4.7), 0.045, DARK, 8)]
    sail = limb([(x, 0, 4.52 - 0.10 * math.cos(x * 3)) for x in np.linspace(-2.1, 2.1, 9)], [0.05, 0.13, 0.17, 0.14, 0.18, 0.14, 0.17, 0.13, 0.05], CANVAS, 10)
    sail.rotation_euler = (0, 0, math.pi / 2)
    sail.location = (0.4, 0, 0)
    only(sail)
    bpy.ops.object.transform_apply(location=True, rotation=True)
    parts.append(sail)
    parts += [rod("stay", (0.4, 0, 5.5), (x, 0, 2.1), 0.012, PALM, 5) for x in (-4.4, 4.4)]
    parts += [rod("oar", (-2.6, y, 1.35), (2.0, y * 0.8, 1.5), 0.03, DARK, 6) for y in (-0.8, 0.75)]
    ship = join("shore_ship", parts)
    shade_corners(ship, True)

    # The reading place: four posts, a thatched roof, a low table with two bundles of blank leaves.
    parts = [box("floor", (5.6, 4.6, 0.16), (0, 0, 0.08), CLAY, 0.05)]
    parts += [rod("post", (x, y, 0.1), (x, y, 2.6), 0.085, DARK, 10) for x in (-2.3, 2.3) for y in (-1.8, 1.8)]
    parts += [rod("beam", (-2.7, y, 2.58), (2.7, y, 2.58), 0.07, DARK, 8) for y in (-1.8, 1.8)] + [rod("beam", (x, -2.1, 2.5), (x, 2.1, 2.5), 0.06, DARK, 8) for x in (-2.3, 2.3)]
    roof, faces = [], []
    r = np.random.default_rng(5)
    for thick in (0, 0.2):
        for (x, y, z) in ((-3.3, -2.7, 2.25), (3.3, -2.7, 2.25), (3.3, 2.7, 2.25), (-3.3, 2.7, 2.25), (-1.7, 0, 4.0), (1.7, 0, 4.0)):
            roof.append((x, y, z + thick))
    faces = [(6, 7, 11, 10), (7, 8, 11), (8, 9, 10, 11), (9, 6, 10), (0, 4, 5, 1), (1, 5, 2), (2, 5, 4, 3), (3, 4, 0), (0, 1, 7, 6), (1, 2, 8, 7), (2, 3, 9, 8), (3, 0, 6, 9)]
    parts.append(mesh("roof", roof, faces, None, [THATCH], smooth=False))
    for k in range(5):  # courses of thatch
        t = k / 5
        a, b, z = 3.36 - 1.6 * t, 2.76 - 2.7 * t, 2.47 + 1.75 * t
        for x0, y0, x1, y1 in ((-a, -b, a, -b), (a, -b, a, b), (a, b, -a, b), (-a, b, -a, -b)):
            parts.append(rod("course", (x0, y0, z), (x1, y1, z), 0.055, THATCH, 6))
    parts += [box("table", (1.5, 0.75, 0.07), (0, 0, 0.8), DARK, 0.015)] + [box("leg", (0.08, 0.6, 0.62), (x, 0, 0.46), DARK, 0.01) for x in (-0.6, 0.6)]
    for x, m_ in ((-0.38, SPINES[0]), (0.38, SPINES[3])):
        parts += [box("leaf", (0.56, 0.075, 0.005), (x + r.uniform(-0.01, 0.01), r.uniform(-0.006, 0.006), 0.86 + i * 0.0065), PALM) for i in range(9)]
        parts += [box("cover", (0.6, 0.085, 0.014), (x, 0, z), DARK, 0.004) for z in (0.847, 0.93)] + [box("cord", (0.03, 0.092, 0.1), (x, 0, 0.89), m_)]
    hall = join("shore_hall", parts)
    shade_corners(hall, True)

    def post(name, cloth):
        p = [rod("post", (0, 0, -0.3), (0, 0, 2.3), 0.055, DARK, 8), rod("arm", (0, 0, 2.15), (0.75, 0, 2.15), 0.025, DARK, 6)]
        k = 7
        sv = [(0.08 + 0.62 * i / (k - 1), 0.035 * math.sin(i * 1.7 + z * 4) * (2.13 - z), z) for z in (2.13, 1.8, 1.45) for i in range(k)]
        g = grid_faces(3, k)
        return join(name, p + [mesh("cloth", sv + sv, g + [tuple(q + 3 * k for q in c[::-1]) for c in g], None, [cloth])])

    posts = [post("shore_post", CLOTH), post("shore_post_2", CLOTH_OCHRE)]
    sign = join("shore_sign", [rod("post", (0, 0, -0.3), (0, 0, 1.25), 0.05, DARK, 8), box("board", (0.05, 0.85, 0.42), (0.06, 0, 1.25), WOOD, 0.012)])
    lamp = join("shore_lamp", [limb([(0, 0, -0.1), (0, 0, 0.1), (0, 0, 0.62), (0, 0, 0.7)], [0.24, 0.2, 0.13, 0.2], CLAY, 14), limb([(0, 0, 0.7), (0, 0, 0.74)], [0.2, 0.22], CLAY, 14), limb([(0, 0, 0.735), (0, 0, 0.745)], [0.19, 0.19], BURNT, 14)])
    seat = boulder("seat_stone", 21, 3, True)
    seat.scale = (0.5, 0.52, 0.36)
    seat.location = (0, 0, 0.16)
    only(seat)
    bpy.ops.object.transform_apply(location=True, scale=True)
    seat.name = "shore_seat"
    basket = [limb([(0, 0, 0), (0, 0, 0.14), (0, 0, 0.27)], [0.15, 0.2, 0.19], PALM, 14), ball((0, 0, 0.27), (0.17, 0.17, 0.09), FLAX, 12)]
    basket += [rod("spindle", (0.03, -0.05, 0.28), (0.12, -0.12, 0.56), 0.008, DARK, 6), ball((0.09, -0.095, 0.46), (0.03, 0.03, 0.05), FLAX, 8), ball((0.045, -0.06, 0.33), (0.035, 0.035, 0.012), CLAY, 10)]
    spindle = join("shore_spindle", basket)
    drum = join("shore_drum", [limb([(-0.42, 0, 0.29), (0, 0, 0.29), (0.42, 0, 0.29)], [0.2, 0.27, 0.2], CLAY, 18)] + [rod("skin", (x, 0, 0.29), (x + 0.015 * s, 0, 0.29), 0.205, FLAX, 18) for x, s in ((-0.42, -1), (0.42, 1))] + [rod("cord", (-0.42, 0.2 * math.cos(a), 0.29 + 0.2 * math.sin(a)), (0, 0.275 * math.cos(a), 0.29 + 0.275 * math.sin(a)), 0.007, FLAX, 4) for a in np.linspace(0, 2 * math.pi, 10, endpoint=False)])
    stone = boulder("way_stone", 33, 3, True)
    stone.scale = (0.3, 0.42, 1.05)
    stone.location = (0, 0, 0.55)
    only(stone)
    bpy.ops.object.transform_apply(location=True, scale=True)
    stone.name = "shore_stone"
    frame = [rod("leg", (x, y, 0), (0, 0.0, 1.75), 0.022, DARK, 6) for x, y in ((-0.05, -0.5), (-0.05, 0.5), (0.6, 0))]
    frame += [box("back", (0.02, 0.86, 0.62), (-0.1, 0, 1.25), PAPER)]
    frame += [box("edge", s, a, DARK, 0.008) for s, a in (((0.05, 0.98, 0.06), (-0.11, 0, 1.59)), ((0.05, 0.98, 0.06), (-0.11, 0, 0.91)), ((0.05, 0.06, 0.74), (-0.11, -0.46, 1.25)), ((0.05, 0.06, 0.74), (-0.11, 0.46, 1.25)))]
    frame = join("shore_frame", frame)
    for ob in (sign, lamp, spindle, drum, frame):
        shade_corners(ob, True)
    return [ship, hall, *posts, sign, lamp, seat, spindle, drum, stone, frame, palm("shore_palm_LOD0", 6.4, 4, 22, 7, 8, 9), palm("shore_palm_LOD1", 6.4, 4, 15, 4, 5, 4)]


# Name some groups after OUT_DIR to remake only those. The rest of the list is kept.
groups = {
    "shelter": lambda: shelter(),
    "forest": lambda: tree("tree_a", 17, 0.42, 5.2, 3) + tree("tree_b", 23, 0.55, 6.2, 8) + tree("tree_c", 11, 0.2, 3.3, 5) + [fern("fern", 2), shrub("shrub", 4), boulder("boulder", 6, 3)],
    "dig": lambda: dig(),
    "explorer": lambda: person("explorer", SHIRT, True),
    "guide": lambda: person("guide", SHIRT2, False),
    "archive": lambda: archive(),
    "shore": lambda: shore(),
    "follower": lambda: figure("follower", CLOTH, red_hands=True, clips=("idle", "talk", "crawl")),
    "vijaya": lambda: figure("vijaya", CLOTH, sash=CLOTH_RED, bun=(0, 0.01, 1.845), red_hands=True),
    "kuvanna": lambda: figure("kuvanna", CLOTH_OCHRE, robe=True, bun=(0, 0.115, 1.7), clips=("spin", "spin-talk")),
}
wanted = ARGS[1:] or list(groups)
old = json.loads((OUT / "assets.json").read_text()) if len(ARGS) > 1 and (OUT / "assets.json").exists() else {"assets": [], "files": {}}

listing = []
for name in wanted:
    obs = groups[name]()
    only(*obs)
    # Animated clips are read from the tracks, so both people can share the names idle, walk, run and talk.
    bpy.ops.export_scene.gltf(filepath=str(OUT / f"{name}.glb"), export_format="GLB", use_selection=True, export_apply=False, export_yup=True, export_image_format="WEBP", export_image_quality=82, export_animation_mode="NLA_TRACKS", export_vertex_color="ACTIVE", export_all_vertex_colors=False)
    for ob in obs:
        if ob.type != "MESH":
            continue
        ob.data.calc_loop_triangles()
        co = np.array([v.co for v in ob.data.vertices])
        assert np.isfinite(co).all(), ob.name
        listing.append({"id": ob.name, "file": f"{name}.glb", "triangles": len(ob.data.loop_triangles), "sizeMetres": [round(float(s), 2) for s in np.ptp(co, axis=0)], "status": "placeholder", "rights": "Original work, made by script for this project", "reviewer": None})
listing = [a for a in old["assets"] if a["file"][:-4] not in wanted] + listing
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "assets.blend"), compress=True)
(OUT / "assets.json").write_text(json.dumps({"blender": bpy.app.version_string, "files": {**old["files"], **{f"{n}.glb": hashlib.sha256((OUT / f"{n}.glb").read_bytes()).hexdigest() for n in groups if (OUT / f"{n}.glb").exists()}}, "assets": listing}, indent=2) + "\n")
for a in listing:
    print(a["id"], a["triangles"], a["sizeMetres"])
