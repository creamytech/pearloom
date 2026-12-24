"""The parts every miniature is put together from. Fronts face -Y; one unit is about two meters."""
from kit import *
import kit

PARTS = {}


def part(f):
    PARTS[f.__name__] = f
    return f


# ---------- places ----------
@part
def villa():
    H = (0, -.6, 0)
    m = Solid('wall', loc=H).box(-2.7, 2.7, 0, 2.3, -.3, 2.75).done()
    windows(m, [-2.1, -1.05, 0, 1.05, 2.1], 1.72, .36, .68, top='flat')
    d = Solid('dark')
    for x in (-1.05, 0, 1.05):
        d.arch(x, 0, .5, 1.15, -.3, .25)
    cut(m, d)
    d = Solid('dark', loc=H)
    for x in (-1.05, 0, 1.05):
        d.box(x - .25, x + .25, .2, .24, 0, 1.15)
    d.done()
    Solid('trim', loc=H, bevel=.015).box(-2.78, 2.78, -.07, 2.37, 2.66, 2.74).box(-2.74, 2.74, -.04, 2.34, 1.5, 1.56).done()
    roof(-2.7, 2.7, 0, 2.3, 2.76, .72, loc=H)
    lo = Solid('wall', loc=H).box(-2, 2, -1.05, -.85, 0, 1.42).done()
    c = Solid('dark')
    for i in range(5):
        c.arch(-1.6 + .8 * i, -.1, .58, 1.22, -1.3, -.6)
    cut(lo, c)
    Solid('wall', loc=H).box(-2, -1.86, -.86, 0, 0, 1.42).box(1.86, 2, -.86, 0, 0, 1.42).done()
    Solid('trim', loc=H, bevel=.012).box(-2.08, 2.08, -1.13, .02, 1.42, 1.5).done()
    b = Solid('trim', loc=H)
    for x in np.linspace(-1.95, 1.95, 30):
        b.cyl(x, -1.04, 1.5, 1.74, .028, .02, seg=6)
    for y in np.linspace(-.92, -.06, 7):
        for x in (-2, 2):
            b.cyl(x, y, 1.5, 1.74, .028, .02, seg=6)
    b.box(-2.06, 2.06, -1.1, -.98, 1.74, 1.79).box(-2.06, -1.94, -.98, 0, 1.74, 1.79).box(1.94, 2.06, -.98, 0, 1.74, 1.79)
    for i in range(6):
        x = -2 + .8 * i
        b.cyl(x, -1.07, 0, .72, .055, .05, seg=12).box(x - .075, x + .075, -1.14, -.99, .72, .78)
    b.done()
    Solid('stone', loc=H, bevel=.02).box(-2.5, 2.5, -1.7, 0, -.2, .06).box(-1.2, 1.2, -1.98, -1.7, -.2, .03).done()
    T = (3.25, .4, 0)
    t = Solid('wall', loc=T).box(-.72, .72, -.72, .72, -.3, 4.5).done()
    windows(t, [0], 2.2, .3, .6, y=-.72, shut=False)
    windows(t, [0], 1.0, .3, .5, y=-.72, top='flat', shut=False)
    c, k = Solid('dark'), Solid('dark')
    for x in (-.29, .29):
        c.arch(x, 3.42, .38, .8, -1, 1)
        k.arch(x, 3.42, .38, .8, -1, 1, axis='x')
    cut(t, c), cut(t, k)
    Solid('trim', loc=T, bevel=.012).box(-.8, .8, -.8, .8, 3.22, 3.3).box(-.82, .82, -.82, .82, 4.42, 4.52).done()
    roof(-.72, .72, -.72, .72, 4.54, .62, loc=T)
    Solid('metal', smooth=True, loc=T).cyl(0, 0, 3.72, 3.98, .2, .09, seg=20).done()
    W = (-3.72, -.1, 0)
    w = Solid('wall', loc=W).box(-1.05, 1.05, 0, 1.7, -.3, 1.7).done()
    windows(w, [-.5, .5], .62, .34, .66)
    roof(-1.05, 1.05, 0, 1.7, 1.7, .5, loc=W)


@part
def barn():
    L, W, H = 2.7, 1.5, 1.7
    m = Solid('wall').box(-L, L, -W, W, -.3, H).done()
    g = Solid('wall')
    g.prism([(-W, H), (-W * .62, H + .95), (0, H + 1.45), (W * .62, H + .95), (W, H)], -L, L, axis='x')
    gab = g.done()
    # boards
    b = Solid('wall')
    for x in np.linspace(-L + .12, L - .12, 38):
        b.box(x - .012, x + .012, -W - .02, -W, -.1, H)
    for y in np.linspace(-W + .1, W - .1, 20):
        top = H + (1.45 - abs(y) / (W * .62) * .5 if abs(y) < W * .62 else .95 * (W - abs(y)) / (W * .38))
        for s in (-1, 1):
            b.box(s * L - .02, s * L + .02, y - .012, y + .012, -.1, top - .03)
    b.done()
    windows(m, [-2.15, -1.35, 1.35, 2.15], .75, .36, .5, y=-W, top='flat', shut=False, bars=(1, 1))
    c = Solid('dark').arch(0, 0, 1.3, 1.45, -W - .2, -W + .3, top='flat')
    cut(m, c)
    Solid('glow').box(-.64, .64, -W + .28, -W + .3, .02, 1.43).done()
    # sliding doors, open, with cross braces
    t = Solid('trim')
    for s in (-1, 1):
        x = s * 1.0
        t.box(x - .34, x + .34, -W - .07, -W - .03, .02, 1.42)
        t.rod((x - .3, -W - .08, .08), (x + .3, -W - .08, 1.36), .02, seg=4).rod((x + .3, -W - .08, .08), (x - .3, -W - .08, 1.36), .02, seg=4)
    t.box(-1.45, 1.45, -W - .09, -W - .02, 1.5, 1.55).box(-L - .03, -L + .06, -W - .03, -W + .06, -.1, H).box(L - .06, L + .03, -W - .03, -W + .06, -.1, H)
    t.done()
    # gambrel roof
    for s in (-1, 1):
        for (y0, z0, y1, z1) in ((W + .16, H - .1, W * .62, H + .97), (W * .62, H + .97, 0, H + 1.5)):
            n, V, Q, S = 50, [], [], []
            d = Vector((0, s * (y1 - y0), z1 - z0)); up = Vector((0, s * (z1 - z0), (y0 - y1))).normalized()
            up = up if up.z > 0 else -up
            for i in range(n + 1):
                x = -L - .2 + (2 * L + .4) * i / n
                e = .02 if i % 2 == 0 else 0
                for q in (0, 1):
                    V.append(Vector((x, s * y0, z0)) + d * q + up * (e + .03))
            for i in range(n):
                Q.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) if s < 0 else (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)); S.append(.5)
            mesh(V, Q, 'roof', shade=S)
            t = Solid('trim')
            for xx in (-L - .2, L + .2):
                t.rod((xx, s * y0, z0), (xx, s * y1, z1), .04, seg=4)
            t.done()
    # cupola
    k = Solid('trim', bevel=.01).box(-.32, .32, -.32, .32, H + 1.35, H + 1.95).done()
    c, q = Solid('dark'), Solid('dark')
    c.arch(0, H + 1.58, .34, .3, -.5, .5), q.arch(0, H + 1.58, .34, .3, -.5, .5, axis='x')
    cut(k, c), cut(k, q)
    roof(-.32, .32, -.32, .32, H + 1.95, .34, over=.07, kind='seam')
    v = Solid('metal').rod((0, 0, H + 2.28), (0, 0, H + 2.62), .012).rod((-.16, 0, H + 2.5), (.16, 0, H + 2.5), .01).done()
    # lean-to
    s = Solid('wall').box(L, L + 1.2, -W + .3, W - .2, -.3, 1.0).done()
    windows(s, [L + .35, L + .85], .42, .28, .36, y=-W + .3, top='flat', shut=False)
    V, Q = [], []
    for i in range(23):
        x = -W + .15 + i * (2 * W - .15) / 22
        e = .02 if i % 2 == 0 else 0
        V += [(L - .02, x, 1.62 + e), (L + 1.38, x, .98 + e)]
    Q = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(22)]
    mesh(V, Q, 'roof')
    Solid('wall').prism([(L, 1.0), (L + 1.2, 1.0), (L, 1.56)], -W + .3, W - .2).done()
    Solid('stone', bevel=.02).box(-1.0, 1.0, -W - .8, -W, -.2, .03).done()


@part
def chapel():
    L, W, H = 1.5, 1.05, 1.75  # nave runs back (Y)
    m = Solid('wall').box(-W, W, -L, L + .6, -.3, H).done()
    roof(-L, L + .6, -W, W, H, 1.35, over=.12, hip=False, rot=math.pi / 2, kind='shingle', step=.16)
    Solid('wall').prism([(-W, H), (W, H), (0, H + 1.35)], -L, -L + .06).done()
    windows(m, [-.9, -.1, .7, 1.5], .55, .3, .92, y=-W, axis='x', top='point', shut=False, bars=(1, 2))
    windows(m, [-.9, -.1, .7, 1.5], .55, .3, .92, y=W, axis='x', side=-1, top='point', shut=False, bars=(1, 2))
    # tower and spire
    Y = -L - .1
    t = Solid('wall').box(-.52, .52, Y - .52, Y + .52, -.3, 3.0).done()
    windows(t, [0], 1.45, .3, .7, y=Y - .52, top='point', shut=False, bars=(1, 2))
    c, k = Solid('dark'), Solid('dark')
    for x in (-.2, .2):
        c.arch(x, 2.35, .24, .46, Y - 1, Y + 1, top='point')
        k.arch(Y + x, 2.35, .24, .46, -1, 1, axis='x', top='point')
    cut(t, c), cut(t, k)
    d = Solid('dark').arch(0, 0, .56, 1.05, Y - .8, Y - .4, top='point')
    cut(t, d)
    Solid('shutter').box(-.27, -.01, Y - .42, Y - .38, 0, 1.0).box(.01, .27, Y - .42, Y - .38, 0, 1.0).done()
    Solid('trim', bevel=.01).box(-.6, .6, Y - .6, Y + .6, 2.98, 3.08).box(-.57, .57, Y - .57, Y + .57, 2.18, 2.24).box(-.57, .57, Y - .57, Y + .57, 1.2, 1.25).done()
    V, F, S = [], [], []
    for i in range(15):
        q = i / 14
        r = .56 * (1 - q) ** 1.12 + .012
        for a in range(8):
            t0 = math.pi / 8 + a * math.pi / 4
            V.append((r * 1.08 * math.cos(t0), Y + r * 1.08 * math.sin(t0), 3.08 + 2.0 * q))
    for i in range(14):
        for a in range(8):
            F.append((i * 8 + a, i * 8 + (a + 1) % 8, (i + 1) * 8 + (a + 1) % 8, (i + 1) * 8 + a)); S.append(R.uniform(.42, .58))
    mesh(V, F, 'roof', shade=S)
    Solid('metal').rod((0, Y, 5.05), (0, Y, 5.42), .016).rod((-.1, Y, 5.28), (.1, Y, 5.28), .014).done()
    Solid('stone', bevel=.02).box(-.8, .8, Y - 1.1, Y - .5, -.2, .1).box(-.95, .95, Y - 1.35, Y - 1.1, -.2, .05).done()
    b = Solid('trim')
    for s in (-1, 1):
        b.box(s * W - .05 * s, s * (W + .08), -L, L + .6, .0, .12)
    b.done()


@part
def manor():
    """A Georgian front with a portico: ballrooms, hotels, country houses, city halls."""
    m = Solid('wall').box(-3.2, 3.2, -1.2, 1.4, -.3, 2.9).done()
    xs = [-2.7, -2.0, 2.0, 2.7]
    windows(m, xs + [-1.2, -.4, .4, 1.2], 1.75, .32, .72, y=-1.2, top='flat', shut=False, bars=(1, 2))
    windows(m, xs, .45, .34, .85, y=-1.2, top='flat', shut=False, bars=(1, 2))
    windows(m, [-.7, .3, 1.0], .45, .34, .85, y=-3.2, axis='x', top='flat', shut=False, bars=(1, 2))
    windows(m, [-.7, .3, 1.0], 1.75, .32, .72, y=-3.2, axis='x', top='flat', shut=False, bars=(1, 2))
    windows(m, [-.7, .3, 1.0], .45, .34, .85, y=3.2, side=-1, axis='x', top='flat', shut=False, bars=(1, 2))
    windows(m, [-.7, .3, 1.0], 1.75, .32, .72, y=3.2, side=-1, axis='x', top='flat', shut=False, bars=(1, 2))
    d = Solid('dark')
    for x in (-.85, 0, .85):
        d.arch(x, .1, .46, 1.25, -1.5, -1.0)
    cut(m, d)
    g = Solid('glow')
    for x in (-.85, 0, .85):
        g.box(x - .22, x + .22, -1.03, -1.01, .12, 1.33)
    g.done()
    t = Solid('trim', bevel=.012)
    t.box(-3.3, 3.3, -1.3, 1.5, 2.85, 2.98).box(-3.24, 3.24, -1.24, 1.44, 1.5, 1.56)
    # parapet
    t.box(-3.2, 3.2, -1.2, -1.12, 3.2, 3.26).box(-3.2, -3.12, -1.2, 1.4, 3.2, 3.26).box(3.12, 3.2, -1.2, 1.4, 3.2, 3.26)
    for x in np.linspace(-3.16, 3.16, 7):
        t.box(x - .07, x + .07, -1.22, -1.08, 2.98, 3.32)
    t.done()
    b = Solid('trim')
    for x in np.linspace(-3.05, 3.05, 44):
        b.cyl(x, -1.16, 2.98, 3.2, .026, .02, seg=6)
    # portico
    for x in (-1.45, -.48, .48, 1.45):
        b.cyl(x, -2.05, .16, 2.3, .125, .1, seg=18).box(x - .17, x + .17, -2.22, -1.88, .06, .16).box(x - .16, x + .16, -2.21, -1.89, 2.3, 2.38)
    b.done()
    Solid('trim', bevel=.012).box(-1.75, 1.75, -2.28, -1.2, 2.38, 2.62).box(-1.84, 1.84, -2.36, -1.2, 2.62, 2.7).done()
    Solid('trim').prism([(-1.84, 2.7), (1.84, 2.7), (0, 3.42)], -2.34, -1.1).done()
    Solid('wall').prism([(-1.5, 2.76), (1.5, 2.76), (0, 3.3)], -2.36, -2.3).done()
    roof(-2.7, 2.7, -.75, 1.1, 2.98, .75, over=.05, kind='shingle', step=.16)
    c = Solid('wall')
    for x in (-2.35, 2.35):
        c.box(x - .16, x + .16, .1, .5, 3.0, 4.05)
    c.done()
    c = Solid('trim')
    for x in (-2.35, 2.35):
        c.box(x - .2, x + .2, .06, .54, 4.05, 4.12)
    c.done()
    s = Solid('stone', bevel=.012).box(-1.95, 1.95, -2.4, -1.2, -.2, .06)
    for i in range(3):
        s.box(-1.5 - i * .14, 1.5 + i * .14, -2.52 - i * .14, -2.4, -.2, .045 - i * .016)
    s.done()


@part
def tent():
    """A sailcloth tent, three peaks, open sides."""
    L, W, H = 2.9, 1.5, 1.05
    nx, ny = 72, 36
    peaks = (-1.75, 0, 1.75)
    V, F = [], []
    for i in range(nx + 1):
        for j in range(ny + 1):
            u, v = i / nx * 2 - 1, j / ny * 2 - 1
            # an oval outline with a scalloped edge
            k = (1 - abs(v) ** 5) ** .2 if abs(v) < 1 else 0
            x, y = u * L * (.86 + .14 * k), v * W
            z = H
            d = min(math.hypot(x - p, y * 1.12) for p in peaks)
            z += 1.35 * math.exp(-d * 1.75) + .5 * max(0, 1 - abs(v) ** 1.6) * max(0, 1 - abs(u) ** 6)
            edge = max(abs(u) ** 14, abs(v) ** 14)
            z -= edge * (.10 + .06 * abs(math.sin((x if abs(v) > abs(u) else y) * math.pi / .72)))
            V.append((x, y, z))
    for i in range(nx):
        for j in range(ny):
            a = i * (ny + 1) + j
            F.append((a, a + ny + 1, a + ny + 2, a + 1))
    o = mesh(V, F, 'cloth', smooth=True)
    o.modifiers.new('s', 'SOLIDIFY').thickness = .012
    w = Solid('wood')
    for p in peaks:
        w.cyl(p, 0, 0, 2.95, .035, .025, seg=8)
    rope = Solid('white')
    for x in np.linspace(-L + .1, L - .1, 9):
        for s in (-1, 1):
            w.cyl(x, s * (W - .06), 0, H - .02, .022, seg=6)
            rope.rod((x, s * (W - .05), H - .04), (x * 1.04, s * (W + .55), .02), .005, seg=4)
    for s in (-1, 1):
        for y in (-.8, 0, .8):
            w.cyl(s * (L - .08), y, 0, H - .02, .022, seg=6)
            rope.rod((s * (L - .06), y, H - .04), (s * (L + .6), y * 1.1, .02), .005, seg=4)
    w.done(), rope.done()
    f = Solid('accent')
    for p in peaks:
        f.prism([(p, 2.95), (p, 2.72), (p + .34, 2.83)], -.004, .004)
    f.done()
    for s in (-1, 1):
        bulbs(np.concatenate([sag((a, s * .7, 1.45), (a + 1.75, s * .7, 1.45), .16, 14) for a in (-1.75, 0)]), .022)


@part
def glasshouse():
    """An iron and glass conservatory."""
    t, g = Solid('trim'), Solid('glass')
    def bay(x0, x1, y0, y1, h, rise):
        r = (y1 - y0) / 2; cy = (y0 + y1) / 2
        n = max(2, round((x1 - x0) / .4)); m = 12
        arc = [(cy - r * math.cos(a), h + rise * math.sin(a)) for a in np.linspace(0, math.pi, m + 1)]
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            t.box(x - .018, x + .018, y0 - .018, y0 + .018, 0, h).box(x - .018, x + .018, y1 - .018, y1 + .018, 0, h)
            for a, b in zip(arc, arc[1:]):
                t.rod((x, *a), (x, *b), .016, seg=5)
        for a in arc[1:-1]:
            t.rod((x0, *a), (x1, *a), .009, seg=4)
        for z in (.36, h * .72, h):
            for y in (y0, y1):
                t.rod((x0, y, z), (x1, y, z), .014 if z < h else .03, seg=5)
        for y in np.linspace(y0, y1, max(2, round((y1 - y0) / .4)) + 1)[1:-1]:
            for x in (x0, x1):
                top = h + rise * math.sin(math.acos(max(-1, min(1, (cy - y) / r))))
                t.rod((x, y, 0), (x, y, top), .013, seg=5)
        for z in (.36, h * .72, h):
            for x in (x0, x1):
                t.rod((x, y0, z), (x, y1, z), .014, seg=5)
        g.box(x0, x1, y0 - .003, y0 + .003, .3, h).box(x0, x1, y1 - .003, y1 + .003, .3, h)
        V = [(x, *a) for x in (x0, x1) for a in arc]
        mesh(V, [(i, i + 1, i + m + 2, i + m + 1) for i in range(m)], 'glass', smooth=True)
        for x in (x0, x1):
            g.prism([(y0, .3)] + arc + [(y1, .3)], x - .003, x + .003, axis='x')
        Solid('stone', bevel=.01).box(x0 - .04, x1 + .04, y0 - .05, y0 + .05, -.2, .3).box(x0 - .04, x1 + .04, y1 - .05, y1 + .05, -.2, .3).done()
        for i in range(n * 2):
            x = x0 + (x1 - x0) * (i + .5) / (n * 2)
            t.cyl(x, cy, h + rise, h + rise + .1, .012, .002, seg=5)
    bay(-3.0, -1.0, -.9, 1.0, 1.35, .85)
    bay(1.0, 3.0, -.9, 1.0, 1.35, .85)
    bay(-1.0, 1.0, -1.3, 1.3, 1.9, 1.25)
    # dome lantern
    t.box(-.35, .35, -.35, .35, 3.12, 3.18)
    for a in np.linspace(0, 2 * math.pi, 8, endpoint=False):
        t.rod((.3 * math.cos(a), .3 * math.sin(a), 3.18), (.3 * math.cos(a), .3 * math.sin(a), 3.5), .014, seg=5).rod((.3 * math.cos(a), .3 * math.sin(a), 3.5), (0, 0, 3.86), .014, seg=5)
    t.cyl(0, 0, 3.84, 4.1, .016, .002, seg=6)
    for x in (-.35, .35):
        t.box(x - .02, x + .02, -1.34, -1.28, 0, 1.25)
    t.box(-.37, .37, -1.34, -1.28, 1.23, 1.28)
    t.done(), g.done()
    Solid('stone', bevel=.015).box(-1.2, 1.2, -1.9, -1.3, -.2, .04).box(-3, 3, -1.25, 1.25, -.2, .02).done()
    for x, y, r in ((-2.4, .4, .34), (-1.7, -.3, .28), (1.6, .45, .32), (2.4, -.2, .36), (-.6, .8, .42), (.6, .8, .42)):
        q = sphere(260)
        leaves(q * r * [1, 1, 1.25] + [x, y, r * 1.5], q, .07, 'leaf2')
    c = np.array([[R.uniform(-2.7, 2.7), R.uniform(-.6, .8), R.uniform(.35, .75)] for _ in range(90)])
    blooms(c, .06)


@part
def cottage():
    """A house with a porch: backyards, new homes, housewarmings."""
    m = Solid('wall').box(-1.9, 1.9, -1.1, 1.2, -.3, 1.55).done()
    b = Solid('wall')
    for z in np.arange(.08, 1.55, .1):
        b.box(-1.915, 1.915, -.85, 1.215, z, z + .012)
        # Along the front the boards stop at the door and the windows.
        gaps = ([(-1.52, -1.08)] if .53 < z < 1.23 else []) + ([(-.27, .27)] if z < 1.18 else []) + ([(1.08, 1.52)] if .53 < z < 1.23 else [])
        x = -1.915
        for a, c in gaps + [(1.915, None)]:
            b.box(x, a, -1.115, -.85, z, z + .012)
            x = c
    b.done()
    windows(m, [-1.3, 1.3], .55, .42, .66, y=-1.1, top='flat')
    d = Solid('dark').arch(0, .1, .46, 1.05, -1.4, -1.0, top='flat')
    cut(m, d)
    Solid('accent').box(-.23, .23, -1.03, -1.0, .1, 1.15).done()
    Solid('metal', smooth=True).ball(.16, -1.05, .6, .022).done()
    roof(-1.9, 1.9, -1.1, 1.2, 1.55, 1.15, hip=False, kind='shingle', step=.15)
    for x in (-.95, .95):
        q = Solid('wall', loc=(x, 0, 0)).box(-.36, .36, -.85, .2, 1.7, 2.3).done()
        windows(q, [0], 1.84, .32, .38, y=-.85, top='flat', shut=False)
        roof(-.85, .3, -.36, .36, 2.28, .34, over=.07, hip=False, loc=(x, 0, 0), rot=math.pi / 2, kind='shingle', step=.15)
        Solid('wall', loc=(x, 0, 0)).prism([(-.36, 2.28), (.36, 2.28), (0, 2.6)], -.85, -.8).done()
    t = Solid('trim', bevel=.01).box(-1.95, 1.95, -1.85, -1.1, -.1, .1).box(-1.98, 1.98, -1.9, -1.08, 1.32, 1.4)
    for x in (-1.85, -.62, .62, 1.85):
        t.box(x - .04, x + .04, -1.84, -1.76, .1, 1.32)
    for a, c in ((-1.85, -.62), (.62, 1.85)):
        t.box(a, c, -1.82, -1.78, .46, .5).box(a, c, -1.82, -1.78, .16, .19)
        for x in np.linspace(a, c, 11)[1:-1]:
            t.box(x - .01, x + .01, -1.81, -1.79, .16, .48)
    t.done()
    Solid('roof').prism([(-1.95, 1.4), (-1.05, 1.62), (-1.05, 1.4)], -2.02, 2.02, axis='x').done()
    Solid('stone', bevel=.01).box(-.5, .5, -2.12, -1.85, -.1, .05).done()
    c = Solid('stone').box(1.35, 1.7, .2, .6, 1.8, 3.05).done()
    for s in (-1, 1):
        q = np.stack([N.uniform(.62, 1.9, 60) * s, N.normal(-2.02, .06, 60), N.uniform(.05, .28, 60)], 1)
        leaves(np.repeat(q, 5, 0) + N.normal(0, .06, (300, 3)), np.tile([0, 0, 1.], (300, 1)), .05)
        blooms(q[::2] + [0, 0, .06], .045)


@part
def city():
    """A handful of city blocks with a rooftop terrace in front."""
    def block(x, y, w, d, h, slot='wall', win=.26, cor=True):
        m = Solid(slot, loc=(x, y, 0)).box(-w / 2, w / 2, -d / 2, d / 2, -.3, h).done()
        p, t = Solid('pane', loc=(x, y, 0)), Solid('trim', loc=(x, y, 0))
        nx, nz = max(2, int(w / win / 1.45)), max(2, int(h / .42))
        for i in range(nx):
            for k in range(nz):
                cx, z = -w / 2 + (i + .5) * w / nx, .22 + k * (h - .3) / nz
                p.box(cx - win * .3, cx + win * .3, -d / 2 - .006, -d / 2 + .01, z, z + .24)
                t.box(cx - win * .36, cx + win * .36, -d / 2 - .03, -d / 2 + .01, z - .03, z)
        ny = max(1, int(d / win / 1.45))
        for i in range(ny):
            for k in range(nz):
                cy, z = -d / 2 + (i + .5) * d / ny, .22 + k * (h - .3) / nz
                for s in (-1, 1):
                    p.box(s * w / 2 - .01, s * w / 2 + .006 * s, cy - win * .3, cy + win * .3, z, z + .24)
        if cor:
            t.box(-w / 2 - .06, w / 2 + .06, -d / 2 - .06, d / 2 + .06, h, h + .07).box(-w / 2 - .03, w / 2 + .03, -d / 2 - .03, d / 2 + .03, h - .16, h - .11)
        p.done(), t.done()
    block(-3.3, .3, 1.7, 1.5, 2.6)
    block(-1.7, .8, 1.3, 1.3, 3.7, 'stone')
    block(-.2, .5, 1.5, 1.3, 3.0, 'accent2')
    block(1.45, .9, 1.4, 1.3, 4.7)
    block(3.1, .4, 1.7, 1.5, 3.2, 'stone')
    # a stepped tower with a spire
    for w, z0, z1 in ((.95, 4.7, 5.5), (.6, 5.5, 6.05), (.3, 6.05, 6.4)):
        Solid('wall', loc=(1.45, .9, 0), bevel=.01).box(-w / 2, w / 2, -w / 2, w / 2, z0, z1).done()
    Solid('metal', loc=(1.45, .9, 0)).cyl(0, 0, 6.4, 7.2, .05, .004, seg=8).done()
    # water tank
    w = Solid('wood', loc=(-3.4, .3, 0)).cyl(0, 0, 2.95, 3.5, .3, .28, seg=18).cyl(0, 0, 3.5, 3.72, .33, .01, seg=18)
    for a in range(4):
        w.cyl(.2 * math.cos(a * 1.57 + .8), .2 * math.sin(a * 1.57 + .8), 2.65, 2.98, .018, seg=5)
    w.done()


@part
def palace():
    """Scalloped arches and domes: havelis, riads, pavilions."""
    m = Solid('wall').box(-2.9, 2.9, -.8, 1.2, -.3, 2.05).done()
    c = Solid('dark')
    for x in (-2.35, -1.6, 1.6, 2.35):
        c.arch(x, .1, .5, 1.35, -1.2, -.35, top='point')
    cut(m, c)
    c = Solid('dark').arch(0, .05, 1.0, 1.75, -1.2, -.2, top='point')
    f = Solid('wall').box(-.95, .95, -1.05, -.6, -.3, 2.5).done()
    cut(f, c), cut(m, Solid('dark').arch(0, .05, 1.0, 1.75, -1.2, -.2, top='point'))
    g = Solid('glow').box(-.5, .5, -.24, -.21, .05, 1.8)
    for x in (-2.35, -1.6, 1.6, 2.35):
        g.box(x - .25, x + .25, -.38, -.36, .1, 1.4)
    g.done()
    t = Solid('trim', bevel=.01).box(-3, 3, -.92, 1.3, 2.03, 2.12).box(-1.05, 1.05, -1.16, -.5, 2.48, 2.57).done()
    b = Solid('trim')
    for x in np.linspace(-2.85, 2.85, 30):
        if abs(x) > 1:
            b.prism([(x - .08, 2.12), (x + .08, 2.12), (x + .08, 2.24), (x, 2.34), (x - .08, 2.24)], -.84, -.78)
    for x in np.linspace(-.86, .86, 9):
        b.prism([(x - .08, 2.57), (x + .08, 2.57), (x + .08, 2.7), (x, 2.8), (x - .08, 2.7)], -1.08, -1.02)
    b.done()
    def dome(x, y, z, r, legs=True):
        k = Solid('trim', smooth=False)
        if legs:
            for a in range(8):
                k.cyl(x + r * .82 * math.cos(a * math.pi / 4), y + r * .82 * math.sin(a * math.pi / 4), z, z + r * 1.5, r * .075, seg=8)
            k.cyl(x, y, z + r * 1.5, z + r * 1.62, r * 1.18, seg=24).cyl(x, y, z - .02, z + .05, r * 1.05, seg=24)
            z += r * 1.62
        k.done()
        p = [(r * 1.0, 0), (r * 1.06, r * .2), (r * 1.02, r * .5), (r * .86, r * .85), (r * .55, r * 1.15), (r * .22, r * 1.36), (r * .06, r * 1.52), (.012, r * 1.7)]
        lathe([(a, z + h) for a, h in p], 'roof', seg=32, loc=(x, y, 0))
        Solid('metal', smooth=True).ball(x, y, z + r * 1.72, r * .08).rod((x, y, z + r * 1.7), (x, y, z + r * 2.05), .012).done()
    dome(0, .2, 2.12, .95)
    for x in (-2.45, 2.45):
        dome(x, .2, 2.12, .45)
    for x in (-.8, .8):
        dome(x, -.8, 2.57, .2)
    Solid('stone', bevel=.015).box(-1.5, 1.5, -1.8, -.8, -.2, .05).box(-3.05, 3.05, -1.2, 1.3, -.2, .02).done()


@part
def lodge():
    """An A-frame in the mountains."""
    W, H, L = 1.75, 3.1, 1.6
    Solid('wood').prism([(-W + .15, 0), (W - .15, 0), (0, H - .25)], -L + .18, L).done()
    p, t = Solid('glow'), Solid('trim')
    p.prism([(-W + .42, .35), (W - .42, .35), (0, H - .62)], -L + .14, -L + .17)
    for x in (-.8, -.4, 0, .4, .8):
        t.box(x - .02, x + .02, -L + .1, -L + .16, 0, (H - .35) * (1 - abs(x) / (W - .2)))
    for z in (.35, 1.15, 1.75):
        k = (W - .2) * (1 - z / (H - .3))
        t.box(-k, k, -L + .1, -L + .16, z - .025, z + .025)
    p.done(), t.done()
    for s in (-1, 1):
        V, Q, S = [], [], []
        d = Vector((-s * W, 0, H)); up = Vector((s * H, 0, W)).normalized()
        n = 15
        for i in range(n):
            for (q, e) in ((i / n, .05), ((i + 1.12) / n, .015)):
                for y in np.linspace(-L - .25, L + .1, 15):
                    V.append(Vector((s * W, y, 0)) + d * min(q, 1.0) + up * e)
            for j in range(14):
                b = i * 30 + j
                Q.append((b, b + 1, b + 16, b + 15) if s > 0 else (b, b + 15, b + 16, b + 1)); S.append(R.uniform(.36, .62))
        mesh(V, Q, 'roof', shade=S)
        Solid('trim').rod((s * W, -L - .25, 0), (0, -L - .25, H), .05, seg=4).done()
    Solid('wood', bevel=.01).box(-W - .1, W + .1, -L - 1.0, -L + .2, -.1, .14).done()
    r = Solid('wood')
    for x in np.linspace(-W, W, 10):
        r.box(x - .02, x + .02, -L - .98, -L - .94, .14, .5)
    r.box(-W - .05, W + .05, -L - .99, -L - .93, .48, .52).done()
    Solid('stone').box(.5, .95, .3, .75, 1.6, 3.5).done()


# ---------- trees ----------
def crown(cs, n, leaf, slot, flat=.8):
    P, Q, G = [], [], []
    tot = sum(r * r for _, r in cs)
    mid = np.mean([c for c, _ in cs], 0)
    for c, r in cs:
        k = max(1, int(n * r * r / tot))
        d = sphere(k)
        P.append(c + d * [1, 1, flat] * r * N.uniform(.86, 1.05, (k, 1)))
        Q.append(d + [0, 0, .3])
        G.append(d * .7 + (P[-1] - mid) * .6 + [0, 0, .25])
    P, Q, G = map(np.concatenate, (P, Q, G))
    z = (P[:, 2] - P[:, 2].min()) / np.ptp(P[:, 2])
    leaves(P, Q, leaf, slot, shade=.3 + .3 * z + N.normal(0, .09, len(P)), soft=G)
    s = Solid('core', smooth=True)
    for c, r in cs:
        s.ball(*c, r * .8, sz=flat, seg=10)
    s.done()


def clumps(r, h, n, flat=.8, spread=.55):
    return [(np.array([0, 0, h + r * .12]), r * .7)] + [(np.array([math.cos(a) * r * spread * R.uniform(.75, 1.1), math.sin(a) * r * spread * R.uniform(.75, 1.1), h + R.uniform(-.25, .25) * r * flat]), r * R.uniform(.4, .56)) for a in np.linspace(0, 2 * np.pi, n, endpoint=False) + R.random()]


def trunk(h, r, cs=(), start=.45, bend=0):
    tube([(bend * math.sin(t * 2.4) * .5, 0, h * t) for t in np.linspace(0, 1, 7)], lambda t: r * (1.25 - .65 * t), 'bark', seg=8)
    s = Solid('bark', smooth=True)
    for c, cr in cs:
        s.rod((0, 0, h * start), Vector(c), r * .5, r * .22, seg=6)
    s.done()


@part
def cypress():
    n = 1500
    z = N.beta(1.15, 1.35, n)
    w, h = .34, 2.7
    prof = lambda t: w * np.power(np.sin(np.pi * np.clip(t * .93 + .05, 0, 1)), .72) * (1 - .35 * t)
    th = N.uniform(0, 2 * np.pi, n)
    r = prof(z) * (1 + .12 * np.sin(th * 5 + z * 22)) * N.uniform(.86, 1.05, n)
    P = np.stack([r * np.cos(th), r * np.sin(th), .12 + z * h], 1)
    G = np.stack([np.cos(th), np.sin(th), np.full(n, .55)], 1)
    leaves(P, G, .088, 'leaf2', shade=.36 + .26 * z + N.normal(0, .1, n), soft=G)
    lathe([(prof(t) * .86, .12 + t * h) for t in np.linspace(.01, .97, 12)], 'core', seg=12)
    Solid('bark').cyl(0, 0, 0, .3, .045, seg=7).done()


@part
def olive():
    cs = clumps(.72, 1.25, 7)
    crown(cs, 1700, .085, 'leaf')
    trunk(1.0, .055, cs[1:5], bend=.12)


@part
def oak():
    cs = clumps(1.15, 1.95, 9, flat=.78) + [(np.array([.2, .1, 2.6]), .62), (np.array([-.35, -.2, 2.45]), .55)]
    crown(cs, 3000, .11, 'leaf')
    trunk(1.6, .12, cs[1:7], start=.5)


@part
def pine():
    P, Q, G, S = [], [], [], []
    h = 2.7
    c = Solid('core')
    for i in range(8):
        t = i / 8
        r, z = .78 * (1 - t) ** .85 + .06, .4 + t * (h - .4)
        k = int(300 * (1 - t) + 50)
        a, q = N.uniform(0, 2 * np.pi, k), np.sqrt(N.uniform(.12, 1, k))
        d = np.stack([np.cos(a), np.sin(a)], 1)
        P.append(np.concatenate([d * (q * r)[:, None], (z + .36 * (1 - q) - .05 * np.sin(a * 7) * q)[:, None]], 1))
        G.append(np.concatenate([d * .8, np.full((k, 1), .6)], 1)); Q.append(G[-1]); S.append(.3 + .32 * q + N.normal(0, .06, k))
        c.cyl(0, 0, z - .06, z + .4, r * .86, .02, seg=12)
    leaves(np.concatenate(P), np.concatenate(Q), .085, 'leaf2', shade=np.concatenate(S), soft=np.concatenate(G))
    c.done()
    Solid('bark').cyl(0, 0, 0, .5, .06, seg=8).done()


@part
def palm():
    pts = [(.38 * t * t, 0, 2.5 * t) for t in np.linspace(0, 1, 12)]
    tube(pts, lambda t: .075 * (1 - .4 * t) * (1 + .1 * math.sin(t * 90)), 'bark', seg=8)
    top = Vector(pts[-1])
    V, F, S = [], [], []
    for i in range(15):
        a = i / 15 * 2 * math.pi + R.uniform(-.12, .12)
        up, L = R.uniform(.05, .75), R.uniform(.95, 1.2)
        d, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        spine = [top + d * L * t + Vector((0, 0, up * t - (1.0 + up * .5) * t * t)) for t in np.linspace(0, 1, 12)]
        for k in range(1, 12):
            w = .30 * math.sin(min(1, k / 11 * 1.15) * math.pi * .86) + .03
            for s in (-1, 1):
                p, tip = spine[k - 1], spine[k] + side * s * w - Vector((0, 0, w * .45))
                b = len(V)
                V += [p, spine[k] * .55 + p * .45, tip]
                F.append((b, b + 1, b + 2)); S.append(R.uniform(.35, .65))
    mesh(V, F, 'leaf', shade=S)
    s = Solid('wood', smooth=True)
    for a in range(4):
        s.ball(top.x + .07 * math.cos(a * 1.6), .07 * math.sin(a * 1.6), top.z - .06, .055, seg=8)
    s.done()


@part
def birch():
    for x, y, h, lean in ((0, 0, 2.5, .06), (.32, .18, 2.1, .16), (-.26, .2, 2.25, -.14)):
        tube([(x + lean * t * 2, y, h * t) for t in np.linspace(0, 1, 6)], lambda t: .04 * (1.1 - .75 * t), 'white', seg=7)
        k = Solid('dark')
        for i in range(7):
            z = R.uniform(.15, h * .6)
            k.box(x + lean * z / h * 2 - .03, x + lean * z / h * 2 + .03, y - .043, y - .036, z, z + .015)
        k.done()
        cs = [(np.array([x + lean * 2 * z / h + R.uniform(-.12, .12), y + R.uniform(-.12, .12), z]), r) for z, r in ((h * .62, .28), (h * .78, .34), (h * .95, .27), (h * 1.08, .17))]
        crown(cs, 520, .075, 'leaf', flat=1.15)


@part
def blossom():
    cs = clumps(.85, 1.35, 8, flat=.62, spread=.68)
    P = np.concatenate([c + sphere(int(900 * r)) * [1, 1, .62] * r * N.uniform(.7, 1.08, (int(900 * r), 1)) for c, r in cs])
    blooms(P[: len(P) // 2], .075, ('flowerA', 'flowerB'), petals=3)
    s = Solid('flowerB', smooth=True)
    for c, r in cs:
        s.ball(*c, r * .72, sz=.62, seg=10)
    s.done()
    trunk(1.05, .065, cs[1:7], bend=.18)


@part
def cactus():
    s = Solid('leaf2', smooth=True)
    def limb(p, r):
        tube(p, r, 'leaf2', seg=12)
        s.ball(*p[-1], r, seg=12)
    limb([(0, 0, 0), (0, 0, .9), (0, 0, 1.9)], .15)
    limb([(0, 0, .85), (.28, 0, .88), (.38, 0, 1.0), (.4, 0, 1.5)], .1)
    limb([(0, 0, .65), (-.26, 0, .68), (-.35, 0, .8), (-.36, 0, 1.15)], .09)
    s.done()
    V, F = [], []
    for i in range(16):
        a = i * 2.4; e = .25 + i * .06; L = .42 - i * .012
        d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        q = d.orthogonal().normalized() * .055
        o = Vector((.6, -.45, 0)); b = len(V)
        V += [o, o + d * L * .45 + q, o + d * L, o + d * L * .45 - q]; F.append((b, b + 1, b + 2, b + 3))
    mesh(V, F, 'leaf')


@part
def bush():
    q = sphere(420)
    p = q * [.34, .3, .26] * N.uniform(.85, 1.08, (420, 1)) + [0, 0, .2]
    leaves(p, q, .07, 'leaf', shade=.3 + p[:, 2] * .7 + N.normal(0, .08, 420), soft=q + [0, 0, .3])
    Solid('core', smooth=True).ball(0, 0, .18, .28, sz=.75, seg=10).done()
    blooms(p[p[:, 2] > .2][:46], .055)


@part
def vines():
    """One row of a vineyard, four units long."""
    n = 560
    x = N.uniform(-2, 2, n)
    p = np.stack([x, N.normal(0, .07, n), .16 + N.uniform(0, .3, n) + .03 * np.sin(x * 9)], 1)
    leaves(p, N.normal(0, 1, (n, 3)) + [0, 0, .6], .085, 'leaf', soft=np.stack([np.zeros(n), np.sign(p[:, 1]) * .5, np.ones(n)], 1))
    s = Solid('wood')
    for a in np.linspace(-1.95, 1.95, 8):
        s.cyl(a, 0, 0, .5, .016, seg=5)
    s.done()


@part
def lavender():
    """A border of lavender, one unit long."""
    n = 150
    p = np.stack([N.uniform(-.52, .52, n), N.normal(0, .06, n), N.uniform(.04, .13, n)], 1)
    leaves(p, np.tile([0, 0, 1.], (n, 1)), .05)
    blooms(np.stack([N.uniform(-.52, .52, 120), N.normal(0, .07, 120), N.uniform(.12, .24, 120)], 1), .035, ('accent2',), petals=4)


def blades(n, r, h, slot='grass', w=.012, lean=.35):
    """Grass: thin bent blades, each two quads, rooted in a disc."""
    V, F, S = [], [], []
    for _ in range(n):
        a, q, t = R.uniform(0, 6.283), r * math.sqrt(R.random()), R.uniform(0, 6.283)
        x, y, L = q * math.cos(a), q * math.sin(a), h * R.uniform(.55, 1.2)
        dx, dy, k, b = math.cos(t), math.sin(t), L * lean * R.uniform(.3, 1.3), len(V)
        for u, o, g in ((0, 0, 1), (.55, .3, .8), (1, 1, .12)):
            V += [(x + dx * k * o - dy * w * g, y + dy * k * o + dx * w * g, L * u), (x + dx * k * o + dy * w * g, y + dy * k * o - dx * w * g, L * u)]
        F += [(b, b + 1, b + 3, b + 2), (b + 2, b + 3, b + 5, b + 4)]
        c = R.uniform(.3, .62)
        S += [c - .12, c + .1]
    mesh(V, F, slot, shade=S, normals=[(0, -.15, 1)] * len(V))


@part
def tuft():
    blades(40, .3, .1, w=.009, lean=.7)


@part
def meadow():
    """Long grass with their flowers growing in it."""
    blades(40, .42, .17, w=.009, lean=.6)
    n = 11
    p = np.stack([N.uniform(-.38, .38, n), N.uniform(-.38, .38, n), N.uniform(.13, .27, n)], 1)
    s = Solid('leaf2')
    for x, y, z in p:
        s.rod((x, y, 0), (x + .01, y, z), .005, seg=3)
    s.done()
    blooms(p, .036, petals=7)


@part
def reeds():
    blades(46, .4, .62, w=.012, lean=.22)
    s = Solid('bark', smooth=True)
    for i in range(6):
        x, y, z = R.uniform(-.3, .3), R.uniform(-.25, .25), R.uniform(.5, .68)
        s.rod((x, y, 0), (x, y, z), .005, seg=4)
        s.rod((x, y, z - .02), (x, y, z + .1), .017, seg=6)
    s.done()


@part
def bough():
    """A branch that reaches in from the edge of a picture, two units long, toward +X."""
    def pt(t):
        return np.array([2.1 * t, .12 * math.sin(t * 5), .22 * math.sin(t * 2.6) - .5 * t * t])
    tube([pt(t) for t in np.linspace(0, 1, 10)], lambda t: .035 * (1.1 - .9 * t), 'bark', seg=6)
    P, Q = [], []
    s = Solid('bark')
    for i in range(16):
        t = .12 + i * .056
        a, side = pt(t), -1 if i % 2 else 1
        e = a + [R.uniform(.12, .3), side * R.uniform(.12, .4) * (1.2 - t), R.uniform(-.34, .06)]
        s.rod(tuple(a), tuple(e), .008, .003, seg=4)
        k = N.random((58, 1))
        P.append(a + (e - a) * k + N.normal(0, .05, (58, 3)))
        Q.append(e)
    s.done()
    P = np.concatenate(P)
    leaves(P, N.normal(0, 1, P.shape) + [0, 0, .8], .062, 'leaf')
    blooms(np.array(Q), .05, petals=8)


# ---------- the day ----------
def seat(s, x=0, y=0, a=0, z=0):
    """A small bentwood chair facing -Y before turning by a."""
    c, n = math.cos(a), math.sin(a)
    f = lambda u, v, w: (x + u * c - v * n, y + u * n + v * c, z + w)
    k = .085
    for u in (-k, k):
        for v in (-k, k):
            s.rod(f(u, v, 0), f(u, v, .21), .009, seg=4)
        s.rod(f(u, k, .2), f(u * .95, k + .03, .45), .009, seg=4)
    s.rod(f(0, k, .2), f(0, k + .03, .45), .006, seg=4)
    s.rod(f(-k, k + .03, .45), f(k, k + .03, .45), .011, seg=4)
    s.rod(f(0, 0, .2), f(0, 0, .224), .115, seg=10)


@part
def chairs():
    """Two banks of chairs either side of an aisle, facing +Y."""
    s = Solid('wood')
    for r in range(5):
        for c in range(1, 5):
            for q in (-1, 1):
                seat(s, q * (c * .27 + .06), -.35 - r * .46, math.pi)
    s.done()
    Solid('cloth').box(-.19, .19, -2.6, .35, 0, .012).done()
    p = np.array([(q * .245 + N.normal(0, .02), -.35 - r * .46 + N.normal(0, .02), .34) for r in range(5) for q in (-1, 1) for _ in range(3)])
    blooms(p, .035, petals=5)


def garland(F, n, slots=('flowerA', 'flowerB', 'flowerC'), leaf=.075, spread=.075, bloom=.055, share=.33):
    q = np.array([F(t) for t in N.uniform(0, 1, n)]) + N.normal(0, spread, (n, 3))
    m = n * 2
    d = N.normal(0, 1, (m, 3))
    leaves(np.repeat(q, 2, 0) + N.normal(0, .05, (m, 3)), d, leaf)
    blooms(q[: int(n * share)], bloom, slots, petals=5)


@part
def ring():
    """A round arch, flowers down one side."""
    p = lambda t: (math.cos(t) * .95, 0, .92 + math.sin(t) * .95)
    tube([p(t) for t in np.linspace(-.1 * np.pi, 1.1 * np.pi, 48)], .028, 'metal', seg=8)
    garland(lambda t: p((t ** 1.7) * np.pi * 1.2 - .1 * np.pi), 420)
    blooms(np.stack([N.normal(-1.0, .14, 24), N.normal(0, .1, 24), N.uniform(.04, .22, 24)], 1), .06)


@part
def canopy():
    """Four posts and a cloth: a chuppah, or shade for an outdoor ceremony."""
    w = Solid('wood')
    for x in (-.75, .75):
        for y in (-.6, .6):
            w.cyl(x, y, 0, 1.75, .03, seg=8)
    for y in (-.6, .6):
        w.rod((-.85, y, 1.72), (.85, y, 1.72), .022)
    for x in (-.75, .75):
        w.rod((x, -.7, 1.74), (x, .7, 1.74), .022)
    w.done()
    n = 24
    V = [(-.75 + 1.5 * i / n, -.6 + 1.2 * j / n, 1.76 - .16 * math.sin(math.pi * i / n) * math.sin(math.pi * j / n)) for i in range(n + 1) for j in range(n + 1)]
    F = [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1) for i in range(n) for j in range(n)]
    mesh(V, F, 'cloth', smooth=True)
    for x in (-.75, .75):
        V, F = [], []
        for i in range(13):
            for k in range(8):
                z = 1.74 - 1.6 * k / 7
                V.append((x + .05 * math.sin(i * 1.9) * (1 - .4 * math.sin(k / 7 * 3.14)), -.6 + (i / 12 - .5) * .3 * (.35 + .65 * abs(k / 7 - .55) * 1.6), z))
        for i in range(12):
            for k in range(7):
                F.append((i * 8 + k, i * 8 + k + 1, i * 8 + k + 9, i * 8 + k + 8))
        mesh(V, F, 'cloth', smooth=True)
    garland(lambda t: (-.8 + 1.6 * t, -.62, 1.74), 210)


@part
def mandap():
    """Carved pillars, a domed canopy, and marigold strings."""
    t = Solid('trim')
    for x in (-.8, .8):
        for y in (-.7, .7):
            t.box(x - .1, x + .1, y - .1, y + .1, 0, .12).cyl(x, y, .12, 1.6, .06, .05, seg=12).box(x - .09, x + .09, y - .09, y + .09, 1.6, 1.7)
            for z in (.35, .8, 1.25):
                t.cyl(x, y, z, z + .05, .085, seg=12)
    t.box(-.95, .95, -.85, .85, 1.7, 1.8).done()
    Solid('accent', bevel=.01).box(-1.05, 1.05, -.95, .95, -.1, .06).done()
    lathe([(.8, 1.8), (.82, 1.92), (.72, 2.15), (.5, 2.36), (.24, 2.5), (.06, 2.6), (.012, 2.74)], 'cloth', seg=32)
    Solid('metal', smooth=True).ball(0, 0, 2.72, .05).done()
    P = []
    for y in (-.86,):
        for a in np.linspace(-.8, .53, 4):
            P.append(sag((a, y, 1.72), (a + .27, y, 1.72), .16, 10))
        for x in np.linspace(-.86, .86, 9):
            P.append(np.array([(x, y - .02, 1.7 - i * .055) for i in range(5 + int(abs(x) * 9))]))
    blooms(np.concatenate(P), .034, ('flowerC', 'flowerA'), petals=4)
    Solid('metal').cyl(0, 0, .06, .16, .16, .2, seg=16).done()
    s = Solid('glow', smooth=True)
    for x, z in ((0, .22), (-.05, .19), (.05, .2)):
        s.ball(x, 0, z, .045, sz=1.7, seg=8)
    s.done()


def setting(s, w, x, y, z, a):
    s.rod((x, y, z), (x, y, z + .008), .062, seg=14)
    w.rod((x + .085 * math.cos(a), y + .085 * math.sin(a), z), (x + .085 * math.cos(a), y + .085 * math.sin(a), z + .075), .008, .018, seg=6)


def taper(w, f, x, y, z, h=.17):
    w.cyl(x, y, z, z + h, .01, seg=6)
    f.ball(x, y, z + h + .022, .015, sz=1.6, seg=6)


@part
def longtable():
    L, w, top = 4.0, .29, .37
    prof = [(-w - .03, .1), (-w - .02, .25), (-w, top - .01), (-w + .02, top), (w - .02, top), (w, top - .01), (w + .02, .25), (w + .03, .1)]
    n, V, F = 48, [], []
    for i in range(n + 1):
        for k, (y, z) in enumerate(prof):
            V.append((-L / 2 + L * i / n, y + (.016 * math.sin(i * 1.7 + k) if k in (0, 1, 6, 7) else 0), z))
    for i in range(n):
        for k in range(7):
            a = i * 8 + k
            F.append((a, a + 8, a + 9, a + 1))
    mesh(V, F, 'cloth', smooth=True)
    Solid('cloth').box(-L / 2 - .004, -L / 2 + .01, -w - .02, w + .02, .1, top).box(L / 2 - .01, L / 2 + .004, -w - .02, w + .02, .1, top).done()
    s, c, g, wax, fl = Solid('wood'), Solid('china'), Solid('china'), Solid('white'), Solid('glow', smooth=True)
    for i in range(12):
        x = -L / 2 + .2 + i * (L - .4) / 11
        for q in (-1, 1):
            seat(s, x, q * .43, 0 if q > 0 else math.pi)
            setting(c, g, x, q * .2, top, 0)
    for i in range(8):
        taper(wax, fl, -L / 2 + .3 + i * (L - .6) / 7, 0, top)
    for b in (s, c, g, wax, fl):
        b.done()
    m = 230
    q = np.stack([N.uniform(-L / 2 + .08, L / 2 - .08, m), N.normal(0, .045, m), top + .02 + N.uniform(0, .05, m)], 1)
    leaves(np.repeat(q, 2, 0) + N.normal(0, .03, (m * 2, 3)), np.tile([0, 0, 1.], (m * 2, 1)), .05)
    blooms(q[::3], .036, petals=5)


@part
def roundtable():
    top, r = .37, .46
    V, F = [], []
    n = 48
    for rr, z, f in ((.001, top, 0), (r * .96, top, 0), (r, top - .012, 0), (r + .02, .2, 1), (r + .04, .03, 1.4)):
        for i in range(n):
            a = i / n * 2 * math.pi
            k = rr + f * .018 * math.sin(a * 12)
            V.append((k * math.cos(a), k * math.sin(a), z))
    for a in range(4):
        for i in range(n):
            j = (i + 1) % n
            F.append((a * n + i, (a + 1) * n + i, (a + 1) * n + j, a * n + j))
    mesh(V, F, 'cloth', smooth=True)
    s, c, g, wax, fl = Solid('wood'), Solid('china'), Solid('china'), Solid('white'), Solid('glow', smooth=True)
    for i in range(8):
        a = i * math.pi / 4
        seat(s, .62 * math.cos(a), .62 * math.sin(a), a - math.pi / 2)
        setting(c, g, .34 * math.cos(a), .34 * math.sin(a), top, a + 1.7)
    for i in range(3):
        a = i * 2.1 + .5
        taper(wax, fl, .15 * math.cos(a), .15 * math.sin(a), top, .2)
    for b in (s, c, g, wax, fl):
        b.done()
    q = sphere(60) * .1 * [1, 1, .8] + [0, 0, top + .12]
    leaves(q, q - [0, 0, top + .05], .05)
    blooms(q[q[:, 2] > top + .1], .05, petals=5)
    Solid('china').cyl(0, 0, top, top + .1, .05, .07, seg=12).done()


@part
def lights():
    """Strings of bulbs on four poles, 4.6 by 2.6."""
    P = [(-2.3, -1.3), (2.3, -1.3), (2.3, 1.3), (-2.3, 1.3)]
    w = Solid('wood')
    for x, y in P:
        w.cyl(x, y, 0, 2.05, .028, .022, seg=8)
    w.done()
    B = []
    for a, b in ((0, 1), (3, 2), (0, 3), (1, 2), (0, 2), (1, 3)):
        s = sag((*P[a], 2.02), (*P[b], 2.02), .4 if a + b != 3 else .2, 26)
        tube(s, .006, 'dark', seg=4)
        B.append(s[1:-1:2])
    bulbs(np.concatenate(B), .032)


@part
def dancefloor():
    a, b = Solid('trim'), Solid('dark')
    for i in range(8):
        for j in range(8):
            (a if (i + j) % 2 else b).box(-1 + i * .25, -.75 + i * .25, -1 + j * .25, -.75 + j * .25, 0, .025)
    a.done(), b.done()
    Solid('metal').box(-1.03, 1.03, -1.03, -1, 0, .032).box(-1.03, 1.03, 1, 1.03, 0, .032).box(-1.03, -1, -1.03, 1.03, 0, .032).box(1, 1.03, -1.03, 1.03, 0, .032).done()


@part
def cake():
    Solid('cloth').cyl(0, 0, 0, .4, .27, .24, seg=28).done()
    c = Solid('china', bevel=.008)
    for r, z0, z1 in ((.17, .42, .56), (.125, .56, .7), (.08, .7, .82)):
        c.cyl(0, 0, z0, z1, r, seg=32)
    c.done()
    Solid('metal').cyl(0, 0, .4, .42, .2, seg=28).done()
    q = np.array([(math.cos(a) * r, math.sin(a) * r, z) for a, r, z in [(i * .42 - 2.4, .17 - i * .011, .44 + i * .042) for i in range(9)]] + [(0, 0, .84), (.03, .02, .84), (-.03, -.02, .85)])
    blooms(np.repeat(q, 2, 0) + N.normal(0, .012, (24, 3)), .038, petals=6)


@part
def bar():
    Solid('wood', bevel=.012).box(-.7, .7, -.2, .2, 0, .5).box(-.78, .78, -.27, .25, .5, .54).done()
    t = Solid('trim')
    for x in np.linspace(-.6, .6, 5):
        t.box(x - .1, x + .1, -.215, -.2, .08, .42)
    t.done()
    b, g = Solid('leaf2', smooth=True), Solid('glass')
    for i, x in enumerate(np.linspace(-.55, .1, 6)):
        b.cyl(x, .1, .54, .68, .028, seg=8).cyl(x, .1, .68, .76, .012, seg=6)
    for x in np.linspace(.25, .6, 4):
        g.cyl(x, -.05, .54, .62, .012, .03, seg=8)
    b.done(), g.done()
    garland(lambda t: (-.75 + 1.5 * t, -.27, .52), 70, leaf=.05, spread=.03, bloom=.035)


@part
def balloons():
    s = {k: Solid(k, smooth=True) for k in ('flowerA', 'flowerB', 'accent', 'metal')}
    for i in range(15):
        a = i * 2.4
        r = .09 * math.sqrt(i)
        x, y, z = r * math.cos(a), r * math.sin(a), 1.75 - r * .9 + R.uniform(-.1, .12)
        k = list(s)[i % 4]
        s[k].ball(x, y, z, .15, sz=1.18, seg=16)
        s[k].cyl(x, y, z - .2, z - .165, .02, .006, seg=6)
        tube([(x, y, z - .2), (x * .5, y * .5, z * .55), (0, 0, .1)], .003, 'white', seg=4)
    for b in s.values():
        b.done()
    Solid('metal', bevel=.01).box(-.06, .06, -.06, .06, 0, .1).done()


# ---------- the people ----------
@part
def dog():
    f = Solid('fur', smooth=True)
    f.ball(0, 0, .2, .085, sx=1.9, sy=.92, sz=1).ball(.1, 0, .215, .09, sx=1.05, sy=.95)
    f.rod((.13, 0, .23), (.2, 0, .31), .055, .045, seg=12).ball(.215, 0, .335, .06, sx=1.1).ball(.275, 0, .318, .034, sx=1.45, sy=.85, sz=.8)
    for x in (-.11, .11):
        for y in (-.045, .045):
            f.rod((x, y, .19), (x + .005, y, .02), .027, .018, seg=8).ball(x + .015, y, .016, .022, sx=1.3, sz=.7, seg=8)
    f.done()
    tube([(-.15, 0, .24), (-.21, 0, .3), (-.24, 0, .37), (-.22, 0, .42)], lambda t: .02 * (1.1 - .7 * t), 'fur', seg=8)
    e = Solid('dark', smooth=True)
    for y in (-1, 1):
        e.ball(.195, y * .058, .33, .03, sx=.8, sy=.4, sz=1.35, seg=10)
    e.done()
    b = Solid('black', smooth=True).ball(.322, 0, .325, .012, seg=8)
    for y in (-1, 1):
        b.ball(.262, y * .03, .352, .008, seg=8)
    b.done()
    tube([(.165 + .0 * math.cos(a), .052 * math.cos(a), .275 + .05 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 16, endpoint=False)], .009, 'accent', seg=6, closed=True)


@part
def cat():
    f = Solid('fur', smooth=True)
    f.ball(0, 0, .1, .085, sx=1.05, sy=.9, sz=1.15).ball(.03, 0, .19, .058, sz=1.25).ball(.05, 0, .285, .056, sy=1.08)
    for y in (-1, 1):
        f.rod((.06, y * .03, .16), (.085, y * .03, .015), .02, .016, seg=8).ball(-.03, y * .06, .05, .045, sx=1.2, sz=1, seg=10)
        f.rod((.045, y * .034, .32), (.04, y * .042, .38), .022, .002, seg=6)
    f.done()
    tube([(-.07, 0, .04), (-.13, .06, .03), (-.1, .14, .03), (-.0, .16, .035)], lambda t: .018 * (1 - .4 * t), 'fur', seg=8)
    b = Solid('black', smooth=True).ball(.106, 0, .28, .007, seg=6)
    for y in (-1, 1):
        b.ball(.098, y * .024, .295, .008, seg=6)
    b.done()


def wheel(d, m, x, y, r, w=.07):
    d.rod((x, y - w / 2, r), (x, y + w / 2, r), r, seg=22)
    m.rod((x, y - w / 2 - .006, r), (x, y + w / 2 + .006, r), r * .58, seg=16)


@part
def car():
    """A round-shouldered old convertible with cans on the back."""
    pts = [(-.78, .16), (-.8, .3), (-.72, .4), (-.35, .44), (-.3, .42), (.18, .42), (.24, .45), (.62, .41), (.8, .34), (.82, .2), (.78, .15)]
    b = Solid('accent', smooth=True)
    b.prism(pts, -.27, .27)
    for x in (-.5, .5):
        for y in (-.27, .27):
            b.ball(x, y, .22, .19, sx=1.18, sy=.42, sz=1.02, seg=18)
    o = b.done()
    m = o.modifiers.new('b2', 'BEVEL'); m.width, m.segments, m.limit_method = .05, 3, 'ANGLE'
    d, c = Solid('black'), Solid('metal', smooth=True)
    for x in (-.5, .5):
        for y in (-.27, .27):
            wheel(d, c, x, y, .14)
    for x in (-.85, .85):
        c.rod((x, -.27, .17), (x, .27, .17), .022)
    for y in (-.17, .17):
        c.ball(.79, y, .33, .045, sx=.6)
    c.done()
    d.done()
    s = Solid('wood', bevel=.015).box(-.32, -.18, -.2, .2, .36, .56).box(-.2, .16, -.2, .2, .38, .45).done()
    Solid('glass').prism([(.2, .44), (.23, .44), (.12, .66), (.1, .66)], -.23, .23).done()
    tube([(.21, -.24, .44), (.11, -.24, .67), (.11, .24, .67), (.21, .24, .44)], .012, 'metal', seg=6)
    k = Solid('metal')
    for i in range(4):
        y = -.15 + i * .1
        x = -1.05 - (i % 2) * .12
        tube([(-.84, y * .6, .18), (x + .06, y, .03)], .003, 'white', seg=4)
        k.rod((x - .04, y, .03), (x + .04, y, .03), .026, seg=10)
    k.done()
    p = np.stack([N.uniform(-.72, -.5, 26), N.uniform(-.18, .18, 26), N.uniform(.42, .46, 26)], 1)
    blooms(p, .045)
    leaves(np.repeat(p, 2, 0), np.tile([0, 0, 1.], (52, 1)), .055)


@part
def van():
    b = Solid('accent', bevel=.05).box(-.85, .8, -.3, .3, .16, .5).done()
    b.modifiers['b'].segments = 4
    b = Solid('white', bevel=.06).box(-.85, .74, -.29, .29, .48, .9).done()
    b.modifiers['b'].segments = 4
    p = Solid('pane')
    for x in (-.62, -.24, .14):
        p.box(x - .15, x + .15, -.296, .296, .58, .78)
    p.box(.44, .64, -.296, .296, .58, .78).box(.7, .746, -.25, .25, .56, .8).done()
    d, c = Solid('black'), Solid('metal', smooth=True)
    for x in (-.52, .48):
        for y in (-.27, .27):
            wheel(d, c, x, y, .15)
    for y in (-.2, .2):
        c.ball(.8, y, .36, .055, sx=.4)
    c.rod((.83, -.3, .2), (.83, .3, .2), .022).rod((-.88, -.3, .2), (-.88, .3, .2), .022)
    d.done(), c.done()
    s = Solid('flowerB', smooth=True).ball(-.1, 0, .97, .6, sx=1, sy=.2, sz=.045, seg=22).done()
    Solid('wood').rod((-.4, -.26, .93), (-.4, .26, .93), .014).rod((.25, -.26, .93), (.25, .26, .93), .014).done()


@part
def bicycle():
    s = Solid('accent')
    a, b, c, h = (-.24, 0, .15), (.26, 0, .15), (-.03, 0, .15), (.2, 0, .36)
    q = (-.1, 0, .37)
    for i, j in ((a, c), (c, q), (a, q), (c, h), (q, h), (h, b)):
        s.rod(i, j, .012, seg=6)
    s.rod(h, (.18, 0, .46), .01, seg=6).done()
    for x in (-.24, .26):
        tube([(x + .145 * math.cos(t), 0, .15 + .145 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)], .011, 'black', seg=6, closed=True)
        k = Solid('metal')
        for t in np.linspace(0, math.pi, 7)[:-1]:
            k.rod((x - .14 * math.cos(t), 0, .15 - .14 * math.sin(t)), (x + .14 * math.cos(t), 0, .15 + .14 * math.sin(t)), .002, seg=3)
        k.done()
    tube([(.14, -.13, .47), (.2, -.08, .48), (.18, 0, .46), (.2, .08, .48), (.14, .13, .47)], .009, 'metal', seg=6)
    Solid('wood', smooth=True).ball(-.1, 0, .4, .05, sx=1.4, sy=.8, sz=.4).cyl(.29, 0, .36, .46, .055, .075, seg=12).done()
    p = sphere(18) * .06 + [.29, 0, .5]
    blooms(p, .04), leaves(np.repeat(p, 2, 0), N.normal(0, 1, (36, 3)), .05)


@part
def sailboat():
    V, F = [], []
    for i in range(13):
        t = i / 12 * 2 - 1
        w = .26 * (1 - max(0, t) ** 2.4) * (1 - .25 * max(0, -t) ** 2)
        for y, z in ((-w, .24 + .08 * t * t), (-w * .8, .08), (0, .0 + .1 * max(0, t) ** 3), (w * .8, .08), (w, .24 + .08 * t * t)):
            V.append((t * .75, y, z))
    for i in range(12):
        for k in range(4):
            F.append((i * 5 + k, i * 5 + k + 1, i * 5 + k + 6, i * 5 + k + 5))
    F.append((0, 1, 2, 3, 4))
    mesh(V, F, 'accent', smooth=True).modifiers.new('s', 'SOLIDIFY').thickness = .025
    Solid('wood').box(-.7, .55, -.17, .17, .19, .2).cyl(.08, 0, .1, 1.75, .02, .013, seg=8).rod((.08, 0, .42), (-.66, 0, .42), .013).done()
    for P in ([(.05, 1.68), (.05, .46), (-.64, .46)], [(.12, 1.5), (.72, .36), (.14, .42)]):
        n, V, F = 9, [], []
        a, b, c = (np.array([p[0], 0, p[1]]) for p in P)
        ix = {}
        for i in range(n + 1):
            for j in range(n + 1 - i):
                u, v = i / n, j / n
                p = a * (1 - u - v) + b * u + c * v
                p[1] = .13 * 27 * u * v * (1 - u - v) + .05 * v
                ix[i, j] = len(V); V.append(p)
        for i in range(n):
            for j in range(n - i):
                F.append((ix[i, j], ix[i + 1, j], ix[i, j + 1]))
                if i + j < n - 1:
                    F.append((ix[i + 1, j], ix[i + 1, j + 1], ix[i, j + 1]))
        mesh(V, F, 'cloth', smooth=True)


@part
def piano():
    pts = [(-.45, -.35), (.45, -.35), (.45, .05)] + [(.45 - .28 * (1 - math.cos(t)) , .05 + .6 * math.sin(t) * .55 + t * .12) for t in np.linspace(.2, 1.5, 7)] + [(-.2, .62), (-.4, .6), (-.45, .5)]
    s = Solid('black', bevel=.01)
    a = [s.bm.verts.new((x, y, .34)) for x, y in pts]; b = [s.bm.verts.new((x, y, .5)) for x, y in pts]
    s.bm.faces.new(a[::-1]); s.bm.faces.new(b)
    for i in range(len(pts)):
        j = (i + 1) % len(pts); s.bm.faces.new((a[i], a[j], b[j], b[i]))
    s.box(-.46, .46, -.5, -.35, .34, .4)
    for x, y in ((-.36, -.3), (.36, -.3), (-.25, .45)):
        s.cyl(x, y, 0, .34, .035, .045, seg=10)
    s.box(-.2, .2, -.78, -.6, .2, .24).box(-.17, -.14, -.75, -.63, 0, .2).box(.14, .17, -.75, -.63, 0, .2)
    s.done()
    V = [(x if x > -.4 else x, y, .52) for x, y in pts]
    hinge = -.45
    V = [(hinge + (x - hinge) * math.cos(.75), y, .52 + (x - hinge) * math.sin(.75)) for x, y in pts]
    mesh(V, [tuple(range(len(V)))], 'black').modifiers.new('s', 'SOLIDIFY').thickness = .02
    Solid('white').box(-.42, .42, -.49, -.38, .4, .41).done()
    k = Solid('black')
    for i in range(28):
        if i % 7 not in (2, 6):
            k.box(-.41 + i * .03, -.396 + i * .03, -.45, -.38, .41, .42)
    k.done()


@part
def campfire():
    s = Solid('stone', smooth=True)
    for i in range(11):
        a = i / 11 * 2 * math.pi
        s.ball(.27 * math.cos(a), .27 * math.sin(a), .04, .065, sz=.75, seg=8)
    s.done()
    w = Solid('bark')
    for i in range(5):
        a = i / 5 * 2 * math.pi
        w.rod((.19 * math.cos(a), .19 * math.sin(a), .03), (0, 0, .25), .028, seg=7)
    for a in (.4, 2.6, 4.6):
        w.rod((.72 * math.cos(a) - .3 * math.sin(a), .72 * math.sin(a) + .3 * math.cos(a), .09), (.72 * math.cos(a) + .3 * math.sin(a), .72 * math.sin(a) - .3 * math.cos(a), .09), .085, seg=10)
    w.done()
    f = Solid('glow', smooth=True)
    for x, y, r, z in ((0, 0, .08, .2), (.05, .03, .055, .14), (-.05, -.02, .055, .15)):
        f.ball(x, y, z, r, sz=1.9, seg=10)
    f.done()


@part
def picnic():
    a, b = Solid('accent'), Solid('white')
    for i in range(10):
        for j in range(8):
            (a if (i + j) % 2 else b).box(-.5 + i * .1, -.4 + i * .1, -.4 + j * .1, -.3 + j * .1, .005, .014)
    a.done(), b.done()
    Solid('wood', bevel=.01).box(-.35, -.05, .02, .24, .015, .18).done()
    tube([(-.2 + .13 * math.cos(t), .13, .18 + .14 * math.sin(t)) for t in np.linspace(0, math.pi, 10)], .011, 'wood', seg=6)
    Solid('leaf2', smooth=True).cyl(.18, .15, .015, .17, .03, seg=10).cyl(.18, .15, .17, .26, .012, seg=8).done()
    c = Solid('china')
    for x, y in ((.12, -.18), (.35, -.1), (-.2, -.22)):
        c.cyl(x, y, .015, .025, .07, seg=16)
    c.done()


@part
def telescope():
    w = Solid('wood')
    for a in range(3):
        t = a * 2.094 + .5
        w.rod((.17 * math.cos(t), .17 * math.sin(t), 0), (0, 0, .42), .014, seg=6)
    w.done()
    Solid('metal', smooth=True).rod((-.14, 0, .36), (.2, 0, .62), .035, .045, seg=16).rod((-.2, 0, .315), (-.14, 0, .36), .02, seg=10).done()
    Solid('accent', smooth=True).rod((.18, 0, .605), (.23, 0, .643), .053, seg=16).done()


@part
def surfboards():
    for x, k, a in ((-.13, 'accent', .06), (.13, 'flowerB', -.05)):
        Solid(k, smooth=True).ball(x, 0, .62, .6, sx=.2, sy=.035, sz=1.05, seg=22, rot=(a, 'Y')).done()
        Solid('white', smooth=True).ball(x, -.018, .62, .6, sx=.035, sy=.03, sz=.95, seg=16, rot=(a, 'Y')).done()


@part
def hotairballoon():
    V, F, n, m = [], [], 40, 20
    for i in range(m + 1):
        t = i / m
        a = math.pi * (.02 + .86 * t)
        r = 1.0 * math.sin(a) * (1 if t < .5 else 1 - .32 * (t - .5) ** 1.5 * 2)
        for k in range(n):
            q = k / n * 2 * math.pi
            e = 1 + .025 * abs(math.sin(q * 10))
            V.append((r * e * math.cos(q), r * e * math.sin(q), 2.35 + 1.12 * math.cos(a)))
    for z in range(3):
        f = [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for i in range(m) for k in range(n) if (k // 2) % 3 == z]
        mesh(V, f, ('flowerA', 'accent', 'white')[z], smooth=True)
    b = Solid('wood', bevel=.012).box(-.16, .16, -.16, .16, .55, .78).done()
    for x in (-.15, .15):
        for y in (-.15, .15):
            tube([(x, y, .78), (x * 1.9, y * 1.9, 1.35)], .005, 'dark', seg=4)


@part
def dock():
    w = Solid('wood')
    for i in range(20):
        w.box(-.32, .32, i * .13, i * .13 + .115, .2, .235)
    for y in (.1, 1.2, 2.4):
        for x in (-.32, .32):
            w.cyl(x, y, -.4, .45, .032, seg=8)
    w.done()


@part
def rowboat():
    V, F = [], []
    for i in range(13):
        t = i / 12 * 2 - 1
        w = .22 * (1 - abs(t) ** 2.6)
        for y, z in ((-w, .2 + .07 * t * t), (-w * .72, .05), (0, .02 + .06 * t * t), (w * .72, .05), (w, .2 + .07 * t * t)):
            V.append((t * .62, y, z))
    for i in range(12):
        for k in range(4):
            F.append((i * 5 + k, i * 5 + k + 1, i * 5 + k + 6, i * 5 + k + 5))
    mesh(V, F, 'white', smooth=True).modifiers.new('s', 'SOLIDIFY').thickness = .02
    Solid('wood').box(-.27, -.19, -.19, .19, .13, .15).box(.15, .23, -.19, .19, .13, .15).rod((-.1, -.42, .1), (.05, .05, .24), .009, seg=5).rod((-.1, .42, .1), (.05, -.05, .24), .009, seg=5).done()


@part
def umbrella():
    Solid('wood').cyl(0, 0, 0, 1.02, .016, seg=8).done()
    n = 10
    for z in (0, 1):
        V, F = [(0, 0, 1.06)], []
        for i in range(n):
            a = i / n * 2 * math.pi
            V.append((.62 * math.cos(a), .62 * math.sin(a), .84))
        F = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n) if i % 2 == z]
        mesh(V, F, ('accent', 'white')[z])
    for s in (-1, 1):
        k = Solid('wood', loc=(s * .42, -.3, 0)).box(-.13, .13, -.35, .2, .1, .125).box(-.12, .12, .17, .2, .1, .4)
        k.done()
        Solid('cloth', loc=(s * .42, -.3, 0)).box(-.12, .12, -.34, .17, .125, .145).done()


@part
def rocks():
    s = Solid('stone')
    for x, y, r in ((0, 0, .3), (.38, .1, .2), (-.3, .16, .22), (.12, -.26, .13)):
        c = bmesh.ops.create_icosphere(s.bm, subdivisions=2, radius=r)
        for v in c['verts']:
            v.co += Vector(N.normal(0, r * .09, 3))
            v.co.z *= .72
            v.co += Vector((x, y, r * .3))
    s.done()


# ---------- small scenes for a story ----------
@part
def cafe():
    """Two chairs, two cups, an awning."""
    Solid('wall', bevel=.02).box(-1.2, 1.2, .55, .75, 0, 2.0).done()
    p, t = Solid('pane'), Solid('trim', bevel=.01)
    p.box(-1.0, .15, .54, .56, .5, 1.35).box(.4, .92, .54, .56, .1, 1.35).done()
    t.box(-1.06, .21, .5, .57, .42, .5).box(.34, .4, .5, .57, 0, 1.4).box(.92, .98, .5, .57, 0, 1.4).box(-1.25, 1.25, .5, .8, 2.0, 2.1).box(-.45, -.41, .52, .56, .5, 1.35).done()
    for i in range(12):
        x = -1.2 + i * .2
        Solid('accent' if i % 2 else 'white').prism([(.55, 1.78), (-.15, 1.42), (-.15, 1.3), (-.13, 1.3), (-.13, 1.4), (.55, 1.74)], x, x + .2, axis='x').done()
    s = Solid('wood')
    seat(s, -.42, -.55, math.pi / 2 + .2), seat(s, .5, -.6, -math.pi / 2 - .15)
    s.done()
    Solid('metal').cyl(.04, -.55, .0, .42, .018, seg=8).cyl(.04, -.55, 0, .02, .17, seg=20).done()
    Solid('stone', bevel=.006).cyl(.04, -.55, .42, .45, .26, seg=32).done()
    c = Solid('china', smooth=True)
    for x, y in ((-.06, -.48), (.14, -.63)):
        c.cyl(x, y, .45, .458, .055, seg=16).cyl(x, y, .458, .5, .024, .034, seg=12)
    c.done()
    for x in (-1.05, 1.1):
        Solid('stone').cyl(x, .28, 0, .26, .12, .16, seg=16).done()
        q = sphere(150)
        leaves(q * .22 + [x, .28, .44], q, .06, soft=q)
        blooms(q[:16] * .22 + [x, .28, .46], .05)


@part
def kitchen():
    Solid('wall', bevel=.02).box(-1.3, 1.3, .7, .85, 0, 2.0).box(-1.45, -1.3, -.6, .85, 0, 2.0).done()
    c = Solid('shutter', bevel=.01).box(-1.28, 1.3, .22, .7, .06, .62)
    for x in (-1.0, -.5, .5, 1.0):
        c.box(x - .22, x + .22, .2, .23, .1, .58)
    c.box(-1.28, -.4, .42, .7, 1.25, 1.8).done()
    Solid('trim', bevel=.008).box(-1.29, 1.3, .18, .7, .62, .67).box(-.25, .85, .5, .7, 1.3, 1.33).done()
    Solid('white', bevel=.015).box(-.26, .26, .17, .7, .06, .63).done()
    m = Solid('metal', smooth=True)
    for x in (-.17, -.06, .06, .17):
        m.rod((x, .15, .55), (x, .18, .55), .018, seg=10)
    for x in np.linspace(-1.1, -.55, 3):
        m.ball(x, .4, 1.3, .012)
    m.done()
    Solid('pane').box(-.18, .18, .165, .175, .16, .44).done()
    Solid('accent', smooth=True).cyl(-.1, .44, .67, .82, .12, seg=20).done()
    Solid('metal').cyl(-.1, .44, .82, .835, .125, seg=20).cyl(-.1, .44, .835, .86, .02, seg=8).done()
    k = Solid('china')
    for i, x in enumerate((0, .16, .3, .46, .62)):
        k.cyl(x - .1, .6, 1.33, 1.43 + .03 * (i % 2), .05, seg=12)
    k.done()
    Solid('wood', bevel=.01).box(-.55, .55, -.62, -.22, .46, .5).box(-.5, -.45, -.58, -.53, 0, .46).box(.45, .5, -.58, -.53, 0, .46).box(-.5, -.45, -.31, -.26, 0, .46).box(.45, .5, -.31, -.26, 0, .46).done()
    d = Solid('dark')
    seat(d, -.25, -.85, math.pi), seat(d, .3, -.85, math.pi)
    d.done()
    Solid('china').cyl(.05, -.42, .5, .54, .1, .13, seg=18).cyl(-.3, -.45, .5, .508, .08, seg=16).done()
    Solid('accent', smooth=True).ball(.02, -.42, .56, .04).ball(.09, -.4, .56, .04).ball(.05, -.46, .57, .04).done()
    a, b = Solid('trim'), Solid('stone')
    for i in range(11):
        for j in range(6):
            (a if (i + j) % 2 else b).box(-1.45 + i * .25, -1.2 + i * .25, -.95 + j * .28, -.67 + j * .28, 0, .012)
    a.done(), b.done()
    Solid('glow', smooth=True).ball(0, -.42, 1.42, .05).done()
    lathe([(.03, 1.6), (.06, 1.58), (.17, 1.44), (.175, 1.43)], 'metal', seg=24, loc=(0, -.42, 0))
    tube([(0, -.42, 1.6), (0, -.42, 2.0)], .005, 'dark', seg=4)


@part
def bench():
    w = Solid('wood')
    for y in (-.1, 0, .1):
        w.box(-.6, .6, y - .04, y + .04, .28, .31)
    for z in (.42, .54, .66):
        w.box(-.6, .6, .16, .19, z, z + .08)
    w.done()
    m = Solid('dark')
    for x in (-.48, .48):
        m.box(x - .02, x + .02, -.13, .17, .24, .28).box(x - .02, x + .02, -.12, -.08, 0, .26).box(x - .02, x + .02, .13, .2, 0, .72)
    m.done()


@part
def lamp():
    Solid('dark', smooth=True).cyl(0, 0, 0, .12, .09, .05, seg=12).cyl(0, 0, .12, 1.55, .025, .018, seg=8).cyl(0, 0, 1.55, 1.6, .06, .08, seg=8).cyl(0, 0, 1.84, 1.95, .1, .01, seg=8).done()
    Solid('glow', smooth=True).cyl(0, 0, 1.6, 1.84, .07, .09, seg=8).done()


@part
def road():
    """A bend of road by the coast, with a rail."""
    P = [(-1.9 + 3.8 * t, .55 * math.sin(t * 3.1) - .3, 0) for t in np.linspace(0, 1, 30)]
    V, F = [], []
    for x, y, _ in P:
        V += [(x, y - .42, .012), (x, y + .42, .012)]
    F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(29)]
    mesh(V, F, 'dark')
    s = Solid('white')
    for i in range(1, 28, 3):
        a, b = P[i], P[i + 1]
        s.rod((a[0], a[1], .016), (b[0], b[1], .016), .014, seg=4)
    for i in range(0, 30, 3):
        s.box(P[i][0] - .02, P[i][0] + .02, P[i][1] + .5, P[i][1] + .54, 0, .2)
    s.done()
    tube([(x, y + .52, .18) for x, y, _ in P], .018, 'white', seg=6)


@part
def books():
    """A wall of books and an armchair."""
    w = Solid('wood', bevel=.008).box(-1.1, 1.1, .5, .75, 0, .1).box(-1.1, 1.1, .72, .75, 0, 2.1).box(-1.14, 1.14, .46, .78, 2.1, 2.18)
    for x in (-1.1, -.37, .37, 1.07):
        w.box(x, x + .035, .5, .75, .1, 2.1)
    for z in (.5, .9, 1.3, 1.7):
        w.box(-1.1, 1.1, .5, .75, z, z + .03)
    w.done()
    B = {k: Solid(k) for k in ('accent', 'accent2', 'flowerA', 'flowerB', 'leaf2', 'white', 'dark')}
    for a in (-1.06, -.33, .41):
        for z in (.1, .53, .93, 1.33, 1.73):
            x = a
            while x < a + .6:
                t, h = R.uniform(.025, .05), R.uniform(.22, .33)
                B[R.choice(list(B))].box(x, x + t - .003, .54, .72, z + .001, z + h)
                x += t
    for b in B.values():
        b.done()
    c = Solid('accent', bevel=.05, loc=(.35, -.25, 0), rot=-.5).box(-.3, .3, -.28, .28, .12, .34).box(-.3, .3, .18, .34, .12, .82).box(-.38, -.24, -.28, .3, .12, .5).box(.24, .38, -.28, .3, .12, .5).done()
    c.modifiers['b'].segments = 4
    f = Solid('metal').cyl(-.45, -.05, 0, .02, .13, seg=18).cyl(-.45, -.05, 0, 1.2, .012, seg=6).done()
    lathe([(.1, 1.35), (.2, 1.1)], 'cloth', seg=24, loc=(-.45, -.05, 0))
    Solid('glow', smooth=True).ball(-.45, -.05, 1.18, .05).done()


@part
def stage():
    """A small stage: a guitar, an amp, a stool."""
    Solid('wood', bevel=.02).box(-1.2, 1.2, -.7, .7, 0, .22).done()
    n = 60
    V = [(-1.2 + 2.4 * i / n, .62 + .06 * math.sin(i * 1.35), z) for i in range(n + 1) for z in (.22, 2.0)]
    mesh(V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], 'accent', smooth=True)
    Solid('dark', bevel=.02).box(-.95, -.4, .1, .4, .22, .72).cyl(.55, .1, .22, .24, .12, seg=16).cyl(.55, .1, .22, 1.05, .01, seg=6).done()
    Solid('stone').box(-.9, -.45, .09, .1, .27, .6).done()
    Solid('metal', smooth=True).ball(.55, .06, 1.08, .035).done()
    g = Solid('wood', smooth=True, loc=(0, .0, .22), rot=.3)
    g.ball(0, .02, .16, .15, sy=.3).ball(0, .02, .35, .11, sy=.32).rod((0, .02, .4), (0, .06, .85), .018, seg=8).done()
    Solid('dark', smooth=True, loc=(0, 0, .22), rot=.3).ball(0, -.02, .27, .045, sy=.3).box(-.03, .03, .05, .08, .83, .93).done()
    s = Solid('wood').cyl(.55, -.25, .62, .66, .13, seg=20)
    for a in range(4):
        s.rod((.55 + .12 * math.cos(a * 1.57 + .7), -.25 + .12 * math.sin(a * 1.57 + .7), .22), (.55, -.25, .63), .012, seg=5)
    s.done()
    bulbs(sag((-1.2, .5, 1.95), (1.2, .5, 1.95), .22, 16), .026)


@part
def tentcamp():
    Solid('accent').prism([(-.6, 0), (.6, 0), (0, .85)], -.02, 1.0).done()
    Solid('dark').prism([(-.42, .01), (.42, .01), (0, .62)], -.03, -.021).done()
    Solid('wood').rod((-.66, -.05, 0), (.05, -.05, .94), .014, seg=5).rod((.66, -.05, 0), (-.05, -.05, .94), .014, seg=5).done()


@part
def crib():
    """A rocking cradle, a mobile, a stack of blocks."""
    w = Solid('white', bevel=.01)
    for x in (-.4, .4):
        w.box(x - .02, x + .02, -.24, .24, .12, .52)
        tube([(x, -.3 + .6 * t, .1 - .09 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 12)], .018, 'white', seg=6)
    for y in (-.24, .24):
        w.box(-.4, .4, y - .015, y + .015, .46, .5).box(-.4, .4, y - .015, y + .015, .14, .18)
        for x in np.linspace(-.36, .36, 11):
            w.box(x - .008, x + .008, y - .008, y + .008, .16, .48)
    w.done()
    Solid('cloth', bevel=.04).box(-.37, .37, -.21, .21, .16, .3).done()
    Solid('flowerA', bevel=.03).box(-.1, .37, -.22, .22, .28, .33).done()
    tube([(.4, .24, .5), (.42, .26, 1.1), (.3, .15, 1.3), (0, 0, 1.32)], .012, 'wood', seg=6)
    m = Solid('metal', smooth=True)
    for i, k in enumerate(('flowerA', 'flowerB', 'accent', 'flowerC')):
        a = i * 1.57
        x, y = .2 * math.cos(a), .2 * math.sin(a)
        tube([(0, 0, 1.32), (x, y, 1.25), (x, y, 1.05)], .003, 'dark', seg=4)
        Solid(k, smooth=True).ball(x, y, 1.02, .05).done()
    m.bm.free()
    for i, (k, x, y, z) in enumerate((('accent', .75, -.2, 0), ('flowerB', .9, -.12, 0), ('flowerC', .82, -.17, .13))):
        Solid(k, bevel=.012, loc=(x, y, z), rot=.3 * i).box(-.065, .065, -.065, .065, 0, .13).done()
