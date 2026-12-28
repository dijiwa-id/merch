"""Build merchandise models -> public/models/<key>.glb. Run: python scripts/3d/models.py tumbler mug ..."""
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
from kit import *

pi, sin, cos = math.pi, math.sin, math.cos


def tumbler():
    R = 3.65
    lathe(rounded([(0, 0.12, 0), (2.9, 0.12, 0.05), (2.95, 0, 0.05), (3.2, 0, 0.12), (R, 0.75, 0.5), (R, 17.4, 0.12), (3.45, 17.5, 0.05), (3.4, 17.5, 0), (0, 17.5, 0)]), "base_powder")
    lathe([(3.42, 17.45), (3.5, 17.5), (3.5, 17.82), (3.42, 17.86)], "steel")
    lathe(rounded([(3.4, 17.82, 0), (3.72, 17.84, 0.06), (3.74, 18.2, 0.05), (3.68, 18.25, 0.03), (3.68, 18.32, 0.03), (3.74, 18.37, 0.05), (3.74, 21.6, 0.42), (3.2, 21.62, 0.1), (3.05, 21.45, 0.15), (0, 21.42, 0)]), "lid")
    wrap_print(R, 9.4, 16, 12)


def mug():
    R = 4.1
    prof = rounded([(0, 0.35, 0), (2.7, 0.35, 0.1), (2.8, 0, 0.06), (3.15, 0, 0.1), (R, 0.7, 0.75), (R, 9.6, 0.16), (R - 0.36, 9.6, 0.16), (R - 0.4, 1.0, 0.9), (0, 0.75, 0)], 8)
    body = lathe(prof, "base_ceramic")
    path = spline([(3.75, 0, 7.9), (4.6, 0, 8.05), (6.2, 0, 7.6), (6.95, 0, 5.6), (6.5, 0, 3.5), (5.0, 0, 2.35), (3.75, 0, 2.15)], 10)
    sweep(path, circle(0.62, 18, 0.36), "base_ceramic", side=lambda i, t: (0, 1, 0), scale=lambda f: 1 + 0.55 * (abs(2 * f - 1) ** 7))
    wrap_print(R, 4.95, 8, 8)
    return 2.0


def coaster():
    def one(loc, rot):
        obs = [plate(rect(10.6, 10.6, 1.3, 12), 0.95, "maple", 0.13), plate(rect(9.75, 9.75, 0.95, 12), 0.2, "walnut", 0.05)]
        # Shadow groove between rim and inlay.
        obs.append(plate(rect(9.95, 9.95, 1.0, 12), 0.1, "groove", 0.01))
        move(obs[1], (0, -0.42, 0)), move(obs[2], (0, -0.432, 0))
        return [move(o, loc, rot) for o in obs]

    one((0, 0, 5.3), (0, 0, 0))
    p = flat_print(rect(9, 9, 0), -0.535, 9, 9)
    move(p, (0, 0, 5.3))
    one((3.6, 2.2, 5.35), (-9, 5, 0))


def bag_strap(x, y, z, top, width, mat, thick=0.22, spread=0.0):
    """Handle that leaves the bag at +-x and hangs in an arch."""
    pts = spline([(-x, y, z - 4.6), (-x, y, z - 2), (-x, y, z + 1), (-x + 1.2 + spread, y * 0.9, z + top * 0.55), (-x * 0.45, y * 0.6, z + top * 0.93), (0, y * 0.5, z + top),
                  (x * 0.45, y * 0.6, z + top * 0.93), (x - 1.2 - spread, y * 0.9, z + top * 0.55), (x, y, z + 1), (x, y, z - 2), (x, y, z - 4.6)], 9)
    return ribbon(pts, width, thick, mat, lambda i, t: t.cross(V((0, 1, 0))))


def tote():
    W, H, st = 36, 39, 1.0
    nx, nz = int(W / st), int(H / st)
    # Closed tube of cloth: front and back share the side and bottom seams.
    idx, verts, uv = {}, [], []
    for s in (0, 1):
        for j in range(nz + 1):
            for i in range(nx + 1):
                if s and (i in (0, nx) or j == 0):
                    idx[s, j, i] = idx[0, j, i]
                    continue
                idx[s, j, i] = len(verts)
                x, z = (i / nx - 0.5) * W, j / nz * H
                # Boxed corners: the bottom tapers like a gusseted bag.
                k = max(0, 1 - z / 5)
                verts.append((x * (1 - 0.10 * k), (-0.25, 0.25)[s], z))
                uv.append((x / 10 + s * 0.37, z / 10))
    faces = []
    for s in (0, 1):
        for j in range(nz):
            for i in range(nx):
                q = (idx[s, j, i], idx[s, j, i + 1], idx[s, j + 1, i + 1], idx[s, j + 1, i])
                faces.append(q[::-1] if s else q)
    bag = mesh("bag", verts, faces, "base_canvas", uv, 80)
    pins = [idx[s, nz, i] for s in (0, 1) for i in range(nx + 1) if abs(abs((i / nx - 0.5) * W) - 7.5) < 1.6]
    simulate(bag, 45, 0.9, pins, gravity=0.25, shrink=-0.012, stiff=22, bend=1.4)
    modify(bag, "SUBSURF", levels=1, render_levels=1)
    # Hanging cloth: soft pleats run down from the straps and fade towards the seams.
    for v in bag.data.vertices:
        x, y, z = v.co
        s = -1 if y < 0 else 1
        pull = sum(math.exp(-(((x - a * (7.5 + (H - z) * lean)) / (1.1 + (H - z) * 0.05)) ** 2)) * h for a in (-1, 1) for lean, h in ((0.12, 0.3), (-0.16, 0.24), (0.42, 0.2)))
        slack = 0.5 * noise.noise(V((x / 4.5, z / 26, s * 3))) + 0.14 * noise.noise(V((x / 2.6, z / 7, s * 7)))
        v.co.y += s * (pull * min(1, (H - z) / 5) * max(0, 1 - (H - z) / 34) + slack) * min(1, abs(y) / 0.8) * min(1, max(0, z) / 5)
    front = bvh([bag])

    def at(x, z, d=-1):
        h = front.ray_cast(V((x, 90 * d, z)), V((0, -d, 0)))
        return h[0]

    top = [v.co for v in bag.data.vertices if v.co.z > H - 2]
    zt = sum(v.z for v in top) / len(top)
    hem = [at((i / 60 - 0.5) * 33.5, zt - 3) for i in range(61)]
    stitches([p for p in hem if p], (0, -1, 0), length=0.34, gap=0.16, r=0.04, mat="thread_tone", lift=0.03)
    for d in (-1, 1):
        a = at(7.5, zt - 3, d)
        y = a.y + 0.16 * d
        bag_strap(7.5, y, zt, 17 if d < 0 else 16, 2.6, "base_webbing", 0.24)
        for sx in (-7.5, 7.5):
            z0 = zt - 4.3
            box = [(sx - 1.0, 0, z0), (sx + 1.0, 0, z0), (sx + 1.0, 0, z0 + 2.6), (sx - 1.0, 0, z0 + 2.6), (sx - 1.0, 0, z0), (sx + 1.0, 0, z0 + 2.6)]
            stitches([(p[0], y + 0.12 * d, p[2]) for p in box], (0, d, 0), length=0.26, gap=0.1, r=0.036, mat="thread_tone")
    project([bag], 0, (zt - 4.9) - 15, 28, 30, 48, 52, 0.05, tree=front)
    modify(bag, "SOLIDIFY", thickness=0.12, offset=-1)
    smooth(bag, 70)
    return 6.0


def hardbox():
    W, H, D = 24, 18, 7.5
    wrap = "base_paper"
    move(plate(rect(W, H, 0.05, 2), 0.28, wrap, 0.06), (0, -D / 2 + 0.14, H / 2))  # lid
    move(plate(rect(W, H, 0.05, 2), 0.28, wrap, 0.06), (0, D / 2 - 0.14, H / 2))  # base board
    top = plate(rect(W, D, 0.05, 2), 0.28, wrap, 0.06)  # hinge spine
    move(top, (0, 0, H - 0.14), (90, 0, 0))
    move(plate(rect(W - 0.7, D - 0.62, 0.05, 2), H - 0.9, "base_paper_inner", 0.06), (0, 0, H / 2 - 0.12), (90, 0, 0))  # tray
    flap = plate(rect(W, D - 0.1, 0.05, 2), 0.24, wrap, 0.05)  # magnetic flap
    move(flap, (0, 0, 0.12), (90, 0, 0))
    # Hinge creases on the lid and a satin pull tab.
    for z in (H - 0.42, 0.42):
        tube([(-W / 2 + 0.05, -D / 2 - 0.004, z), (W / 2 - 0.05, -D / 2 - 0.004, z)], 0.03, "groove", n=6)
    tab = spline([(0, D / 2 - 1.2, 0.0), (0, -D / 2 - 0.02, 0.02), (0, -D / 2 - 0.35, 0.35), (0, -D / 2 - 0.4, 1.0), (0, -D / 2 - 0.12, 1.35), (0, -D / 2 - 0.03, 1.5)], 8)
    ribbon(tab, 1.6, 0.05, "satin", lambda i, t: (1, 0, 0))
    p = flat_print(rect(20, 14, 0), -D / 2 - 0.02, 20, 14)
    move(p, (0, 0, H / 2 + 0.55))


def notebook():
    W, H, T = 14.6, 21, 1.9
    # Case: covers plus rounded spine as one swept C-section would hide the joint, so model each board.
    out = rounded([(-W / 2 + 0.9, 0, 0.1), (W / 2, 0, 0.45), (W / 2, H, 0.45), (-W / 2 + 0.9, H, 0.1)], 8)
    for s in (-1, 1):
        move(plate(out, 0.26, "base_linen", 0.09), (0, s * (T / 2 - 0.13), 0))
    arc = [(-W / 2 + 0.62 - 0.55 * cos(a), sin(a) * (T / 2 - 0.13)) for a in (pi * (k / 20 - 0.5) for k in range(21))]
    prof = [(-W / 2 + 1.0, -T / 2 + 0.17), (-W / 2 + 0.8, -T / 2 + 0.24)] + arc + [(-W / 2 + 0.8, T / 2 - 0.24), (-W / 2 + 1.0, T / 2 - 0.17)]
    verts = [(x, y, z) for z in (0.03, H - 0.03) for x, y in prof]
    n = len(prof)
    uv = [(i * 0.03, z / 10) for z in (0.03, H - 0.03) for i in range(n)]
    sp = mesh("spine", verts, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], "base_linen", uv, 60)
    sp.data.flip_normals()
    modify(sp, "SOLIDIFY", thickness=0.16, offset=0)
    pages = plate(rounded([(-W / 2 + 0.5, 0.35, 0), (W / 2 - 0.4, 0.35, 0.4), (W / 2 - 0.4, H - 0.35, 0.4), (-W / 2 + 0.5, H - 0.35, 0)], 6), T - 0.54, "pages", 0.02)
    # Head bands, elastic closure and ribbon marker.
    for z in (0.33, H - 0.33):
        tube([(-W / 2 + 0.55, -T / 2 + 0.3, z), (-W / 2 + 0.42, 0, z), (-W / 2 + 0.55, T / 2 - 0.3, z)], 0.1, "satin", n=8)
    x, e = W / 2 - 1.25, 0.05
    loop = rounded([(-T / 2 - e, -e, 0.12), (T / 2 + e, -e, 0.12), (T / 2 + e, H + e, 0.12), (-T / 2 - e, H + e, 0.12)], 5)
    ribbon(resample([(x, a, b) for a, b in loop], 0.5, True), 0.62, 0.09, "elastic", lambda i, t: (1, 0, 0), True)
    mark = spline([(-2, 0.1, 2), (-2, 0.1, 0.3), (-1.9, 0.05, -0.8), (-1.6, -0.1, -2.0), (-1.55, -0.05, -2.9)], 8)
    ribbon(mark, 0.6, 0.03, "satin", lambda i, t: (1, 0, 0))
    p = flat_print(rect(13, 19, 0), -T / 2 - 0.02, 13, 19)
    move(p, (0.4, 0, H / 2))


def lobster(z, mat="steel"):
    """Swivel trigger clip hanging from z; returns the height of the hook's lowest inside point."""
    ring((0, 0, z), 0.75, 0.13, mat, m=12)
    lathe_ = lathe(rounded([(0, 0, 0), (0.34, 0, 0.08), (0.34, 0.5, 0.1), (0.2, 0.62, 0.05), (0.2, 0.85, 0.05), (0, 0.85, 0)]), mat, 32)
    move(lathe_, (0, 0, z - 1.75))
    body = spline([(-0.12, 0, z - 1.7), (-0.42, 0, z - 2.2), (-0.62, 0, z - 3.0), (-0.45, 0, z - 3.8), (0.05, 0, z - 4.1), (0.5, 0, z - 3.8), (0.6, 0, z - 3.35)], 8)
    sweep(body, circle(0.24, 14, 0.17), mat, scale=lambda f: 1.15 - 0.35 * f)
    gate = spline([(0.1, 0, z - 1.75), (0.38, 0, z - 2.2), (0.58, 0, z - 2.8), (0.6, 0, z - 3.4)], 8)
    sweep(gate, circle(0.17, 12, 0.15), mat)
    ball = lathe([(0.17 * sin(a), 0.17 * -cos(a)) for a in (pi * k / 8 for k in range(9))], mat, 16)
    move(ball, (0.78, 0, z - 2.7))
    return z - 3.9


def lanyard():
    w, h = 8.6, 13.6
    slot = [(p[0], p[1] + h - 0.75) for p in rect(1.7, 0.42, 0.21, 6)][::-1]
    move(plate([(p[0], p[1] + h / 2) for p in rect(w, h, 0.55, 10)], 0.14, "base_plastic", 0.03, [slot]), (0, 0, 0))
    p = flat_print(rect(8, 12, 0), -0.085, 8, 12)
    move(p, (0, 0, 6.35))
    # Clear strap loop through the slot, then the clip.
    z = h + 4.55
    bottom = lobster(z)
    loop = spline([(0, -0.16, h - 0.9), (0, -0.2, h - 0.2), (0, -0.12, bottom + 0.1), (0, 0.12, bottom + 0.1), (0, 0.2, h - 0.2), (0, 0.16, h - 0.9)], 6)
    ribbon(loop, 1.1, 0.07, "frost", lambda i, t: (1, 0, 0))
    # Webbing: both tails lie flat at the crimp, open into a loop and turn over the neck.
    zc, Z = z + 1.0, 14
    pts = spline([(0, -0.16, zc - 0.3), (-0.05, -0.16, zc + 1.5), (-1.3, -0.3, zc + 4.6), (-3.2, -0.4, zc + 8.4), (-4.1, 0.2, zc + 11.4), (-2.9, 1.2, zc + Z - 0.4), (0, 1.6, zc + Z + 0.4),
                  (2.9, 1.2, zc + Z - 0.4), (4.1, 0.2, zc + 11.4), (3.2, -0.4, zc + 8.4), (1.3, 0.0, zc + 4.6), (0.05, 0.12, zc + 1.5), (0, 0.12, zc - 0.3)], 14)

    def side(i, t):
        f = abs(2 * i / (len(pts) - 1) - 1)  # 1 at the tails, 0 behind the neck
        k = min(1, max(0, (f - 0.05) / 0.6))
        k = k * k * (3 - 2 * k)
        flat, turned = t.cross(V((0, 1, 0))), V((0, 1, 0.15))
        sgn = 1 if i < len(pts) / 2 else -1
        a = (1 - k) * pi / 2 * 0.9
        return flat.normalized() * cos(a) + turned * sin(a) * sgn * (1 if sgn > 0 else -1)

    ribbon(pts, 1.9, 0.11, "base_webbing", side)
    ribbon(spline([(0, 0.3, zc + 1.2), (0, 0.25, zc - 0.5), (0, 0.0, zc - 0.88), (0, -0.25, zc - 0.5), (0, -0.3, zc + 1.2)], 8), 2.0, 0.11, "base_webbing", lambda i, t: (1, 0, 0))
    for dz in (0.2, 0.95):
        stitches([(-0.85, -0.37, zc + dz), (0.85, -0.37, zc + dz)], (0, -1, 0), length=0.2, gap=0.07, r=0.03, mat="thread_tone")
    return 2.0


def card():
    o = rect(8.6, 5.4, 0.32, 10)
    lean = (-12, 0, 0)
    move(plate(o, 0.085, "base_plastic", 0.02), (0, 0, 2.7), lean)
    move(flat_print(o, -0.05, 8.6, 5.4), (0, 0, 2.7), lean)
    back = plate(o, 0.085, "base_plastic", 0.02)
    move(back, (2.1, 1.9, 2.95), (-14, -9, -6))
    # Contactless mark, foil stamped on the second card.
    for k in range(4):
        r = 0.22 + k * 0.17
        t = tube([(r * cos(a), -0.05, r * sin(a)) for a in (pi * (j / 14 - 0.5) * 0.62 for j in range(15))], 0.035, "gold", n=6)
        move(t, (3.0, 0, 1.7)), move(t, (2.1, 1.9, 2.95), (-14, -9, -6))


def block(w, h, d, r, mat, bev):
    return plate(rect(w, h, r, 8), d, mat, bev)


def clicker():
    # Five laminated layers, front to back.
    y = -1.9
    for d, m in ((0.95, "maple"), (0.65, "walnut"), (0.75, "maple"), (0.65, "walnut"), (0.8, "maple")):
        move(block(4.6, 4.6, d, 0.5, m, 0.14 if y in (-1.9,) or d == 0.8 else 0.02), (0, y + d / 2, 2.3))
        y += d
    move(plate(rect(2.5, 2.5, 0.2), 0.1, "groove", 0.02), (0, 0, 4.6), (90, 0, 0))
    # Switch housing and stem.
    move(block(2.2, 2.2, 0.55, 0.15, "frost", 0.08), (0, 0, 4.85), (90, 0, 0))
    move(block(1.55, 1.55, 0.5, 0.12, "frost", 0.08), (0, 0, 5.3), (90, 0, 0))
    for s in (-1, 1):
        move(block(0.2, 1.1, 0.5, 0.05, "steel", 0.03), (s * 0.95, 0, 4.95), (90, 0, 0))
    # Keycap: tapered walnut skirt with a maple top.
    def frustum(w0, w1, z0, z1, mat, r, top=0.0, lip=0.12):
        lay = [(w0 - lip, z0), (w0, z0 + 0.08)] + [(w0 + (w1 - w0) * k / 4, z0 + 0.08 + (z1 - z0 - 0.08 - top) * k / 4) for k in range(1, 5)]
        lay += [(w1 - top * (1 - cos(a)) * 2, z1 - top + top * sin(a)) for a in (pi / 2 * k / 5 for k in range(1, 6))] if top else []
        verts, faces = [], []
        for w, z in lay:
            verts += [(p[0], p[1], z) for p in rect(w, w, r, 8)]
        n = len(rect(w0, w0, r, 8))
        for i in range(len(lay) - 1):
            faces += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
        faces += [tuple(range(n))[::-1], tuple((len(lay) - 1) * n + k for k in range(n))]
        return mesh("cap", verts, faces, mat, angle=34)

    frustum(3.5, 3.12, 5.35, 6.35, "walnut", 0.42)
    frustum(3.12, 3.02, 6.35, 6.85, "maple", 0.42, 0.16, 0.0)
    # Screw eye in the side, a chain hooked into it, a jump ring, and the split ring resting on the table.
    zr, link = 3.6, 0.72
    move(lathe(rounded([(0, 0, 0), (0.3, 0, 0.02), (0.3, 0.07, 0.03), (0.13, 0.12, 0.03), (0.1, 0.22, 0.01), (0, 0.22, 0)], 4), "steel", 32), (-2.3, 0, zr), (0, -90, 0))
    ring((-2.82, 0, zr), 0.34, 0.075, "steel", (0, 1, 0))
    path = spline([(-2.82, 0, zr - 0.53), (-2.84, -0.04, 2.1), (-2.92, -0.14, 1.15), (-3.15, -0.42, 0.45), (-3.6, -0.85, 0.24), (-4.0, -1.2, 0.3)], 12)
    chain(path, link=link, r=0.075, roll=lambda f: 90 + 45 * min(1, f * 1.3))
    pts = resample(path, link * 0.66)
    g = pts[-1] - pts[-2]
    g = V((g.x, g.y, 0)).normalized()
    joint = V((pts[-1].x, pts[-1].y, 0.49)) + g * 0.49
    ring(joint, 0.42, 0.07, "steel", g.cross(V((0, 0, 1))), 40, 10)
    keyring(V((joint.x, joint.y, 0.265)) + g * 1.65, 1.55, normal=(g.x * 0.061, g.y * 0.061, 1))
    p = flat_print(rect(3.6, 3.6, 0), -1.915, 3.6, 3.6)
    move(p, (0, 0, 2.3))
    return 1.2


def tee(polo=False):
    """Drafted, not simulated: a smooth pattern outline inflated to an elliptical body, with placed folds."""
    st = 0.8
    cloth = "base_pique" if polo else "base_jersey"
    # Half outline (x >= 0), hem to neck.
    hem, side = [(0, 0), (12, -0.1), (24.8, 0.2)], [(24.6, 14), (24.5, 28), (25.0, 40), (25.7, 45.2)]
    under, cuff = [(27.6, 45.4), (34.4, 37.6)], [(43.4, 47.6)]
    shoulder = [(38.9, 55.6), (33.6, 62.8), (26, 67.9), (17, 70.5), (9.2, 72.4)]
    neck_f = [(8.0, 68.6), (4.6, 65.0), (1.9, 62.4), (0, 58.6)] if polo else [(8.3, 67.6), (5.2, 63.9), (0, 62.6)]
    neck_b = [(7.4, 71.3), (4.0, 70.4), (0, 70.1)]
    curve = lambda pts, smooth_=True: resample(spline([(x, y, 0) for x, y in pts], 12) if smooth_ else [V((x, y, 0)) for x, y in pts], st)
    seam1, seam2 = curve([hem[-1], *side, *under]), curve([cuff[-1], *shoulder])
    verts, uv, faces, flat, sewn, solved = [], [], [], [], {}, []

    for s_, neck in ((-1, neck_f), (1, neck_b)):  # front, back
        half, kind = [], []
        for k, c in (("hem", curve(hem)), ("seam", seam1), ("cuff", curve([under[-1], *cuff], False)), ("seam", seam2), ("neck", curve([shoulder[-1], *neck]))):
            half += c[:-1]
            kind += [k] * (len(c) - 1)
        half.append(V((0, neck[-1][1], 0)))
        kind.append("neck")
        # Both ends of every seam are sewn.
        for i in [i for i in range(1, len(kind)) if kind[i - 1] == "seam"]:
            kind[i] = "seam"
        kinds = kind + kind[1:-1][::-1]
        pts, tris = panel([p.xy for p in half + [V((-p.x, p.y, 0)) for p in half[1:-1]][::-1]], st)
        P = np.array([tuple(p) for p in pts])
        fixed = np.array([i < len(kinds) and kinds[i] == "seam" for i in range(len(P))])
        # Crowd the mesh towards the seams, where the section turns away quickly.
        S = P[fixed]
        for i in np.flatnonzero(~fixed):
            d = np.hypot(*(S - P[i]).T)
            j = d.argmin()
            if d[j] < 4:
                P[i] = S[j] + (P[i] - S[j]) * d[j] / 4
        # Poisson equation, zero on the seams and free on the openings: sqrt(2u) is an ellipse across any tube.
        T = np.array(tris)
        n = len(P)
        L, B = np.zeros((n, n)), np.zeros(n)
        a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
        area = np.abs((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0]) / 2
        e = [c - b, a - c, b - a]
        for i in range(3):
            np.add.at(B, T[:, i], area / 3)
            for j in range(3):
                np.add.at(L, (T[:, i], T[:, j]), (e[i] * e[j]).sum(1) / (4 * np.maximum(area, 1e-6)))
        free = np.flatnonzero(~fixed)
        u = np.zeros(n)
        u[free] = np.linalg.solve(L[np.ix_(free, free)], B[free])
        solved.append((s_, P, T, fixed, np.sqrt(np.maximum(2 * u, 0)), kinds))

    # Folds: (points, half width, height). They start at the points that carry the weight: armpit, shoulder, sleeve.
    arm = [(25, 68.9), (23.0, 62), (22.6, 55), (24.0, 49), (26.4, 45.5)]
    FOLDS = {
        -1: [([(26, 47), (19, 51.5), (11, 53)], 1.5, 0.42), ([(25.5, 45), (18, 45), (9, 41)], 1.9, 0.42), ([(24.5, 43), (20.5, 33), (18.5, 16)], 2.2, 0.55),
             ([(23, 67), (19.5, 60), (18.5, 51)], 1.7, 0.36), ([(27.5, 46), (31.5, 51), (33.5, 58)], 1.3, 0.45), ([(30, 42.5), (35, 46.5), (38, 52)], 1.2, 0.34),
             ([(14, 26), (12.5, 10), (13.5, -12)], 2.6, 0.62), ([(3, 20), (4.5, 6), (3, -12)], 2.8, 0.42)],
        1: [([(26, 47), (18, 52), (8, 56)], 1.7, 0.5), ([(25, 44), (17, 40), (8, 39)], 2.0, 0.42), ([(23, 40), (17, 24), (15, -12)], 2.6, 0.6),
            ([(16, 70), (13, 60), (14, 48)], 2.0, 0.35), ([(27.5, 46), (31.5, 51), (34, 58)], 1.4, 0.45), ([(4, 30), (3, 12), (5, -12)], 2.8, 0.5)],
    }

    def along(P, ctrl):
        c = np.array([tuple(p) for p in resample(spline([(x, y, 0) for x, y in ctrl], 12), 0.5)])[:, :2]
        d = np.linalg.norm(P[:, None] - c[None], axis=2)
        k = d.argmin(1)
        t = np.gradient(c, axis=0)[k]
        q = P - c[k]
        return k / (len(c) - 1), np.sign(t[:, 0] * q[:, 1] - t[:, 1] * q[:, 0]) * d.min(1)

    def relief(P, s_):
        f = np.zeros(len(P))
        for m in (-1, 1):
            Q = P * (m, 1)
            for i, (ctrl, w, h) in enumerate(FOLDS[s_]):
                # The two halves of a worn garment never fold alike.
                r = random.Random(i * 7 + m * 3 + s_)
                ctrl = [(x + r.uniform(-1.4, 1.4) * (j > 0), y + r.uniform(-1.8, 1.8) * (j > 0)) for j, (x, y) in enumerate(ctrl)]
                t, d = along(Q, ctrl)
                w = w * r.uniform(0.85, 1.2) * (0.6 + 0.8 * t)
                f += h * r.uniform(0.75, 1.15) * np.sin(np.pi * np.clip(t, 0, 1)) ** 0.8 * (np.exp(-((d / w) ** 2)) - 0.55 * np.exp(-(((d - 1.9 * w) / (1.2 * w)) ** 2)))
            t, d = along(Q, arm)
            f += np.where((t > 0) & (t < 1), 0.16 * np.exp(-(((np.abs(d) - 0.9) / 0.7) ** 2)) - 0.2 * np.exp(-((d / 0.5) ** 2)), 0)  # armhole seam
        f += [0.2 * noise.noise(V((x / 8, z / 15, s_ * 4))) + 0.07 * noise.noise(V((x / 3.2, z / 6, s_ * 9))) for x, z in P]
        return f

    for s_, P, T, fixed, r, kinds in solved:
        x, z = P[:, 0], P[:, 1]
        sleeve = np.clip((np.abs(x) - 21) / 9, 0, 1)
        y = r * (0.62 * (1 - sleeve) + 0.84 * sleeve)
        cap = 10.8 if s_ < 0 else 11.8
        y = cap * np.tanh(y / cap)
        y += relief(P, s_) * np.clip(r / 5, 0, 1)
        lean = 1.0 * np.clip((z - 45) / 25, 0, 1) - 0.05 * np.clip(np.abs(x) - 24, 0, None) ** 1.35
        remap = {}
        for i in range(len(P)):
            key = (round(x[i], 2), round(z[i], 2))
            if fixed[i] and key in sewn:
                remap[i] = sewn[key]
                continue
            remap[i] = len(verts)
            if fixed[i]:
                sewn[key] = len(verts)
            sway = 0.35 * noise.noise(V((z[i] / 13, 3 if x[i] > 0 else 8, 0))) * min(1, abs(x[i]) / 20)
            verts.append((x[i] + sway, s_ * y[i] + lean[i], z[i]))
            flat.append((x[i], z[i]))
            uv.append(((x[i] - math.copysign(y[i], x[i]) * min(1, abs(x[i]) / 6)) / 10 + 3 * s_, z[i] / 10))
        faces += [tuple(remap[k] for k in (t if s_ < 0 else t[::-1])) for t in T.tolist()]
    a, b, c = (V(verts[k]) for k in faces[0])
    if (b - a).cross(c - a).y > 0:
        faces = [f[::-1] for f in faces]
    # Press the seams flat: relax the crowded strip along them, leaving the openings alone.
    pos, F = np.array([tuple(v) for v in verts]), np.array(faces)
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    pairs = {tuple(e) for e in E.tolist()}
    rim = {i for a, b in pairs if (b, a) not in pairs for i in (a, b)}
    seams, xz = np.array(list(sewn)), np.array(flat)
    near = np.array([max(0.0, 1 - np.hypot(*(seams - q).T).min() / 6) for q in xz]) ** 0.5
    near = np.maximum(near, 0.25)
    near[list(rim)] = 0
    deg = np.bincount(E[:, 0], minlength=len(pos)) + np.bincount(E[:, 1], minlength=len(pos))
    for k in range(40):  # Taubin steps: smooth without shrinking
        acc = np.zeros_like(pos)
        np.add.at(acc, E[:, 0], pos[E[:, 1]])
        np.add.at(acc, E[:, 1], pos[E[:, 0]])
        pos += (acc / deg[:, None] - pos) * near[:, None] * (0.6 if k % 2 == 0 else -0.63)
    # Let the cloth settle on a slightly smaller body, with a little too much fabric
    rest = mesh("rest", pos.tolist(), faces, cloth, angle=180)
    body = mesh("body", [v.co - v.normal * 1.1 for v in rest.data.vertices], faces, cloth, angle=180)
    held = [k for k, v in enumerate(pos) if v[2] > 66 or (abs(v[0]) < 9 and v[2] > (56 if polo else 60))]
    simulate(rest, 40, 0, held, 0.5, -0.05 if polo else -0.035, 15, 0.4, body)
    pos = np.array([tuple(v.co) for v in rest.data.vertices])
    bpy.data.objects.remove(rest)
    verts = pos.tolist()
    shirt = mesh("shirt", verts, faces, cloth, uv, 180)
    tree = bvh([shirt])
    normal_at = lambda p: tree.find_nearest(p)[1]

    # Openings, as loops of vertex indices.
    count = {}
    for f in faces:
        for i in range(3):
            count[(f[i], f[(i + 1) % 3])] = 1
    nxt = {a: b for a, b in count if (b, a) not in count}
    loops = []
    while nxt:
        i, j = nxt.popitem()
        loop = [i]
        while j != i:
            loop.append(j)
            j = nxt.pop(j)
        loops.append(loop)
    assert len(loops) == 4, f"tee: {len(loops)} openings"
    even = lambda q, n: q if not n else even([(q[i - 1] + q[i] * 2 + q[(i + 1) % len(q)]) / 4 for i in range(len(q))], n - 1)
    for loop in loops:
        edge = [V(verts[i]) for i in loop]
        c = sum(edge, V()) / len(edge)
        nrm = even([shirt.data.vertices[i].normal.copy() for i in loop], 2)
        neck = c.z > 56 and abs(c.x) < 5

        def outwards(q, nn):
            out = [(q[(i + 1) % len(q)] - q[i - 1]).cross(nn[i]).normalized() for i in range(len(q))]
            inner = sum((tree.find_nearest(q[i] + out[i])[3] for i in range(0, len(q), 5)))
            back = sum((tree.find_nearest(q[i] - out[i])[3] for i in range(0, len(q), 5)))
            return even(out if inner > back else [-o for o in out], 3)

        if polo and neck:
            continue
        if not neck:  # a real turned hem: round the edge, then up the inside
            out = outwards(edge, nrm)
            rows = [edge] + [[p - n * a + o * b for p, n, o in zip(edge, nrm, out)] for a, b in ((0.05, 0.09), (0.16, 0.1), (0.24, 0.02), (0.26, -0.5 if polo and abs(c.x) > 20 else -2.3))]
            k = len(edge)
            quads = [(j * k + i, (j + 1) * k + i, (j + 1) * k + (i + 1) % k, j * k + (i + 1) % k) for j in range(4) for i in range(k)]
            mesh("turn", [p for r in rows for p in r], quads, cloth, None, 180)
        fine = even(resample(edge, 0.45, True), 14 if neck else 6)
        out = outwards(fine, even([normal_at(p) for p in fine], 4))
        if neck:
            rise = even([(o + V((c.x - p.x, (c.y - p.y) * 0.5, 0)) * 0.12).normalized() for o, p in zip(out, fine)], 24)
            band = [(q.x + 0.75, q.y) for q in rect(2.3, 0.32, 0.15, 5)]
            sweep(fine, [tuple(q) for q in band], "base_rib", True, lambda i, t: rise[i])
        cuff_ = polo and abs(c.x) > 20
        if cuff_:
            sweep(fine, [(q.x + 0.9, q.y) for q in rect(2.6, 0.3, 0.14, 4)], "base_rib", True, lambda i, t: out[i])
        for d in ((0.62, 0.98) if neck else (0.75,) if cuff_ else (2.0, 2.45)):
            row = even([tree.find_nearest(p - o * d)[0] for p, o in zip(fine, out)], 2)
            stitches(row, normal_at, length=0.26 if neck else 0.32, gap=0.13, r=0.027, mat="thread_tone", closed=True, lift=0.012, sides=4)
    # Armhole and shoulder seams: a fine cord half sunk in the cloth.
    for m in (-1, 1):
        for y in (-90, 90):
            hits = [tree.ray_cast(V((m * p.x, y, p.y)), V((0, -math.copysign(1, y), 0)))[0] for p in resample(spline([(a_, b_, 0) for a_, b_ in arm], 12), 0.5)]
            tube([h for h in hits if h], 0.055, cloth, n=6)
        tube([V(verts[sewn[(round(m * p.x, 2), round(p.y, 2))]]) for p in seam2 if p.x < 25.5], 0.06, cloth, n=6)
    # Woven label inside the back neck.
    grid = [tree.ray_cast(V((x, 0, z)), V((0, 1, 0)))[0] - V((0, 0.12, 0)) for z in (64.6, 65.7, 66.8, 67.9) for x in (-2.4, -1.2, 0, 1.2, 2.4)]
    mesh("label", grid, [(j * 5 + i, j * 5 + i + 1, j * 5 + i + 6, j * 5 + i + 5) for j in range(3) for i in range(4)], "label")
    if polo:
        _collar(tree)
        project([shirt], 10.2, 49.5, 8, 6, 36, 28, 0.05, tree=tree, soft=2)
    else:
        project([shirt], 0, 40.5, 28, 35, 44, 54, 0.05, tree=tree)
    return 7.0


def _collar(tree):
    """Buttoned placket and a knit collar: a stand that rises from the neckline, rolls over and falls on the shirt."""
    hit = lambda x, z, back=False: tree.ray_cast(V((x, 90 if back else -90, z)), V((0, -1 if back else 1, 0)))[0]
    # Placket: closed below the last open button, turned open along the V above it.
    fly = [(-1.7, 45.5, 0.1), (1.7, 45.5, 0.1), (1.7, 58.2, 0), (3.5, 62.2, 0.3), (2.15, 62.6, 0.1), (0.05, 58.3, 0), (-0.05, 58.3, 0), (-2.15, 62.6, 0.1), (-3.5, 62.2, 0.3), (-1.7, 58.2, 0)]
    plk = drape(rounded(fly, 4), tree, 0.17, "base_pique", 0.24, 0.4)
    pt = bvh([plk])
    on = lambda pts: [h for h in (pt.ray_cast(V((x, -90, z)), V((0, 1, 0)))[0] for x, z in pts) if h]
    row = [(-1.4, 58), (-1.4, 45.8), (1.4, 45.8), (1.4, 58)]
    line = [tuple(q.xy) for a, b in zip(row, row[1:]) for q in resample([V((*a, 0)), V((*b, 0))], 0.3)]
    stitches(on(line), (0, -1, 0), length=0.3, gap=0.13, r=0.03, mat="thread_tone", lift=0.01)
    for z in (56.6, 52.2, 47.9):
        p = on([(0, z)])[0]
        move(lathe(rounded([(0, 0, 0), (0.58, 0, 0.05), (0.58, 0.17, 0.07), (0.42, 0.21, 0.04), (0.36, 0.13, 0.04), (0, 0.13, 0)], 5), "ivory", 40), p, (90, 0, 0))
        for dx in (-0.12, 0.12):
            for dz in (-0.12, 0.12):
                move(lathe([(0, 0.0), (0.05, 0.0)], "dark", 10), p + V((dx, -0.14, dz)), (90, 0, 0))
    # Each half, front to centre back: foot on the neckline, roll (highest line) and outer edge.
    # The settled shirt is not symmetric, so each half is fitted to its own side.
    n, m = 60, 13

    def half(side):
        on_ = lambda x, z, back=False: hit(side * x, z, back)
        foot = [on_(1.9, 62.0), on_(4.4, 64.4), on_(6.7, 66.6), tree.find_nearest(V((side * 8.9, -0.6, 71.4)))[0], on_(7.2, 70.6, True), on_(3.9, 69.5, True), on_(0, 69.2, True)]
        edge = [on_(6.5, 56.2), on_(8.9, 59.8), on_(11.2, 63.8), tree.find_nearest(V((side * 13.2, 0, 74)))[0], on_(10.4, 67.5, True), on_(5.5, 65.6, True), on_(0, 65.2, True)]
        F, E = (resample(spline(c, 16), 0.1) for c in (foot, edge))
        rows = []
        for k in range(n + 1):
            f, e = (c[round(k / n * (len(c) - 1))] for c in (F, E))
            h = float(np.interp(k / n * 6, range(7), [0.9, 1.7, 2.3, 2.7, 3.0, 3.2, 3.2]))
            away = V((e.x - f.x, e.y - f.y, 0)).normalized()
            lean = V((0, 0, 1)) - away * 0.22
            top = f + lean * h
            inner = [f - away * 0.14 - V((0, 0, 0.35)), f + lean * h * 0.45 - away * 0.1, f + lean * h * 0.82 - away * 0.04]
            roll = [top + away * 0.08 + V((0, 0, 0.12)), top + away * 0.42 + V((0, 0, 0.16)), top + away * 0.78 - V((0, 0, 0.1))]
            rows.append([tuple(p) for p in inner + roll + [roll[-1].lerp(e, q / m) + away * 0.55 * sin(pi * q / m) * (1 - q / m * 0.4) for q in range(1, m + 1)]])
        return np.array(rows)

    L, R = half(-1), half(1)
    A = np.concatenate([L, R[-2::-1]])  # left point, round the back, right point
    A[n, :, 0] = 0
    w = A.shape[1]
    for step in range(16):  # relax, then keep the fall clear of the cloth beneath it
        A[1:-1] = A[1:-1] * 0.5 + (A[:-2] + A[2:]) * 0.25
        for k in range(len(A)):
            for q in range(6, w):
                u, v = (q - 5) / m, V(A[k, q])
                near, nn, _, _ = tree.find_nearest(v)
                gap = 0.26 + 0.3 * (1 - u) - (v - near).dot(nn)
                if gap > 0:
                    A[k, q] += np.array(nn) * gap * 0.6
    quads = [(k * w + q, (k + 1) * w + q, (k + 1) * w + q + 1, k * w + q + 1) for k in range(len(A) - 1) for q in range(w - 1)]
    ob = mesh("collar", A.reshape(-1, 3).tolist(), quads, "base_rib", [(k * 0.045, q * 0.05) for k in range(len(A)) for q in range(w)], 180)
    modify(ob, "SOLIDIFY", thickness=0.22, offset=0)
    outward(ob)
    modify(ob, "BEVEL", width=0.06, segments=2, limit_method="ANGLE", angle_limit=1.0)
    smooth(ob, 60)
    ct = bvh([ob])
    path = [*A[1, 6:-1], *A[1:-1, -2], *A[-2, -2:5:-1]]
    skin = []
    for p in path:
        p = V(p)
        nn = tree.find_nearest(p)[1]
        skin.append(ct.find_nearest(p + nn * 0.5)[0])
    stitches(skin, lambda p: ct.find_nearest(p)[1], length=0.3, gap=0.13, r=0.028, mat="thread_tone", lift=0.01)


def cap():
    """Structured six-panel cap: 58 cm round, 7 cm pre-curved visor. The crown rim follows the arch of the visor."""
    A, B, H, K = 8.5, 10.1, 11.4, 8.2
    visor = lambda x, y: 1.9 - 0.036 * x * x + 0.13 * (y + B)  # a sheet bent round one axis, nose down
    ease = lambda t: max(0.0, min(1.0, t)) ** 2 * (3 - 2 * max(0.0, min(1.0, t)))
    speed = lambda az: math.hypot(A * sin(az), B * cos(az))

    def dome(az, f, inset=0.0):
        """f: 0 at the rim plane, 1 at the crown. az = -90 deg is the front."""
        s = f * pi / 2
        c, z = max(1e-6, cos(s)), sin(s)
        front = 0.5 - 0.5 * sin(az)
        r = c ** (0.82 - 0.22 * ease(front))  # stiff upright front panels, softer sloping back
        near = (az - pi / 2 + pi / 6) % (pi / 3) - pi / 6  # nearest panel seam
        d = near * speed(az) * r
        up = min(1, f * 6) * min(1, r * 3)
        bump = -0.13 * math.exp(-((d / 0.09) ** 2)) + 0.045 * math.exp(-(((abs(d) - 0.33) / 0.2) ** 2)) * (1 + 0.8 * noise.noise(V((z * 14, az * 3, 2))))
        soft = (0.42 - 0.34 * ease(front * 1.4)) * noise.noise(V((cos(az) * 2.2, sin(az) * 2.2, z * 2.6))) + 0.05 * noise.noise(V((cos(az) * 7, sin(az) * 7, z * 6)))
        k = r * (1 - inset / 9) + (bump + soft) * up / 9
        return V((A * k * cos(az), B * k * sin(az), (H - inset) * z))

    def rim(az):
        x, y = A * cos(az), B * sin(az)
        z = 0.0
        if y < 0:
            z = max(0.0, visor(x, y)) * ease((A - abs(x)) / 0.7)
        elif abs(x) < 3.6:
            z = max(0, 1 - (x / 3.6) ** 2) ** 0.5 * 4.4
        return math.asin(min(1, z / H)) / (pi / 2)

    for inset, mat, n, m in ((0, "base_twill", 44, 40), (0.16, "lining", 12, 12)):
        verts, uv, cols = [], [], 6 * n
        for i in range(cols + 1):
            t = i / n % 1
            az = pi / 2 + pi / 3 * (i // n + t - 0.86 * sin(2 * pi * t) / (2 * pi))  # columns crowd towards the seams
            f0 = rim(az)
            for j in range(m + 1):
                f = f0 + (1 - f0) * (j / m)
                verts.append(dome(az, min(f, 0.9995), inset))
                uv.append((az * 0.9, f * 1.6))
        faces = [(i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(cols) for j in range(m)]
        ob = mesh("dome", verts, [f[::-1] for f in faces] if inset else faces, mat, uv, 80)
        modify(ob, "WELD", merge_threshold=0.002)
        if not inset:
            crown = ob
    out = lambda p: V((p.x / A**2, p.y / B**2, p.z / H**2 * 0.8))
    from mathutils import Matrix
    for k in range(6):
        az = pi / 2 + k * pi / 3
        lo = rim(az) + 0.02
        for d in (-0.33, 0.33):
            row = []
            for j in range(61):
                f = lo + (0.945 - lo) * j / 60
                r = max(0.12, math.hypot(*(dome(az, f).xy)) / math.hypot(A * cos(az), B * sin(az)))
                row.append(dome(az + d / (speed(az) * r), f))
            stitches(row, out, length=0.24, gap=0.12, r=0.026, mat="thread_tone", lift=0.012)
        e = dome(az + pi / 6, 0.60)
        nn = out(e).normalized()
        ring(e + nn * 0.02, 0.25, 0.075, "thread_tone", nn, 28, 8)
        hole = lathe([(0, 0.0), (0.22, 0.0)], "dark", 20)
        hole.data.transform(Matrix.Translation(e + nn * 0.045) @ nn.to_track_quat("Z", "Y").to_matrix().to_4x4())
    move(lathe([(0.7, -0.2), (0.78, -0.02)] + [(0.78 * cos(a), 0.44 * sin(a)) for a in (pi / 2 * k / 8 for k in range(8))] + [(0, 0.44)], "base_twill", 36), (0, 0, H + 0.04))
    # Bound rim, its topstitch, and the adjuster strap over the back opening.
    ring_at = lambda up: [dome(az, min(0.99, rim(az) + up)) for az in (pi / 2 + 2 * pi * i / 220 for i in range(220))]
    tube(ring_at(0), 0.11, "base_twill", True, 8)
    stitches(ring_at(0.045), out, length=0.24, gap=0.12, r=0.024, mat="thread_tone", closed=True, lift=0.012)
    strap = [V(((A + 0.14) * cos(a), (B + 0.14) * sin(a), 0.85)) for a in (pi / 2 + (k / 24 - 0.5) * 1.06 for k in range(25))]
    ribbon(strap, 1.5, 0.16, "base_twill", lambda i, t: (0, 0, 1))
    move(plate(rect(2.0, 1.9, 0.2), 0.16, "brass", 0.05, [rect(1.2, 1.2, 0.1)[::-1]]), (1.6, B + 0.16, 0.85), (0, 0, -9))

    # Visor: drafted flat as a pattern piece, then bent.
    half = [(K, -B * math.sqrt(1 - (K / A) ** 2) - 0.05), (8.3, -4.2), (8.75, -6.4), (9.1, -9.2), (8.5, -12.2), (6.5, -14.9), (3.4, -16.6), (0, -17.1)]
    outer = resample(spline([(x, y, 0) for x, y in half] + [(-x, y, 0) for x, y in half[-2::-1]], 14), 0.2)
    nu, nv = 96, 22
    a0 = math.acos(K / A)
    verts, uv = [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            q = outer[round(i / nu * (len(outer) - 1))]
            a = -a0 - (pi - 2 * a0) * i / nu
            p = V((A * 0.985 * cos(a), B * 0.985 * sin(a), 0)).lerp(q, j / nv)
            verts.append(V((p.x, p.y, visor(p.x, p.y))))
            uv.append((p.x / 10, p.y / 10))
    k = nu + 1
    b = mesh("visor", verts, [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(nv) for i in range(nu)], "base_twill", uv, 60)
    if b.data.polygons[nu * nv // 2].normal.z < 0:
        b.data.flip_normals()
    modify(b, "SOLIDIFY", thickness=0.3, offset=-1)
    bend = lambda p, dz=0.0: V((p.x, p.y, visor(p.x, p.y) + dz))
    tube([bend(p, -0.15) for p in outer], 0.17, "base_twill", n=10)
    for row in range(6):  # rows run parallel to the edge until they meet the crown
        gap, line = 0.42 + 0.82 * row, []
        for i in range(1, len(outer) - 1):
            t = (outer[i + 1] - outer[i - 1]).normalized()
            p = outer[i] + V((t.y, -t.x, 0)) * gap
            clear = min((p - o).length for o in outer) > gap - 0.03
            if clear and (p.x / A) ** 2 + (p.y / B) ** 2 > 1.05:
                line.append(bend(p))
        stitches(line, (0, 0, 1), length=0.26, gap=0.13, r=0.026, mat="thread_tone", lift=0.012)
    project([crown], 0, 5.75, 11, 5, 48, 24, 0.045, soft=2)
    # Rest on the two sides of the visor and the back of the rim, as a cap does on a table.
    for ob in bpy.context.scene.objects:
        move(ob, rot=(3.0, 0, 0))
    return 4.0


def pouch():
    W, H = 20, 12.6
    n, m = 90, 58

    def surf(x, z, s):
        u, v = min(1, abs(2 * x / W)), min(1, abs(2 * z / H))
        fat = (1 - u**5) * (1 - v**4)
        c = noise.fractal(V((x * 0.33, z * 0.33, 3 * s)), 1, 2, 4) * 0.16 * min(1, fat * 3)
        return s * (0.10 + 0.95 * fat**0.8 + c)

    shape = rect(W, H, 1.1, 10)
    body = []
    for s in (-1, 1):
        verts, uv = [], []
        for j in range(m + 1):
            z = (j / m - 0.5) * H
            # Rounded bottom corners.
            cut = max(0, 1.4 - (z + H / 2))
            half = W / 2 - (1.4 - math.sqrt(max(0, 1.4**2 - cut**2)))
            for i in range(n + 1):
                x = (2 * i / n - 1) * half
                verts.append((x, surf(x, z, s), z)), uv.append((x / 10 + s * 0.31, z / 10))
        k = n + 1
        f = [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(m) for i in range(n)]
        body.append(mesh("body", verts, f if s < 0 else [q[::-1] for q in f], "recycled", uv, 70))
    tree = bvh(body[:1])
    y = lambda x, z: tree.ray_cast(V((x, -50, z)), V((0, 1, 0)))[0]
    # Welded edge and running stitch.
    r = [(-W / 2, H / 2, 0), (-W / 2, -H / 2, 1.5), (W / 2, -H / 2, 1.5), (W / 2, H / 2, 0)]
    edge = resample([(p[0] * 0.999, 0, p[1]) for p in rounded(r, 10)], 0.4)
    sweep(edge, [tuple(q) for q in rect(0.34, 0.3, 0.12, 3)], "recycled", side=lambda i, t: (0, 1, 0))
    inner = resample([(p[0], 0, p[1]) for p in rounded([(-W / 2 + 0.55, H / 2 - 0.9, 0), (-W / 2 + 0.55, -H / 2 + 0.55, 1.1), (W / 2 - 0.55, -H / 2 + 0.55, 1.1), (W / 2 - 0.55, H / 2 - 0.9, 0)], 10)], 0.2)
    top = resample([(-W / 2 + 0.55, 0, H / 2 - 0.55), (W / 2 - 0.55, 0, H / 2 - 0.55)], 0.2)
    for path in (inner, top):
        stitches([q for q in (y(p.x, p.z) for p in path) if q], (0, -1, 0), length=0.32, gap=0.14, r=0.042, mat="thread_dark", lift=0.02)
    # Zip: tape, two rows of teeth, slider and knotted cord.
    zt = H / 2
    sx = zipper(W, zt)
    cord = spline([(sx, -0.4, zt + 1.15), (sx + 0.5, -0.6, zt + 1.75), (sx + 1.6, -0.5, zt + 2.2), (sx + 2.6, -0.4, zt + 2.0), (sx + 3.1, -0.35, zt + 2.3), (sx + 2.75, -0.1, zt + 2.65), (sx + 2.45, -0.45, zt + 2.2), (sx + 3.3, -0.3, zt + 1.9), (sx + 4.3, -0.5, zt + 2.25)], 9)
    tube(cord, 0.14, "cord", n=10)
    tube([p + V((0.05, 0.25, -0.12)) for p in cord[:34]], 0.14, "cord", n=10)
    # Sewn canvas label.
    label = project([], 0, -0.5, 13, 7, 40, 24, 0.10, "label", tree, "label", soft=30)
    lt = bvh([label])
    modify(label, "SOLIDIFY", thickness=0.12, offset=-1)
    frame = resample([(p[0], 0, p[1] - 0.5) for p in rect(12.55, 6.55, 0.15)], 0.2, True)
    stitches([lt.ray_cast(V((p.x, -50, p.z)), V((0, 1, 0)))[0] for p in frame], (0, -1, 0), length=0.3, gap=0.13, r=0.036, mat="thread_dark", closed=True, lift=0.02)
    project([], 0, -0.5, 12, 6, 40, 24, 0.03, tree=lt)
    return 1.6


def rim(slab, mat):
    """Give the cut edge of a slab its own material."""
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(slab.data)
    edge = bm.copy()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.normal.y) < 0.97], context="FACES")
    bmesh.ops.delete(edge, geom=[f for f in edge.faces if abs(f.normal.y) >= 0.97], context="FACES")
    me = slab.data.copy()
    bm.to_mesh(slab.data), edge.to_mesh(me)
    me.materials.clear(), me.materials.append(material(mat))
    bpy.context.collection.objects.link(bpy.data.objects.new("edge", me))


def keychain():
    s, t = 5.8, 0.42
    o = rounded([(-s / 2, 0, 0.8), (s / 2, 0, 0.8), (s / 2, s, 0.8), (0.95, s, 0.35), (0.72, s + 1.15, 0.7), (-0.72, s + 1.15, 0.7), (-0.95, s, 0.35), (-s / 2, s, 0.8)], 10)
    hole = [(0.24 * cos(a), s + 0.55 - 0.24 * sin(a)) for a in (2 * pi * k / 24 for k in range(24))]
    slab = plate(o, t, "clear", 0.07, [hole], 4)
    rim(slab, "clear_edge")
    p = flat_print(rect(5, 5, 0), -t / 2 - 0.012, 5, 5)
    move(p, (0, 0, s / 2))
    ring((0, 0, s + 0.95), 0.44, 0.07, "steel", (1, 0, 0), 32, 10)
    chain([(0, 0, s + 1.6), (0, 0, s + 3.6)], link=0.66, r=0.068)
    keyring((0, 0, s + 5.35), 1.6, normal=(0.25, 1, 0))


def neckpillow():
    R, th = 9.2, 4.75

    def frame(f):
        a = math.radians(-58 + 296 * f)  # opening at the bottom, arc over the top
        c = V((R * cos(a), 0, R * 1.06 * sin(a)))
        e = min(f, 1 - f) * 296 / 180 * pi * R / 4.6  # rounded ends
        rad = th * math.sqrt(max(0, 1 - (1 - min(1, e)) ** 2)) * (1 + 0.05 * sin(a))
        return a, c, rad

    n, m = 240, 104
    verts, uv = [], []
    for i in range(n + 1):
        f = 0.5 - 0.5 * cos(pi * i / n)
        f = 0.55 * f + 0.45 * i / n
        a, c, rad = frame(f)
        for j in range(m + 1):
            b = 2 * pi * j / m
            # Pinched where the two halves are sewn together.
            pinch = 1 - 0.045 * math.exp(-((abs(sin(b)) / 0.10) ** 2))
            d = V((cos(a), 0, sin(a))) * cos(b) * pinch + V((0, -1, 0)) * sin(b) * 0.88
            p = c + d * rad
            w = noise.fractal(p / 4.2, 1, 2, 3) * 0.16 + noise.noise(p / 1.3) * 0.045
            verts.append(p + d * w * min(1, rad / 2)), uv.append((f * 4.6, b * th / 10))
    k = m + 1
    body = mesh("body", verts, [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(n) for j in range(m)], "base_plush", uv, 120)
    modify(body, "WELD", merge_threshold=0.004)
    body.data.update()
    # The patch sits where the arc faces forward; its seam pulls the plush in and the pile swells around it.
    zc = R * 1.06 - 0.7
    for v, nn in [(v, v.normal.copy()) for v in body.data.vertices if v.co.y < 0]:
        dx, dz = abs(v.co.x) - 4.85, abs(v.co.z - zc) - 2.85
        edge = math.hypot(max(dx, 0), max(dz, 0)) + min(max(dx, dz), 0)
        v.co += nn * (0.2 * math.exp(-(((edge - 0.55) / 0.4) ** 2)) - 0.14 * math.exp(-(((edge + 0.15) / 0.45) ** 2)))
    body.data.update()
    tree = bvh([body])
    # Two webbing straps, each sewn into a lobe, overlapping under a press stud.
    z = -7.7
    tip = lambda f: 1 - 0.45 * max(0.0, (f - 0.965) / 0.035) ** 2
    under = spline([(5.8, 0.1, z + 0.35), (3.2, -0.12, z + 0.05), (1.4, -0.2, z - 0.16), (0, -0.22, z - 0.2), (-1.5, -0.2, z - 0.17)], 14)
    over = spline([(-5.8, 0.1, z + 0.35), (-3.2, -0.16, z + 0.05), (-1.6, -0.4, z - 0.15), (0, -0.44, z - 0.2), (1.7, -0.41, z - 0.15)], 14)
    for path in (under, over):
        sweep(path, [tuple(p) for p in rect(2.0, 0.17, 0.07, 3)], "base_webbing", side=lambda i, t: (0, -0.05, 1), scale=tip, angle=50)
    face = lambda p, dz: V((p.x, p.y - 0.085, p.z + dz))
    for dz in (-0.8, 0.8):
        stitches([face(p, dz) for p in over if p.x < 1.45], (0, -1, 0), length=0.2, gap=0.1, r=0.024, mat="thread_tone", lift=0.01)
    stitches([V((1.4, -0.5, z - 0.17 + 0.8 * k / 8)) for k in range(-8, 9)], (0, -1, 0), length=0.2, gap=0.1, r=0.024, mat="thread_tone", lift=0.01)
    stud = lathe(rounded([(0, 0, 0), (0.6, 0, 0.02), (0.6, 0.06, 0.04), (0.48, 0.15, 0.03), (0.4, 0.14, 0.08), (0.22, 0.27, 0.1), (0, 0.3, 0)], 6), "brass", 40)
    move(stud, (0.1, -0.51, z - 0.2), (90, 0, 0))
    patch = project([], 0, zc, 9.7, 5.7, 60, 36, 0.06, "patch", tree, "patch", soft=2)
    pt = bvh([patch])
    modify(patch, "SOLIDIFY", thickness=0.14, offset=-1)
    fr = resample([(p[0], 0, p[1] + zc) for p in rect(9.35, 5.35, 0.12)], 0.2, True)
    q = [pt.ray_cast(V((p.x, -50, p.z)), V((0, 1, 0)))[0] for p in fr]
    stitches(q, (0, -1, 0), length=0.3, gap=0.13, r=0.034, mat="thread_tone", closed=True, lift=0.02)
    project([], 0, zc, 9, 5, 40, 24, 0.03, tree=pt)
    return 4.0


def elephant():
    # Plinth with an engraved plaque.
    move(plate(rect(15, 9, 0.35), 0.6, "walnut", 0.1), (0, 0, 0.3), (90, 0, 0))
    move(plate(rect(14, 8, 0.3), 3.4, "walnut", 0.12), (0, 0, 2.2), (90, 0, 0))
    move(plate(rect(8.6, 3.0 + 0.3, 0.12), 0.12, "plaque", 0.04), (0, -4.03, 2.2))
    p = flat_print(rect(8, 3, 0), -4.105, 8, 3)
    move(p, (0, 0, 2.2))
    # Body from fused volumes, walking to the left, then cut into facets.
    z0 = 3.9
    balls = [((1.0, 0, z0 + 6.2), (3.9, 2.45, 2.75)), ((-1.3, 0, z0 + 6.7), (2.4, 2.2, 2.5)), ((3.0, 0, z0 + 6.0), (2.4, 2.3, 2.6)),
             ((-4.3, 0, z0 + 8.3), (1.95, 1.65, 2.05)), ((-4.0, 0, z0 + 9.6), (1.35, 1.2, 1.1)), ((6.55, 0, z0 + 3.9), (0.34, 0.34, 0.6))]
    balls += limb([(-5.4, 0, z0 + 7.9), (-6.7, 0, z0 + 6.3), (-7.0, 0, z0 + 4.2), (-7.1, 0, z0 + 2.5), (-7.9, 0, z0 + 1.5), (-8.9, 0, z0 + 1.9), (-9.0, 0, z0 + 2.7)], [1.35, 1.05, 0.82, 0.66, 0.55, 0.47, 0.4])
    for x, y, dx in ((-1.9, -1.15, -0.5), (-1.3, 1.15, 0.5), (3.5, -1.2, 0.35), (4.0, 1.2, -0.4)):
        balls += limb([(x, y, z0 + 5.2), (x + dx * 0.5, y, z0 + 2.8), (x + dx, y, z0 + 0.95)], [1.5, 1.12, 1.1])
        balls.append(((x + dx - 0.12, y, z0 + 0.55), (1.28, 1.2, 0.62)))
    balls += limb([(5.2, 0, z0 + 7.2), (6.2, 0, z0 + 6.2), (6.5, 0, z0 + 4.4)], [0.5, 0.3, 0.24])
    body = blob(balls, "base_resin")
    # Feet stand flat on the plinth.
    for v in body.data.vertices:
        v.co.z = max(v.co.z, z0)
    modify(body, "DECIMATE", ratio=780 / max(1, len(body.data.polygons) * 2))
    # Ears: folded plates.
    parts = [body]
    for s in (-1, 1):
        e = [(-4.3, 1.55, z0 + 9.9), (-2.7, 2.7, z0 + 10.3), (-1.5, 3.0, z0 + 8.9), (-1.7, 2.7, z0 + 6.8), (-3.0, 2.2, z0 + 5.3), (-3.9, 1.75, z0 + 6.6), (-4.35, 1.5, z0 + 8.3), (-2.7, 2.35, z0 + 8.2)]
        vs = [(a, b * s, c) for a, b, c in e]
        fs = [(i, (i + 1) % 7, 7) for i in range(7)]
        ear = mesh("ear", vs, fs if s > 0 else [f[::-1] for f in fs], "base_resin")
        ear.data.flip_normals()
        modify(ear, "SOLIDIFY", thickness=0.34, offset=0)
        parts.append(ear)
        eye = lathe([(0.2 * sin(a), 0.2 * -cos(a)) for a in (pi * k / 10 for k in range(11))], "dark", 20)
        hit = bvh([body]).ray_cast(V((-5.35, 20 * s, z0 + 8.55)), V((0, -s, 0)))
        move(eye, hit[0])
        tusk = spline([(-5.5, 0.85 * s, z0 + 7.0), (-6.2, 1.2 * s, z0 + 5.9), (-7.1, 1.3 * s, z0 + 5.6)], 8)
        tube(tusk, 0.24, "ivory", n=12, scale=lambda f: 1.02 - 0.8 * f**1.5)
    for ob in parts:
        # Chamfer the facet edges so they catch light, and vary their tone.
        modify(ob, "BEVEL", width=0.035, segments=1, limit_method="ANGLE", angle_limit=math.radians(6))
        me = ob.data
        me.shade_flat()
        box_uv(ob)
        c = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        for q in me.polygons:
            t = random.uniform(0.74, 1.0) if q.area > 0.05 else 1.0
            for l in q.loop_indices:
                c.data[l].color = (t, t, t, 1)
    return 3.0


def zipper(W, zt):
    """Closed zip along X: tape, two rows of teeth and the slider. Returns the slider position."""
    move(plate(rect(W - 0.5, 1.0, 0.1), 0.12, "tape", 0.03), (0, 0, zt + 0.28))
    v, f = [], []
    for i in range(int(W * 6)):
        x = -W / 2 + 0.7 + i * (W - 1.4) / (int(W * 6) - 1)
        o = len(v)
        a, b, c = 0.055, 0.12, 0.10 if i % 2 else 0.06
        zc = zt + 0.72 + (0.05 if i % 2 else -0.05)
        v += [(x + sx * a, sy * b, zc + sz * c) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        f += [tuple(o + q for q in face) for face in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    mesh("teeth", v, f, "dark", angle=30)
    sx = -W / 2 + 1.7
    move(block(0.95, 0.75, 0.55, 0.18, "steel", 0.1), (sx, 0, zt + 0.72))
    ring((sx, -0.35, zt + 0.95), 0.27, 0.07, "steel", (1, 0, 0.2), 24, 8)
    return sx


def loft(fn, n, m, mat, angle=60, closed=True):
    """Surface fn(i / n round, j / m up) -> point, with UVs following its real size."""
    pts = [[V(fn(i / n, j / m)) for i in range(n + 1)] for j in range(m + 1)]
    girth = max(sum((a - b).length for a, b in zip(r, r[1:])) for r in pts)
    rise = [0.0]
    for j in range(m):
        rise.append(rise[-1] + (pts[j + 1][n // 4] - pts[j][n // 4]).length)
    k = n + 1
    ob = mesh("loft", [p for r in pts for p in r], [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(m) for i in range(n)], mat,
              [(i / n * girth / 10, rise[j] / 10) for j in range(m + 1) for i in range(k)], angle)
    if closed:
        modify(ob, "WELD", merge_threshold=0.0005)
        outward(ob)
        smooth(ob, angle)
    return ob


def sup(a, e):
    """Superellipse direction: e = 2 is a circle, larger is boxier."""
    c, s = cos(a), sin(a)
    return math.copysign(abs(c) ** (2 / e), c), math.copysign(abs(s) ** (2 / e), s)


def at(z, table):
    return float(np.interp(z, [p.x for p in table], [p.y for p in table]))


def curve2(pts):
    return spline([(a, b, 0) for a, b in pts], 10)


def paper(R, z, w, h):
    """Paper label round a cylinder, with the print on top."""
    ob = wrap_print(R, z, w + 0.6, h + 0.6, off=0.03)
    ob.name = "paper"
    ob.data.materials[0] = material("label_paper")
    wrap_print(R, z, w, h, off=0.045)


def bottle():
    R = 3.6
    lathe(rounded([(0, 0.15, 0), (2.8, 0.15, 0.05), (2.9, 0, 0.05), (3.2, 0, 0.12), (R, 0.7, 0.5), (R, 17.2, 1.6), (2.75, 18.9, 0.7), (2.75, 19.6, 0.05), (0, 19.6, 0)], 10), "base_powder")
    lathe([(2.62, 19.55), (2.72, 19.6), (2.72, 19.95), (2.6, 20.0)], "steel")
    lathe(rounded([(2.6, 19.95, 0), (3.02, 19.95, 0.12), (3.02, 22.3, 0.28), (0, 22.36, 0)], 8), "bamboo")
    # Bent handle, pinned to the sides of the lid.
    path = spline([(-3.1, 0, 20.7), (-3.35, 0, 22.4), (-2.9, 0, 24.6), (-1.5, 0, 25.9), (0, 0, 26.2), (1.5, 0, 25.9), (2.9, 0, 24.6), (3.35, 0, 22.4), (3.1, 0, 20.7)], 10)
    sweep(path, [tuple(p) for p in rect(1.25, 0.42, 0.18, 5)], "bamboo", side=lambda i, t: (0, 1, 0))
    for s in (-1, 1):
        move(lathe(rounded([(0, 0, 0), (0.36, 0, 0.05), (0.36, 0.2, 0.08), (0, 0.22, 0)], 4), "steel", 24), (s * 3.3, 0, 20.9), (0, s * 90, 0))
    wrap_print(R, 9, 10, 10)


def candle():
    R = 4.0
    lathe(rounded([(0, 0.3, 0), (2.9, 0.3, 0.05), (3.0, 0, 0.05), (3.3, 0, 0.1), (R, 0.6, 0.55), (R, 8.8, 0.14), (R - 0.32, 8.8, 0.14), (R - 0.34, 6.6, 0.1), (0, 6.6, 0)], 8), "base_ceramic")
    lathe([(3.68, 7.34), (3.45, 7.18), (2.8, 7.12), (1.2, 7.13), (0.4, 7.06), (0, 7.05)], "wax")
    tube(spline([(0, 0, 6.9), (0.02, 0, 7.6), (0.1, -0.03, 8.1)], 6), 0.09, "ivory", n=8)
    tube([(0.1, -0.03, 8.1), (0.15, -0.05, 8.35)], 0.095, "dark", n=8)
    lid = plate(circle(4.15, 96), 0.9, "maple", 0.16)
    move(lid, (5.2, 4.65, 4.17), (10, 0, 0))  # leans against the back of the glass without entering it
    wrap_print(R, 4.35, 7, 5.5)
    return 1.0


def diffuser():
    R = 3.7
    lathe(rounded([(0, 0.25, 0), (2.9, 0.2, 0.1), (3.1, 0, 0.1), (R, 0.25, 0.4), (R, 7.6, 1.7), (1.35, 9.0, 0.7), (1.35, 10.2, 0.05), (1.0, 10.2, 0.05), (1.0, 9.0, 0)], 10), "amber")
    lathe([(0, 0.5), (3.3, 0.55), (3.45, 0.9), (3.45, 5.8), (0, 5.8)], "oil")
    lathe(rounded([(1.3, 9.35, 0), (1.62, 9.35, 0.08), (1.62, 10.35, 0.12), (0.8, 10.4, 0.05), (0.75, 10.2, 0)], 5), "dark")
    for i in range(8):
        a = 2 * pi * i / 8 + 0.35
        lean = 3.4 + 1.3 * ((i * 5) % 3)
        tube([(-0.35 * cos(a) * 3, -0.35 * sin(a) * 2, 0.9), (0.45 * cos(a), 0.45 * sin(a), 10.3), (lean * cos(a), lean * 0.7 * sin(a), 21.5 + (i * 3) % 4 * 0.5)], 0.15, "reed", n=8)
    paper(R, 3.9, 5.6, 4.4)
    return 2.2


def serut():
    H = 21.5
    wide = curve2([(0, 7.3), (1.6, 8.3), (7, 8.7), (12, 8.2), (15, 6.3), (17, 3.5), (18.4, 3.9), (21.5, 5.4)])
    deep = curve2([(0, 0.12), (1.6, 2.6), (6, 3.9), (12, 3.5), (15, 2.9), (17, 2.1), (18.4, 2.4), (21.5, 3.0)])

    def fn(a, t):
        z = H * t
        g = np.clip((z - 9.5) / 7.5, 0, 1) ** 1.6
        an = 2 * pi * a + pi / 2
        c, s = sup(an, 2.5)
        fold = g * 0.17 * sin(13 * an + 1.3 * sin(2 * an) + 0.05 * z) + g * 0.06 * sin(29 * an + 1)
        soft = 0.22 * noise.noise(V((c * 2.2, s * 2, z / 5))) * min(1, z / 3)
        return at(z, wide) * c * (1 + fold * 0.6) + soft, at(z, deep) * s * (1 + fold * 1.6) + soft, z + 0.35 * g * sin(5 * an) * t

    bag = loft(fn, 200, 64, "base_canvas", 80)
    for z, r in ((16.75, 0.2), (17.25, 0.2)):
        tube([(at(z, wide) * 1.05 * cos(a) + 0.02, at(z, deep) * 1.22 * sin(a), z) for a in (2 * pi * k / 72 for k in range(72))], r, "twine", True, 10)
    for s in (-1, 1):  # drawn ends with a knot and a frayed tip
        end = spline([(s * 3.4, -0.9, 17), (s * 4.9, -2.4, 16.5), (s * 6.3, -3.5, 14.2), (s * 6.6, -3.9, 11.4), (s * 6.9, -4.0, 9.4)], 10)
        tube(end, 0.2, "twine", n=10)
        blob([((s * 6.78, -3.97, 10.2), (0.42, 0.42, 0.5))], "twine", 0.1, 4)
        for k in range(7):
            tube([end[-1], end[-1] + V((0.16 * cos(k), 0.16 * sin(k), -0.95))], 0.05, "twine", n=5)
    project([bag], 0, 7.4, 9, 9, 30, 30, 0.06, soft=4)
    return 3.0


def towel():
    L, T, turns, c = 25, 0.8, 5.2, 5.6
    n = 300
    out, inn = [], []
    for i in range(n + 1):
        f = i / n
        a = 2 * pi * turns * f - 2.15  # the loose end lies underneath, at the back
        r = 0.9 + (5.5 - 0.9) * f
        out.append((r * cos(a), r * sin(a)))
        inn.append(((r - T * 0.93) * cos(a), (r - T * 0.93) * sin(a)))
    sec = out + inn[::-1]
    arc = [0.0]
    for p, q in zip(sec, sec[1:]):
        arc.append(arc[-1] + math.dist(p, q))
    k, m = len(sec), 26
    verts, uv = [], []
    for j in range(m + 1):
        x = (j / m - 0.5) * L
        for i, (y, z) in enumerate(sec):
            f = i / n if i <= n else (k - 1 - i) / n
            d = 1 + 0.02 * noise.noise(V((x / 4, y / 3, z / 3))) - 0.03 * math.exp(-(((abs(x) - 8) / 0.8) ** 2))  # twine bites in
            verts.append((x * (1 + 0.02 * sin(9 * f)), y * d, z * d + c)), uv.append((arc[i] / 10, x / 10))
    faces = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(m) for i in range(k)]
    for j, turn in ((0, 1), (m, -1)):
        faces += [(j * k + i, j * k + i + 1, j * k + k - 2 - i, j * k + k - 1 - i)[::turn] for i in range(n)]
    roll = mesh("roll", verts, faces, "base_waffle", uv, 50)
    outward(roll)
    smooth(roll, 50)
    outer = out[-int(n / turns) :]
    hug = lambda x, d: resample([(x, y * (1 + d / 5.4), c + z * (1 + d / 5.4)) for y, z in outer], 0.45, True)
    # Plain woven border: a flat ground for the embroidery.
    band = ribbon(hug(0, 0.04), 12.4, 0.1, "base_canvas", lambda i, t: (1, 0, 0), True)
    for s in (-1, 1):
        for o in (0, 0.36):
            tube(hug(s * 8 + o, 0.02), 0.17, "twine", True, 8)
    project([band], 0, c + 0.2, 10, 4.5, 40, 24, 0.05, soft=3)
    return 2.5


def sajadah():
    W, H, n, t = 19, 27, 5, 0.92
    path = []  # one mat folded back and forth
    for i in range(n):
        y, d = (i - (n - 1) / 2) * t, 1 if i % 2 == 0 else -1
        e = W / 2 - t / 2
        path += [(-d * e, y, H / 2), (d * e, y, H / 2)]
        if i < n - 1:
            path += [(d * (e + t / 2 * sin(a)), y + t / 2 * (1 - cos(a)), H / 2) for a in (pi * k / 8 for k in range(1, 8))]
    ribbon(resample(path, 0.3), H, t * 0.97, "base_plush", lambda i, tan: (0, 0, 1))
    f = -(n / 2) * t - 0.02

    def line(pts, w):  # the frame, left out where the paper band covers it
        loop = resample([(x, f, z) for x, z in pts], 0.5, True)
        for seen in (lambda p: p.z > 14.4, lambda p: p.z < 6.6):
            k = next(i for i in range(len(loop)) if seen(loop[i]) and not seen(loop[i - 1]))
            ribbon([p for p in loop[k:] + loop[:k] if seen(p)], w, 0.06, "thread_tone", lambda i, tan: tan.cross(V((0, 1, 0))))

    for d, w in ((1.1, 0.5), (1.9, 0.14), (2.3, 0.14)):
        line([(p.x, p.y + H / 2) for p in rect(W - 2 * d, H - 2 * d, 0.25, 4)], w)
    # Mihrab arch above the paper band.
    arch = curve2([(-5.2, 14), (-5.2, 19.6), (-4.4, 21.4), (-2.2, 22.7), (0, 24.0), (2.2, 22.7), (4.4, 21.4), (5.2, 19.6), (5.2, 14)])
    for q, w in ((1.0, 0.34), (0.82, 0.12)):
        ribbon([(p.x * q, f, 14 + (p.y - 14) * q) for p in arch], w, 0.06, "thread_tone", lambda i, tan: tan.cross(V((0, 1, 0))))
    # Paper band pulled tight round the stack, folds included.
    from mathutils.geometry import convex_hull_2d
    r = t * 0.97 / 2 + 0.15
    ring_ = [V((p[0] + r * cos(a), p[1] + r * sin(a))) for p in path for a in (2 * pi * k / 24 for k in range(24))]
    band = [ring_[k] for k in convex_hull_2d(ring_)]
    ribbon(resample([(p.x, p.y, 10.5) for p in band], 0.2, True), 8.5, 0.05, "label_paper", lambda i, tan: (0, 0, 1), True)
    move(flat_print(rect(13, 6.5, 0), min(p.y for p in band) - 0.045, 13, 6.5), (0, 0, 10.5))
    return 2.2


def board():
    out = rounded([(-9, 0, 1.8), (9, 0, 1.8), (9, 21.5, 3.2), (2.3, 24.2, 2.4), (1.9, 31.5, 1.85), (-1.9, 31.5, 1.85), (-2.3, 24.2, 2.4), (-9, 21.5, 3.2)], 12)
    hole = [(0.62 * cos(a), 29.7 - 0.62 * sin(a)) for a in (2 * pi * k / 32 for k in range(32))]
    plate(out, 1.7, "maple", 0.26, [hole], 5)
    for k in (0, 0.22):
        tube(spline([(k, 0.0, 29.2), (k + 0.2, -1.1, 29.4), (k + 1.0, -1.25, 31.2), (k + 2.0, -0.5, 33.6), (k + 1.2, 0.2, 34.9), (k + 0.2, 0.8, 33.2), (k, 1.1, 30.6), (k, 0.6, 29.3)], 8, True), 0.13, "twine", True, 8)
    move(flat_print(rect(12, 12, 0), -0.862, 12, 12), (0, 0, 10.5))
    return 2.2


def wallet():
    """Card holder: three stepped slots sewn into one edge, the leather pressed out by the cards inside."""
    W, H, r, skin = 10.4, 7.6, 0.7, 0.1
    ease = lambda t: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, t)))
    wide = lambda z: W / 2 - r + math.sqrt(max(0, r * r - max(0, r - z, z - H + r) ** 2))
    scoop = lambda x, depth, half: depth * (0.5 + 0.5 * cos(pi * min(1, abs(x) / half))) ** 0.8
    tops = (lambda x: 4.9 - scoop(x, 0.8, 1.75), lambda x: 6.2 - scoop(x, 0.55, 1.75), lambda x: H - scoop(x, 0.4, 1.75))
    swell = lambda x, z: ease((0.8 - math.hypot(max(0, 1.25 - W / 2 + abs(x)), max(0, 1.25 - z))) / 0.4)  # flat along the seam, raised where a card lies
    face = lambda k, x, z: -(3 - k) * (skin + 0.1 * swell(x, z)) - (0.05 * swell(x, z) * cos(x * pi / W) * sin(pi * min(1, z / 4.9)) if k == 0 else 0)

    def sheet(top, y, side):
        cols, rows = [sin(pi / 2 * (2 * i / 64 - 1)) * 0.6 + (2 * i / 64 - 1) * 0.4 for i in range(65)], 34
        c, verts = skin / 2, []
        for j in range(rows + 1):
            v = j / rows
            v = 0.35 * (1 - cos(pi * v)) / 2 + 0.65 * v
            for u in cols:
                z = v * (top(u * W / 2) - c)
                verts.append((u * wide(z), y(u * wide(z), z), z))
        for a in (pi / 6 * k for k in range(1, 7)):  # over the turned edge
            for u in cols:
                z = top(u * W / 2) - c
                x = u * wide(z)
                verts.append((x, y(x, z) - side * c * (1 - cos(a)), z + c * sin(a)))
        for deep in (0.15, 0.5, 1.1):  # and a little way down inside
            for u in cols:
                z = top(u * W / 2) - c - deep
                x = u * wide(z)
                verts.append((x, y(x, z) - side * skin, z))
        n, m = len(cols), len(verts) // len(cols)
        order = (lambda *q: q) if side < 0 else (lambda *q: q[::-1])
        mesh("sheet", verts, [order(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(m - 1) for i in range(n - 1)], "base_leather", angle=60)

    for k, top in enumerate(tops):
        sheet(top, lambda x, z, k=k: face(k, x, z), -1)
    back = lambda x, z: skin + 0.1 * swell(x, z)
    sheet(tops[2], back, 1)
    front = lambda x, z: face(next((k for k, top in enumerate(tops) if z < top(x)), 2), x, z)

    # One painted edge closes all layers, from corner to corner.
    side = [(W / 2 - r + r * sin(a), H - r + r * cos(a)) for a in (pi / 2 * k / 12 for k in range(13))]
    half = side + [(W / 2, z) for z in (H - r - 0.05 * k for k in range(1, int((H - 2 * r) / 0.05)))] + [(W / 2 - r + r * cos(a), r - r * sin(a)) for a in (pi / 2 * k / 12 for k in range(13))]
    loop = half + [(-x, z) for x, z in half[::-1]]
    rows = []
    for i, (x, z) in enumerate(loop):
        a, b = loop[max(i - 1, 0)], loop[min(i + 1, len(loop) - 1)]
        out = V((b[1] - a[1], 0, a[0] - b[0])).normalized() * -1
        y0, y1, thin = front(x, z), back(x, z), ease(min(i, len(loop) - 1 - i) / 5)
        rows.append([V((x, (y0 + y1) / 2 - (y1 - y0 + 0.012) / 2 * cos(t), z)) + out * (0.07 * sin(t) * thin - 0.035 * cos(t) ** 8) for t in (pi * q / 10 for q in range(11))])
    edge = mesh("edge", [p for row in rows for p in row], [(i * 11 + q, i * 11 + q + 1, (i + 1) * 11 + q + 1, (i + 1) * 11 + q) for i in range(len(rows) - 1) for q in range(10)], "base_edge", angle=60)
    if sum(p.normal.x * p.center.x for p in edge.data.polygons) < 0:
        edge.data.flip_normals()

    # The seam runs all the way round, over every step, on both sides.
    g = 0.27
    ring_ = [(p.x, p.y) for p in rounded([(-W / 2 + g, g, r - g), (W / 2 - g, g, r - g), (W / 2 - g, H - g, r - g), (-W / 2 + g, H - g, r - g)], 10)]
    path = [(p.x, p.y - (scoop(p.x, 0.4, 1.75) if p.y > H - g - 0.01 else 0)) for p in resample([V((x, z)) for x, z in ring_], 0.04, True)]
    for y, n in ((front, -1), (back, 1)):
        stitches([V((x, y(x, z), z)) for x, z in path], (0, n, 0), length=0.24, gap=0.1, r=0.034, mat="thread_tone", closed=True, lift=0.012)

    for k, (x, top, y, mat) in enumerate(((0.05, 5.95, -0.45, "dark"), (-0.06, 7.2, -0.25, "ivory"), (0.04, 8.65, 0.0, "steel_brushed"))):
        move(plate(rect(8.56, 4.9, 0.3, 8), 0.076, mat, 0.02), (x, y, top - 2.45))
    w, h, n = 6.0, 3.2, 24
    grid = [(w * (i / n - 0.5), 2.3 + h * (j / n - 0.5)) for j in range(n + 1) for i in range(n + 1)]
    art = mesh("print", [(x, face(0, x, z) - 0.012, z) for x, z in grid], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], "print", [(x / w + 0.5, (z - 2.3) / h + 0.5) for x, z in grid])
    art.name = "print"
    return 0.9


def fan():
    r0, r1, folds, half, zp = 8.6, 21, 44, math.radians(74), 1.0
    spot = lambda r, a, y: (r * sin(a), y, zp + r * cos(a))
    verts, uv, m = [], [], 6
    for i in range(folds + 1):
        a = -half + 2 * half * i / folds
        for j in range(m + 1):
            r = r0 + (r1 - r0) * j / m
            verts.append(spot(r, a, (0.2 if i % 2 else -0.2) * (0.5 + 0.5 * r / r1) - 0.1)), uv.append((r / 10, a * 1.6))
    k = m + 1
    leaf = mesh("leaf", verts, [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1)[::-1] for i in range(folds) for j in range(m)], "base_leaf", uv, 5)
    if leaf.data.polygons[0].normal.y > 0:
        leaf.data.flip_normals()
    for i in range(folds // 2 + 1):
        a = -half + 2 * half * i / (folds // 2)
        side = V((cos(a), 0, -sin(a)))
        guard = i in (0, folds // 2)
        y = -0.42 if i == folds // 2 else 0.5 if i == 0 else 0.22 + 0.004 * i
        path = [V(spot(r, a, y)) for r in (-0.8, 0.4, r0 * 0.6, r0 + 0.6, r1 + (0.25 if guard else -0.6))]
        sweep(path, [tuple(p) for p in rect(1.15 if guard else 0.8, 0.26 if guard else 0.1, 0.05, 2)], "bamboo", side=lambda _, t, s=side: s, scale=lambda f: 0.75 + 0.4 * math.sin(pi * min(1, f * 1.25)) * (0.5 if guard else 1))
    ring((0, -0.62, zp), 0.24, 0.1, "brass", n=24, m=8)
    tube([(0, -0.62, zp), (0, 0.62, zp)], 0.22, "brass", n=16)
    project([leaf], 0, zp + 14.6, 11, 5.5, 110, 12, 0.03)
    return 1.6


def mirror():
    R = 3.7
    z = R
    plate_ = plate(circle(R, 96), 0.5, "bamboo", 0.12, res=4)
    move(plate_, (0, 0, z))
    x = 4.7
    move(plate(circle(R, 96), 0.42, "bamboo", 0.1, [[(p[0], -p[1]) for p in circle(R - 0.5, 96)]], 4), (x, 0.5, z))
    move(plate(circle(R - 0.46, 96), 0.14, "mirror", 0.02), (x, 0.52, z))
    move(plate(circle(R - 0.1, 96), 0.1, "bamboo", 0.02), (x, 0.66, z))
    move(lathe(rounded([(0, 0, 0), (0.3, 0, 0.05), (0.3, 0.1, 0.06), (0, 0.12, 0)], 4), "brass", 24), (R - 0.65, -0.24, z), (90, 0, 0))
    move(flat_print(rect(4.4, 4.4, 0), -0.262, 4.4, 4.4), (-0.25, 0, z))
    return 1.4


def stand():
    lean = -20
    slot = [(p.x, -p.y + 2.4) for p in rect(2.6, 1.0, 0.45, 8)]
    move(plate(rounded([(-3.7, 0, 0.4), (3.7, 0, 0.4), (3.7, 13.5, 1.1), (-3.7, 13.5, 1.1)], 10), 0.85, "bamboo", 0.14, [slot], 4), (0, 0, 0.5), (lean, 0, 0))
    move(plate(rounded([(-3.7, -3.6, 0.9), (3.7, -3.6, 0.9), (3.7, 6.2, 0.9), (-3.7, 6.2, 0.9)], 10), 0.85, "bamboo", 0.14, res=4), (0, 0, 0.43), (-90, 0, 0))
    move(plate(rect(7.4, 1.5, 0.35, 6), 0.8, "bamboo", 0.13, res=4), (0, -3.1, 1.5))
    move(flat_print(rect(5.6, 5.6, 0), -0.437, 5.6, 5.6), (0, 0, 0.5), (0, 0, 0))
    p = bpy.context.scene.objects["print"]
    move(p, (0, 0, -0.5)), move(p, (0, 0, 8.2)), move(p, (0, 0, 0.5), (lean, 0, 0))
    return 2.0


def vanity():
    W, H, D = 21, 13, 8

    def fn(a, t):
        an = 2 * pi * a + pi / 2
        v = -pi / 2 + pi * t
        cv, sv = sup(v, 5.5)
        c, s = sup(an, 5)
        soft = 0.3 * noise.fractal(V((c * 2.4, s * 2, sv * 2)), 1, 2, 3) * (0.4 + 0.6 * cv)
        return W / 2 * c * max(0, cv), D / 2 * s * max(0, cv) + soft * s, H / 2 * (1 + sv) - 0.35 * math.exp(-((c * 1.6) ** 2)) * t**6

    bag = loft(fn, 200, 90, "base_canvas", 70)
    # Piped edges on the front and back panels.
    tree = bvh([bag])
    for s in (-1, 1):
        rim = []
        for p in resample([(q.x, 0, q.y + H / 2) for q in rect(W * 0.955, H * 0.93, 2.0, 10)], 0.35, True):
            h = tree.ray_cast(V((p.x, s * 60, p.z)), V((0, -s, 0)))
            if h[0]:
                rim.append(h[0])
        tube(rim, 0.17, "base_webbing", True, 8)
    zipper(W - 5, H - 0.55)
    # Side carry loop and leather tab.
    ribbon(spline([(W / 2 - 0.3, -0.2, 10.4), (W / 2 + 0.9, -0.3, 10.2), (W / 2 + 2.6, -0.8, 8.0), (W / 2 + 2.7, -1.0, 5.0), (W / 2 + 1.0, -0.4, 3.0), (W / 2 - 0.3, -0.2, 2.8)], 10), 1.5, 0.2, "base_webbing", lambda i, t: (0, 1, 0))
    project([bag], 0, 6.2, 12, 6, 40, 24, 0.06, soft=4)
    return 2.6


def bow(c, s, r=0.11):
    """Twine bow: two loops, two loose ends and a knot."""
    c = V(c)
    for m in (-1, 1):
        tube(spline([c, c + V((m * 0.5, -0.25, 0.32)) * s, c + V((m * 1.05, -0.3, 0.3)) * s, c + V((m * 1.12, -0.2, -0.05)) * s, c + V((m * 0.55, -0.12, -0.1)) * s, c], 8), r, "twine", n=8)
        tube(spline([c, c + V((m * 0.3, -0.25, -0.4)) * s, c + V((m * 0.5, -0.12, -0.95)) * s, c + V((m * 0.62, -0.1, -1.3)) * s], 8), r, "twine", n=8)
    blob([(c, (r * 2.1, r * 1.9, r * 1.8))], "twine", 0.06, 3)


def added(make, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Run make(), then move everything it created."""
    before = set(bpy.context.scene.objects)
    make()
    for o in set(bpy.context.scene.objects) - before:
        move(o, loc, rot)


def drape(outline, tree, off, mat, thick=0.0, step=0.45):
    """Cloth piece of any outline laid on the front of a body."""
    pts, tris = panel(resample([V(p) for p in outline], step, True), step)
    hits = [tree.ray_cast(V((p.x, -90, p.y)), V((0, 1, 0)))[0] for p in pts]
    assert all(hits), "piece hangs over the edge"
    ob = mesh("drape", [h - V((0, off, 0)) for h in hits], tris, mat, angle=70)
    if sum(p.normal.y * p.area for p in ob.data.polygons) > 0:
        ob.data.flip_normals()
    if thick:
        modify(ob, "SOLIDIFY", thickness=thick, offset=-1)
        smooth(ob, 70)
    return ob


def pen():
    R = 0.65

    def one():
        lathe(rounded([(0, 0, 0), (0.1, 0, 0.03), (0.12, 0.35, 0.02), (0.3, 0.95, 0.1), (0.56, 1.75, 0.1), (0.58, 1.9, 0), (0, 1.9, 0)]), "steel", 48)
        lathe(rounded([(0, 1.9, 0), (0.59, 1.9, 0.03), (R, 2.7, 0.4), (R, 8.3, 0.04), (0, 8.3, 0)]), "base_metal", 64)
        lathe(rounded([(0, 8.28, 0), (R + 0.03, 8.28, 0.03), (R + 0.03, 8.58, 0.03), (0, 8.58, 0)]), "steel", 64)
        lathe(rounded([(0, 8.56, 0), (R, 8.56, 0.04), (0.57, 13.4, 0.08), (0, 13.4, 0)]), "base_metal", 64)
        lathe(rounded([(0, 13.4, 0), (0.5, 13.4, 0.03), (0.5, 13.75, 0.08), (0.27, 13.8, 0.03), (0.27, 14.6, 0.12), (0, 14.6, 0)]), "steel", 48)
        clip = spline([(0, 0.45, 13.55), (0, 0.82, 13.6), (0, 0.98, 13.2), (0, 0.9, 11.5), (0, 0.76, 9.8), (0, 0.86, 9.4)], 8)
        ribbon(clip, 0.38, 0.09, "steel", lambda i, t: (1, 0, 0))

    # Lying on the table, clip up and turned a little to the back.
    added(lambda: added(one, rot=(0, 0, 62)), (-7.3, 0, R), (0, 90, 0))
    added(lambda: added(one, rot=(0, 0, 75)), (-6.6, 2.0, R), (0, 90, 9))
    p = wrap_print(R, 0, 1.3, 5.2, 24)
    for l, co in zip(p.data.uv_layers[0].data, [p.data.vertices[l.vertex_index].co.copy() for l in p.data.loops]):
        a = math.atan2(co.y, co.x) + pi / 2
        l.uv = (co.z / 5.2 + 0.5, 0.5 - a * R / 1.3)
    move(p, rot=(0, 90, 0))
    move(p, (-7.3 + 5.45, 0, R), (-26, 0, 0))  # rolled up towards the viewer
    return 1.5


def usb():
    def stick(cap):
        move(plate(rect(5.2, 2.0, 0.16, 6), 0.9, "walnut", 0.07), (1.45, 0, 1.05))
        move(plate(rect(5.32, 2.1, 0.18, 6), 0.3, "steel_brushed", 0.04), (1.45, 0, 1.05))
        hole = [(p.x + 4.55, -p.y + 1.05) for p in rect(0.42, 1.1, 0.14, 5)]
        move(plate([(p.x + 4.35, p.y + 1.05) for p in rect(1.2, 1.7, 0.3, 6)], 0.26, "steel_brushed", 0.05, [hole]), (0, 0, 0))
        if cap:
            move(plate(rect(2.3, 2.1, 0.18, 6), 0.98, "steel_brushed", 0.08), (-2.34, 0, 1.05))
            return
        move(plate(rect(1.3, 1.24, 0.04, 2), 0.46, "steel_brushed", 0.03), (-1.75, 0, 1.05))
        for z in (0.72, 1.38):
            move(plate(rect(0.24, 0.26, 0.02, 2), 0.48, "dark", 0.01), (-1.8, 0, z))

    stick(True)
    added(lambda: stick(False), (1.6, 2.6, 0), (0, 0, -14))
    move(flat_print(rect(4.6, 1.5, 0), -0.465, 4.6, 1.5), (1.45, 0, 1.05))
    return 1.2


def strap():
    z = 1.3
    loop = spline([(6.4, -0.13, z), (3.5, -0.15, z), (0.5, -0.5, z), (-2.8, -1.15, z), (-5.3, -1.2, z), (-6.7, 0, z), (-5.3, 1.2, z), (-2.8, 1.15, z), (0.5, 0.5, z), (3.5, 0.15, z), (6.4, 0.13, z)], 12)
    sec = [tuple(p) for p in rect(2.4, 0.24, 0.1, 4)]
    band = sweep(loop, sec, "base_leather", side=lambda i, t: (0, 0, 1))
    front = resample([p for p in loop[: len(loop) // 2 - 8]], 0.1)
    for d in (-1.0, 1.0):
        stitches([p + V((0, -0.125, d)) for p in front], (0, -1, 0), length=0.24, gap=0.12, r=0.032, mat="thread_tone", lift=0.01)
    for y, turn in ((-0.25, 90), (0.25, -90)):
        move(lathe(rounded([(0, 0, 0), (0.42, 0, 0.05), (0.42, 0.06, 0.05), (0, 0.16, 0)], 5), "brass", 32), (5.5, y, z), (turn, 0, 0))
    # Leather keeper through the swivel ring, then the clip lying on its side.
    ribbon(spline([(6.0, -0.1, z), (6.9, -0.22, z), (7.55, 0, z), (6.9, 0.22, z), (6.0, 0.1, z)], 8), 1.0, 0.16, "base_leather", lambda i, t: (0, 0, 1))
    added(lambda: lobster(0, "brass"), (7.95, 0, z), (0, -90, 0))
    project([band], 1.6, z, 5.6, 1.6, 60, 12, 0.02)
    return 1.5


def woodtag():
    R = 2.8
    hole = [(0.26 * cos(a), R * 2 - 0.62 - 0.26 * sin(a)) for a in (2 * pi * k / 24 for k in range(24))]
    move(plate([(x, y + R) for x, y in circle(R, 96)], 0.62, "maple", 0.13, [hole], 4))
    ring((0, 0, R * 2 - 0.25), 0.46, 0.065, "brass", (1, 0, 0), 32, 10)
    chain([(0, 0, R * 2 + 0.45), (0, 0, R * 2 + 2.3)], "brass", 0.62, 0.065)
    keyring((0, 0, R * 2 + 3.9), 1.5, "brass", (0.25, 1, 0))
    move(flat_print(rect(3.6, 3.6, 0), -0.325, 3.6, 3.6), (0, 0, R - 0.35))
    return 1.2


def greeting():
    lean = (-13, 0, 0)
    W, H = 15.6, 11.0

    def envelope():
        move(plate(rect(W, H, 0.12, 4), 0.09, "kraft", 0.02), (0, 0, H / 2))
        # Pocket folds on the front, open flap behind.
        fold = [(-W / 2 + 0.05, 0.05), (W / 2 - 0.05, 0.05), (W / 2 - 0.05, H - 0.3), (1.2, H * 0.42), (-1.2, H * 0.42), (-W / 2 + 0.05, H - 0.3)]
        move(plate(rounded([(a, b, 0.3 if 0 < i < 5 and i not in (1, 2) else 0) for i, (a, b) in enumerate(fold)], 5), 0.05, "kraft", 0.01), (0, -0.08, 0))
        flap = plate(rounded([(-W / 2 + 0.1, H - 0.05, 0), (W / 2 - 0.1, H - 0.05, 0), (1.5, H + 5.6, 0.9), (-1.5, H + 5.6, 0.9)], 7), 0.05, "kraft", 0.015)
        move(flap, (0, 0.02, 0))

    added(envelope, (2.0, 2.0, 0), (-13, 0, -4))
    card_ = rect(14.8, 10.5, 0.1, 3)
    move(plate(card_, 0.075, "base_paper", 0.015), (-0.6, 0, 5.3), lean)
    # Embossed border, half sunk in the paper.
    for d in (0.42, 0.54):
        added(lambda: tube([(p.x, -0.034, p.y) for p in rect(14.8 - 2 * d, 10.5 - 2 * d, 0.2, 4)], 0.018, "thread_tone", True, 6), (-0.6, 0, 5.3), lean)
    move(flat_print(rect(13, 9, 0), -0.045, 13, 9), (-0.6, 0, 5.3), lean)
    return 2.5


def jar():
    R = 3.1
    lathe(rounded([(0, 0.35, 0), (2.4, 0.2, 0.2), (2.6, 0, 0.1), (R, 0.1, 0.5), (R, 7.0, 0.9), (2.45, 7.9, 0.4), (2.45, 8.5, 0.05), (2.75, 8.6, 0.15), (2.75, 9.0, 0.18), (2.25, 9.0, 0.1), (2.2, 7.8, 0.4)], 9), "clear")
    lathe(rounded([(0, 7.9, 0), (2.05, 7.9, 0.12), (2.3, 9.0, 0.02), (2.42, 9.9, 0.22), (0, 9.95, 0)], 6), "cork", 72)
    lathe([(0, 0.4), (1.6, 0.5), (1.95, 1.0), (1.95, 4.6), (1.4, 5.2), (0, 5.4)], "herb", 48)
    # Dried leaves and petals: curled slivers, heaped inside the glass.
    for mat, count, size, seed in (("herb", 1000, 0.8, 1), ("petal", 170, 0.8, 2), ("reed", 110, 0.8, 3)):
        r = random.Random(seed)
        v, f = [], []
        for _ in range(count):
            q, a = (R - 0.3) * r.random() ** 0.25, r.uniform(0, 2 * pi)
            c = V((q * cos(a), q * sin(a), 0.45 + r.random() ** 0.8 * (5.9 - 0.12 * q * q)))
            t = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 0.5))).normalized()
            s = t.orthogonal().normalized()
            n = t.cross(s)
            l, w, curl, o = size * r.uniform(0.6, 1.2) * 0.5, size * r.uniform(0.1, 0.3), r.uniform(0.05, 0.25), len(v)
            for x, y, z in ((-1, 0, 0), (-0.3, -1, 0.6), (-0.3, 1, 0.6), (0.45, -0.8, 0.7), (0.45, 0.8, 0.7), (1, 0, -0.3)):
                p = c + t * x * l + s * y * w + n * z * curl
                k = math.hypot(p.x, p.y)
                v.append(V((p.x * min(1, (R - 0.14) / k), p.y * min(1, (R - 0.14) / k), max(0.36, p.z))))
            f += [(o, o + 1, o + 2), (o + 1, o + 3, o + 4, o + 2), (o + 3, o + 5, o + 4)]
        mesh("leaves", v, f, mat, angle=50)
    for z in (8.05, 8.3):
        tube([(2.56 * cos(a), 2.56 * sin(a), z) for a in (2 * pi * k / 64 for k in range(64))], 0.11, "twine", True, 8)
    bow((0, -2.72, 8.15), 1.15, 0.09)
    paper(R, 3.7, 4.6, 3.6)
    return 1.6


def cup():
    lo, hi, top = 3.0, 4.25, 12.2
    k = (hi - lo) / top
    at_ = lambda z: lo + k * z
    lathe(rounded([(0, 0.35, 0), (lo - 0.35, 0.3, 0.1), (lo - 0.25, 0, 0.08), (lo, 0, 0.15), *((at_(z), z, 0) for z in (0.6, 1.2, 1.7, 2.2, 6.2, 6.7, 7.2, 8, 9, 10, 10.6, 11.2)), (hi, top, 0.05), (hi - 0.3, top, 0.05), (0, top - 0.1, 0)]), "base_speckle")
    # Lid: deep skirt, stepped crown and a sip opening.
    lathe(rounded([(hi - 0.05, 11.35, 0), (hi + 0.32, 11.35, 0.1), (hi + 0.36, 12.35, 0.22), (hi - 0.05, 12.5, 0.15), (hi - 0.28, 13.75, 0.3), (hi - 0.62, 13.78, 0.12), (hi - 0.75, 13.35, 0.2), (0, 13.3, 0)], 8), "base_speckle")
    sip = plate(rect(1.3, 0.42, 0.2, 6), 0.05, "dark", 0.02)
    move(sip, (0, -2.45, 13.36), (90, 0, 0))
    # Cork sleeve.
    lathe(rounded([(at_(1.9), 1.9, 0), (at_(1.9) + 0.32, 1.9, 0.08), (at_(6.5) + 0.32, 6.5, 0.08), (at_(6.5), 6.5, 0)], 5), "cork")
    wrap_print(at_(9.0), 9.0, 5.4, 3.8, slope=k)
    return 2.0


def coffeebag():
    W, H = 13.0, 20.5
    n, m = 96, 120
    deep = curve2([(0, 2.7), (1.2, 3.1), (5, 2.9), (10, 1.9), (14, 0.85), (16, 0.2), (17, 0.05), (H, 0.03)])

    def surf(x, z, s):
        u = min(1, abs(x) / (W / 2 - 0.65))
        fat = 1 - u**2.6
        d = at(z, deep)
        crease = noise.ridged_multi_fractal(V((x * 0.16 + 5 * s, z * 0.13, 2)), 1, 2, 3, 1, 1.6) * 0.2 + noise.noise(V((x * 0.7, z * 0.45, 7 * s))) * 0.07
        # Folds running down from the seal and up from the base.
        ray = 0.07 * sin(x * 2.1 + s) * math.exp(-(((z - 15) / 1.8) ** 2)) + 0.06 * sin(x * 1.7) * math.exp(-(((z - 1.2) / 1.2) ** 2))
        return s * (0.05 + d * fat + (crease + ray) * min(1, d) * min(1, fat * 2.5))

    half = lambda z: W / 2 - (0.9 - math.sqrt(max(0, 0.81 - max(0, 0.9 - (H - z), 0.9 - z) ** 2)))
    body = []
    for s in (-1, 1):
        verts, uv = [], []
        for j in range(m + 1):
            z = j / m * H
            for i in range(n + 1):
                x = (2 * i / n - 1) * half(z)
                verts.append((x, surf(x, z, s), z)), uv.append((x / 10 + s * 0.37, z / 10))
        k = n + 1
        f = [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(m) for i in range(n)]
        body.append(mesh("bag", verts, f if s < 0 else [q[::-1] for q in f], "base_kraft", uv, 75))
    xs = [(2 * i / n - 1) * half(0) for i in range(n + 1)]
    mesh("base", [(x, surf(x, 0, s), 0.02) for s in (-1, 1) for x in xs], [(i, i + n + 1, i + n + 2, i + 1) for i in range(n)], "base_kraft")
    front = bvh(body[:1])
    # Press-to-close ridges and the edge of the heat seal.
    for z, r in ((16.7, 0.07), (16.95, 0.07), (18.6, 0.03)):
        tube([(x, surf(x, z, -1) + 0.02, z) for x in (-W / 2 + 0.3 + (W - 0.6) * i / 60 for i in range(61))], r, "base_kraft", n=8)
    # Twine through a punched hole, tied in front with a wooden bead.
    c = V((0, -0.3, 18.2))
    tube(spline([c, (0.1, -0.2, 19.6), (0.05, 0.05, H + 0.12), (0, 0.25, 19.4), (0, 0.2, 18.2)], 8), 0.1, "twine", n=8)
    bow(c, 1.7, 0.1)
    y = surf(0, 15.4, -1) - 0.35
    tube(spline([c, (0.05, -0.4, 16.9), (0, y, 15.9)], 8), 0.1, "twine", n=8)
    move(lathe([(0.13, -0.42)] + [(0.52 * cos(a), 0.46 * sin(a)) for a in (pi * (i / 14 - 0.5) * 0.86 for i in range(15))] + [(0.13, 0.42)], "maple", 32), (0, y, 15.5))
    project(body[:1], 0, 7.6, 8.5, 9.5, 48, 54, 0.05, tree=front, soft=3)
    return 2.6


def soap():
    W, H, D = 9.4, 6.4, 3.2

    def fn(a, t):
        an = 2 * pi * a + pi / 2
        cv, sv = sup(-pi / 2 + pi * t, 11)
        c, s = sup(an, 11)
        wave = (0.16 * sin(c * 4.2 + 0.6) + 0.10 * noise.noise(V((c * 4, s * 2, 3)))) * max(0, sv) ** 6
        rough = 0.05 * noise.fractal(V((c * 5, s * 2, sv * 3)), 1, 2, 3)
        return W / 2 * c * max(0, cv) * (1 + rough * 0.3), (D / 2 + rough) * s * max(0, cv), H / 2 * (1 + sv) + wave

    tree = bvh([loft(fn, 180, 90, "soap", 50)])

    def skin(x, a, off):  # the wrapper is moulded on the bar itself, so it touches all the way round
        d = V((0, sin(a), cos(a)))
        q, nn = tree.ray_cast(V((x, 0, H / 2)) + d * 9, -d)[:2]
        return q + V((0, nn.y, nn.z)).normalized() * off

    m, n = 46, 200
    xs = [-3.1 + 6.9 * i / m for i in range(m + 1)]
    G = np.array([[tuple(skin(x, 2 * pi * k / n, 0.035)) for k in range(n)] for x in xs])
    for _ in range(12):  # paper bridges the smallest dents but never sinks into the bar
        G[1:-1] = G[1:-1] * 0.5 + (G[:-2] + G[2:]) * 0.25
        G = G * 0.5 + (np.roll(G, 1, 1) + np.roll(G, -1, 1)) * 0.25
        for q in G.reshape(-1, 3):
            near, nn = tree.find_nearest(V(q))[:2]
            q += np.array(nn) * max(0, 0.03 - (V(q) - near).dot(nn))
    band, uv = [], []
    for x, row in zip(xs, G):
        ring_ = [V(p) for p in (*row, row[0])]
        g = 0
        for k, p in enumerate(ring_):
            g += (p - ring_[k - 1]).length if k else 0
            band.append(p)
            uv.append((x / 10, g / 10))
    w = n + 1
    paper_ = mesh("band", band, [(i * w + k, i * w + k + 1, (i + 1) * w + k + 1, (i + 1) * w + k) for i in range(m) for k in range(n)], "base_kraft", uv, 70)
    if paper_.data.polygons[n // 4].normal.dot(paper_.data.polygons[n // 4].center - V((0, 0, H / 2))) < 0:
        paper_.data.flip_normals()
    modify(paper_, "SOLIDIFY", thickness=0.03, offset=1)
    smooth(paper_, 70)
    for x in (-2.35, -2.16):
        tube([skin(x, 2 * pi * k / 160, 0.14) for k in range(160)], 0.09, "twine", True, 8)
    bow(skin(-2.25, 1.5 * pi - 0.25, 0.3), 1.0, 0.09)
    project([paper_], 1.1, H / 2, 4.6, 4.6, 24, 24, 0.02)
    return 1.8


def stamp():
    S = 5.4
    move(plate(rect(S, S, 0.22, 6), 2.3, "maple", 0.1), (0, 0, S / 2))
    move(plate(rect(S - 0.35, S - 0.35, 0.12, 4), 0.12, "groove", 0.02), (0, -1.2, S / 2))
    move(plate(rect(S - 0.3, S - 0.3, 0.12, 4), 0.42, "bamboo", 0.05), (0, -1.46, S / 2))
    # Turned handle behind the block.
    h = lathe(rounded([(0, 0, 0), (1.3, 0, 0.1), (1.25, 0.35, 0.15), (0.75, 1.2, 0.5), (0.72, 2.4, 0.6), (1.5, 3.7, 0.9), (1.35, 5.4, 0.9), (0, 5.7, 0)], 10), "maple", 72)
    move(h, (0, 1.12, S / 2), (-90, 0, 0))
    move(flat_print(rect(4.4, 4.4, 0), -1.685, 4.4, 4.4), (0, 0, S / 2))
    return 1.6


def slice():  # noqa: A001, the function name is the file name
    def disc(R, seed, T=1.5):
        n, rows = 220, 14
        edge = lambda a: R * (1 + 0.022 * sin(2 * a + seed) + 0.014 * sin(3 * a + 2 * seed) + 0.008 * noise.noise(V((cos(a) * 3, sin(a) * 3, seed))))
        verts, uv = [], []
        for j in range(rows + 1):
            f = j / rows
            for i in range(n + 1):
                a = 2 * pi * i / n
                p = V((cos(a) * 7, sin(a) * 7, f * 1.1 + seed))
                bump = noise.ridged_multi_fractal(p, 0.9, 2, 3, 1, 2) * 0.13 + noise.noise(p * 2.3) * 0.06
                r = edge(a) + 0.02 + max(-0.05, bump - 0.05) * min(1, sin(pi * min(1, max(0, f))) * 3)
                verts.append((r * cos(a), (f - 0.5) * T, r * sin(a) + R)), uv.append((a * R / 10, f * T / 10))
        k = n + 1
        rim = mesh("bark", verts, [(j * k + i, (j + 1) * k + i, (j + 1) * k + i + 1, j * k + i + 1)[::-1] for j in range(rows) for i in range(n)], "bark", uv, 80)
        outward(rim)
        for s in (-1, 1):
            # Sanded face with a softly broken edge.
            verts, uv = [(0, s * T / 2, R)], [(0.5, 0.5)]
            for q, y in ((0.5, 0), (0.96, 0), (0.985, 0.012), (1.004, 0.07)):
                for i in range(n):
                    a = 2 * pi * i / n
                    e = edge(a) * q
                    verts.append((e * cos(a), s * (T / 2 - y), e * sin(a) + R)), uv.append((0.5 + 0.485 * q * cos(a + seed - 1), 0.5 + 0.485 * q * sin(a + seed - 1)))
            faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
            faces += [(1 + j * n + i, 1 + (j + 1) * n + i, 1 + (j + 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n) for j in range(3) for i in range(n)]
            face = mesh("face", verts, faces if s < 0 else [f[::-1] for f in faces], "endgrain", uv, 40)
            face["flat"] = True

    disc(5.2, 1.0)
    added(lambda: disc(4.9, 4.0), (4.6, 2.9, 0.1), (-12, 0, -8))
    move(flat_print(rect(6.4, 6.4, 0), -0.765, 6.4, 6.4), (0, 0, 5.2))
    return 2.0


def mailer():
    W, H, D, t = 24, 17, 6, 0.32
    m = "base_kraft"
    back = D / 2 - t / 2
    move(plate(rect(W, H, 0.1, 3), t, m, 0.07), (0, back, H / 2))
    for x in (-1, 1):  # side walls, rolled double
        move(plate(rect(D - t, H - 0.5, 0.1, 3), 2 * t, m, 0.07), (x * (W / 2 - t), t / 2, H / 2), (0, 0, 90))
    for z in (t / 2 + 0.05, H - t / 2 - 0.05):
        move(plate(rect(W - 0.1, D - t, 0.12, 3), t, m, 0.07), (0, 0, z), (90, 0, 0))
    lid = -D / 2 + t / 2 - 0.05
    move(plate(rounded([(-W / 2 - 0.12, 0, 0.12), (W / 2 + 0.12, 0, 0.12), (W / 2 + 0.12, H + 0.1, 0.5), (-W / 2 - 0.12, H + 0.1, 0.5)], 5), t, m, 0.08), (0, lid, 0))
    # Cut edges of the board show the fluting.
    for x in (-1, 1):
        for y, z0, z1 in ((lid, 0.4, H - 0.5), (back, 0.3, H - 0.3)):
            edge = x * (W / 2 + (0.125 if y == lid else 0.005))
            tube([(edge, y + 0.085 * sin(z * 2 * pi / 0.72), z) for z in (z0 + (z1 - z0) * i / 420 for i in range(421))], 0.022, "base_paper_inner", n=4)
        # Ears tucked in beside the lid, and the slit they leave.
        move(plate(rounded([(-1.6, -2.6, 0.7), (0, -3.4, 0.05), (0, 3.4, 0.05), (-1.6, 2.6, 0.7)], 6), 0.1, m, 0.03), (x * (W / 2 + 0.05), -0.9, H * 0.52), (0, 0, 90))
        tube([(x * (W / 2 + 0.11), -0.85, H * 0.52 + z) for z in (-3.3, 3.3)], 0.035, "groove", n=6)
    # Score line at the hinge and the thumb notch in the closing flap.
    tube([(-W / 2, lid - t / 2 - 0.002, 0.62), (W / 2, lid - t / 2 - 0.002, 0.62)], 0.03, "base_paper_inner", n=6)
    notch = lathe([(0, 0), (1.15, 0)], "groove", 48)
    move(notch, (0, -D / 2 + t + 0.3, H + 0.0))
    move(plate([(p.x, p.y) for p in rounded([(-W / 2 + 0.6, -1.1, 0.5), (W / 2 - 0.6, -1.1, 0.5), (W / 2 - 0.6, 1.1, 0.1), (-W / 2 + 0.6, 1.1, 0.1)], 5)], 0.1, m, 0.03), (0, -D / 2 + 1.5, H + 0.0), (90, 0, 0))
    move(flat_print(rect(18, 12, 0), lid - t / 2 - 0.012, 18, 12), (0, 0, H / 2 + 0.2))
    return 3.0


def crystal():
    import bmesh

    S, cut = 7.0, 2.1
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=S)
    bmesh.ops.bevel(bm, geom=bm.verts[:], offset=cut, segments=1, affect="VERTICES")
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.06, segments=1, affect="EDGES")
    bmesh.ops.poke(bm, faces=[f for f in bm.faces if f.calc_area() > 2])
    me = bpy.data.meshes.new("gem")
    bm.to_mesh(me)
    bm.free()
    gem = bpy.data.objects.new("gem", me)
    bpy.context.collection.objects.link(gem)
    me.materials.append(material("crystal"))
    me.shade_flat()
    box_uv(gem)
    c = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    for q in me.polygons:  # tones stand in for refraction: each wedge shows another part of the room
        k = 1.35 if q.area < 0.6 else 0.42 + 0.06 * random.random() if q.normal.y < -0.9 else random.choice((0.3, 0.5, 0.75, 1.0, 1.25))
        for l in q.loop_indices:
            c.data[l].color = (k, k, k, 1)
    move(gem, (0, 0, S / 2))
    move(flat_print(rect(4.0, 4.0, 0), -S / 2 - 0.012, 4.0, 4.0), (0, 0, S / 2))
    return 2.0


def deskpad():
    H, T, x0, x1 = 28, 0.34, -19, 14
    z = H / 2
    path = [(x0 + (x1 - x0) * i / 40, 0.25 * sin(i / 40 * pi), z) for i in range(40)]
    turns = 1.7 * 2 * pi  # the loose end is still rolled up
    for i in range(121):
        f = i / 120
        r = 3.0 - 1.15 * f
        path.append((x1 + r * sin(turns * f), -3.0 + r * cos(turns * f), z))
    sheet = ribbon(resample(path, 0.3), H, T, "base_leather", lambda i, t: (0, 0, 1))
    tree = bvh([sheet])
    edge = [(x0 + 0.5, 0.5), (x1 - 3.6, 0.5)]
    for line in ([(x1 - 3.6, 0.6), (x0 + 0.6, 0.6), (x0 + 0.6, H - 0.6), (x1 - 3.6, H - 0.6)], [(x0 + 5.4, 0.6), (x0 + 5.4, H - 0.6)]):
        pts = [tree.ray_cast(V((p.x, -90, p.y)), V((0, 1, 0)))[0] for p in resample([V(p) for p in line], 0.2)]
        stitches(pts, (0, -1, 0), length=0.42, gap=0.2, r=0.05, mat="thread_tone", lift=0.02)
    project([sheet], -2.2, H / 2, 16, 11, 40, 10, 0.03, tree=tree)
    return 4.0


def idholder():
    W, H = 7.8, 11.4
    slot = [(p.x, -p.y + H - 0.85) for p in rect(1.7, 0.45, 0.2, 6)]
    move(plate([(p.x, p.y + H / 2) for p in rect(W, H, 0.8, 10)], 0.2, "base_leather", 0.06, [slot]), (0, 0.2, 0))
    move(plate([(p.x, p.y + 5.2) for p in rect(6.6, 9.0, 0.3, 5)], 0.09, "ivory", 0.02), (0, 0.04, 0.2))
    pocket = rounded([(-W / 2, 0, 0.8), (W / 2, 0, 0.8), (W / 2, 8.9, 0.12), (1.9, 8.9, 0.6), (1.2, 7.95, 0.8), (-1.2, 7.95, 0.8), (-1.9, 8.9, 0.6), (-W / 2, 8.9, 0.12)], 9)
    move(plate(pocket, 0.2, "base_leather", 0.06), (0, -0.11, 0))
    d = 0.34
    seam = rounded([(-W / 2 + d, 8.7, 0), (-W / 2 + d, d, 0.55), (W / 2 - d, d, 0.55), (W / 2 - d, 8.7, 0)], 8)
    stitches(resample([(p.x, -0.215, p.y) for p in seam], 0.1), (0, -1, 0), length=0.26, gap=0.12, r=0.035, mat="thread_tone", lift=0.01)
    z = H + 2.6
    lobster(z, "brass")
    # Leather strap: a closed loop with its tails riveted above the swivel ring.
    top = z + 0.75
    loop = spline([(0, -0.12, top - 0.2), (0, -0.14, top + 1.4), (-0.9, -0.3, top + 3.6), (-1.9, -0.2, top + 6.4), (-1.2, 0.1, top + 8.6), (0, 0.25, top + 9.3), (1.2, 0.35, top + 8.6), (1.9, 0.4, top + 6.4), (0.9, 0.3, top + 3.6), (0, 0.14, top + 1.4), (0, 0.12, top - 0.2)], 12)
    ribbon(loop, 1.3, 0.2, "base_leather", lambda i, t: t.cross(V((0, 1, 0))) + V((0, 1, 0)) * 0.9 * min(1, max(0, (loop[i].z - top - 2) / 5)))
    ribbon(spline([(0, -0.3, top + 1.5), (0, -0.28, top + 0.2), (0, 0, top - 0.68), (0, 0.28, top + 0.2), (0, 0.3, top + 1.5)], 8), 1.4, 0.16, "base_leather", lambda i, t: (1, 0, 0))
    move(lathe(rounded([(0, 0, 0), (0.36, 0, 0.05), (0.36, 0.06, 0.05), (0, 0.15, 0)], 5), "brass", 32), (0, -0.38, top + 0.85), (90, 0, 0))
    move(flat_print(rect(5.8, 5.8, 0), -0.222, 5.8, 5.8), (0, 0, 4.2))
    return 1.8


def napkin():
    W, H, n, t = 18, 18, 4, 0.62
    path = []
    for i in range(n):
        y, d = (i - (n - 1) / 2) * t, 1 if i % 2 == 0 else -1
        e = W / 2 - t / 2 - 0.22 * i
        path += [(-d * e, y, H / 2), (d * e, y, H / 2)]
        if i < n - 1:
            path += [(d * (e + t / 2 * sin(a)), y + t / 2 * (1 - cos(a)), H / 2) for a in (pi * k / 8 for k in range(1, 8))]
    sec = [tuple(p) for p in resample(rect(H, t * 0.8, t * 0.3, 4), 0.4, True)]
    cloth_ = sweep(resample(path, 0.3), sec, "base_canvas", side=lambda i, tan: (0, 0, 1), angle=70)
    # Cloth never lies dead flat: loosen the layers, most at the free edges.
    for v in cloth_.data.vertices:
        x, y, z = v.co
        edge = max(0, (z - H * 0.55) / H) + max(0, abs(x) / W - 0.25)
        v.co = (x + 0.12 * noise.noise(V((z / 4, y * 1.5, 1))), y * (1 + 0.45 * edge) + 0.30 * noise.noise(V((x / 6, z / 6, y * 0.35))) + 0.05 * noise.noise(V((x / 1.6, z / 1.9, y))), z + (0.3 * noise.noise(V((x / 5, y * 2.2, 9))) - 0.10 * y) * min(1, z / 6))
    cloth_.data.update()
    tree = bvh([cloth_])
    a, b = 1.1, W / 2 - 1.3
    hem = resample([(-b, 0, a), (b, 0, a), (b, 0, H - a - 0.3), (-b, 0, H - a - 0.3)], 0.2, True)
    hits = [tree.ray_cast(V((p.x, -90, p.z)), V((0, 1, 0)))[0] for p in hem]
    stitches(hits, (0, -1, 0), length=0.3, gap=0.18, r=0.035, mat="thread_tone", closed=True, lift=0.02)
    project([cloth_], 0, 8.2, 10, 7, 44, 32, 0.05, tree=tree)
    return 2.2


def polo():
    return tee(True)


def pin():
    R, z = 3.2, 3.1
    hexagon = [(p.x, p.y + z) for p in rounded([(R * 1.06 * cos(a), R * 1.06 * sin(a), 0.9) for a in (pi / 3 * k + pi / 6 for k in range(6))], 10)]

    def body():
        move(plate(hexagon, 0.5, "bamboo", 0.13, res=4))
        tube([(x * 0.86, -0.252, (y - z) * 0.86 + z) for x, y in hexagon], 0.03, "groove", True, 6)

    def back():  # turned round to show the clutch
        move(plate(hexagon, 0.5, "bamboo", 0.13, res=4))
        for prof in ([(0, 0, 0), (0.8, 0, 0.04), (0.8, 0.12, 0.05), (0, 0.12, 0)], [(0, 0.1, 0), (0.55, 0.1, 0.03), (0.55, 0.32, 0.05), (0.3, 0.4, 0.08), (0.24, 0.85, 0.08), (0, 0.88, 0)]):
            move(lathe(rounded(prof, 4), "brass", 40), (0, -0.25, z), (90, 0, 0))

    body()
    added(back, (5.2, 2.1, 0), (-8, 0, -6))
    move(flat_print(rect(3.6, 3.6, 0), -0.264, 3.6, 3.6), (0, 0, z))
    return 1.2


def hangtag():
    W, H = 5.4, 9.2

    def tag(cord):
        hole = [(0.24 * cos(a), H - 0.95 - 0.24 * sin(a)) for a in (2 * pi * k / 28 for k in range(28))]
        out = rounded([(-W / 2, 0, 0.12), (W / 2, 0, 0.12), (W / 2, H - 1.5, 0.12), (W / 2 - 1.4, H, 0.15), (-W / 2 + 1.4, H, 0.15), (-W / 2, H - 1.5, 0.12)], 4)
        plate(out, 0.1, "base_kraft", 0.02, [hole])
        for y in (-0.06, 0.06):
            ring((0, y, H - 0.95), 0.33, 0.07, "brass", n=32, m=8)
        for k in cord:
            tube(spline([(0, -0.1, H - 1.0), (0.1 + k, -0.5, H - 0.3), (0.9 + k, -0.6, H + 1.6), (1.5 + k * 2, -0.1, H + 3.6), (0.7 + k, 0.4, H + 4.6), (0.1, 0.6, H + 3.2), (0, 0.5, H + 0.6), (0, 0.1, H - 0.9)], 10), 0.09, "twine", n=8)

    tag((0, 0.22))
    added(lambda: tag((0.1,)), (3.0, 1.6, 0), (-6, 9, -5))
    move(flat_print(rect(4.4, 6.0, 0), -0.062, 4.4, 6.0), (0, 0, 3.7))
    return 1.6


def rope(path, r, mat="twine"):
    """Three-ply cord: strands twisted round the path."""
    path = resample(path, r * 0.9)
    u = (path[1] - path[0]).orthogonal().normalized()
    rows = []
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        u = (u - t * u.dot(t)).normalized()
        rows.append((p, u, t.cross(u)))
    for k in range(3):
        a = lambda i: i * 0.27 + 2 * pi * k / 3
        tube([p + (u * cos(a(i)) + w * sin(a(i))) * r * 0.52 for i, (p, u, w) in enumerate(rows)], r * 0.56, mat, n=6)


def photoframe():
    """Hanging MDF frame, laser-cut: arched head, two photo windows and a clear panel for logo and name."""
    W, t = 9.0, 0.3
    arch = lambda w, z0, z1, rise, r: rounded([(-w / 2, z0, r), (w / 2, z0, r), (w / 2, z1, 0), (-w / 2, z1, 0)], 8)[:-2] + [(w / 2 * cos(a), z1 + rise * sin(a)) for a in (pi * k / 56 for k in range(57))]
    outline = [(p[0], p[1]) for p in arch(W, 0, 17.0, 4.5, 0.35)]
    top, low = arch(7.4, 12.6, 16.7, 3.0, 0.25), [(p.x, p.y + 9.05) for p in rect(7.4, 5.3, 0.25)]
    hole = [(0.24 * cos(a), 20.7 + 0.24 * sin(a)) for a in (2 * pi * k / 28 for k in range(28))]
    turned = lambda ring_: [(p[0], p[1]) for p in ring_][::-1]
    for y, holes in ((0, (turned(top), turned(low), turned(hole))), (t + 0.02, (turned(hole),))):
        slab = plate(outline, t, "mdf", 0.018, holes, 2)
        slab["flat"] = True
        move(slab, (0, y, 0))
        rim(slab, "mdf_edge")
    # Prints lie between the two boards, a little larger than their windows.
    for shape, high, mid, v0, v1 in ((arch(7.6, 12.5, 16.7, 3.1, 0), 7.1, 16.15, 530 / 1240, 1), (turned(low), 5.3, 9.05, 0, 530 / 1240)):
        wide = 7.4
        at = lambda x, z: (x / wide + 0.5, 1 - v0 - (v1 - v0) * ((z - mid) / high + 0.5))  # the viewer loads images upside down
        grid = [(p[0], p[1]) for p in shape]
        photo = mesh("photo", [(x, 0.148, z) for x, z in grid], [tuple(range(len(grid)))], "photos", [at(x, z) for x, z in grid])
        if photo.data.polygons[0].normal.y > 0:
            photo.data.flip_normals()
        photo["flat"] = True
    # Jute cord: through the hole, knotted, then a loop to hang it by; two short ends.
    z = 20.7
    rope(spline([(0.12, -0.3, z + 0.95), (0.05, -0.34, z + 0.35), (0, -0.22, z - 0.06), (0, 0.16, z - 0.1), (0, 0.6, z - 0.02), (0, 0.62, z + 0.45), (-0.05, 0.12, z + 0.98)], 10), 0.13)
    blob([((0.02, -0.02, z + 1.08), (0.36, 0.33, 0.3)), ((0.1, -0.08, z + 1.3), (0.26, 0.25, 0.2))], "twine", 0.07, 5)
    rope(spline([(-0.05, 0, z + 1.2), (-0.65, 0.05, z + 2.1), (-1.0, 0.1, z + 3.2), (-0.65, 0.1, z + 4.2), (0.05, 0.1, z + 4.5), (0.7, 0.08, z + 4.1), (1.02, 0.05, z + 3.1), (0.65, 0, z + 2.0), (0.1, 0, z + 1.2)], 14), 0.13)
    for end in ([(0.15, -0.1, z + 1.15), (0.9, -0.4, z + 1.45), (1.9, -0.45, z + 1.25), (2.7, -0.4, z + 0.55)], [(-0.1, -0.1, z + 1.1), (-0.8, -0.42, z + 1.3), (-1.55, -0.5, z + 0.95), (-2.1, -0.46, z + 0.2)]):
        rope(spline(end, 10), 0.12)
    move(flat_print(rect(7.4, 5.0, 0), -t / 2 - 0.012, 7.4, 5.0), (0, 0, 3.2))
    return 1.0


def tray():
    """Solid teak tray lying on the table: a routed well with a deeper round seat for the cup."""
    W, D, r, top, floor, seat, R, cx = 24.0, 11.0, 1.1, 2.0, 1.4, 0.65, 4.1, -6.4
    loop = lambda i, z: [(p.x, p.y, z) for p in rect(W - 2 * i, D - 2 * i, r - min(i, 0.8), 12)]
    rows = [loop(i, z) for i, z in ((0.22, 0), (0.07, 0.05), (0, 0.2), (0, 1.78), (0.03, 1.9), (0.1, 1.97), (0.2, top), (0.56, top), (0.64, 1.975), (0.69, 1.91), (0.7, 1.82), (0.7, 1.54), (0.73, 1.46), (0.8, 1.415), (0.9, floor))]
    n = len(rows[0])
    verts = [v for row in rows for v in row]
    faces = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(rows) - 1) for k in range(n)]
    faces.append(tuple(range(n))[::-1])
    m, base = 96, len(verts)
    well = ((R + 0.1, floor), (R + 0.03, floor - 0.03), (R, floor - 0.1), (R, seat + 0.12), (R - 0.04, seat + 0.04), (R - 0.12, seat))
    verts += [(cx + q * cos(a), q * sin(a), z) for q, z in well for a in (2 * pi * k / m for k in range(m))]
    faces += [(base + i * m + k, base + i * m + (k + 1) % m, base + (i + 1) * m + (k + 1) % m, base + (i + 1) * m + k) for i in range(len(well) - 1) for k in range(m)]
    faces.append(tuple(base + (len(well) - 1) * m + k for k in range(m)))
    from mathutils.geometry import tessellate_polygon

    rim_, seat_ = (len(rows) - 1) * n, base
    index = [rim_ + k for k in range(n)] + [seat_ + k for k in range(m)]
    faces += [tuple(index[k] for k in tri) for tri in tessellate_polygon([[V(v) for v in rows[-1]], [V(v) for v in verts[base:base + m]]])]
    ob = mesh("tray", verts, faces, "teak", angle=40)
    outward(ob)
    smooth(ob, 40)
    box_uv(ob)
    modify(ob, "WEIGHTED_NORMAL", keep_sharp=True)
    ob["flat"] = True
    w, h, x0 = 10.0, 6.0, 4.9
    art = mesh("print", [(x0 + a * w / 2, b * h / 2, floor + 0.012) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], "print", [(0, 0), (1, 0), (1, 1), (0, 1)])
    art.name = "print"
    return 1.6


MODELS = [tumbler, mug, coaster, tote, hardbox, notebook, lanyard, card, clicker, tee, cap, pouch, keychain, neckpillow, elephant,
          bottle, candle, diffuser, serut, towel, sajadah, board, wallet, fan, mirror, stand, vanity,
          pen, usb, strap, woodtag, greeting, jar, cup, coffeebag, soap, stamp, slice, mailer, crystal, deskpad, idholder, napkin, polo, pin, hangtag, photoframe, tray]
if __name__ == "__main__":
    for f in MODELS:
        if f.__name__ in sys.argv[1:]:
            t = time.time()
            reset()
            export(f.__name__, f() or 3.0)
            print(f"  {time.time() - t:.0f}s")
