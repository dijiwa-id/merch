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
    return h + noise(n, n / 6, n / 6) * 0.05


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
for name, dark, light, contrast in (("walnut", (92, 60, 39), (156, 110, 74), 0.7), ("maple", (196, 158, 112), (233, 205, 163), 0.6)):
    y = np.mgrid[0:n, 0:n][0] / n
    warp = noise(n, 1.4, 2.5) * 0.05 + noise(n, 3, 9) * 0.008
    ring = 0.5 + 0.5 * np.sin(2 * np.pi * (y * 9 + warp * 9))
    grain = noise(n, 5, 150) * 0.10 + noise(n, 2.5, 40) * 0.10
    t = np.clip(0.25 + 0.5 * ring**1.6 + grain, 0, 1)
    pores = np.clip(noise(n, 14, 240) - 1.7, 0, 1) * contrast
    col = np.array(dark)[None, None] * (1 - t[..., None]) + np.array(light)[None, None] * t[..., None]
    save(name, col / 255 * (1 - 0.55 * pores[..., None]) * (1 + noise(n, 2, 2)[..., None] * 0.03))
    normal(name, -pores * 0.8 + grain * 0.5, 0.8)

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

# Bamboo: straight glued strips, fine fibres and the odd node.
n = 1024
y, x = np.mgrid[0:n, 0:n] / n
strip = (x * 10).astype(int)
tone = rng.normal(0, 0.045, 10)[strip]
fibre = noise(n, 200, 2) * 0.05 + noise(n, 60, 1.5) * 0.035
node = np.exp(-((((y - rng.uniform(0, 1, 10)[strip] + 0.5) % 1) - 0.5) / 0.004) ** 2)
gap = np.exp(-((((x * 10) % 1 - 0.5) * 2) ** 2 - 1) ** 2 / 0.0025)
t = np.clip(0.62 + tone + fibre - 0.3 * node - 0.28 * gap, 0, 1)
save("bamboo", (np.array((168, 122, 72))[None, None] * (1 - t[..., None]) + np.array((236, 206, 156))[None, None] * t[..., None]) / 255)
normal("bamboo", fibre * 0.6 - gap * 0.5 + node * 0.3, 0.8)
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


def mix(a, b, t):
    return (np.array(a)[None, None] * (1 - t[..., None]) + np.array(b)[None, None] * t[..., None]) / 255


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
save("kraft", 0.93 + noise(n, 5, 5) * 0.012 + noise(n, 120, 40) * 0.012 + blur(fibre, 0.6))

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
print(sum(os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT)) // 1024, "KB")
