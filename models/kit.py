"""Helpers for modelling Pearloom's miniature parts in Blender.

Every face belongs to a named slot (wall, roof, leaf, flowerA...). Slots get
their color when a scene is put together, so one villa can be any villa.
A face can also carry a `shade`, 0 to 1, where 0.5 leaves its color alone.
"""
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix

SLOTS = ['wall', 'trim', 'roof', 'stone', 'shutter', 'pane', 'dark', 'wood', 'cloth', 'china', 'metal', 'glow',
         'leaf', 'leaf2', 'core', 'bark', 'flowerA', 'flowerB', 'flowerC', 'accent', 'accent2', 'water', 'white', 'fur', 'black', 'glass', 'grass', 'sand', 'path']
FAR = 1  # 12 when building the version of a tree that stands on the horizon
R = random.Random(7)
N = np.random.default_rng(7)


def reset(seed):
    global R, N
    bpy.ops.wm.read_factory_settings(use_empty=True)
    R.seed(seed)
    N = np.random.default_rng(seed)
    for s in SLOTS:
        bpy.data.materials.new(s)


def link(name, me, slot, loc=(0, 0, 0), rot=0):
    me.materials.append(bpy.data.materials[slot])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler[2] = rot
    return o


def mesh(verts, faces, slot, smooth=False, loc=(0, 0, 0), rot=0, shade=None, normals=None):
    me = bpy.data.meshes.new(slot)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    if smooth or normals is not None:
        me.shade_smooth()
    if shade is not None:
        me.attributes.new('shade', 'FLOAT', 'FACE').data.foreach_set('value', np.asarray(shade, np.float32))
    o = link(slot, me, slot, loc, rot)
    if normals is not None:
        me.normals_split_custom_set_from_vertices([tuple(map(float, n)) for n in normals])
    return o


class Solid:
    """A bmesh being filled with boxes, cylinders and arches, all one slot."""

    def __init__(self, slot, smooth=False, bevel=0, loc=(0, 0, 0), rot=0):
        self.bm = bmesh.new()
        self.slot, self.smooth, self.bevel, self.loc, self.rot = slot, smooth, bevel, loc, rot

    def box(self, x0, x1, y0, y1, z0, z1):
        r = bmesh.ops.create_cube(self.bm, size=1)
        bmesh.ops.transform(self.bm, verts=r['verts'], matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), 1)))
        return self

    def cyl(self, x, y, z0, z1, r, r2=None, seg=16):
        c = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=z1 - z0)
        bmesh.ops.translate(self.bm, verts=c['verts'], vec=(x, y, (z0 + z1) / 2))
        return self

    def rod(self, a, b, r, r2=None, seg=8):
        seg = seg if FAR == 1 else 3
        a, b = Vector(a), Vector(b)
        d = b - a
        c = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
        bmesh.ops.transform(self.bm, verts=c['verts'], matrix=Matrix.Translation(a + d / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
        return self

    def ball(self, x, y, z, r, sx=1, sy=1, sz=1, seg=14, rot=None):
        seg = seg if FAR == 1 else 6
        c = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=max(6, seg * 2 // 3), radius=r)
        m = Matrix.Translation((x, y, z))
        if rot:
            m = m @ Matrix.Rotation(rot[0], 4, rot[1])
        bmesh.ops.transform(self.bm, verts=c['verts'], matrix=m @ Matrix.Diagonal((sx, sy, sz, 1)))
        return self

    def arch(self, cx, z0, w, h, y0, y1, seg=14, axis='y', top='round'):
        """An opening, as a solid to cut with. top: round, flat or point."""
        r = w / 2
        p = [(cx - r, z0), (cx + r, z0)]
        if top == 'flat':
            p += [(cx + r, z0 + h), (cx - r, z0 + h)]
        elif top == 'point':
            p += [(cx + r, z0 + h - w * .9), (cx + r * .72, z0 + h - w * .42), (cx, z0 + h), (cx - r * .72, z0 + h - w * .42), (cx - r, z0 + h - w * .9)]
        else:
            p += [(cx + r * math.cos(t), z0 + h - r + r * math.sin(t)) for t in np.linspace(0, math.pi, seg)]
        return self.prism(p, y0, y1, axis)

    def prism(self, pts, y0, y1, axis='y'):
        f = (lambda q, y: (q[0], y, q[1])) if axis == 'y' else (lambda q, y: (y, q[0], q[1]))
        a = [self.bm.verts.new(f(q, y0)) for q in pts]
        b = [self.bm.verts.new(f(q, y1)) for q in pts]
        self.bm.faces.new(a)
        self.bm.faces.new(b[::-1])
        for i in range(len(pts)):
            j = (i + 1) % len(pts)
            self.bm.faces.new((a[i], b[i], b[j], a[j]))
        return self

    def done(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.slot)
        self.bm.to_mesh(me)
        self.bm.free()
        if self.smooth:
            me.shade_smooth()
        o = link(self.slot, me, self.slot, self.loc, self.rot)
        if self.smooth:
            m = o.modifiers.new('e', 'EDGE_SPLIT')
            m.split_angle = math.radians(40)
        if self.bevel:
            m = o.modifiers.new('b', 'BEVEL')
            m.width, m.segments, m.limit_method = self.bevel, 1, 'ANGLE'
        return o


def cut(o, solid):
    bm = solid.bm
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('cut')
    bm.to_mesh(me)
    bm.free()
    c = bpy.data.objects.new('cut', me)
    bpy.context.scene.collection.objects.link(c)
    c.location, c.rotation_euler = o.location, o.rotation_euler
    c['tool'] = True
    m = o.modifiers.new('cut', 'BOOLEAN')
    m.object, m.operation, m.solver = c, 'DIFFERENCE', 'EXACT'
    # Cuts first, so edges of the openings get their bevel too.
    if 'b' in o.modifiers:
        bpy.context.view_layer.objects.active = o
        o.modifiers.move(len(o.modifiers) - 1, 0 if len(o.modifiers) == 2 else len(o.modifiers) - 2)


def windows(o, xs, z, w, h, y=0, depth=.13, top='round', shut=True, axis='y', side=1, bars=(1, 1), sill=True):
    """Cut windows into a wall and dress them. `side` is -1 when the wall faces away."""
    s = Solid('dark')
    for x in xs:
        s.arch(x, z, w, h, y - .2 * side, y + depth * side, top=top, axis=axis)
    cut(o, s)
    flip = (lambda b, x0, x1, y0, y1, z0, z1: b.box(x0, x1, y0, y1, z0, z1)) if axis == 'y' else (lambda b, x0, x1, y0, y1, z0, z1: b.box(y0, y1, x0, x1, z0, z1))
    p, t, sh = Solid('pane', loc=o.location, rot=o.rotation_euler[2]), Solid('trim', loc=o.location, rot=o.rotation_euler[2]), Solid('shutter', loc=o.location, rot=o.rotation_euler[2])
    Y = lambda d: y + d * side
    for x in xs:
        flip(p, x - w / 2, x + w / 2, Y(depth - .015), Y(depth + .01), z, z + h)
        for i in range(1, bars[0] + 1):
            c = x - w / 2 + w * i / (bars[0] + 1)
            flip(t, c - .01, c + .01, Y(depth - .045), Y(depth - .01), z, z + h)
        for i in range(1, bars[1] + 1):
            c = z + h * i / (bars[1] + 1)
            flip(t, x - w / 2, x + w / 2, Y(depth - .045), Y(depth - .01), c - .01, c + .01)
        if sill:
            flip(t, x - w / 2 - .05, x + w / 2 + .05, Y(-.045), Y(.04), z - .045, z)
        if shut:
            for q in (-1, 1):
                c = x + q * (w / 2 + w * .27)
                flip(sh, c - w * .24, c + w * .24, Y(-.03), Y(.005), z, z + h)
                for k in range(6):
                    zz = z + .04 + k * (h - .08) / 6
                    flip(sh, c - w * .19, c + w * .19, Y(-.045), Y(-.028), zz, zz + (h - .08) / 6 * .55)
    p.done(), t.done()
    sh.done() if shut else sh.bm.free()


def roof(x0, x1, y0, y1, z, h, over=.14, hip=True, loc=(0, 0, 0), rot=0, slot='roof', kind='tile', step=.13):
    """Tiled (or seamed, or shingled) roof with real ridges."""
    x0, x1, y0, y1 = x0 - over, x1 + over, y0 - over, y1 + over
    cy, d = (y0 + y1) / 2, (y1 - y0) / 2
    ins = min(d, (x1 - x0) / 2) if hip else 0
    A, B, C, D = (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)
    E, F = (x0 + ins, cy, z + h), (x1 - ins, cy, z + h)
    faces = [(A, B, F, E), (C, D, E, F)] + ([(B, C, F), (D, A, E)] if hip else [])
    V, Q, S = [], [], []
    amp = {'tile': .02, 'seam': .016, 'shingle': .004}[kind]
    for f in faces:
        p = [Vector(q) for q in f]
        u = (p[1] - p[0]).normalized()
        n = (p[1] - p[0]).cross(p[2] - p[0]).normalized()
        v = n.cross(u)
        P = [((q - p[0]).dot(u), (q - p[0]).dot(v)) for q in p]
        L, H = P[1][0], P[2][1]
        k = max(2, round(L / step))
        us = np.linspace(0, L, k * (6 if kind == 'tile' else 4) + 1)
        rows = max(2, round(H / .17))
        for a in range(rows):
            base = len(V)
            tone = N.normal(.5, .09, k + 1)
            for i, uu in enumerate(us):
                left = P[-1][0] if P[-1][1] > 0 else P[2][0]
                right = P[2][0]
                top = H if left <= uu <= right else (H * uu / left if uu < left and left > 0 else H * (L - uu) / (L - right) if L > right else H)
                ph = uu / (L / k) * 2 * math.pi
                e = amp * (1 + math.cos(ph)) if kind == 'tile' else amp * (1 if (i % 4) == 0 else 0)
                for q, lift in ((a / rows, .02), ((a + 1) / rows + .01, 0)):
                    V.append(p[0] + u * uu + v * min(top, H * q) + n * (e + lift * (kind != 'seam')))
            for i in range(len(us) - 1):
                b = base + i * 2
                if (V[b] - V[b + 1]).length + (V[b + 2] - V[b + 3]).length > 1e-3:
                    Q.append((b, b + 2, b + 3, b + 1))
                    S.append(tone[min(k, int((i + 3) / (6 if kind == 'tile' else 4)))])
    mesh(V, Q, slot, smooth=kind == 'tile', loc=loc, rot=rot, shade=np.clip(S, .25, .75))
    # what you see from below, and the ridges
    s = Solid('trim', loc=loc, rot=rot)
    s.box(x0 + .02, x1 - .02, y0 + .02, y1 - .02, z - .05, z + .004)
    if not hip:
        s.prism([(y0 + over, z), (y1 - over, z), (cy, z + h - h * over / d)], x0 + over, x1 - over, axis='x')
    s.done()
    r = Solid(slot, smooth=True, loc=loc, rot=rot)
    if (Vector(E) - Vector(F)).length > .02:
        r.rod(E, F, .035)
    if hip:
        for a, b in ((A, E), (B, F), (C, F), (D, E)):
            r.rod(a, b, .028)
    r.done()


def leaves(pts, nrm, size, slot='leaf', loc=(0, 0, 0), shade=None, soft=None):
    """Small folded leaves. `soft` is the direction light should treat them as facing."""
    if FAR > 1:
        pts, nrm, size = pts[::FAR], nrm[::FAR], size * FAR ** .5 * .8
        shade = shade[::FAR] if shade is not None else None
        soft = soft[::FAR] if soft is not None else None
    n = len(pts)
    a = nrm + N.normal(0, .5, (n, 3))
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    t = np.cross(a, N.normal(0, 1, (n, 3)))
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    b, s = np.cross(a, t), (size * N.uniform(.65, 1.35, n))[:, None]
    v = np.stack([pts - t * s, pts + b * s * .55 + a * s * .15, pts + t * s, pts - b * s * .55 + a * s * .15], 1).reshape(-1, 3)
    g = (soft if soft is not None else nrm) * .75 + a * .45
    g /= np.linalg.norm(g, axis=1, keepdims=True)
    return mesh(v, np.arange(n * 4).reshape(-1, 4), slot, loc=loc, shade=np.clip(N.normal(.5, .16, n) if shade is None else shade, 0, 1), normals=np.repeat(g, 4, 0))


def sphere(n):
    p = N.normal(0, 1, (n, 3))
    return p / np.linalg.norm(p, axis=1, keepdims=True)


def blooms(pts, size, slots=('flowerA', 'flowerB', 'flowerC'), loc=(0, 0, 0), petals=6):
    ix = N.integers(0, len(slots), len(pts))
    for i, s in enumerate(slots):
        q = pts[ix == i]
        if len(q):
            m = len(q) * petals
            leaves(np.repeat(q, petals, 0) + N.normal(0, size * .45, (m, 3)), np.tile([0, 0, 1.], (m, 1)) + N.normal(0, .6, (m, 3)), size, s, loc=loc)


def lathe(prof, slot, seg=48, loc=(0, 0, 0)):
    V, F = [], []
    for r, z in prof:
        for t in np.linspace(0, 2 * math.pi, seg, endpoint=False):
            V.append((r * math.cos(t), r * math.sin(t), z))
    for a in range(len(prof) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            F.append((a * seg + i, a * seg + j, (a + 1) * seg + j, (a + 1) * seg + i))
    o = mesh(V, F, slot, smooth=True, loc=loc)
    o.modifiers.new('e', 'EDGE_SPLIT').split_angle = math.radians(35)
    return o


def tube(pts, r, slot, seg=8, closed=False, loc=(0, 0, 0)):
    if FAR > 1:
        pts, seg = [pts[0], pts[len(pts) // 2], pts[-1]], 4
    pts = [Vector(p) for p in pts]
    V, F, n = [], [], len(pts)
    for i, p in enumerate(pts):
        d = (pts[(i + 1) % n if closed else min(i + 1, n - 1)] - pts[i - 1 if closed or i else 0]).normalized()
        a = d.orthogonal().normalized() if abs(d.z) > .98 else d.cross(Vector((0, 0, 1))).normalized()
        b = d.cross(a)
        rr = r(i / (n - 1)) if callable(r) else r
        for t in np.linspace(0, 2 * math.pi, seg, endpoint=False):
            V.append(p + (a * math.cos(t) + b * math.sin(t)) * rr)
    for i in range(n if closed else n - 1):
        for k in range(seg):
            j, m = (i + 1) % n, (k + 1) % seg
            F.append((i * seg + k, j * seg + k, j * seg + m, i * seg + m))
    return mesh(V, F, slot, smooth=True, loc=loc)


def sag(a, b, drop, n=26):
    t = np.linspace(0, 1, n)[:, None]
    p = np.array(a) + (np.array(b) - np.array(a)) * t
    p[:, 2] -= (drop * 4 * t * (1 - t))[:, 0]
    return p


def bulbs(pts, r=.03):
    s = Solid('glow', smooth=True)
    for x, y, z in pts:
        s.ball(x, y, z - r, r, seg=8)
    s.done()


def gather():
    """Everything in the file as flat arrays: positions, normals, shade, and triangles by slot."""
    dg = bpy.context.evaluated_depsgraph_get()
    P, G, S, C, T, base = [], [], [], [], {}, 0
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.get('tool'):
            continue
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        me.calc_loop_triangles()
        m = np.array(o.matrix_world)
        n = len(me.vertices)
        if not n or not len(me.loop_triangles):
            continue
        co = np.empty(n * 3, np.float32)
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        k = len(me.loops)
        cn = np.empty(k * 3, np.float32)
        me.corner_normals.foreach_get('vector', cn)
        q = np.linalg.inv(m[:3, :3])
        cn = cn.reshape(-1, 3) @ q
        cn /= np.maximum(np.linalg.norm(cn, axis=1, keepdims=True), 1e-9)
        lv = np.empty(k, np.int32)
        me.loops.foreach_get('vertex_index', lv)
        sh = np.full(k, .5, np.float32)
        a = me.attributes.get('shade')
        if a:
            f = np.empty(len(me.polygons), np.float32)
            a.data.foreach_get('value', f)
            tot = np.empty(len(me.polygons), np.int32)
            me.polygons.foreach_get('loop_total', tot)
            sh = np.repeat(f, tot)
        tl = np.empty(len(me.loop_triangles) * 3, np.int32)
        me.loop_triangles.foreach_get('loops', tl)
        P.append(co[lv]); G.append(cn); S.append(sh); C.append(np.full(k, SLOTS.index(o.material_slots[0].name)))
        T.setdefault(o.material_slots[0].name, []).append(tl + base)
        base += k
        e.to_mesh_clear()
    P, G, S, C = map(np.concatenate, (P, G, S, C))
    # A corner shared by two slots stays two corners, or they would share a color.
    key = np.round(np.concatenate([P * 2000, G * 60, S[:, None] * 100, C[:, None]], 1)).astype(np.int32)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    return P[first], G[first], S[first], {s: inv[np.concatenate(t)] for s, t in T.items()}
