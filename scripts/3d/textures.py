"""Tileable material textures -> public/textures. Run: python scripts/3d/textures.py"""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "../../public/textures")
rng = np.random.default_rng(7)


def noise(n, fx, fy, power=1.0):
    """Tileable noise: white noise shaped by a band-pass in frequency space."""
    kx, ky = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n)
    r = np.sqrt((kx / fx) ** 2 + (ky / fy) ** 2)
    f = np.exp(-((r - 1) ** 2) * 1.2) * power + 0.6 * np.exp(-(r**2) * 6)
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * f).real
    return (a - a.mean()) / a.std()


def blur(a, s):
    k = np.fft.fftfreq(a.shape[0])
    g = np.exp(-2 * (np.pi * s) ** 2 * (k[:, None] ** 2 + k[None] ** 2))
    return np.fft.ifft2(np.fft.fft2(a) * g).real


def save(name, a, q=86):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).convert("RGB").save(f"{OUT}/{name}.jpg", quality=q)


def normal(name, h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)])
    save(name + "_n", n / np.linalg.norm(n, axis=2, keepdims=True) * 0.5 + 0.5, 90)


def threads(n, count, twill=1):
    y, x = np.mgrid[0:n, 0:n] / n * count
    ix, iy = np.floor(x).astype(int) % count, np.floor(y).astype(int) % count
    w1 = rng.normal(1, 0.10, count)[ix] * rng.normal(1, 0.05, (count, count))[iy, ix]
    w2 = rng.normal(1, 0.10, count)[iy] * rng.normal(1, 0.05, (count, count))[iy, ix]
    rx, ry = np.abs(np.sin(np.pi * x)), np.abs(np.sin(np.pi * y))
    over = ((ix + iy) % 2 == 0) if twill == 1 else ((ix + iy) % (twill + 1) != 0)
    h = np.where(over, rx**0.6 * w1 * (0.55 + 0.45 * ry), ry**0.6 * w2 * (0.55 + 0.45 * rx) * (1 if twill == 1 else 0.55))
    slub = np.where(over, noise(n, count * 0.8, 3), noise(n, 3, count * 0.8)) * 0.09  # hand-spun thick and thin places
    return h * (1 + slub) + noise(n, n / 6, n / 6) * 0.06


def fabric(name, h, strength, contrast, mottling=0.03):
    normal(name, h, strength)
    d = (h - h.min()) / (np.ptp(h))
    save(name, 0.94 - contrast * (1 - d) + noise(h.shape[0], 5, 5) * mottling)


n = 512
fabric("canvas", blur(threads(n, 32), 0.8), 2.6, 0.26, 0.012)
fabric("twill", blur(threads(n, 48, 2), 0.7), 1.8, 0.24, 0.02)
fabric("webbing", blur(threads(n, 24), 1.0), 2.4, 0.28, 0.008)

y, x = np.mgrid[0:n, 0:n] / n
c, rows = 40, 52
u = (x * c) % 1 - 0.5
v = y * rows + np.abs(u) * 1.5
knit = np.cos(np.pi * u) ** 0.5 * (0.6 + 0.4 * np.abs(np.sin(np.pi * v))) * (1 - 0.5 * np.exp(-(u / 0.07) ** 2))
fabric("jersey", blur(knit, 0.7) + noise(n, 90, 90) * 0.03, 1.5, 0.16, 0.01)

pile = blur(noise(n, 110, 60), 0.7)
fabric("plush", pile * 0.2 + noise(n, 7, 5) * 0.07, 2.2, 0.34, 0.03)
normal("powder", blur(noise(n, 85, 85), 0.8), 0.10)
normal("paper", blur(threads(n, 64), 0.6) * 0.5 + noise(n, 40, 40) * 0.05, 1.0)
normal("brushed", noise(n, 1.5, 190), 0.10)

n = 1024


def wood(name, early, late, count, wave, pore, fleck):
    """Rift-sawn board, grain along x: rings of uneven width, soft on one side and sharp on the other, with fibres and open pores."""
    y = np.mgrid[0:n, 0:n][0] / n
    edges = np.cumsum(rng.gamma(5, 1, count))
    edges = np.concatenate([[0], edges / edges[-1]])
    p = (y + noise(n, 1.1, 1.3) * wave + noise(n, 3, 2.5) * wave * 0.22 + noise(n, 7, 30) * 0.0009) % 1
    ring = np.clip(np.searchsorted(edges, p, side="right") - 1, 0, count - 1)
    f = (p - edges[ring]) / (edges[ring + 1] - edges[ring])
    depth = rng.uniform(0.35, 1, count)[ring]
    line = np.clip(f**3.2 - np.clip((f - 0.94) / 0.06, 0, 1), 0, 1) * depth
    fibre = noise(n, 3, 190) * 0.055 + noise(n, 9, 330) * 0.045 + noise(n, 1.5, 60) * 0.05
    t = np.clip(0.24 + 0.52 * line + fibre + noise(n, 1.5, 4) * 0.07, 0, 1)
    pores = np.clip(noise(n, 26, 300) - 1.75, 0, 1) * (0.35 + 0.65 * (1 - f)) * pore
    ray = np.clip(noise(n, 30, 120) - 2.0, 0, 1) * fleck
    save(name, blur3(mix(early, late, t) * (1 - 0.6 * pores[..., None]) * (1 + ray[..., None] * 0.12)), 88)
    normal(name, -pores * 0.9 - line * 0.12 + fibre * 0.9, 0.55)


def blur3(a):
    return np.dstack([blur(a[..., i], 0.45) for i in range(3)])


def mix(a, b, t):
    return (np.array(a)[None, None] * (1 - t[..., None]) + np.array(b)[None, None] * t[..., None]) / 255


wood("walnut", (134, 95, 66), (70, 45, 30), 33, 0.012, 1.0, 0.0)
wood("maple", (226, 197, 156), (188, 148, 103), 27, 0.009, 0.35, 0.3)

# Recycled film: overlapping torn shards pressed in milky plastic.
yy, xx = np.mgrid[0:n, 0:n].astype(float)
base = np.dstack([np.full((n, n), v) for v in (0.86, 0.86, 0.83)]) + noise(n, 9, 9)[..., None] * 0.025
height = noise(n, 22, 22) * 0.4
jag = noise(n, 18, 18) * 7 + noise(n, 60, 60) * 2.5
cols = [(31, 142, 196), (232, 104, 48), (243, 178, 58), (46, 150, 84), (205, 62, 120), (34, 84, 150), (112, 74, 150), (240, 240, 236)]
for i in range(120):
    cx, cy, r, a = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(26, 74), rng.uniform(0, np.pi)
    dx, dy = (xx - cx + n / 2) % n - n / 2, (yy - cy + n / 2) % n - n / 2
    k = rng.integers(4, 7)
    ang = np.arctan2(dy, dx) + a
    d = np.hypot(dx, dy) * np.cos((ang % (2 * np.pi / k)) - np.pi / k) + jag
    m = np.clip((r - d) / 3, 0, 1)[..., None] * rng.uniform(0.55, 0.92)
    base = base * (1 - m) + np.array(cols[rng.integers(len(cols))]) / 255 * m * (1 + height[..., None] * 0.10)
    height += m[..., 0] * 0.5 * rng.choice([-1, 1])
save("recycled", base)
normal("recycled", blur(height, 2.5), 0.8)

n = 512
y, x = np.mgrid[0:n, 0:n] / n * 10
cell = np.maximum(np.abs((x % 1) - 0.5), np.abs((y % 1) - 0.5)) * 2  # waffle weave: raised ribs, sunken squares
fabric("waffle", blur(cell**2.2 * 2.2 + threads(n, 60) * 0.12, 1.5), 3.4, 0.3, 0.012)

# Bamboo: straight glued strips of uneven tone, dense dark fibre bundles and the odd node.
n = 1024
y, x = np.mgrid[0:n, 0:n] / n
strip = (x * 10).astype(int)
tone = rng.normal(0, 0.055, 10)[strip]
bundle = np.clip(noise(n, 170, 1.2) - 0.5, 0, 2) * (0.6 + 0.4 * noise(n, 5, 1.5))
fibre = noise(n, 260, 2) * 0.04 + noise(n, 60, 1.3) * 0.03
at = (((y - rng.uniform(0, 1, 10)[strip] + 0.5) % 1) - 0.5) + noise(n, 30, 3) * 0.0012
node = np.exp(-((at / 0.0035) ** 2)) + 0.35 * np.exp(-(((at - 0.012) / 0.011) ** 2))
seam = np.exp(-(((((x * 10 + 0.5) % 1) - 0.5) / 0.012) ** 2))
t = np.clip(0.66 + tone + fibre - 0.11 * bundle - 0.22 * node - 0.24 * seam, 0, 1)
save("bamboo", blur3(mix((156, 112, 66), (232, 203, 156), t)), 88)
normal("bamboo", fibre * 0.7 - bundle * 0.08 - seam * 0.5 + node * 0.25, 0.6)

# Handling marks on smooth surfaces: haze, wipe marks, hairline scratches and dust. Only varies the gloss (green channel).
yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
haze = noise(n, 3, 3) * 0.045 + noise(n, 9, 7) * 0.03 + noise(n, 70, 6) * 0.018
hair = np.zeros((n, n), np.float32)
for _ in range(46):
    a, cx, cy, half = rng.uniform(0, np.pi), rng.uniform(0, n), rng.uniform(0, n), rng.uniform(30, 150)
    dx, dy = (xx - cx + n / 2) % n - n / 2, (yy - cy + n / 2) % n - n / 2
    along, off = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
    hair = np.maximum(hair, np.exp(-((off - along**2 * rng.normal(0, 4e-4)) ** 2) / 0.5) * np.clip(1 - np.abs(along) / half, 0, 1) * rng.uniform(0.3, 1))
dust = np.clip(blur(rng.uniform(size=(n, n)) > 0.9997, 0.8) * 5, 0, 1)
save("smudge", np.clip(0.82 + haze + hair * 0.12 + dust * 0.15, 0, 1), 82)
# Moulded, glazed and wrapped surfaces are never perfectly flat: this only bends their reflections.
normal("wavy", noise(n, 5, 5) * 0.5 + noise(n, 16, 16) * 0.12, 0.35)
n = 512


def cells(count):
    """Tileable Voronoi: nearest cell, distance to it and to the second nearest."""
    px, py = rng.uniform(0, n, count), rng.uniform(0, n, count)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    d1, d2, near = np.full((n, n), 1e9, np.float32), np.full((n, n), 1e9, np.float32), np.zeros((n, n), int)
    for i, (a, b) in enumerate(zip(px, py)):
        d = np.hypot((xx - a + n / 2) % n - n / 2, (yy - b + n / 2) % n - n / 2)
        d2 = np.minimum(d2, np.maximum(d, d1))
        near[d < d1] = i
        d1 = np.minimum(d1, d)
    return near, d1, d2


# Leather: rounded cells between fine creases.
_, d1, d2 = cells(1500)
fabric("leather", blur(np.clip((d2 - d1) / 5, 0, 1) ** 0.6, 0.9) + noise(n, 6, 6) * 0.05, 0.9, 0.12, 0.03)

# Cork: pressed granules, a few of them dark.
near, d1, d2 = cells(1100)
tone = rng.normal(0.62, 0.16, 1100) - 0.55 * (rng.uniform(size=1100) < 0.07)
edge = np.clip((d2 - d1) / 3, 0, 1)
t = np.clip(tone[near] - 0.16 * (1 - edge) + noise(n, 60, 60) * 0.06, 0, 1)
save("cork", mix((120, 78, 44), (222, 178, 128), blur(t, 0.7)))
normal("cork", blur(edge * 0.6 + tone[near] * 0.5, 1.0), 0.9)

# Kraft: neutral, so the product colour tints it. Short fibres in all directions.
fibre = sum(np.clip(np.abs(noise(n, a, b)) - 2.1, 0, 1) * k for a, b, k in ((90, 14, -0.10), (14, 90, -0.08), (60, 60, 0.06)))
save("kraft", 0.92 + noise(n, 5, 5) * 0.014 + noise(n, 120, 40) * 0.02 + noise(n, 28, 90) * 0.014 + blur(fibre, 0.6) * 1.5)

# Glazed bamboo-fibre composite: pale with fine flecks.
fleck = np.clip(blur(rng.uniform(size=(n, n)) > 0.9985, 1.1) * 9, 0, 1) * np.clip(0.6 + noise(n, 30, 30) * 0.4, 0, 1)
save("speckle", 0.97 - 0.36 * fleck)

# Pique knit: offset rows of small dimples.
y, x = np.mgrid[0:n, 0:n] / n * 32
x = x + (np.floor(y) % 2) * 0.5
fabric("pique", blur(1 - np.exp(-((((x % 1) - 0.5) / 0.3) ** 2 + (((y % 1) - 0.5) / 0.3) ** 2)) + threads(n, 128) * 0.08, 0.9), 1.9, 0.2, 0.01)

# Handmade soap: cream swirls with coffee grounds.
swirl = 0.5 + 0.5 * np.sin(noise(n, 2, 3) * 1.6 + noise(n, 7, 7) * 0.4)
grounds = np.clip(blur(np.clip(noise(n, 34, 34) - 2.35, 0, 1), 1.0) * 5, 0, 1)
save("soap", mix((226, 208, 172), (247, 238, 217), swirl) * (1 - 0.62 * grounds[..., None]))
normal("soap", blur(noise(n, 12, 5), 1.5) * 0.10 - grounds * 0.3, 0.8)

# Bark: vertical plates split by deep cracks.
ridge = np.abs(noise(n, 14, 3.5)) ** 0.7 + noise(n, 40, 16) * 0.12
save("bark", mix((58, 40, 28), (150, 114, 82), np.clip(ridge * 0.62 + 0.05, 0, 1)))
normal("bark", blur(ridge, 1.2), 1.6)

# End grain of a branch; one tile covers the whole disc.
n = 1024
y, x = np.mgrid[0:n, 0:n] / n * 2 - 1
x0, y0 = x + 0.07, y - 0.05
a, r = np.arctan2(y0, x0), np.hypot(x0, y0) * (1 + 0.03 * np.sin(2 * np.arctan2(y0, x0) + 1) + 0.018 * noise(n, 3, 3))
years = (r + 0.012 * np.sin(r * 23)) * 17
line = (years % 1) ** 3
rays = np.sin(a * 190 + noise(n, 5, 5) * 0.8) * 0.5 + 0.5
heart = np.exp(-((r / 0.34) ** 2))
t = np.clip(0.84 - 0.27 * line - 0.05 * rays - 0.24 * heart - 0.3 * np.clip((r - 0.88) / 0.1, 0, 1) + noise(n, 90, 90) * 0.025, 0, 1)
crack = np.exp(-((a - 1.05 - 0.05 * np.sin(r * 14)) * r / 0.006) ** 2) * np.clip((r - 0.45) * 2.4, 0, 1)
save("endgrain", mix((150, 100, 58), (240, 212, 166), t) * (1 - 0.55 * crack[..., None]))
normal("endgrain", -0.35 * line - 0.2 * rays * 0.3 - crack, 0.7)

# Oiled teak: warm mid-brown.
n = 1024
wood("teak", (176, 124, 82), (104, 66, 42), 24, 0.022, 0.9, 0.1)

# MDF: pressed short fibres, no grain direction, a few dark specks.
n = 512
fibre = sum(np.clip(np.abs(noise(n, a, b)) - 1.9, 0, 1) * k for a, b, k in ((110, 22, -0.5), (22, 110, -0.45), (70, 70, -0.4), (50, 90, 0.35)))
speck = np.clip(blur(rng.uniform(size=(n, n)) > 0.9994, 0.9) * 7, 0, 1)
t = np.clip(0.74 + noise(n, 40, 40) * 0.02 + noise(n, 150, 150) * 0.06 + blur(fibre, 0.6) * 1.5, 0, 1)
save("mdf", mix((142, 100, 62), (217, 176, 126), t) * (1 - 0.45 * speck[..., None]))
normal("mdf", blur(fibre, 0.7) * 0.6 + noise(n, 120, 120) * 0.05, 0.5)
print(sum(os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT)) // 1024, "KB")
