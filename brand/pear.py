"""Draws the Pearloom mark and writes it everywhere it is used.

    pip install numpy skia-pathops fonttools brotli
    python brand/pear.py

A pear is a leaning spine with a thickness along it. The light is cut out of the
solid shape in tapering strokes, the way it would be cut from a block of wood.
"""
import math
from pathlib import Path
import numpy as np
import pathops
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

REPO = Path(__file__).resolve().parent.parent
FACE = REPO / 'node_modules/@fontsource-variable/hedvig-letters-serif/files/hedvig-letters-serif-latin-opsz-normal.woff2'
GREEN, PEAR = '#17382a', '#dcdc78'

# How far along, x, y, and how fat it is there.
SPINE = np.array([(0, 58.4, 25, 7.6), (.10, 57.9, 30.5, 8.9), (.20, 57, 36.5, 10.5), (.32, 55.4, 44, 13.4), (.45, 53.2, 52.5, 17.8),
                  (.58, 51.2, 61.5, 23.4), (.70, 49.8, 69.5, 28.6), (.82, 49.2, 76, 32.4), (.92, 49.2, 79.6, 34.3), (1, 49.6, 81, 34.8)])
STEM = 'M56.2 18.4C55.6 12.2 57.4 6.3 61.6 1.2C62.9 .9 65.2 2.2 65.7 3.5C61.9 7.7 60.3 12.8 60.7 18.6C59.3 19.4 57.5 19.3 56.2 18.4Z'
LEAF = 'M61.6 12.6C66.2 2.8 77.4 -2.6 92.4 1.2C87.8 14.2 75.4 19.6 61.6 12.6Z'


def spine(n=400):
    t, x = np.linspace(0, 1, n), SPINE[:, 0]
    i = np.clip(np.searchsorted(x, t) - 1, 0, len(x) - 2)
    h = x[i + 1] - x[i]
    u = (t - x[i]) / h
    for y in SPINE.T[1:]:
        m = np.gradient(y, x)
        yield (2 * u**3 - 3 * u**2 + 1) * y[i] + (u**3 - 2 * u**2 + u) * h * m[i] + (-2 * u**3 + 3 * u**2) * y[i + 1] + (u**3 - u**2) * h * m[i + 1]


def outline(n=720):
    cx, cy, r = spine()
    inside = lambda x, y: np.max(r * r - (x - cx) ** 2 - (y - cy) ** 2) > 0
    pts = []
    for k in range(n):
        a, lo, hi = k / n * 2 * math.pi - math.pi / 2, 0, 90
        for _ in range(26):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if inside(50 + mid * math.cos(a), 70 + mid * math.sin(a)) else (lo, mid)
        pts.append((50 + lo * math.cos(a), 70 + lo * math.sin(a)))
    return np.array(pts)


EDGE = outline()
TOP, FOOT = EDGE[:, 1].min(), EDGE[:, 1].max()


def sides(y):
    hit = [x0 + (x1 - x0) * (y - y0) / (y1 - y0) for (x0, y0), (x1, y1) in zip(EDGE, np.roll(EDGE, -1, 0)) if (y0 <= y < y1) or (y1 <= y < y0)]
    return min(hit), max(hit)


def curve(path, p, closed=False):
    """A smooth line through the points."""
    n = len(p)
    at = (lambda i: p[i % n]) if closed else (lambda i: p[min(max(i, 0), n - 1)])
    for i in range(n if closed else n - 1):
        a, b, c, e = at(i - 1), at(i), at(i + 1), at(i + 2)
        path.cubicTo(*(b + (c - a) / 6), *(c - (e - b) / 6), *c)


def body():
    p, pts = pathops.Path(), EDGE[::22]
    p.moveTo(*pts[0])
    curve(p, pts, True)
    p.close()
    return p


def pear(cuts, ink, reach=(.10, .42, .30, -.62), point=1.5, first=.09, last=.86, sag=.20):
    """`ink` is how much of each step is left standing between two cuts."""
    height = FOOT - TOP
    gap, out = height * (last - first) / (cuts - 1), body()
    for v in np.linspace(first, last, cuts):
        y0 = TOP + v * height
        left, right = sides(y0)
        half, end = (right - left) / 2, np.interp(v, [0, .45, .68, 1], reach)
        u = -1.35 + (end + 1.35) * np.linspace(0, 1, 9) ** .85
        x, y = (left + right) / 2 + u * half, y0 + sag * half * (1 - u**2)
        w = gap * (1 - ink) / 2 * np.clip(1 - ((u - u[0]) / (end - u[0])) ** point, 0, 1)
        over, under = np.c_[x, y - w], np.c_[x, y + w][::-1]
        stroke = pathops.Path()
        stroke.moveTo(*over[0])
        curve(stroke, over)
        curve(stroke, under)
        stroke.close()
        out = pathops.op(out, stroke, pathops.PathOp.DIFFERENCE)
    return out


def word(text, track=-14):
    face = instantiateVariableFont(TTFont(FACE), {'opsz': 24})
    glyphs, names, k = face.getGlyphSet(), face.getBestCmap(), 100 / face['head'].unitsPerEm
    out, x = pathops.Path(), 0
    for c in text:
        g, one = names[ord(c)], pathops.Path()
        glyphs[g].draw(TransformPen(one.getPen(glyphSet=glyphs), (k, 0, 0, -k, x * k, 0)))
        one.simplify(fix_winding=True)
        out, x = pathops.op(out, one, pathops.PathOp.UNION), x + glyphs[g].width + track
    return out


def data(path, places=1):
    say = lambda v: ('%.*f' % (places, v)).rstrip('0').rstrip('.') or '0'
    out = ''
    for verb, pts in path.segments:
        if verb == 'qCurveTo':
            for j in range(len(pts) - 1):
                e = pts[-1] if j == len(pts) - 2 else tuple((p + q) / 2 for p, q in zip(pts[j], pts[j + 1]))
                out += 'Q' + ' '.join(say(v) for v in (*pts[j], *e))
        else:
            out += {'moveTo': 'M', 'lineTo': 'L', 'curveTo': 'C'}.get(verb, 'Z') + ' '.join(say(v) for q in pts for v in q)
    return out


if __name__ == '__main__':
    top, name = STEM + LEAF, word('Pearloom')
    mark, bold, solid = data(pear(11, .36)) + top, data(pear(7, .42)) + top, data(body()) + top
    fine = data(pear(22, .30, (.4, .8, .75, -.1), 1.1), 2) + top
    (REPO / 'src/lib/pear.ts').write_text(f'''// The pear and the name, as outlines. Written by brand/pear.py; change them there.
export const PEAR = '{mark}';
/** Fewer, wider cuts, for icons and anything small. */
export const PEAR_BOLD = '{bold}';
export const NAME = '{data(name)}';
export const NAME_WIDTH = {name.bounds[2]:.0f};
''')
    svg = lambda box, inner: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{inner}</svg>'
    (REPO / 'public/mark.svg').write_text(svg('-9 -2 122 122', f'<style>path{{fill:{GREEN}}}@media(prefers-color-scheme:dark){{path{{fill:{PEAR}}}}}</style><path d="{solid}"/>'))
    (REPO / 'public/brand').mkdir(exist_ok=True)
    for file, color in (('pear', PEAR), ('pear-green', GREEN)):
        (REPO / f'public/brand/{file}.svg').write_text(svg('8 -2 88 122', f'<path fill="{color}" d="{fine}"/>'))
