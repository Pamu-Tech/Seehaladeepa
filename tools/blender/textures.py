"""Seamless textures made from periodic noise. No photographs, so no rights to clear."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

rng = np.random.default_rng(7)


def noise(size, cells, seed, stretch=(1, 1)):
    """Gradient noise that repeats at the edges."""
    r = np.random.default_rng(seed)
    cy, cx = cells * stretch[0], cells * stretch[1]
    a = r.uniform(0, 2 * np.pi, (cy, cx))
    y, x = np.meshgrid(np.arange(size) * cy / size, np.arange(size) * cx / size, indexing="ij")
    yi, xi = y.astype(int), x.astype(int)
    yf, xf = y - yi, x - xi

    def corner(dy, dx):
        g = a[(yi + dy) % cy, (xi + dx) % cx]
        return np.cos(g) * (xf - dx) + np.sin(g) * (yf - dy)

    s = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    top = corner(0, 0) * (1 - s(xf)) + corner(0, 1) * s(xf)
    low = corner(1, 0) * (1 - s(xf)) + corner(1, 1) * s(xf)
    return top * (1 - s(yf)) + low * s(yf)


def fbm(size, cells, seed, octaves=5, stretch=(1, 1)):
    out = sum(noise(size, cells * 2**o, seed + o, stretch) / 2**o for o in range(octaves))
    return (out - out.min()) / (out.max() - out.min())


def normal_map(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))


def ramp(t, stops):
    xs = [s[0] for s in stops]
    return np.dstack([np.interp(t, xs, [s[1][i] for s in stops]) for i in range(3)])


def save(rgb, path):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(path)


def build(out):
    # Gneiss: pale and dark bands, stained by water.
    n = 1024
    band = fbm(n, 3, 10, 5, (4, 1))
    grain = fbm(n, 24, 30, 4)
    stain = fbm(n, 2, 50, 5, (1, 3))
    h = band * 0.55 + grain * 0.3 + fbm(n, 6, 70) * 0.5
    c = ramp(band * 0.7 + grain * 0.3, [(0.2, (62, 58, 52)), (0.5, (118, 111, 98)), (0.8, (166, 156, 136))])
    c = c * (1 - 0.45 * np.clip((stain - 0.5) * 3, 0, 1))[..., None]
    moss = np.clip((fbm(n, 4, 90) - 0.6) * 5, 0, 1)[..., None]
    save(c * (1 - moss * 0.5) + np.array([58, 74, 40]) * moss * 0.5, out / "rock_color.png")
    normal_map(h, 14).save(out / "rock_normal.png")

    # Forest floor: soil under fallen leaves.
    soil = fbm(n, 8, 110)
    im = Image.fromarray(np.clip(ramp(soil, [(0.2, (46, 34, 22)), (0.8, (92, 68, 44))]), 0, 255).astype(np.uint8))
    hi = Image.new("L", (n, n), 0)
    tones = [(110, 74, 40), (134, 96, 52), (88, 62, 34), (72, 74, 36), (150, 116, 70)]
    for _ in range(2600):
        x, y, a, s = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(0, np.pi), rng.uniform(9, 24)
        leaf = [(s * np.cos(t), s * 0.38 * np.sin(t) * (1 + 0.3 * np.cos(t))) for t in np.linspace(0, 2 * np.pi, 10)]
        col = tuple(int(v * rng.uniform(0.7, 1.1)) for v in tones[rng.integers(5)])
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                p = [(x + ox + u * np.cos(a) - v * np.sin(a), y + oy + u * np.sin(a) + v * np.cos(a)) for u, v in leaf]
                if max(q[0] for q in p) > 0 and min(q[0] for q in p) < n and max(q[1] for q in p) > 0 and min(q[1] for q in p) < n:
                    ImageDraw.Draw(im).polygon(p, fill=col)
                    ImageDraw.Draw(hi).polygon(p, fill=int(rng.uniform(120, 255)))
    im.save(out / "ground_color.png")
    normal_map(np.asarray(hi.filter(ImageFilter.GaussianBlur(1.2))) / 255 * 0.4 + soil * 0.6, 7).save(out / "ground_normal.png")

    n = 512
    ridges = np.abs(fbm(n, 5, 130, 5, (1, 4)) - 0.5) * 2
    save(ramp(ridges, [(0, (48, 38, 30)), (0.4, (98, 82, 66)), (1, (142, 128, 108))]), out / "bark_color.png")
    normal_map(ridges, 9).save(out / "bark_normal.png")

    # Leaf sprays: left half broad leaves, right half a fern frond.
    big = 2048
    im = Image.new("RGBA", (big, big // 2), (52, 82, 36, 0))
    d = ImageDraw.Draw(im)

    def leaf(x, y, a, length, width, col):
        t = np.linspace(0, 1, 14)
        w = width * np.sin(np.pi * t**0.75) * (1 - 0.15 * t)
        side = [(length * u, v) for u, v in zip(t, w)] + [(length * u, -v) for u, v in zip(t[::-1], w[::-1])]
        rot = [(x + u * np.cos(a) - v * np.sin(a), y + u * np.sin(a) + v * np.cos(a)) for u, v in side]
        d.polygon(rot, fill=(*col, 255))
        d.line([(x, y), (x + length * np.cos(a), y + length * np.sin(a))], fill=(*(min(255, int(k * 1.35)) for k in col), 255), width=4)

    half = big // 2
    for ring, (dist, count) in enumerate([(330, 22), (220, 18), (110, 14), (0, 9)]):
        for k in range(count):
            a = 2 * np.pi * k / count + rng.uniform(-0.2, 0.2)
            g = rng.uniform(0.72, 1.08) * (0.8 + 0.09 * ring)
            leaf(half / 2 + dist * np.cos(a), half / 2 + dist * np.sin(a), a + rng.uniform(-0.6, 0.6), rng.uniform(140, 185), rng.uniform(30, 42), (int(66 * g), int(104 * g), int(42 * g)))
    d.line([(half * 1.5, half - 10), (half * 1.5, 30)], fill=(84, 96, 44, 255), width=10)
    for k in range(34):
        y = half - 60 - k * 27
        length = 440 * np.sin(np.pi * min(1, (k + 5) / 40)) ** 0.8 + 20
        g = rng.uniform(0.85, 1.1)
        for s in (0, np.pi):
            leaf(half * 1.5, y, s - (0.35 if s == 0 else -0.35), length, 17, (int(62 * g), int(112 * g), int(44 * g)))
    im.resize((1024, 512), Image.LANCZOS).save(out / "leaves.png")

    # Floor boards: four boards across the tile, with a dark gap between them.
    n = 512
    streak = fbm(n, 2, 210, 6, (1, 14))
    board = (np.arange(n) * 4 // n)[None, :].repeat(n, 0)
    tone = np.array([0.9, 1.06, 0.97, 1.12])[board]
    edge = np.abs((np.arange(n) * 4 / n) % 1 - 0.5)[None, :].repeat(n, 0)
    gap = np.clip((0.5 - edge) * 60, 0, 1)
    c = ramp(streak, [(0.2, (74, 46, 28)), (0.55, (116, 76, 46)), (0.85, (146, 100, 62))])
    save(c * (tone * (0.35 + 0.65 * gap))[..., None], out / "wood_color.png")
    normal_map(streak * 0.25 + gap * 0.5, 4).save(out / "wood_normal.png")
