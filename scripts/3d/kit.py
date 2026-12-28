"""Modelling helpers. Units are centimetres, Z is up and the front faces -Y."""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Vector, geometry, noise
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(__file__), "../../public/models")
V = Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(4)


def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


def smooth(ob, angle=38):
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=math.radians(angle))


def mesh(name, verts, faces, mat, uv=None, angle=38):
    """uv: per-vertex list. Without it, faces get a box projection; 1 UV unit is 10 cm."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(material(mat))
    smooth(ob, angle)
    if uv:
        layer = me.uv_layers.new(name="UVMap").data
        for loop in me.loops:
            layer[loop.index].uv = uv[loop.vertex_index]
    else:
        box_uv(ob)
    return ob


def box_uv(ob):
    me = ob.data
    layer = (me.uv_layers.active or me.uv_layers.new(name="UVMap")).data
    for p in me.polygons:
        a = [abs(c) for c in p.normal]
        i, j = ((1, 2), (0, 2), (0, 1))[a.index(max(a))]
        for l in p.loop_indices:
            co = me.vertices[me.loops[l].vertex_index].co
            layer[l].uv = (co[i] / 10, co[j] / 10)


def bake(ob):
    """Apply modifiers."""
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear()
    ob.data = me
    return ob


def modify(ob, kind, **kw):
    m = ob.modifiers.new(kind, kind)
    for k, v in kw.items():
        setattr(m, k, v)
    return bake(ob)


def move(ob, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    from mathutils import Euler, Matrix

    ob.data.transform(Matrix.Translation(loc) @ Euler([math.radians(r) for r in rot]).to_matrix().to_4x4() @ Matrix.Scale(scale, 4))
    ob.data.update()
    return ob


def rounded(pts, seg=7):
    """Round the corners of a closed polygon given as (x, y, radius)."""
    out = []
    for i, (x, y, r) in enumerate(pts):
        p, a, b = V((x, y)), V(pts[i - 1][:2]), V(pts[(i + 1) % len(pts)][:2])
        if not r:
            out.append(p)
            continue
        da, db = (a - p).normalized(), (b - p).normalized()
        half = da.angle(db) / 2
        t = min(r / math.tan(half), (a - p).length * 0.499, (b - p).length * 0.499)
        for k in range(seg + 1):
            s = k / seg
            out.append((p + da * t) * (1 - s) ** 2 + p * 2 * s * (1 - s) + (p + db * t) * s**2)
    return out


def rect(w, h, r, seg=7):
    return rounded([(-w / 2, -h / 2, r), (w / 2, -h / 2, r), (w / 2, h / 2, r), (-w / 2, h / 2, r)], seg)


def plate(outline, depth, mat, bevel=0.06, holes=(), res=3):
    """Solid slab with a bevelled rim, standing in XZ and centred on Y."""
    cu = bpy.data.curves.new("plate", "CURVE")
    cu.dimensions, cu.fill_mode = "2D", "BOTH"
    cu.extrude, cu.bevel_depth, cu.bevel_resolution = max(depth / 2 - bevel, 0), bevel, res
    cu.offset = -bevel
    for ring in (outline, *holes):
        sp = cu.splines.new("POLY")
        sp.points.add(len(ring) - 1)
        for q, c in zip(sp.points, ring):
            q.co = (c[0], c[1], 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new("plate", cu)
    bpy.context.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    ob = bpy.data.objects.new("plate", me)
    bpy.context.collection.objects.link(ob)
    me.materials.clear()
    me.materials.append(material(mat))
    modify(ob, "WELD", merge_threshold=0.0005)
    move(ob, rot=(90, 0, 0))
    smooth(ob, 30)
    box_uv(ob)
    modify(ob, "WEIGHTED_NORMAL", keep_sharp=True)  # keeps the big faces flat next to the bevel
    ob["flat"] = True
    return ob


def lathe(profile, mat, n=112, angle=38):
    verts, uv, faces, m = [], [], [], len(profile)
    arc = [0.0]
    for a, b in zip(profile, profile[1:]):
        arc.append(arc[-1] + math.dist(a, b))
    rmax = max(p[0] for p in profile)
    for i in range(n + 1):
        t = 2 * math.pi * i / n + math.pi / 2  # texture seam at the back
        for (r, z), s in zip(profile, arc):
            verts.append((r * math.cos(t), r * math.sin(t), z))
            uv.append((t * rmax / 10, s / 10))
    for i in range(n):
        for j in range(m - 1):
            q = [i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1]
            if profile[j][0] == 0:
                q.pop(1)
            elif profile[j + 1][0] == 0:
                q.pop(2)
            faces.append(q)
    ob = mesh("lathe", verts, faces, mat, uv, angle)
    modify(ob, "WELD", merge_threshold=0.0005)
    return ob


def resample(pts, step, closed=False):
    pts = [V(p) for p in pts] + ([V(pts[0])] if closed else [])
    acc = [0.0]
    for a, b in zip(pts, pts[1:]):
        acc.append(acc[-1] + (b - a).length)
    n = max(2, round(acc[-1] / step))
    out, k = [], 0
    for i in range(n + (0 if closed else 1)):
        d = acc[-1] * i / n
        while k < len(acc) - 2 and acc[k + 1] < d:
            k += 1
        out.append(pts[k].lerp(pts[k + 1], (d - acc[k]) / max(1e-9, acc[k + 1] - acc[k])))
    return out


def spline(ctrl, n=12, closed=False):
    """Catmull-Rom through the control points."""
    c = [V(p) for p in ctrl]
    c = [c[-1], *c, c[0], c[1]] if closed else [c[0] * 2 - c[1], *c, c[-1] * 2 - c[-2]]
    out = []
    for i in range(1, len(c) - 2):
        a, b, d, e = c[i - 1 : i + 3]
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t**3))
    return out if closed else out + [c[-2]]


def sweep(path, section, mat, closed=False, side=None, scale=None, caps=True, angle=38):
    """Carry a 2D section (side, normal) along a path. side(i, tangent) fixes the frame."""
    path = [V(p) for p in path]
    n, m = len(path), len(section)
    verts, uv, prev, dist = [], [], None, 0.0
    girth = [0.0]
    for i in range(m):
        girth.append(girth[-1] + math.dist(section[i], section[(i + 1) % m]))
    rows = n + 1 if closed else n
    first = None
    for i in range(rows):
        p = path[i % n]
        a, b = path[(i - 1) % n if closed else max(i - 1, 0)], path[(i + 1) % n if closed else min(i + 1, n - 1)]
        t = (b - a).normalized()
        if side:
            s = V(side(i % n, t))
        elif prev is None:
            s = t.cross(V((0, 0, 1)) if abs(t.z) < 0.9 else V((1, 0, 0)))
        else:
            s = prev
        s = (s - t * s.dot(t)).normalized()
        prev = s
        if closed and i == n and first:
            s = first
        first = first or s
        nn = t.cross(s)
        k = scale(i / (rows - 1)) if scale else 1
        for j in range(m + 1):
            x, y = section[j % m]
            verts.append(p + s * x * k + nn * y * k)
            uv.append((girth[j] / 10, dist / 10))
        dist += (path[(i + 1) % n] - p).length if i < rows - 1 else 0
    w = m + 1
    faces = [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(rows - 1) for j in range(m)]
    if caps and not closed:
        faces += [tuple(range(m))[::-1], tuple((rows - 1) * w + j for j in range(m))]
    ob = mesh("sweep", verts, faces, mat, uv, angle)
    modify(ob, "WELD", merge_threshold=0.0005)
    outward(ob)
    smooth(ob, angle)
    return ob


def outward(ob):
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def circle(r, n=12, ry=None):
    return [(r * math.cos(2 * math.pi * k / n), (ry or r) * math.sin(2 * math.pi * k / n)) for k in range(n)]


def tube(path, r, mat, closed=False, n=12, scale=None):
    return sweep(path, circle(r, n), mat, closed, scale=scale)


def ribbon(path, width, thick, mat, side, closed=False):
    return sweep(path, [tuple(p) for p in rect(width, thick, thick * 0.45, 3)], mat, closed, side)


def ring(center, R, r, mat, normal=(0, 1, 0), n=48, m=12):
    nn = V(normal).normalized()
    a = nn.orthogonal().normalized()
    b = nn.cross(a)
    return tube([V(center) + (a * math.cos(t) + b * math.sin(t)) * R for t in (2 * math.pi * k / n for k in range(n))], r, mat, True, m)


def keyring(center, R, mat="steel", normal=(0, 1, 0)):
    """Split ring: two stacked coils."""
    nn = V(normal).normalized()
    a = nn.orthogonal().normalized()
    b = nn.cross(a)
    pts = []
    for k in range(97):
        t = 4 * math.pi * k / 96
        pts.append(V(center) + (a * math.cos(t) + b * math.sin(t)) * R + nn * 0.17 * (math.tanh((k - 48) / 5)) * 0.5)
    return sweep(pts, [tuple(p) for p in rect(0.17, 0.15, 0.05, 3)], mat, side=lambda i, t: nn)


def chain(path, mat="steel", link=0.62, r=0.06, roll=lambda f: 0.0):
    """roll(0..1): degrees the links are turned about the path, 90 to hook onto a ring lying in the default plane."""
    pts = resample(path, link * 0.66)
    obs = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        s = t.cross(V((0, 1, 0)))
        s = s.normalized() if s.length > 0.05 else V((1, 0, 0))
        if i % 2:
            s = t.cross(s).normalized()
        a = math.radians(roll(i / max(1, len(pts) - 1)))
        s = s * math.cos(a) + t.cross(s) * math.sin(a)
        loop = []
        for k in range(20):
            a = 2 * math.pi * k / 20
            loop.append(p + s * math.cos(a) * link * 0.27 + t * (math.sin(a) * link * 0.27 + math.copysign(link * 0.2, math.sin(a))))
        obs.append(tube(loop, r, mat, True, 8))
    return obs


def stitches(path, normal, mat="thread", length=0.30, gap=0.12, r=0.032, closed=False, lift=0.0, sides=6):
    """Raised running stitch. normal: vector or function(point)."""
    pts = resample(path, length + gap, closed)
    verts, faces, uv = [], [], []
    for i in range(len(pts) if closed else len(pts) - 1):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        d = b - a
        if d.length > (length + gap) * 1.6 or d.length < 1e-4:
            continue
        nn = V(normal(a) if callable(normal) else normal).normalized()
        t = d.normalized()
        s = t.cross(nn).normalized()
        b = a + t * length
        base = len(verts)
        for k, (f, up, rad) in enumerate(((0, -0.6, 0.55), (0.18, 0.35, 1), (0.5, 0.6, 1.05), (0.82, 0.35, 1), (1, -0.6, 0.55))):
            c = a.lerp(b, f) + nn * (up * r + lift)
            for q in range(sides):
                an = 2 * math.pi / sides * q
                verts.append(c + (s * math.cos(an) + nn * math.sin(an)) * r * rad)
                uv.append((f * length / 10, q / 60))
        for k in range(4):
            for q in range(sides):
                faces.append((base + (k + 1) * sides + q, base + (k + 1) * sides + (q + 1) % sides, base + k * sides + (q + 1) % sides, base + k * sides + q))
    return mesh("stitch", verts, faces, mat, uv, 180)


def bvh(obs):
    verts, faces = [], []
    for ob in obs:
        o = len(verts)
        verts += [v.co.copy() for v in ob.data.vertices]
        faces += [[o + i for i in p.vertices] for p in ob.data.polygons]
    return BVHTree.FromPolygons(verts, faces)


def project(obs, cx, cz, w, h, nx, nz, off=0.03, mat="print", tree=None, name="print", soft=0):
    """Drape a w x h sheet onto the front of the objects. UV 0..1, upright from the front."""
    tree = tree or bvh(obs)
    ys = np.full((nz + 1, nx + 1), np.nan)
    xs, zs = cx + (np.arange(nx + 1) / nx - 0.5) * w, cz + (np.arange(nz + 1) / nz - 0.5) * h
    for j, z in enumerate(zs):
        for i, x in enumerate(xs):
            hit = tree.ray_cast(V((x, -90, z)), V((0, 1, 0)))
            if hit[0]:
                ys[j, i] = hit[0].y
    assert not np.isnan(ys).any(), f"{name}: sheet hangs over the edge ({np.isnan(ys).sum()} misses)"
    for _ in range(soft):
        p = np.pad(ys, 1, mode="reflect", reflect_type="odd")
        ys = np.minimum(ys, (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4)
    gz, gx = np.gradient(ys, h / nz, w / nx)
    verts, uv = [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            nn = V((gx[j, i], -1, gz[j, i])).normalized()
            verts.append(V((xs[i], ys[j, i], zs[j])) + nn * off)
            uv.append((i / nx, j / nz))
    k = nx + 1
    faces = [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(nz) for i in range(nx)]
    ob = mesh(name, verts, faces, mat, uv, 180)
    ob.name = name
    return ob


def flat_print(outline, y, w, h, cx=0, cz=0):
    """Print area with a shaped outline on a flat front face."""
    verts = [(p[0], y, p[1]) for p in outline]
    ob = mesh("print", verts, [tuple(range(len(verts)))], "print", [((p[0] - cx) / w + 0.5, (p[1] - cz) / h + 0.5) for p in outline])
    if ob.data.polygons[0].normal.y > 0:
        ob.data.flip_normals()
    ob.name = "print"
    return ob


def wrap_print(R, zc, w, h, n=64, off=0.02, slope=0.0):
    """Print area wrapped round a vertical cylinder, or a cone that widens by slope, centred on the front."""
    verts, uv = [], []
    for j in range(5):
        for i in range(n + 1):
            a = -math.pi / 2 + (i / n - 0.5) * w / R
            r, z = R + off + slope * (j / 4 - 0.5) * h, (j / 4 - 0.5) * h
            verts.append((r * math.cos(a), r * math.sin(a), zc + z))
            uv.append((i / n, j / 4))
    k = n + 1
    ob = mesh("print", verts, [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(4) for i in range(n)], "print", uv, 180)
    ob.name = "print"
    return ob


def panel(outline, step):
    """Triangulated cloth panel in 2D: returns points and triangles; the outline comes first."""
    ring_ = [V(p) for p in outline]
    xs, ys = [p.x for p in ring_], [p.y for p in ring_]
    pts, row = list(ring_), 0
    y = min(ys) + step * 0.6
    while y < max(ys):
        x = min(xs) + (step / 2 if row % 2 else 0)
        while x < max(xs):
            q = V((x + random.uniform(-0.1, 0.1) * step, y + random.uniform(-0.1, 0.1) * step))
            if _in(q, ring_) and min((q - p).length for p in ring_) > step * 0.55:
                pts.append(q)
            x += step
        y += step * 0.866
        row += 1
    n = len(ring_)
    r = geometry.delaunay_2d_cdt(pts, [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-5)
    assert len(r[0]) == len(pts), "panel outline intersects itself"
    return r[0], r[2]


def _in(q, poly):
    c, j = False, len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a.y > q.y) != (b.y > q.y) and q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x:
            c = not c
        j = i
    return c


def simulate(ob, frames, pressure, pins=(), gravity=0.0, shrink=0.0, stiff=15, bend=0.5, body=None, start=None):
    """Cloth simulation at 1/10 scale. start: positions to begin from; the mesh itself is the rest shape."""
    move(ob, scale=0.1)
    if start:
        ob.shape_key_add(name="start")
        rest = ob.shape_key_add(name="rest")
        rest.value = 0
        for k, v in zip(ob.data.shape_keys.key_blocks["start"].data, start):
            k.co = V(v) * 0.1
        for v, c in zip(ob.data.vertices, start):
            v.co = V(c) * 0.1
    if body:
        move(body, scale=0.1)
        body.modifiers.new("collision", "COLLISION")
        body.collision.thickness_outer, body.collision.cloth_friction = 0.03, 4
    if pins:
        g = ob.vertex_groups.new(name="pin")
        g.add(list(pins), 1, "REPLACE")
    m = ob.modifiers.new("cloth", "CLOTH")
    s = m.settings
    s.quality, s.mass, s.air_damping = 8, 0.25, 2.5
    s.tension_stiffness = s.compression_stiffness = stiff
    s.shear_stiffness, s.bending_stiffness = stiff * 0.4, bend
    s.shrink_min = shrink
    s.use_pressure, s.uniform_pressure_force = bool(pressure), pressure
    s.effector_weights.gravity = gravity
    if pins:
        s.vertex_group_mass = "pin"
    if start:
        s.rest_shape_key = ob.data.shape_keys.key_blocks["rest"]
    m.collision_settings.use_collision = bool(body)
    m.collision_settings.distance_min = 0.02
    m.collision_settings.collision_quality = 3
    m.collision_settings.use_self_collision = False
    m.point_cache.frame_end = frames
    for f in range(1, frames + 1):
        bpy.context.scene.frame_set(f)
    if body:
        bpy.data.objects.remove(body)
    bake(ob)
    return move(ob, scale=10)


def blob(balls, mat, voxel=0.13, relax=14):
    """Fuse ellipsoids (centre, radii) into one skin."""
    from mathutils import Matrix

    obs = []
    for c, r in balls:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1)
        o = bpy.context.object
        o.data.transform(Matrix.Translation(c) @ Matrix.Diagonal((*r, 1)))
        obs.append(o)
    with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs):
        bpy.ops.object.join()
    modify(obs[0], "REMESH", mode="VOXEL", voxel_size=voxel)
    modify(obs[0], "SMOOTH", factor=0.5, iterations=relax)
    obs[0].data.materials.clear()
    obs[0].data.materials.append(material(mat))
    return obs[0]


def limb(pts, radii):
    pp = spline(pts, 8)
    out = []
    for i, q in enumerate(pp):
        f = i / (len(pp) - 1) * (len(radii) - 1)
        k = min(int(f), len(radii) - 2)
        out.append((q, [radii[k] + (radii[k + 1] - radii[k]) * (f - k)] * 3))
    return out


def ao(obs, reach):
    """Ambient occlusion in vertex colours."""
    tree = bvh([o for o in obs if o.name != "print" and not o.data.materials[0].name.startswith("thread")])
    rays = []
    for i in range(36):
        u, a = (i + 0.5) / 36, i * 2.399963
        rays.append((math.sqrt(u) * math.cos(a), math.sqrt(u) * math.sin(a), math.sqrt(1 - u)))
    for ob in obs:
        me = ob.data
        n = len(me.vertices)
        val = np.ones(n)
        if not ob.get("flat") and ob.name != "print" and me.materials[0].name not in ("thread_tone", "thread_dark", "clear", "clear_edge", "crystal", "frost"):
            for v in me.vertices:
                nn = v.normal
                t = nn.orthogonal().normalized()
                b = nn.cross(t)
                o, occ = v.co + nn * reach * 0.012, 0.0
                for x, y, z in rays:
                    hit = tree.ray_cast(o, t * x + b * y + nn * z, reach)
                    if hit[0]:
                        occ += 1 - (hit[3] / reach) ** 0.7
                val[v.index] = 1 - 0.85 * occ / 36
        old = me.color_attributes.get("Col")
        if old:  # facet tone set by the model
            tone = np.empty(len(me.loops) * 4)
            old.data.foreach_get("color", tone)
            li = np.empty(len(me.loops), int)
            me.loops.foreach_get("vertex_index", li)
            tone = tone.reshape(-1, 4)
            tone[:, :3] *= val[li][:, None]
            old.data.foreach_set("color", tone.ravel())
        else:
            c = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
            c.data.foreach_set("color", np.column_stack([val, val, val, np.ones(n)]).ravel())
        me.color_attributes.active_color = me.color_attributes["Col"]


def export(key, reach=3.0, prints=1):
    obs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    assert sum(o.name == "print" for o in obs) == prints, f"{key}: needs exactly {prints} print mesh"
    ao(obs, reach)
    # One draw call per material.
    groups = {}
    for o in obs:
        groups.setdefault(o.data.materials[0].name, []).append(o)
    for name, group in groups.items():
        if name == "print":
            continue
        with bpy.context.temp_override(active_object=group[0], selected_editable_objects=group, selected_objects=group):
            if len(group) > 1:
                bpy.ops.object.join()
        group[0].name = name + "_mesh"
    path = os.path.join(OUT, key + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=False, export_animations=False,
                              export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_materials="EXPORT")
    tris = sum(len(p.vertices) - 2 for o in bpy.context.scene.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"DONE {key}: {os.path.getsize(path) // 1024} KB, {tris} tris, {sorted(groups)}")
