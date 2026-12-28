"""Open gift boxes for the hero packages -> public/models/pack_<name>.glb. Run: python scripts/3d/packs.py [wedding corporate umkm]
The products inside are the catalogue models, placed by src/lib/packages.ts; a box therefore has no print area."""
import sys, os

sys.path.insert(0, os.path.dirname(__file__))
from models import *
from mathutils import Matrix

W, D, H, LID, TILT = 28, 19.5, 7.2, 25, 13
LOGO = os.path.join(os.path.dirname(__file__), "../../public/logo.svg")


def logo(mat, width, loc, rot):
    """Mark above the word, as thin foil. Returns nothing: placed straight away."""
    before = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=LOGO)
    curves = [o for o in bpy.data.objects if o not in before and o.type == "CURVE"]
    parts = []
    for o in curves:
        o.data.resolution_u = 5
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        me.transform(o.matrix_world)
        parts.append(me)
        bpy.data.objects.remove(o)
    parts.sort(key=lambda m: min(v.co.x for v in m.vertices))  # mark first
    for me, w, z in zip(parts, (width * 0.4, width), (width * 0.25, -width * 0.1)):
        xs, ys = [v.co.x for v in me.vertices], [v.co.y for v in me.vertices]
        k = w / (max(xs) - min(xs))
        me.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(max(xs) + min(xs)) / 2, -(max(ys) + min(ys)) / 2, 0)))
        ob = bpy.data.objects.new("logo", me)
        bpy.context.collection.objects.link(ob)
        me.materials.clear()
        me.materials.append(material(mat))
        modify(ob, "SOLIDIFY", thickness=0.03, offset=0)
        move(ob, (0, 0, z), (90, 0, 0))
        move(ob, loc, rot)
        box_uv(ob)
        ob["flat"] = True


def box(shell, inner, foil, trim):
    t = 0.34
    wall = lambda w, h: plate(rect(w, h, 0.08, 3), t, shell, 0.07)
    lining = lambda w, h: plate(rect(w, h, 0.04, 2), 0.05, inner, 0.01)
    move(plate(rect(W + 0.7, D + 0.7, 0.12, 3), t, shell, 0.08), (0, 0, t / 2), (90, 0, 0))
    for s in (-1, 1):
        move(wall(W, H), (0, s * (D / 2 - t / 2), t + H / 2))
        move(lining(W - 2 * t, H - 0.1), (0, s * (D / 2 - t - 0.03), t + H / 2 - 0.08))
        move(wall(D - 2 * t, H), (s * (W / 2 - t / 2), 0, t + H / 2), (0, 0, 90))
        move(lining(D - 2 * t, H - 0.1), (s * (W / 2 - t - 0.03), 0, t + H / 2 - 0.08), (0, 0, 90))
    # Book-style lid: spine, then the cover thrown back, with the foil logo on its lining.
    back, top = D / 2 + 0.2, H + t + 0.15
    move(plate(rect(W + 0.7, top, 0.1, 3), t, shell, 0.08), (0, back + t / 2, top / 2))
    tube([(-W / 2 - 0.3, back - 0.02, top + 0.02), (W / 2 + 0.3, back - 0.02, top + 0.02)], 0.09, shell, n=8)

    def cover():
        move(plate(rect(W + 0.7, LID, 0.14, 4), t, shell, 0.08), (0, t / 2, LID / 2 + 0.1))
        move(plate(rect(W - 0.5, LID - 1.1, 0.06, 2), 0.06, inner, 0.02), (0, -0.03, LID / 2 + 0.1))
        logo(foil, 11, (0, -0.09, LID - 6.5), (0, 0, 0))

    added(cover, (0, back, top), (-TILT, 0, 0))
    if trim == "book":  # magnet flap and satin pull tab hanging over the top edge
        lean = V((0, sin(math.radians(TILT)), cos(math.radians(TILT))))
        tip = V((0, back, top)) + lean * (LID + 0.1)
        path = spline([tip - lean * 1.6 + V((0, -0.1, 0)), tip + V((0, -0.1, 0.1)), tip + V((0, 0.35, 0.5)), tip + V((0, 0.75, 0.05)), tip - lean * 1.6 + V((0, 0.6, 0))], 8)
        ribbon(path, 1.7, 0.05, "satin", lambda i, t: (1, 0, 0))


def filler(n=460):
    """Crinkled paper: narrow zigzag strips piled over a soft mound."""
    iw, id_ = W / 2 - 0.9, D / 2 - 0.9
    grid, faces, nx, ny = [], [], 30, 22
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = (2 * i / nx - 1) * iw, (2 * j / ny - 1) * id_
            grid.append((x, y, 2.9 + 0.5 * noise.noise(V((x * 0.3, y * 0.3, 1)))))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    mesh("mound", grid, faces, "crinkle")
    verts, quads, uv = [], [], []
    for _ in range(n):
        x, y, a = random.uniform(-iw, iw), random.uniform(-id_, id_), random.uniform(0, 2 * pi)
        z, w, bend, wave = 3.0 + random.random() ** 1.6 * 1.7, random.uniform(0.07, 0.13), random.uniform(-0.2, 0.2), random.uniform(0.06, 0.16)
        roll, k0 = random.uniform(-0.9, 0.9), len(verts)
        for k in range(14):
            a += bend
            x, y = x + 0.42 * cos(a), y + 0.42 * sin(a)
            if abs(x) > iw or abs(y) > id_:
                a += pi / 2
                x, y = max(-iw, min(iw, x)), max(-id_, min(id_, y))
            zz = z + (wave if k % 2 else -wave) - 0.012 * (k - 8) ** 2
            side = V((-sin(a) * cos(roll), cos(a) * cos(roll), sin(roll))) * w
            for s in (-1, 1):
                verts.append(V((x, y, max(2.7, zz))) + side * s)
                uv.append((s * w / 10, k * 0.05))
            if k:
                b = k0 + 2 * k
                quads.append((b - 2, b - 1, b + 1, b))
    mesh("strips", verts, quads, "crinkle", uv, 180)


def satin_bow(x, z):
    y, m = -D / 2, "satin_blush"
    out = rounded([(-W / 2 - 0.06, -D / 2 - 0.06, 0.15), (W / 2 + 0.06, -D / 2 - 0.06, 0.15), (W / 2 + 0.06, D / 2 + 0.02, 0.15), (-W / 2 - 0.06, D / 2 + 0.02, 0.15)], 5)
    ribbon(resample([(a, b, z) for a, b in out], 0.5, True), 2.3, 0.05, m, lambda i, t: (0, 0, 1), True)
    sec = [tuple(p) for p in rect(2.7, 0.06, 0.025, 3)]
    pinch = lambda f: 0.34 + 0.66 * min(1, sin(pi * f) * 1.35)
    for s in (-1, 1):
        # Loop: out over the front, round the tip, back along the box.
        path = spline([(x + s * 0.2, y - 0.55, z), (x + s * 1.6, y - 1.75, z + 0.55), (x + s * 3.7, y - 2.3, z + 1.15), (x + s * 5.3, y - 1.75, z + 1.35), (x + s * 5.75, y - 1.0, z + 1.25), (x + s * 4.9, y - 0.45, z + 0.95), (x + s * 2.4, y - 0.35, z + 0.4), (x + s * 0.2, y - 0.4, z)], 9)
        sweep(path, sec, m, side=lambda i, t, s=s: (-s * 0.28, 0.12, 1), scale=pinch, angle=60)
        tail = spline([(x, y - 0.5, z - 0.1), (x + s * 1.3, y - 1.0, z - 1.5), (x + s * 2.3, y - 1.1, 0.75), (x + s * 3.7, y - 2.4, 0.12), (x + s * (5.6 if s > 0 else 5.0), y - 4.2, 0.1), (x + s * (7.4 if s > 0 else 6.2), y - 5.0, 0.35)], 9)
        sweep(tail, [tuple(p) for p in rect(2.1, 0.05, 0.02, 3)], m, side=lambda i, t: t.cross(V((0, -0.75, 0.66))), scale=lambda f: 0.45 + 0.55 * min(1, f * 4), angle=60)
    knot = [(x, y - 0.55 + 0.5 * cos(a), z + 0.78 * sin(a)) for a in (2 * pi * k / 26 for k in range(26))]
    sweep(knot, [tuple(p) for p in rect(1.25, 0.16, 0.07, 3)], m, True, side=lambda i, t: (1, 0, 0), angle=60)


def twine_bow(x, z):
    y = -D / 2
    for dz in (0, 0.24):
        out = rounded([(-W / 2 - 0.12, -D / 2 - 0.12, 0.15), (W / 2 + 0.12, -D / 2 - 0.12, 0.15), (W / 2 + 0.12, D / 2 + 0.02, 0.15), (-W / 2 - 0.12, D / 2 + 0.02, 0.15)], 4)
        tube(resample([(a, b, z + dz + 0.05 * sin(a)) for a, b in out], 0.8, True), 0.12, "twine", True, 8)
    for s in (-1, 1):
        tube(spline([(x, y - 0.35, z), (x + s * 1.5, y - 0.9, z + 1.2), (x + s * 3.3, y - 1.0, z + 1.5), (x + s * 4.0, y - 0.7, z + 0.6), (x + s * 2.6, y - 0.5, z - 0.2), (x, y - 0.4, z + 0.1)], 9), 0.13, "twine", n=8)
        tube(spline([(x, y - 0.4, z), (x + s * 1.0, y - 0.8, z - 1.4), (x + s * 1.9, y - 0.7, z - 2.6), (x + s * 2.9, y - 1.2, 0.2), (x + s * 4.2, y - 2.0, 0.14)], 8), 0.12, "twine", n=8)
    tube([(x, y - 0.4 + 0.3 * cos(a), z + 0.12 + 0.34 * sin(a)) for a in (2 * pi * k / 16 for k in range(16))], 0.15, "twine", True, 8)


def eucalyptus(base, via, tip, pairs=7, size=1.35):
    """The stem rises inside the box to `via`, then arches over the rim. Leaves start above the rim."""
    a, b = V(via), V(tip)
    stem = spline([V(base), a, a.lerp(b, 0.55) + V((0, 0, 0.9)), b], 14)
    tube(stem, 0.09, "stem", n=7, scale=lambda f: 1 - 0.6 * f)
    low = next(i for i, p in enumerate(stem) if p.z > H + 1.6)
    for k in range(pairs):
        f = (k + 0.5) / pairs
        i = min(len(stem) - 2, low + int(f * (len(stem) - 1 - low)))
        p, r, along = stem[i], size * (1.1 - 0.55 * f), (stem[i + 1] - stem[i - 1]).normalized()
        for s in (-1, 1):
            out = (along.cross(V((0, 0, 1))).normalized() * s + along * 0.45 + V((0, 0, random.uniform(0.1, 0.6)))).normalized()
            nn = (V((0, -0.35, 1)) + V([random.uniform(-0.4, 0.4) for _ in range(3)])).normalized()
            nn = (nn - out * nn.dot(out)).normalized()
            across = out.cross(nn)
            verts = [p + out * r]
            for q, m in ((0.5, 14), (1, 14)):
                verts += [p + out * (r + r * q * cos(t)) + across * (r * 0.88 * q * sin(t)) + nn * (0.16 * r * (q * sin(t)) ** 2) for t in (2 * pi * i / m for i in range(m))]
            faces = [(0, 1 + i, 1 + (i + 1) % 14) for i in range(14)] + [(1 + i, 15 + i, 15 + (i + 1) % 14, 1 + (i + 1) % 14) for i in range(14)]
            mesh("leaf", verts, faces, "leaf", angle=80)


def lavender(base, tip):
    a, b = V(base), V(tip)
    path = spline([a, a.lerp(b, 0.5) + V((0, 0, 0.5)), b], 12)
    tube(path, 0.06, "stem", n=6)
    along = (b - a).normalized()
    u = along.orthogonal().normalized()
    w = along.cross(u)
    for k in range(9):
        c = b - along * (3.9 - k * 0.47)
        for j in range(5):
            t = 2 * pi * j / 5 + k * 0.7
            r = 0.36 * (1 - 0.055 * k)
            bud = lathe([(0, -0.3), (0.13, -0.18), (0.17, 0.02), (0.1, 0.24), (0, 0.32)], "lavender", 7, 80)
            axis = (along + (u * cos(t) + w * sin(t)) * 0.7).normalized()
            bud.data.transform(Matrix.Translation(c + (u * cos(t) + w * sin(t)) * r) @ axis.to_track_quat("Z", "Y").to_matrix().to_4x4())


def clear_of_walls():
    """Greenery may lean over the rim but never pass through a wall or the lid."""
    for ob in bpy.data.objects:
        if ob.type != "MESH" or ob.data.materials[0].name not in ("leaf", "stem", "lavender"):
            continue
        for v in ob.data.vertices:
            x, y, z = ob.matrix_world @ v.co
            assert z > H + 0.45 or (abs(x) < W / 2 - 0.4 and abs(y) < D / 2 - 0.4), f"{ob.name} passes through the box at {x:.1f} {y:.1f} {z:.1f}"
            assert y < D / 2 + max(0, z - H - 0.5) * math.tan(math.radians(TILT)), f"{ob.name} passes through the lid at {x:.1f} {y:.1f} {z:.1f}"


def wedding():
    box("base_paper", "base_paper_inner", "foil", "ribbon")
    filler()
    satin_bow(-5.2, 4.1)
    eucalyptus((-10.2, 5.4, 3.4), (-11.4, 4.8, 9.2), (-14.6, 2.2, 17.0))
    eucalyptus((-11.2, 3.6, 3.4), (-12.4, 2.2, 8.6), (-17.6, -2.4, 12.6), 6, 1.15)


def corporate():
    box("base_paper", "base_paper_inner", "foil", "book")
    filler()


def umkm():
    box("base_kraft", "base_kraft", "groove", "twine")
    filler()
    twine_bow(-5.5, 3.9)
    for k, (x, z) in enumerate(((13.5, 15.5), (15.2, 13.6), (11.9, 17.0))):
        lavender((10.2 + k * 0.35, 4.6, 3.6), (x, 3.2 - k * 0.6, z))


if __name__ == "__main__":
    for f in (wedding, corporate, umkm):
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]:
            reset()
            bpy.ops.preferences.addon_enable(module="io_curve_svg")
            f()
            clear_of_walls()
            export("pack_" + f.__name__, 5.0, prints=0)
