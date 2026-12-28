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


def lobster(z):
    """Swivel trigger clip hanging from z; returns the height of the hook's lowest inside point."""
    ring((0, 0, z), 0.75, 0.13, "steel", m=12)
    lathe_ = lathe(rounded([(0, 0, 0), (0.34, 0, 0.08), (0.34, 0.5, 0.1), (0.2, 0.62, 0.05), (0.2, 0.85, 0.05), (0, 0.85, 0)]), "steel", 32)
    move(lathe_, (0, 0, z - 1.75))
    body = spline([(-0.12, 0, z - 1.7), (-0.42, 0, z - 2.2), (-0.62, 0, z - 3.0), (-0.45, 0, z - 3.8), (0.05, 0, z - 4.1), (0.5, 0, z - 3.8), (0.6, 0, z - 3.35)], 8)
    sweep(body, circle(0.24, 14, 0.17), "steel", scale=lambda f: 1.15 - 0.35 * f)
    gate = spline([(0.1, 0, z - 1.75), (0.38, 0, z - 2.2), (0.58, 0, z - 2.8), (0.6, 0, z - 3.4)], 8)
    sweep(gate, circle(0.17, 12, 0.15), "steel")
    ball = lathe([(0.17 * sin(a), 0.17 * -cos(a)) for a in (pi * k / 8 for k in range(9))], "steel", 16)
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
    move(block(2.2, 2.2, 0.55, 0.15, "clear", 0.08), (0, 0, 4.85), (90, 0, 0))
    move(block(1.55, 1.55, 0.5, 0.12, "frost", 0.08), (0, 0, 5.3), (90, 0, 0))
    for s in (-1, 1):
        move(block(0.2, 1.1, 0.5, 0.05, "steel", 0.03), (s * 0.95, 0, 4.95), (90, 0, 0))
    # Keycap: tapered walnut skirt with a maple top.
    def frustum(w0, w1, z0, z1, mat, r, top=0.0):
        lay = [(w0 - 0.12, z0), (w0, z0 + 0.08)] + [(w0 + (w1 - w0) * k / 4, z0 + 0.08 + (z1 - z0 - 0.08 - top) * k / 4) for k in range(1, 5)]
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
    frustum(3.12, 2.86, 6.35, 6.85, "maple", 0.42, 0.2)
    # Eyelet, chain and ring at the upper left.
    ring((-2.35, 0.3, 4.15), 0.42, 0.09, "steel", (0.2, 1, 0.3))
    path = spline([(-2.65, 0.3, 4.1), (-3.3, 0.1, 3.4), (-3.75, -0.1, 2.4), (-3.95, -0.3, 1.45)], 10)
    chain(path, link=0.72, r=0.075)
    keyring((-4.75, -0.7, 0.16), 1.55, normal=(0.12, 0.10, 1))
    p = flat_print(rect(3.6, 3.6, 0), -1.915, 3.6, 3.6)
    move(p, (0, 0, 2.3))
    return 1.2


def tee():
    """Drafted, not simulated: a smooth pattern outline inflated to an elliptical body, with placed folds."""
    st = 1.0
    # Half outline (x >= 0), hem to neck.
    hem, side = [(0, 0), (12, -0.1), (24.8, 0.2)], [(24.6, 14), (24.5, 28), (25.0, 40), (25.7, 45.2)]
    under, cuff = [(27.6, 45.4), (34.4, 37.6)], [(43.4, 47.6)]
    shoulder = [(38.9, 55.6), (33.6, 62.8), (26, 67.9), (17, 70.5), (9.2, 72.4)]
    neck_f, neck_b = [(8.3, 67.6), (5.2, 63.9), (0, 62.6)], [(7.4, 71.3), (4.0, 70.4), (0, 70.1)]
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
    verts = pos.tolist()
    shirt = mesh("shirt", verts, faces, "base_jersey", uv, 180)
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

        if not neck:  # a real turned hem: round the edge, then up the inside
            out = outwards(edge, nrm)
            rows = [edge] + [[p - n * a + o * b for p, n, o in zip(edge, nrm, out)] for a, b in ((0.05, 0.09), (0.16, 0.1), (0.24, 0.02), (0.26, -2.3))]
            k = len(edge)
            quads = [(j * k + i, (j + 1) * k + i, (j + 1) * k + (i + 1) % k, j * k + (i + 1) % k) for j in range(4) for i in range(k)]
            mesh("turn", [p for r in rows for p in r], quads, "base_jersey", None, 180)
        fine = even(resample(edge, 0.45, True), 14 if neck else 6)
        out = outwards(fine, even([normal_at(p) for p in fine], 4))
        if neck:
            rise = even([(o + V((c.x - p.x, (c.y - p.y) * 0.5, 0)) * 0.12).normalized() for o, p in zip(out, fine)], 24)
            band = [(q.x + 0.75, q.y) for q in rect(2.3, 0.32, 0.15, 5)]
            sweep(fine, [tuple(q) for q in band], "base_rib", True, lambda i, t: rise[i])
        for d in ((0.62, 0.98) if neck else (2.0, 2.45)):
            row = even([tree.find_nearest(p - o * d)[0] for p, o in zip(fine, out)], 2)
            stitches(row, normal_at, length=0.26 if neck else 0.32, gap=0.13, r=0.027, mat="thread_tone", closed=True, lift=0.012, sides=4)
    # Armhole and shoulder seams: a fine cord half sunk in the cloth.
    for m in (-1, 1):
        for y in (-90, 90):
            hits = [tree.ray_cast(V((m * p.x, y, p.y)), V((0, -math.copysign(1, y), 0)))[0] for p in resample(spline([(a_, b_, 0) for a_, b_ in arm], 12), 0.5)]
            tube([h for h in hits if h], 0.055, "base_jersey", n=6)
        tube([V(verts[sewn[(round(m * p.x, 2), round(p.y, 2))]]) for p in seam2 if p.x < 25.5], 0.06, "base_jersey", n=6)
    # Woven label inside the back neck.
    grid = [tree.ray_cast(V((x, 0, z)), V((0, 1, 0)))[0] - V((0, 0.12, 0)) for z in (64.6, 65.7, 66.8, 67.9) for x in (-2.4, -1.2, 0, 1.2, 2.4)]
    mesh("label", grid, [(j * 5 + i, j * 5 + i + 1, j * 5 + i + 6, j * 5 + i + 5) for j in range(3) for i in range(4)], "label")
    project([shirt], 0, 40.5, 28, 35, 44, 54, 0.05, tree=tree)
    return 7.0


def cap():
    A, B, H = 8.7, 10.2, 11.2

    def dome(az, f, inset=0.0):
        """f: 0 at the rim, 1 at the crown. az = -90 deg is the front."""
        s = f * pi / 2
        r, z = cos(s) ** 0.66, sin(s) ** 0.98
        front = max(0, -sin(az))
        seam = sum(math.exp(-(((az - pi / 2 + pi) % (2 * pi) - pi - (k * pi / 3 - pi)) * r * 9 / 0.16) ** 2) for k in range(7))
        push = 1 + 0.045 * front**2 * sin(s * 2) - 0.007 * seam - inset / 9
        return V((A * r * cos(az) * push, B * r * sin(az) * push, (H - inset) * z + 0.25 * noise.noise(V((cos(az) * 2, sin(az) * 2, z * 3))) * r))

    def rim(az):
        d = abs(((az - pi / 2 + pi) % (2 * pi)) - pi) * A  # distance from the back centre
        return math.asin(min(1, (max(0, 1 - (d / 3.6) ** 2) ** 0.5 * 4.4) / H)) / (pi / 2) if d < 3.6 else 0.0

    for inset, mat, n, m in ((0, "base_twill", 168, 36), (0.14, "lining", 60, 12)):
        verts, uv = [], []
        for i in range(n + 1):
            az = pi / 2 + 2 * pi * i / n
            f0 = rim(az)
            for j in range(m + 1):
                f = f0 + (1 - f0) * (j / m)
                verts.append(dome(az, min(f, 0.9995), inset))
                uv.append((az * 0.9, f * 1.55))
        faces = [(i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(n) for j in range(m)]
        ob = mesh("dome", verts, [f[::-1] for f in faces] if inset else faces, mat, uv, 80)
        modify(ob, "WELD", merge_threshold=0.002)
        if not inset:
            crown = ob
    out = lambda p: V((p.x / A**2, p.y / B**2, p.z / H**2 * 0.8))
    for k in range(6):
        az = pi / 2 + k * pi / 3
        for d in (-0.33, 0.33):
            lo = 0.40 if k == 0 else 0.02
            stitches([dome(az + d / (9 * max(0.2, cos(f * pi / 2) ** 0.8)), f) for f in (lo + (0.955 - lo) * j / 40 for j in range(41))], out, length=0.24, gap=0.12, r=0.028, mat="thread_tone", lift=0.02)
        e = dome(az + pi / 6, 0.62)
        nn = out(e).normalized()
        ring(e + nn * 0.03, 0.27, 0.085, "thread_tone", nn, 24, 8)
        hole = lathe([(0, 0.0), (0.24, 0.0)], "dark", 20)
        from mathutils import Matrix
        hole.data.transform(Matrix.Translation(e + nn * 0.05) @ nn.to_track_quat("Z", "Y").to_matrix().to_4x4())
    move(lathe([(0.7, -0.1)] + [(0.78 * cos(a), 0.42 * sin(a)) for a in (pi / 2 * k / 8 for k in range(8))] + [(0, 0.42)], "base_twill", 32), (0, 0, H - 0.1))
    # Rim binding, back opening binding and adjuster strap.
    edge = [dome(pi / 2 + 2 * pi * i / 150, rim(pi / 2 + 2 * pi * i / 150)) for i in range(150)]
    tube(edge, 0.13, "base_twill", True, 8)
    strap = [V((9.15 * cos(a) * 0.95, 10.35 * sin(a), 0.75)) for a in (pi / 2 + (k / 24 - 0.5) * 1.02 for k in range(25))]
    ribbon(strap, 1.5, 0.16, "base_twill", lambda i, t: (0, 0, 1))
    move(plate(rect(2.0, 1.9, 0.2), 0.16, "brass", 0.05, [rect(1.2, 1.2, 0.1)[::-1]]), (1.6, 10.36, 0.75), (0, 0, -9))
    # Brim: pre-curved, stiffened, five rows of stitching.
    span, nu, nv = math.radians(66), 64, 18

    def brim(u, v):
        a = -pi / 2 + u * span
        i = dome(a, 0.0)
        reach = 7.3 * max(0.0, 1 - abs(u) ** 2.6) ** 0.62
        x = i.x * (1 + 0.05 * v * (1 - abs(u))) 
        y = i.y + 0.35 - (reach + 0.35) * v
        return V((x, y, 0.2 - 0.9 * v - 0.034 * x * x * v ** 0.7 * min(1, reach / 4)))

    verts, uv = [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            p = brim(2 * i / nu - 1, j / nv)
            verts.append(p), uv.append((p.x / 10, p.y / 10))
    k = nu + 1
    b = mesh("brim", verts, [(j * k + i, (j + 1) * k + i, (j + 1) * k + i + 1, j * k + i + 1) for j in range(nv) for i in range(nu)], "base_twill", uv, 60)
    modify(b, "SOLIDIFY", thickness=0.3, offset=-1)
    tube([brim(2 * i / 90 - 1, 1) - V((0, 0, 0.15)) for i in range(91)], 0.17, "base_twill", n=10)
    for v in (0.2, 0.36, 0.52, 0.68, 0.84):
        stitches([brim(2 * i / 80 - 1, v) for i in range(5, 76)], (0, -0.15, 1), length=0.28, gap=0.13, r=0.028, mat="thread_tone", lift=0.015)
    project([crown], 0, 5.0, 11, 5, 48, 24, 0.045, soft=2)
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


def keychain():
    s, t = 5.8, 0.42
    o = rounded([(-s / 2, 0, 0.8), (s / 2, 0, 0.8), (s / 2, s, 0.8), (0.95, s, 0.35), (0.72, s + 1.15, 0.7), (-0.72, s + 1.15, 0.7), (-0.95, s, 0.35), (-s / 2, s, 0.8)], 10)
    hole = [(0.24 * cos(a), s + 0.55 - 0.24 * sin(a)) for a in (2 * pi * k / 24 for k in range(24))]
    slab = plate(o, t, "clear", 0.07, [hole], 4)
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(slab.data)
    faces_ = [f for f in bm.faces if abs(f.normal.y) < 0.97]
    edge = bm.copy()
    bmesh.ops.delete(bm, geom=faces_, context="FACES")
    edge.faces.ensure_lookup_table()
    bmesh.ops.delete(edge, geom=[f for f in edge.faces if abs(f.normal.y) >= 0.97], context="FACES")
    me = slab.data.copy()
    bm.to_mesh(slab.data), edge.to_mesh(me)
    me.materials.clear(), me.materials.append(material("clear_edge"))
    bpy.context.collection.objects.link(bpy.data.objects.new("edge", me))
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

    n, m = 190, 72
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
    body = mesh("body", verts, [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n) for j in range(m)], "base_plush", uv, 120)
    modify(body, "WELD", merge_threshold=0.004)
    body.data.update()
    tree = bvh([body])
    # Snap tab across the opening.
    z = -9.0
    tab = spline([(-5.2, 0, z + 0.4), (-2.4, -0.2, z), (0, -0.3, z - 0.1), (2.4, -0.2, z), (5.2, 0, z + 0.4)], 14)
    ribbon(tab, 2.1, 0.5, "base_plush", lambda i, t: (0, -0.1, 1))
    snap = lathe(rounded([(0, 0.22, 0), (0.42, 0.22, 0.12), (0.55, 0, 0.05), (0, 0, 0)]), "dark", 32)
    move(snap, (0, -0.5, z - 0.1), (90, 0, 0))
    # Patch, sewn on top of the arc.
    zc = R * 1.06 + 0.1
    patch = project([], 0, zc, 9.7, 5.7, 40, 26, 0.10, "patch", tree, "patch", soft=6)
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
    move(lid, (4.6, 3.6, 4.1), (-14, 0, 0))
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
    line = lambda pts, w: ribbon(resample([(x, f, z) for x, z in pts], 0.5, True), w, 0.06, "thread_tone", lambda i, tan: tan.cross(V((0, 1, 0))), True)
    for d, w in ((1.1, 0.5), (1.9, 0.14), (2.3, 0.14)):
        line([(p.x, p.y + H / 2) for p in rect(W - 2 * d, H - 2 * d, 0.25, 4)], w)
    # Mihrab arch above the paper band.
    arch = curve2([(-5.2, 14), (-5.2, 19.6), (-4.4, 21.4), (-2.2, 22.7), (0, 24.0), (2.2, 22.7), (4.4, 21.4), (5.2, 19.6), (5.2, 14)])
    for q, w in ((1.0, 0.34), (0.82, 0.12)):
        ribbon([(p.x * q, f, 14 + (p.y - 14) * q) for p in arch], w, 0.06, "thread_tone", lambda i, tan: tan.cross(V((0, 1, 0))))
    bw, bd = W + 0.16, n * t + 0.22
    ribbon(resample([(p.x, p.y, 10.5) for p in rect(bw, bd, 0.6, 8)], 0.4, True), 8.5, 0.05, "label_paper", lambda i, tan: (0, 0, 1), True)
    move(flat_print(rect(13, 6.5, 0), -bd / 2 - 0.045, 13, 6.5), (0, 0, 10.5))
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
    W, H = 10.4, 7.8
    body = rect(W, H, 0.75, 10)
    move(plate(body, 0.2, "base_leather", 0.06, res=3), (0, 0.24, H / 2))
    for x, z, y, mat in ((0.3, 0.75, 0.09, "ivory"), (-0.2, 0.35, 0.0, "dark")):
        move(plate(rect(8.5, 5.4, 0.32, 6), 0.08, mat, 0.02), (x, y, z + 4.9))
    front = [p for p in rounded([(-W / 2, -H / 2, 0.75), (W / 2, -H / 2, 0.75), (W / 2, H / 2 - 1.5, 0.15), (1.6, H / 2 - 1.5, 0.5), (1.0, H / 2 - 2.35, 0.9), (-1.0, H / 2 - 2.35, 0.9), (-1.6, H / 2 - 1.5, 0.5), (-W / 2, H / 2 - 1.5, 0.15)], 9)]
    move(plate(front, 0.2, "base_leather", 0.06, res=3), (0, -0.13, H / 2))
    seam = [(-W / 2 + 0.32, 0, H - 1.7)] + [(p.x, 0, p.y + H / 2) for p in rounded([(-W / 2 + 0.32, H / 2, 0), (-W / 2 + 0.32, -H / 2 + 0.32, 0.5), (W / 2 - 0.32, -H / 2 + 0.32, 0.5), (W / 2 - 0.32, H / 2, 0)], 8)[1:-1]] + [(W / 2 - 0.32, 0, H - 1.7)]
    stitches(resample([V(p) + V((0, -0.235, 0)) for p in seam], 0.1), (0, -1, 0), length=0.26, gap=0.12, r=0.035, mat="thread_tone", lift=0.01)
    move(flat_print(rect(6, 3.2, 0), -0.242, 6, 3.2), (0, 0, 2.75))
    return 1.4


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


MODELS = [tumbler, mug, coaster, tote, hardbox, notebook, lanyard, card, clicker, tee, cap, pouch, keychain, neckpillow, elephant,
          bottle, candle, diffuser, serut, towel, sajadah, board, wallet, fan, mirror, stand, vanity]
if __name__ == "__main__":
    for f in MODELS:
        if f.__name__ in sys.argv[1:]:
            t = time.time()
            reset()
            export(f.__name__, f() or 3.0)
            print(f"  {time.time() - t:.0f}s")
