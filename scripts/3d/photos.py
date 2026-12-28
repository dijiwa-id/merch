"""Sample photographs shown in frames -> public/textures/photos.jpg: a sunrise over hills (top, 74 x 71 mm) and blossoms (bottom, 74 x 53).
Made here, nobody's portrait. Run: python scripts/3d/photos.py"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def mix(a, b, t):
    return (np.array(a)[None, None] * (1 - t[..., None]) + np.array(b)[None, None] * t[..., None]) / 255


W, H1, H2 = 740, 710, 530
pick = np.random.default_rng(27)
v, u = np.mgrid[0:H1, 0:W]
v, u = v / H1, u / W
sun = np.hypot(u - 0.62, (v - 0.47) * 0.96)
sky = mix((118, 146, 172), (250, 214, 172), np.clip(v * 1.9, 0, 1) ** 1.2) + (np.exp(-((sun / 0.2) ** 2)) * 0.32 + np.exp(-((sun / 0.045) ** 4)) * 0.5)[..., None] * np.array([1, 0.9, 0.68])
wave = lambda f, a: sum(a / k**1.15 * np.sin(2 * np.pi * (u[0] * f * k + pick.uniform())) for k in range(1, 9))
for k, (top, tone) in enumerate(((0.5, (188, 172, 168)), (0.57, (150, 146, 148)), (0.66, (108, 118, 116)), (0.76, (70, 88, 78)), (0.88, (38, 54, 46)))):
    edge = top + wave(1.1 + k * 0.7, 0.045 - k * 0.004) + (pick.normal(0, 0.0035, W) if k > 2 else 0)
    haze = np.clip((v - edge) * 3.2, 0, 1)
    layer = mix(tone, tuple(min(255, c + 44) for c in tone), haze if k < 4 else haze * 0.2) + np.exp(-((u - 0.62) / 0.3) ** 2)[..., None] * 0.05 * np.array([1, 0.8, 0.5])
    a = np.clip((v - edge) * H1 / 1.4, 0, 1)[..., None]
    sky = sky * (1 - a) + layer * a

z = 2
bloom = Image.fromarray((np.clip(mix((84, 104, 78), (172, 182, 146), 0.5 + 0.28 * np.sin(np.mgrid[0:H2, 0:W][1] / 95) * np.cos(np.mgrid[0:H2, 0:W][0] / 120 + 1)), 0, 1) * 255).astype(np.uint8)).resize((W * z, H2 * z))
for size, soft, count in ((95, 26, 16), (120, 9, 7), (150, 1.6, 5)):
    layer = Image.new("RGBA", bloom.size)
    d = ImageDraw.Draw(layer)
    for i in range(count):
        cx, cy = pick.uniform(0, W * z), pick.uniform(0.1, 1) * H2 * z
        if size == 150:
            cx, cy = ((300, 380), (690, 640), (1090, 330), (1330, 800), (180, 860))[i]
        tint = np.array(((246, 226, 220), (238, 200, 190), (250, 240, 228))[i % 3])
        for ring_, petals in ((1.0, 9), (0.72, 8), (0.46, 6), (0.24, 5)):
            for p in range(petals):
                a = 2 * np.pi * (p + pick.uniform(-0.12, 0.12)) / petals + ring_ * 2
                r = size * ring_ * pick.uniform(0.9, 1.08)
                shade = tuple(int(c) for c in tint * (0.8 + 0.2 * ring_) * pick.uniform(0.94, 1.02))
                q = [(cx + r * (0.62 + 0.52 * np.cos(t)) * np.cos(a) - r * 0.44 * np.sin(t) * np.sin(a), cy + r * (0.62 + 0.52 * np.cos(t)) * np.sin(a) + r * 0.44 * np.sin(t) * np.cos(a)) for t in np.linspace(0, 2 * np.pi, 24)]
                d.polygon(q, fill=(*np.minimum(shade, 255), 255), outline=(*(int(c * 0.86) for c in shade), 255))
        d.ellipse([cx - size * 0.13, cy - size * 0.13, cx + size * 0.13, cy + size * 0.13], fill=(214, 170, 104, 255))
    bloom.paste(layer.filter(ImageFilter.GaussianBlur(soft)), (0, 0), layer.filter(ImageFilter.GaussianBlur(soft)))
photo = np.vstack([np.clip(sky, 0, 1), np.asarray(bloom.convert("RGB").resize((W, H2), Image.LANCZOS)) / 255])
photo = np.clip(photo + pick.normal(0, 0.008, photo.shape), 0, 1)
Image.fromarray((photo * 255).astype(np.uint8)).save(os.path.join(os.path.dirname(__file__), "../../public/textures/photos.jpg"), quality=88)
