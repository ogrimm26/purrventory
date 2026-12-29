#!/usr/bin/env python3
"""Paint a cat drawing in a coat (used by build_cats.py and build_rigs.py).

The sheets draw one ginger cat. Its drawing gives the shapes: silhouette, ink lines, stripes, scarf, eyes. From
those and the landmarks in cat_marks.py each coat is painted: its own fur, stripes and markings (a tuxedo's bib and
socks, a calico's patches, a siamese's points), its own eyes, scarf and thing on the ear, and the same soft face for
all (pink cheeks, a nose, a small smile, a sparkle in the eyes).

Markings are placed from each drawing's own head, ears, tail and paws, and kept to the part they belong to: the parts
are told apart along the drawn ink lines (`parts`), so a white bib ends where the leg's line is.

    python3 scripts/cat_paint.py marks OUT.png 102 125 …     the landmarks drawn over the drawings, to check them
    python3 scripts/cat_paint.py look OUT.png 102 125 …      the drawings in every coat, on light and dark
"""
import functools
import os
import sys

import cv2
import numpy as np
from scipy.ndimage import median_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cat_coats import _soften  # noqa: E402
from cat_marks import M  # noqa: E402

FLAT = 100  # sprites from here on are the second sheets' flat drawings


def bgr(h):
    return np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32)


def fur(line, stripe, base, ear='#ffb9b0'):
    """Tones of one kind of fur: its ink lines, its stripes, itself, and the inside of an ear in it."""
    return dict(line=line, stripe=stripe, base=base, ear=ear)


WHITE = fur('#9c8780', '#fbf6f0', '#fffcf7', '#ffb3b5')
# coat: `fur` all over, then `marks` (name → fur) over it. `iris`, `lash` (closed eyes, mouth), `blush`, `scarf` (its
# line, shade, itself, its light), `wears` what is on the ear.
COATS = {
    'ginger': dict(fur=fur('#b4560d', '#f07519', '#fe9327', '#ffb48c'), marks={'muz': fur('#c97a35', '#ffb765', '#ffb765'), 'chest': fur('#c0681f', '#ffad52', '#ffad52')},
                   iris='#ffdb6b', lash='#3b1a0d', blush='#ff5f63', scarf=None, wears='daisy'),
    'grey': dict(fur=fur('#4a5272', '#7f89ad', '#a9b4d2', '#ffb7c9'), marks={'muz': fur('#8089a8', '#e9edf8', '#e9edf8'), 'chest': fur('#6f789a', '#dfe4f3', '#dfe4f3'), 'tip': fur('#4a5272', '#7682a8', '#8590b5')},
                 iris='#ffb03b', lash='#2b2c42', blush='#ff7f9e', scarf=('#1f6fae', '#2b86cd', '#46a6ec', '#7cc6fa'), wears='forget'),
    'midnight': dict(fur=fur('#12101f', '#2d2a47', '#322f4d', '#7a5a86'), marks={}, sheen='#6a6aa6',
                     iris='#f3ee62', lash='#b4aede', blush='#c4517f', scarf=('#b8500f', '#e0701a', '#ff9430', '#ffb765'), wears='star'),
    'tuxedo': dict(fur=fur('#0f0f16', '#292934', '#2e2e3a', '#ff9fa8'), marks={k: dict(WHITE, line='#77707f') for k in ('muz', 'blaze', 'chest', 'paws', 'tip')}, sheen='#53536a',
                   iris='#a5e86a', lash='#b9b9cc', blush='#e4587e', scarf=('#a01530', '#c9223f', '#ee3f56', '#ff7f88'), wears='bow'),
    'calico': dict(fur=fur('#ab8a76', '#fbf4ec', '#fffaf3', '#ffb0b4'), marks={'cool': fur('#17141c', '#2f2a35', '#3d3743', '#ff9fa8'), 'warm': fur('#a8500f', '#ef8427', '#ffa23f', '#ffb48c'), 'tail': fur('#a8500f', '#ef8427', '#ffa23f'), 'tip': fur('#17141c', '#2f2a35', '#3d3743')},
                   iris='#d9e35f', lash='#43261a', blush='#ff7f86', scarf=('#1c7a3d', '#289650', '#45bb68', '#82dc95'), wears='berry'),
    'siamese': dict(fur=fur('#8a6a55', '#f1dfc8', '#fdf1de', '#ffb9b0'), marks={'mask': fur('#38241d', '#5d4134', '#6d4e40', '#e79a93'), 'points': fur('#38241d', '#57392d', '#694839', '#e79a93')},
                    iris='#6fd0ff', lash='#2f1c16', blush='#ff8478', scarf=('#2438a6', '#3049c6', '#4a68ec', '#86a0ff'), wears='butterfly'),
    'cream': dict(fur=fur('#b9824a', '#f5cf97', '#ffe1b3', '#ffb3ae'), marks={'muz': WHITE, 'chest': WHITE, 'paws': WHITE, 'tip': WHITE},
                  iris='#93bdff', lash='#57331f', blush='#ff8590', scarf=('#c43f7c', '#e25b97', '#ff83b4', '#ffb2d1'), wears='blossom'),
    'lilac': dict(fur=fur('#6d4fb0', '#a78be2', '#c6b1f3', '#ff9fc6'), marks={'muz': fur('#a48fd8', '#f4eeff', '#f4eeff'), 'chest': fur('#8a71c8', '#eee6ff', '#eee6ff'), 'tip': fur('#6d4fb0', '#8d6bd6', '#9d7de4')},
                  iris='#8ff0d2', lash='#3b2467', blush='#ff74b0', scarf=('#c58a0c', '#e7a916', '#ffcb3a', '#ffe183'), wears='sunflower'),
    'peach': dict(fur=fur('#bf5b49', '#f58e77', '#ffb29c', '#ff8f97'), marks={'muz': fur('#d99b86', '#fff0e6', '#fff0e6'), 'chest': fur('#cf8a75', '#ffeadd', '#ffeadd'), 'paws': fur('#cf8a75', '#ffeadd', '#ffeadd')},
                  iris='#c3e56c', lash='#5d2318', blush='#ff5f74', scarf=('#0f7d78', '#189a92', '#35bdb0', '#7ce0d3'), wears='clover'),
}
# the ink line round the whole cat (cat_coats.define) keeps to the coat's fur


# ---- shapes -----------------------------------------------------------------------------------------------------
def ellipse_d(shape, e, wobble=0.0):
    """Rough signed distance (px, inside negative) to an ellipse (cx, cy, rx, ry[, degrees]); `wobble`: a hand's unevenness."""
    cx, cy, rx, ry = e[:4]
    t = np.deg2rad(e[4]) if len(e) > 4 else 0.0
    Y, X = np.mgrid[:shape[0], :shape[1]].astype(np.float32)
    u = ((X - cx) * np.cos(t) + (Y - cy) * np.sin(t)) / rx
    v = (-(X - cx) * np.sin(t) + (Y - cy) * np.cos(t)) / ry
    r = np.hypot(u, v)
    k = 1.0
    if wobble:
        a = np.arctan2(v, u)
        k = 1 + wobble * (0.6 * np.sin(3 * a + 0.7) + 0.4 * np.sin(5 * a + 2.1))
    d = (r / k - 1) * r * (rx * ry) / np.maximum(np.hypot(u * ry, v * rx), 1e-3)
    return np.where(r < .25, -min(rx, ry) * (1 - r), d).astype(np.float32)


def line_d(shape, pts):
    """Distance to a polyline, and how far along it (0..1) the nearest point is."""
    Y, X = np.mgrid[:shape[0], :shape[1]].astype(np.float32)
    P = np.array(pts, np.float32)
    seg = np.hypot(*(P[1:] - P[:-1]).T)
    total = max(seg.sum(), 1e-3)
    best, at = np.full(shape, 1e9, np.float32), np.zeros(shape, np.float32)
    run = 0.0
    for p, q, n in zip(P[:-1], P[1:], seg):
        v = q - p
        t = np.clip(((X - p[0]) * v[0] + (Y - p[1]) * v[1]) / max(v @ v, 1e-3), 0, 1)
        d = np.hypot(X - p[0] - t * v[0], Y - p[1] - t * v[1])
        m = d < best
        best[m] = d[m]
        at[m] = ((run + t * n) / total)[m]
        run += n
    return best, at


def soft(d, w=1.0):
    """Coverage from a signed distance: 1 inside, 0 outside, `w` px of edge."""
    return np.clip(0.5 - d / w, 0, 1).astype(np.float32)


def smooth(m, s=1.6):
    """A mask with its steps rounded off."""
    g = cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
    return np.clip((g - 0.5) * 1.9 * s + 0.5, 0, 1)


def poly(shape, pts):
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 1)
    return m > 0


def grow(m, r):
    k = 2 * int(r) + 1
    return cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))) > 0


def mix(a, b, w):
    return a + (b - a) * w[..., None]


# ---- reading a drawing ------------------------------------------------------------------------------------------
BASE = np.array([39, 147, 254], np.float32)  # the ginger's one tone of fur (BGR)


def hsv_of(a):
    return cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2HSV).astype(int)


def lab_l(a):
    return cv2.cvtColor(np.clip(a[..., :3], 0, 255).astype(np.float32) / 255, cv2.COLOR_BGR2Lab)[..., 0]


FLOWER_BY_HAND = {56: (57, 172, 35), 70: None, 67: None}


def find_flower(src, i):
    """The daisy: middle, its two half-axes and their angle (it narrows as the head turns), its petals' phase and its mask."""
    H, W = src.shape[:2]
    if i in FLOWER_BY_HAND:
        f = FLOWER_BY_HAND[i]
        if f is None:
            return None
        return dict(x=f[0], y=f[1], r1=f[2] * 1.12, r2=f[2] * 1.12, ang=0.0, phase=-np.pi / 2, mask=ellipse_d((H, W), (f[0], f[1], f[2], f[2])) < 0)
    h = hsv_of(src)
    w = ((src[..., 3] > 60) & (h[..., 1] < 55) & (h[..., 2] > 205)).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(w)
    if n < 2:
        return None
    j = 1 + int(np.argmax(st[1:, 4]))
    m = np.isin(lab, [q for q in range(1, n) if q == j or (st[q, 4] > 60 and np.hypot(*(cen[q] - cen[j])) < 55)]).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    f = np.zeros_like(m)
    cv2.drawContours(f, cs, -1, 1, -1)
    ys, xs = np.nonzero(f)
    cx, cy = xs.mean(), ys.mean()
    ev, vec = np.linalg.eigh(np.cov(np.vstack([xs, ys])))
    r1, r2 = 2 * np.sqrt(ev[::-1])
    ang = float(np.arctan2(vec[1, 1], vec[0, 1]))
    if r2 / r1 > 0.86:  # seen from the front: five petals are never quite as wide as high
        r1 = r2 = (r1 + r2) / 2
        ang = 0.0
    # petals: the outline's distance from the middle, in the flower's own round frame, has five bumps
    c = cs[int(np.argmax([len(q) for q in cs]))][:, 0, :].astype(np.float32) - [cx, cy]
    ca, sa = np.cos(ang), np.sin(ang)
    u, v = (c[:, 0] * ca + c[:, 1] * sa) / r1, (-c[:, 0] * sa + c[:, 1] * ca) / r2
    x, y = u * ca - v * sa, u * sa + v * ca
    a = np.arctan2(y, x)
    phase = -np.angle((np.hypot(x, y) * np.exp(-5j * a)).sum()) / 5
    return dict(x=cx, y=cy, r1=r1, r2=r2, ang=ang, phase=phase, mask=f > 0)


def head_edge(al, mk, near):
    """The skull's outline as a radius for every degree round the head's middle: as drawn where it shows, carried on
    behind the flower (`near`) from where it goes in to where it comes out."""
    cx, cy, rx, ry = mk['head'][:4]
    t = np.deg2rad(mk['head'][4]) if len(mk['head']) > 4 else 0.0
    a = np.deg2rad(np.arange(360))
    ell = 1 / np.hypot(np.cos(a - t) / rx, np.sin(a - t) / ry)
    H, W = al.shape
    q = np.full(360, np.nan)
    for k in range(360):
        r = np.arange(0.7 * ell[k], 1.2 * ell[k], 0.5)
        x, y = np.clip(cx + r * np.cos(a[k]), 0, W - 1).astype(int), np.clip(cy + r * np.sin(a[k]), 0, H - 1).astype(int)
        out = np.nonzero(al[y, x] < 128)[0]
        if not len(out) or near[y, x][:out[0] + 1].any():
            continue
        ratio = r[out[0]] / ell[k]
        if 0.9 < ratio < 1.1:
            q[k] = ratio
    ok = np.nonzero(~np.isnan(q))[0]
    if len(ok) < 6:
        return ell
    # beside a gap in what is known (the ear, the scarf) the last few values run up or down: use the middle of them
    q = np.interp(np.arange(360), np.concatenate([ok - 360, ok, ok + 360]), np.tile(q[ok], 3))
    q = median_filter(q, 31, mode='wrap')  # not the roots of whiskers
    q = cv2.GaussianBlur(np.tile(q, 3).astype(np.float32).reshape(1, -1), (0, 0), 3)[0, 360:720]
    return ell * q


def inside_head(shape, mk, edge):
    cx, cy = mk['head'][:2]
    Y, X = np.mgrid[:shape[0], :shape[1]].astype(np.float32)
    r = np.interp(np.rad2deg(np.arctan2(Y - cy, X - cx)) % 360, np.arange(361), np.append(edge, edge[0]))
    return np.hypot(X - cx, Y - cy) - r


def find_eyes(src, mk, flower):
    """Each open eye: the whole of it and its pupil, as masks."""
    h = hsv_of(src)
    al = src[..., 3] > 60
    dark = (al & (h[..., 2] < 95)).astype(np.uint8)
    pale = (al & (h[..., 0] >= 19) & (h[..., 0] <= 36) & (h[..., 1] >= 40) & (h[..., 2] >= 205)).astype(np.uint8)
    if flower is not None:
        pale[grow(flower['mask'], 2)] = 0
    for x, y, r in mk['wipe']:
        pale[ellipse_d(pale.shape, (x, y, r, r)) < 0] = 0
    n, lab, st, cen = cv2.connectedComponentsWithStats(dark)
    out = []
    for key in ('eyeR', 'eyeL'):
        e = mk[key]
        if e is None or mk['eyes'] != 'open' or mk['wink'] == key:
            continue
        c = [(np.hypot(cen[j][0] - e[0], cen[j][1] - e[1]), j) for j in range(1, n) if st[j, 4] >= 70 and st[j, 3] >= 12]
        c = [q for q in c if q[0] < 36]
        if not c:
            continue
        pup = lab == min(c)[1]
        zone = ellipse_d(pale.shape, (e[0], e[1], 40, 36)) < 0
        k, pl = cv2.connectedComponents(cv2.morphologyEx(pale * zone, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
        touch = np.unique(pl[grow(pup, 4) & (pl > 0)])
        eye = pup | np.isin(pl, touch[touch > 0])
        eye = cv2.morphologyEx(eye.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) > 0
        out.append(dict(key=key, eye=smooth(eye, 2.2), pupil=smooth(pup, 1.8), hard=eye))
    for e, (cx, cy, rx, ry, px, py, lid, slope) in zip(out, mk['half']):
        Y, X = np.mgrid[:pale.shape[0], :pale.shape[1]].astype(np.float32)
        below = soft(cy + lid + slope * (X - cx) + .017 * (X - cx) ** 2 - Y, 1.4)
        e['eye'] = soft(ellipse_d(pale.shape, (cx, cy, rx, ry)), 1.4) * below
        e['pupil'] = soft(ellipse_d(pale.shape, (px, py, 11, 18)), 1.4) * below
        e['hard'] = e['hard'] | (e['eye'] > .1)
        u = np.linspace(-rx - 1, rx + 1, 11)
        e['lid'] = [(cx + q, cy + lid + slope * q + .017 * q * q) for q in u]
    return out


@functools.lru_cache(maxsize=160)
def read(i, get=None):
    """All that is needed of drawing i: the drawing without flower, eyes and blemishes, and where everything is."""
    from build_cats import source
    src = source(i)
    return read_drawing(src, i)


def read_drawing(src, i):
    mk = M[i]
    H, W = src.shape[:2]
    shape = (H, W)
    flat = i >= FLAT
    art = src.astype(np.float32).copy()
    fl = find_flower(src, i)
    eyes = find_eyes(src, mk, fl)
    al = src[..., 3]
    # 1. the flower comes off: behind it the skull's round, the ear (and a curled cat's back) in plain fur
    if fl is not None:
        rim = grow(fl['mask'], 11 if flat else 12)
        edge = head_edge(al, mk, rim)
        d = inside_head(shape, mk, edge)
        for e in ('earL', 'earR'):
            if mk[e]:
                d = np.minimum(d, np.where(poly(shape, mk[e]), -3.0, 9.0))
        for u in mk['under']:
            d = np.minimum(d, ellipse_d(shape, u))
        reach = rim if flat else rim | (grow(fl['mask'], 24) & (d > 0.5))  # the painted sheet's flower has an ear's tip round it
        cover = soft(d, 1.4)
        art[reach, :3] = BASE if not mk['hat'] else (88, 50, 96)
        art[..., 3] = np.where(reach, cover * 255, art[..., 3])
        if flat:  # the drawings' own ink line goes on along the new edge
            ln = soft(np.abs(d + 3.5) - 3, 1.5) * reach
            art[..., :3] = mix(art[..., :3], np.array([10, 92, 196], np.float32), ln)
        # crumbs of its outline left outside the reach
        n, lab, st, _ = cv2.connectedComponentsWithStats((art[..., 3] > 8).astype(np.uint8), connectivity=8)
        near = grow(fl['mask'], 26)
        for j in range(1, n):
            if st[j, 4] < 150 and near[lab == j].any():
                art[..., 3][lab == j] = 0
    if not flat:  # specks of the sheet
        n, lab, st, _ = cv2.connectedComponentsWithStats((art[..., 3] > 8).astype(np.uint8), connectivity=8)
        art[..., 3][np.isin(lab, [j for j in range(1, n) if st[j, 4] < 260 and not mk['keep']] + ([j for j in range(1, n) if st[j, 4] < 120] if mk['keep'] else []))] = 0
    # 2. eyes and blemishes: plain fur
    hide = np.zeros(shape, bool)
    for e in eyes:
        hide |= grow(e['hard'], 5)
    if mk['mouth'] and mk['mouth'][2] in 'wf' and mk['nose']:  # the nose is painted anew
        hide |= ellipse_d(shape, mk['nose'][:2] + (13, 9)) < 0
    hide &= art[..., 3] > 0
    w = cv2.GaussianBlur(hide.astype(np.float32), (0, 0), 1.0)
    keep = lab_l(art) < 60  # an ink line at the edge of the face stays
    keep &= ellipse_d(shape, mk['head']) > -9
    keep &= ~grow(np.any([e['pupil'] > .3 for e in eyes], axis=0), 2) if eyes else True
    w = np.where(keep, 0, w)
    for x, y, r in mk['wipe']:
        w = np.maximum(w, soft(ellipse_d(shape, (x, y, r, r)), 3))
    art[..., :3] = mix(art[..., :3], BASE, w)
    art = np.clip(art, 0, 255).astype(np.uint8)
    # 3. whiskers of the first sheet: cut off by its edges, so they go and new ones are drawn
    body = cv2.morphologyEx((art[..., 3] > 128).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) > 0
    if mk['whisk']:
        d = inside_head(shape, mk, head_edge(art[..., 3], mk, np.zeros(shape, bool)))
        h = hsv_of(art)
        cheek = np.zeros(shape, bool)
        for x, y, _ in mk['whisk']:
            cheek |= ellipse_d(shape, (x, y, 34, 34)) < 0
        cheek &= ~((h[..., 0] >= 135) & (h[..., 0] <= 178) & (h[..., 1] >= 55)) & (d > -12)
        art[..., 3][cheek] = np.minimum(art[..., 3], soft(d, 1.4) * 255)[cheek]
        art[cheek & (d > -6), :3] = BASE  # their roots on the cheek
        art[..., 3][~grow(body, 2) & (ellipse_d(shape, mk['head']) < 40) & ~cheek] = 0
    return dict(i=i, src=src, art=art, mk=mk, flower=fl, eyes=eyes, body=body, flat=flat, parts=parts(art, mk, body))


def parts(art, mk, body):
    """Which part of the cat each pixel belongs to, told apart along the drawn lines (0 none, 1 head, 2 body, 3 tail,
    4 left ear, 5 right ear)."""
    shape = art.shape[:2]
    h = hsv_of(art)
    scarf = (art[..., 3] > 60) & (h[..., 0] >= 135) & (h[..., 0] <= 178) & (h[..., 1] >= 55)
    seeds = np.zeros(shape, np.int32)
    b = np.zeros(shape, bool)
    if mk['chest']:
        c = mk['chest']
        b |= ellipse_d(shape, (c[0], c[1], c[2] * .6, c[3] * .6) + tuple(c[4:])) < 0
    for e, k in [(e, .55) for e in mk['warm'] + mk['cool']] + [(e, .3) for e in mk['under']]:
        b |= ellipse_d(shape, (e[0], e[1], e[2] * k, e[3] * k) + tuple(e[4:])) < 0
    for p in mk['paws']:
        q = p if len(p) == 5 else (p[0], p[1], p[0], p[1], p[2])
        b |= line_d(shape, [q[:2], q[2:4]])[0] < q[4] * .6
    seeds[b] = 2
    hd = mk['head']
    seeds[ellipse_d(shape, (hd[0], hd[1], hd[2] * .82, hd[3] * .82) + tuple(hd[4:])) < 0] = 1
    if mk['tail']:
        seeds[line_d(shape, mk['tail'][0])[0] < mk['tail'][1] * .62] = 3
    for k, e in ((4, 'earL'), (5, 'earR')):
        if mk[e]:
            p = np.array(mk[e], np.float32)
            c = p.mean(0)
            seeds[poly(shape, c + (p - c) * .7)] = k
    seeds[scarf] = 6
    seeds[art[..., 3] < 60] = 7
    g = cv2.GaussianBlur(np.clip(lab_l(art), 30, 59), (0, 0), 0.8)
    lab = cv2.watershed(np.dstack([g * 3] * 3).clip(0, 255).astype(np.uint8), seeds.copy())
    lab[lab < 0] = 0
    if mk['tail']:
        lab[(lab == 3) & (line_d(shape, mk['tail'][0])[0] > mk['tail'][1] + 7)] = 0
    known = (lab > 0) & (lab < 7)
    _, idx = cv2.distanceTransformWithLabels((~known).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ky, kx = np.nonzero(known)
    lut = np.zeros(idx.max() + 1, np.int32)
    lut[1:len(ky) + 1] = lab[ky, kx]
    lab = np.where(known, lab, lut[idx])
    # an ear is ear to its very edge, ink line and all, on its tip's side of the line between its two ends
    Y, X = np.mgrid[:shape[0], :shape[1]].astype(np.float32)
    for k, e in ((4, 'earL'), (5, 'earR')):
        if mk[e]:
            t, u, v = (np.array(q, np.float32) for q in (mk[e][0], mk[e][1], mk[e][2]))
            n = np.array([-(v - u)[1], (v - u)[0]]) / max(np.hypot(*(v - u)), 1)
            n = n * np.sign(n @ (t - u))
            side = (X - u[0]) * n[0] + (Y - u[1]) * n[1]
            b = (v - u) / max(np.hypot(*(v - u)), 1)
            along = (X - u[0]) * b[0] + (Y - u[1]) * b[1]
            lab[(lab == k) & (side < -5)] = 1
            lab[grow(poly(shape, mk[e]), 14) & (side > 1) & (along > side * .15 - 4) & (along < np.hypot(*(v - u)) + 9) & (lab == 1)] = k
            lab[(lab == k) & (along < side * .15 - 10)] = 1
    return lab


# ---- the coat ---------------------------------------------------------------------------------------------------
TONES = [50.0, 60.5, 67.8]  # lightness of the ginger's ink line, stripes and fur


def tone(L, f):
    t = np.stack([np.interp(L, TONES, [bgr(f[k])[c] for k in ('line', 'stripe', 'base')]) for c in range(3)], -1)
    return t.astype(np.float32)


def zones(d, coat):
    """The coat's markings on this drawing: (coverage, fur) one over the other."""
    mk, part = d['mk'], d['parts']
    shape = part.shape
    marks = COATS[coat]['marks']
    on = lambda *k: smooth(np.isin(part, k), 1.2)
    head, body, tail, earL, earR = (on(k) for k in (1, 2, 3, 4, 5))
    both = lambda *w: np.clip(sum(w), 0, 1)  # one marking over two parts: no seam where they meet
    out = []
    hd = mk['head']
    roll = head_roll(mk)
    if mk['tail']:
        td, at = line_d(shape, mk['tail'][0])
    if 'tail' in marks and mk['tail']:
        out.append((tail, marks['tail']))
    if 'points' in marks:
        f = marks['points']
        if mk['tail']:
            out.append((tail * np.clip((at - .02) / .22, 0, 1), f))
        for p in mk['paws']:
            q = p if len(p) == 5 else (p[0], p[1], p[0], p[1], p[2])
            out.append((body * soft(line_d(shape, [q[:2], q[2:4]])[0] - q[4] - 3, 14), f))
        # ears darken the crown round them a little
        for e, w in (('earL', earL), ('earR', earR)):
            if mk[e]:
                p = np.array(mk[e], np.float32)
                c = p[1:3].mean(0)
                out.append((both(w, (1 - w) * head * .85 * soft(ellipse_d(shape, (c[0], c[1], np.ptp(p[:, 0]) * .6, 17, roll)), 17)), f))
    if 'mask' in marks and mk['muz']:
        x, y, rx, ry = mk['muz'][:4]
        nx, ny = mk['nose'] or (x, y - ry)
        a = np.deg2rad(roll)
        up = np.array([np.sin(a), -np.cos(a)])
        c = np.array([x, y]) + up * ry * .55
        big = 1.5 if mk['mouth'] else 1.0
        m = soft(ellipse_d(shape, (c[0], c[1], rx * 1.16, ry * big, roll)), 20)
        out.append((head * m, marks['mask']))
    if 'cool' in marks:
        f = marks['cool']
        fl = d['flower']
        if fl is not None:
            e = mk['eyeR'] or None
            c = np.array([fl['x'], fl['y']])
            if e is not None:
                c = c + .42 * (np.array(e, np.float32) - c)
            r = .56 * (hd[2] + hd[3]) / 2
            if fl['r2'] / fl['r1'] < .7:
                r *= .72
            out.append((both(earR, (1 - earR) * head * soft(ellipse_d(shape, (c[0], c[1], r * 1.02, r * .96, roll - 20), .12), 1.4)), f))
        for e in mk['cool']:
            out.append((body * soft(ellipse_d(shape, e, .12), 1.4), f))
    if 'warm' in marks:
        f = marks['warm']
        if mk['earL']:
            p = np.array(mk['earL'], np.float32)
            b = p[1:3].mean(0)
            wide = np.hypot(*(p[2] - p[1]))
            e = mk['eyeL']
            if e is not None and wide > 42:
                c = b + .42 * (np.array(e, np.float32) - b)
                r = .52 * (hd[2] + hd[3]) / 2
            else:
                c, r = b, .3 * (hd[2] + hd[3]) / 2
            out.append((both(earL, (1 - earL) * head * soft(ellipse_d(shape, (c[0], c[1], r, r * .95, roll + 25), .12), 1.4)), f))
        for e in mk['warm']:
            out.append((both(tail, body * soft(ellipse_d(shape, e, .12), 1.4)), f))
    if 'chest' in marks and mk['chest']:
        out.append((body * soft(ellipse_d(shape, mk['chest'], .06), 1.6), marks['chest']))
    if 'paws' in marks:
        for p in mk['paws']:
            q = p if len(p) == 5 else (p[0], p[1], p[0], p[1], p[2])
            out.append((body * soft(line_d(shape, [q[:2], q[2:4]])[0] - q[4], 1.6), marks['paws']))
    if 'blaze' in marks and mk['nose'] and mk['muz']:
        a = np.deg2rad(roll)
        up = np.array([np.sin(a), -np.cos(a)])
        n = np.array(mk['nose'], np.float32)
        bd, along = line_d(shape, [n - up * 14, n + up * 52])
        out.append((head * soft(bd - 15 * (1 - .72 * along), 1.6), marks['blaze']))
    if 'muz' in marks and mk['muz']:
        out.append((head * soft(ellipse_d(shape, mk['muz'], .05), 1.6), marks['muz']))
    if 'tip' in marks and mk['tail'] and not mk['under']:
        total = np.hypot(*np.diff(np.array(mk['tail'][0], np.float32), axis=0).T).sum()
        out.append((tail * soft((1 - at) * total - min(46, .45 * total), 2.0), marks['tip']))  # (a tail seen end-on is short)
    elif 'tip' in marks and mk['tail']:  # wrapped round the sleeping cat: its tip lies by the face
        total = np.hypot(*np.diff(np.array(mk['tail'][0], np.float32), axis=0).T).sum()
        out.append((tail * soft((1 - at) * total - 34, 2.0), marks['tip']))
    # markings of one colour are one marking: no hairline of the coat between a white paw and a white chest
    same = lambda f, g: all(f[k] == g[k] for k in ('line', 'stripe', 'base'))
    one = []
    for n, (w, f) in enumerate(out):
        if not any(same(f, g) for _, g in out[n + 1:]):
            one.append((both(*(v for v, g in out if same(f, g))), f))
    return one


def head_roll(mk):
    """How far the head leans, degrees: from the line between the eyes, or as marked."""
    if mk['mouth'] and len(mk['mouth']) > 4:
        return mk['mouth'][4]
    return 0.0


def paint(i, coat, shut=False, src=None):
    """Drawing i in a coat (BGRA, before its ink line and rim). `shut`: with its eyes painted over in fur."""
    d = read(i) if src is None else read_drawing(src, i)
    c = COATS[coat]
    art, mk, body, flat = d['art'], d['mk'], d['body'], d['flat']
    shape = art.shape[:2]
    a = art[..., 3]
    vis = a > 0
    h = hsv_of(art)
    H, S, V = h[..., 0], h[..., 1], h[..., 2]
    orig = art[..., :3].astype(np.float32)
    L = lab_l(art)
    whisker = vis & ~grow(body, 2) & (S < 110) if flat else np.zeros(shape, bool)
    scarf = vis & (H >= 135) & (H <= 178) & (S >= 55) & ~whisker
    dark = vis & (V < 100) & ~scarf & body
    furry = vis & ~whisker & ~scarf & (H <= 34) & (S >= (70 if flat else 45)) & (V >= 70)
    for k in mk['keep']:
        stay = ellipse_d(shape, k) < 0
        if ellipse_d(shape, mk['head'])[int(k[1]), int(k[0])] < 12 and not mk['hat']:  # a mouth: its reds, not the fur round it
            stay &= grow((H <= 8) | (H >= 168) | (V < 90), 1)
        furry &= ~stay
    # inner ears: the pale fur inside an ear's outline; any other pale fur is the sheet's shading, and goes
    ears = np.zeros(shape, bool)
    for e in ('earL', 'earR'):
        if mk[e]:
            ears |= grow(poly(shape, mk[e]), 5)
    ear = smooth(cv2.morphologyEx((ears & vis & (L > 74.5) & (H >= 12) & (H <= 34)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), 1.4)
    scarf_l = L if flat else cv2.GaussianBlur(L, (0, 0), 1.2)
    if not flat:  # painted paper: its grain and soft shading would come out as blotches
        g = cv2.bilateralFilter(L.astype(np.float32), 9, 7, 5)
        L = np.where(furry, g, L)
        L = np.where(L > 66, np.maximum(L, 69), np.maximum(L, 60.5))  # (it has no ink lines, only shading)
    L = np.minimum(L, 71)
    out = orig.copy()
    z = zones(d, coat)
    col = tone(L, c['fur'])
    inner = np.zeros_like(col) + bgr(c['fur']['ear'])
    ground = np.zeros(shape, np.float32) + bgr(c['fur']['base']).mean()
    for w, f in z:
        col = mix(col, tone(L, f), w)
        inner = mix(inner, np.zeros_like(col) + bgr(f['ear']), w)
        ground += (bgr(f['base']).mean() - ground) * w
    if 'sheen' in c:
        col = mix(col, np.zeros_like(col) + bgr(c['sheen']), sheen(a, d) * np.clip((L - 58) / 8, 0, 1) * plain(z, shape))
    col = mix(col, inner, ear)
    out[furry] = col[furry]
    cls = np.zeros(shape, np.uint8)
    cls[furry] = 1
    if c['scarf'] is not None:
        sl = np.stack([np.interp(scarf_l, [28, 34, 39.5, 52], [bgr(q)[k] for q in c['scarf']]) for k in range(3)], -1)
        out[scarf] = sl[scarf]
        cls[scarf] = 2
    if dark.any():
        # closed lids: dark on light fur, pale on black
        lash = np.where((ground < 75)[..., None], bgr(c['lash'] if bgr(c['lash']).mean() > 120 else '#d3cbe6'), bgr('#4a2c26' if bgr(c['lash']).mean() > 120 else c['lash']))
        t = np.clip((112 - V) / 60, 0, 1) * grow(dark, 2) * body * ~scarf * (ellipse_d(shape, mk['head']) < 6)
        for k in mk['keep']:
            t = t * (ellipse_d(shape, k) > 0)
        out = mix(out, lash, t.astype(np.float32))
        cls[t > .5] = 0
    out = _soften(orig, out, cls, a, 3.0, 0.0)
    if whisker.any():  # one neutral grey (some were drawn brownish)
        out[whisker] = np.clip(V[whisker], 150, 200)[:, None] * np.array([.93, .96, 1.0], np.float32)
    rgba = np.dstack([out, a.astype(np.float32)])
    face(rgba, d, c, z, shut)
    if d['flower'] is not None:
        wear(rgba, d, c)
    return np.clip(rgba, 0, 255).astype(np.uint8)


def ball(src, coat):
    """The ball of yarn, in the colours of the coat's scarf."""
    s = COATS[coat]['scarf']
    if s is None:
        return src
    L = lab_l(src)
    col = np.stack([np.interp(L, [33.5, 49, 61], [bgr(q)[k] for q in s[1:]]) for k in range(3)], -1)
    return np.dstack([col, src[..., 3]]).clip(0, 255).astype(np.uint8)


def plain(z, shape):
    p = np.ones(shape, np.float32)
    for w, _ in z:
        p *= 1 - w
    return p


def sheen(a, d):
    """A glossy coat's light: a soft band just inside the upper edges, following the body's round."""
    m = (a > 128).astype(np.uint8)
    dist = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    g = cv2.GaussianBlur(dist, (0, 0), 4)
    gy, gx = cv2.Sobel(g, cv2.CV_32F, 0, 1), cv2.Sobel(g, cv2.CV_32F, 1, 0)
    up = np.clip((gy * .85 + gx * .35) / np.maximum(np.hypot(gx, gy), 1e-3), 0, 1)
    band = np.exp(-((dist - 15) / 6.0) ** 2)
    return cv2.GaussianBlur(band * up ** 2, (0, 0), 2.0) * .75


# ---- the face ---------------------------------------------------------------------------------------------------
def layer(rgba, w, colour):
    rgba[..., :3] = mix(rgba[..., :3], bgr(colour), w.astype(np.float32))


def stroke(shape, pts, width):
    return soft(line_d(shape, pts)[0] - width / 2, 1.3)


def under_at(z, c, x, y, limit=110):
    """Is the fur at this point dark?"""
    base = bgr(c['fur']['base'])
    for w, f in z:
        base = base + (bgr(f['base']) - base) * w[int(np.clip(y, 0, w.shape[0] - 1)), int(np.clip(x, 0, w.shape[1] - 1))]
    return base.mean() < limit


def face(rgba, d, c, z, shut):
    mk = d['mk']
    shape = rgba.shape[:2]
    on = smooth(np.isin(d['parts'], (1,)), 1.0)
    for ch in mk['cheeks']:
        layer(rgba, on * .62 * soft(ellipse_d(shape, ch), 9), c['blush'])
    if not shut:
        for e in d['eyes']:
            eye(rgba, e, c)
    for x, y, half, deg in mk['lids']:
        q, a = np.linspace(np.deg2rad(25), np.deg2rad(155), 7), np.deg2rad(deg)
        u, v = half * 1.1 * np.cos(q), half * .8 * np.sin(q) - half * .5
        layer(rgba, stroke(shape, list(zip(x + u * np.cos(a) - v * np.sin(a), y + u * np.sin(a) + v * np.cos(a))), 5.5), '#d3cbe6' if under_at(z, c, x, y, 75) else '#4a2c26')
    m = mk['mouth']
    if not m:
        return
    x, y, kind, size = m[:4]
    a = np.deg2rad(m[4] if len(m) > 4 else 0)
    k = 1.24 if d['i'] == 131 else 1.0
    P = lambda u, v: (x + (u * np.cos(a) - v * np.sin(a)) * k, y + (u * np.sin(a) + v * np.cos(a)) * k)
    ink = '#f0dfd6' if under_at(z, c, x, y + 6) else c['lash'] if bgr(c['lash']).mean() < 120 else '#4a2c26'
    if kind == 'p':
        s = np.sign(size)
        layer(rgba, stroke(shape, [P(s * (-3.5 - 9.5 * np.cos(q)), 7 * np.sin(q) - 1) for q in np.linspace(0, np.pi, 9)], 4.6 * k), ink)
        return
    t = np.linspace(0, np.pi, 9)
    w = 8.5 * abs(size)
    if kind == 'w':
        for s in (-1, 1):
            layer(rgba, stroke(shape, [P(s * w + w * np.cos(q), 7.5 * np.sin(q) + 1) for q in t], 4.6 * k), ink)
    else:  # worried: turned down
        layer(rgba, stroke(shape, [P(w * 1.2 * np.cos(q), 8 - 6 * np.sin(q)) for q in t], 4.6 * k), ink)
    nx, ny = mk['nose']
    Q = lambda u, v: (nx + (u * np.cos(a) - v * np.sin(a)) * k, ny + (u * np.sin(a) + v * np.cos(a)) * k)
    q = 8 * (.45 + .55 * abs(size))
    layer(rgba, stroke(shape, [Q(-q * .55, -2), Q(q * .55, -2), Q(0, 2.5), Q(-q * .55, -2)], 7.5 * k), '#f0647e')


def eye(rgba, e, c):
    whole, pup = e['eye'], e['pupil']
    shape = whole.shape
    ys, xs = np.nonzero(pup > .5)
    if not len(ys):
        return
    cx, cy, rx, ry = xs.mean(), ys.mean(), np.ptp(xs) / 2 + 1, np.ptp(ys) / 2 + 1
    # a rounder pupil: the same one, wider
    g = 1.22
    A = np.float32([[g, 0, cx * (1 - g)], [0, 1, 0]])
    pup = np.maximum(pup, cv2.warpAffine(pup, A, (shape[1], shape[0])) * np.maximum(whole, grow(pup > .5, 1)))
    whole = np.maximum(whole, pup)
    ring = np.clip(cv2.GaussianBlur((whole > .5).astype(np.float32), (0, 0), 1.8) * 2.2, 0, 1)
    layer(rgba, ring * .55, c['fur']['line'])
    layer(rgba, whole, c['iris'])
    # the lid's soft shade on the iris
    low = cv2.warpAffine(whole, np.float32([[1, 0, 0], [0, 1, 7]]), (shape[1], shape[0]))
    layer(rgba, whole * (1 - low) * .28, c['fur']['line'])
    layer(rgba, pup, '#1c1118')
    if 'lid' in e:
        layer(rgba, stroke(shape, e['lid'], 5.5), c['lash'] if bgr(c['lash']).mean() < 120 else c['fur']['line'])
    if ry > 9:
        s = min(rx, 11)
        inside = np.clip(pup * 1.2, 0, 1)
        layer(rgba, inside * soft(ellipse_d(shape, (cx - s * .22, cy - ry * .42, max(3.4, s * .52), max(4.2, s * .62)))), '#ffffff')
        layer(rgba, inside * soft(ellipse_d(shape, (cx + s * .32, cy + ry * .42, max(2, s * .26), max(2, s * .28)))) * .9, '#ffffff')


def whiskers(i, shape):
    """New whiskers for a first-sheet drawing (BGRA), like the second sheets': three a side, laid over the ink line."""
    out = np.zeros(shape + (4,), np.float32)
    out[..., :3] = np.array([.93, .96, 1.0], np.float32) * 176
    for x, y, s in M[i]['whisk'] if i in M else []:
        roll = np.deg2rad(head_roll(M[i]))
        for dy, tilt in ((-11, .2), (0, 0), (11, -.22)):
            a = roll + tilt * np.sign(s)
            n = np.array([-np.sign(s) * np.cos(a), -np.sign(s) * np.sin(a)])
            p = np.array([x, y]) + dy * np.array([-np.sin(roll), np.cos(roll)]) - n * 3
            d, at = line_d(shape, [p, p + n * 27 * abs(s)])
            out[..., 3] = np.maximum(out[..., 3], 255 * soft(d - (1.7 - .8 * at), 1.3))
    return out


# ---- what each cat wears on its ear -------------------------------------------------------------------------------
def star_pts(n, r0, r1, turn=0.0, k=200, power=1.0):
    t = np.linspace(0, 2 * np.pi, k, endpoint=False)
    w = (0.5 + 0.5 * np.cos(n * t)) ** power
    r = r0 + (r1 - r0) * w
    return np.stack([r * np.cos(t + turn), r * np.sin(t + turn)], 1)


def disc(x, y, rx, ry=None, turn=0.0, k=48):
    t = np.linspace(0, 2 * np.pi, k, endpoint=False)
    u, v = rx * np.cos(t), (ry or rx) * np.sin(t)
    return np.stack([x + u * np.cos(turn) - v * np.sin(turn), y + u * np.sin(turn) + v * np.cos(turn)], 1)


def curve(p, k=8):
    """A smooth closed line through the points (Catmull-Rom)."""
    t = np.linspace(0, 1, k, endpoint=False)[:, None]
    a, b, c, e = np.roll(p, 1, 0), p, np.roll(p, -1, 0), np.roll(p, -2, 0)
    return np.vstack([.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t ** 2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t ** 3) for j in range(len(p))])


def spun(p, a):
    c, s = np.cos(a), np.sin(a)
    return np.stack([p[:, 0] * c - p[:, 1] * s, p[:, 0] * s + p[:, 1] * c], 1)


def heart(x, y, r, turn):
    """A heart-shaped petal, its point at (x, y), r long, pointing away along `turn`."""
    t = np.linspace(0, 2 * np.pi, 80, endpoint=False)
    u = 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)
    v = 16 * np.sin(t) ** 3
    p = np.stack([(u + 17) / 29 * r, v / 32 * r * 1.12], 1)
    return spun(p, turn) + [x, y]


def things(name, phase):
    """Layers (outline, fill, line width × or None) in the ornament's own round frame, radius 1; y down."""
    up = -np.pi / 2
    if name in ('daisy', 'forget', 'blossom'):
        turn = phase
        petal, line, mid, ring = {'daisy': ('#fffdf6', '#d8792a', '#ffc638', '#f0851f'), 'forget': ('#5fb8ff', '#2467a8', '#ffd84a', '#ffffff'), 'blossom': ('#ffa9c8', '#c74a80', '#ffe27a', '#f2659a')}[name]
        P = []
        for k in range(5):
            a = turn + k * 2 * np.pi / 5
            if name == 'blossom':
                P.append(heart(.06 * np.cos(a), .06 * np.sin(a), 1.02, a))
            else:
                P.append(disc(.56 * np.cos(a), .56 * np.sin(a), .47, .43, a))
        out = [(P, petal, line)]
        if name == 'forget':
            out += [([star_pts(5, .3, .5, turn)], '#ffffff', None), ([disc(0, 0, .22)], mid, '#e09a1c')]
        elif name == 'blossom':
            out += [([star_pts(5, .16, .46, turn)], '#f2659a', None), ([disc(0, 0, .17)], mid, None)]
        else:
            out += [([disc(0, 0, .25)], mid, ring)]
        return out
    if name == 'sunflower':
        back = [disc(.6 * np.cos(a), .6 * np.sin(a), .47, .25, a) for a in up + np.pi / 9 + np.arange(9) * 2 * np.pi / 9]
        front = [disc(.56 * np.cos(a), .56 * np.sin(a), .46, .24, a) for a in up + np.arange(9) * 2 * np.pi / 9]
        return [(back, '#f7a91c', '#a8650a'), (front, '#ffd53d', None), ([disc(0, 0, .38)], '#8d4c22', '#6d3512'), ([disc(-.06, -.07, .2)], '#b56a33', None)]
    if name == 'star':
        p = star_pts(5, .58, 1.12, up, power=1.25)
        return [([p], '#ffd23c', '#b8780a'), ([star_pts(5, .3, .72, up, power=1.2) + [-.03, -.05]], '#ffe880', None), ([disc(-.26, -.34, .13, .09, -.6)], '#fffdf0', None)]
    if name == 'bow':
        def loop(s):
            t = np.linspace(0, 1, 40)
            top = np.stack([s * (.12 + 1.02 * np.sin(t * np.pi / 2)), -.14 - .62 * np.sin(t * np.pi) ** .8 - .18 * t], 1)
            low = np.stack([s * (.12 + 1.02 * np.sin(t * np.pi / 2)), .14 + .62 * np.sin(t * np.pi) ** .8 + .18 * t], 1)
            side = np.stack([np.full(14, s * 1.14) + s * .05 * np.sin(np.linspace(0, np.pi, 14)), np.linspace(-.32, .32, 14)], 1)
            return np.vstack([top, side, low[::-1]])
        tail = lambda s: np.array([[s * .02, .1], [s * .62, .86], [s * .36, .82], [s * .22, 1.02], [s * -.08, .3]])
        fold = lambda s: np.array([[s * .16, -.1], [s * .72, -.24], [s * .62, -.02], [s * .72, .22], [s * .16, .1]])
        return [([tail(1), tail(-1)], '#d42a47', '#7d0f26'), ([loop(1), loop(-1)], '#f7475e', '#7d0f26'), ([fold(1), fold(-1)], '#c71f3d', None), ([disc(-.6, -.42, .2, .08, -.35), disc(.6, -.42, .2, .08, .35)], '#ff97a0', None),
                ([disc(0, 0, .24, .28)], '#ff6374', '#7d0f26'), ([disc(-.06, -.1, .08, .06)], '#ffc0c4', None)]
    if name == 'berry':
        t = np.linspace(0, 2 * np.pi, 90, endpoint=False)
        r = np.stack([.93 * np.cos(t) * (1 - .2 * np.clip(np.sin(t), 0, 1) ** 1.5), np.where(np.sin(t) > 0, 1.08, .72) * np.sin(t) + .12], 1)
        leaves = [disc(.42 * np.cos(a), -.56 + .3 * np.sin(a), .42, .17, a) for a in (np.pi, np.pi * .8, np.pi * .5, np.pi * .2, 0)] + [np.array([[-.09, -.6], [-.02, -1.0], [.17, -.98], [.1, -.6]])]
        seeds = [disc(x, y, .055, .09) for x, y in ((-.5, .02), (0, .1), (.5, .02), (-.28, .42), (.28, .42), (0, .78))]
        return [([r], '#fb4257', '#8f1127'), ([disc(-.5, -.18, .17, .1, -.9)], '#ff98a0', None), (seeds, '#ffe08a', None), (leaves, '#56c262', '#1c6a31')]
    if name == 'clover':
        a0 = up + np.pi / 4
        P = [heart(0, 0, 1.12, a0 + k * np.pi / 2) for k in range(4)]
        veins = [np.array([[.12 * np.cos(a), .12 * np.sin(a)], [.6 * np.cos(a + .05), .6 * np.sin(a + .05)], [.6 * np.cos(a - .05), .6 * np.sin(a - .05)]]) for a in a0 + np.arange(4) * np.pi / 2]
        light = [heart(.2 * np.cos(a), .2 * np.sin(a), .72, a) for a in a0 + np.arange(4) * np.pi / 2]
        return [(P, '#4fbf5c', '#1c6a38'), (light, '#7edb7c', None), (veins, '#dbf7c4', None), ([disc(0, 0, .1)], '#dbf7c4', None)]
    if name == 'butterfly':
        def wing(s):
            hi = [(.04, .02), (.1, -.42), (.38, -.86), (.8, -1.0), (1.12, -.82), (1.14, -.42), (.92, -.08), (.5, .1), (.04, .12)]
            lo = [(.04, 0), (.5, .06), (.84, .2), (.94, .5), (.76, .82), (.44, .88), (.18, .6), (.04, .24)]
            return [curve(np.array(p) * [s, 1]) for p in (hi, lo)]
        spots = [disc(s * .76, -.58, .25, .2, s * -.6) for s in (1, -1)] + [disc(s * .58, .5, .19, .16, s * .6) for s in (1, -1)]
        feel = [np.array([[s * .02, -.4], [s * .2, -.98], [s * .34, -1.0], [s * .12, -.38]]) for s in (1, -1)]
        return [(feel, '#27325f', None), (wing(1) + wing(-1), '#3f8cff', '#1c2f86'), (spots, '#c2ecff', None), ([disc(0, .05, .13, .52)], '#27325f', None)]
    raise ValueError(name)


SIZE = {'daisy': 1.0, 'forget': 1.0, 'blossom': 1.02, 'sunflower': 1.04, 'star': 1.13, 'bow': 1.14, 'berry': 1.0, 'clover': 1.02, 'butterfly': 1.14}
OUT = {'bow': 8, 'star': 7, 'berry': 7, 'butterfly': 7}  # px
EDGE = 13  # px kept free round it: its own line, the ink line and the rim
LEAN = {'bow': -14, 'star': -8, 'berry': -14, 'butterfly': -12}


def wear_mask(i, coat, src):
    """Where on drawing i this coat's ornament is (0..1)."""
    blank = np.zeros(src.shape[:2] + (4,), np.float32)
    wear(blank, read_drawing(src, i), COATS[coat])
    return blank[..., 3] / 255


def wear(rgba, d, c):
    """The ornament, where the drawing's flower was: its middle, size, lean and narrowing."""
    fl, S = d['flower'], 4
    name = c['wears']
    r = 1.12 * fl['r1'] * SIZE[name]  # out to the petals' tips
    sq = fl['r2'] / fl['r1']
    lean = np.deg2rad(head_roll(d['mk']) + LEAN.get(name, 0))
    h, w = rgba.shape[:2]
    if name != 'daisy':  # a little up and out, clear of the eye
        o = np.array([fl['x'], fl['y']]) - d['mk']['head'][:2]
        fl = dict(fl, **dict(zip('xy', np.array([fl['x'], fl['y']]) + o / max(np.hypot(*o), 1) * OUT.get(name, 4) * sq)))
    # it has to fit in the drawing's frame, with its ink line and rim round it: a little smaller, then moved in
    layers = things(name, fl['phase'])
    turn = lambda p: spun(np.asarray(p, float), lean if name not in ('daisy', 'forget', 'blossom') else 0.0)
    ca, sa = np.cos(fl['ang']), np.sin(fl['ang'])
    R = np.array([[ca, -sa], [sa, ca]])
    A = R @ np.diag([1, sq]) @ R.T  # narrower across, as the head turns away
    pts = np.vstack([turn(p) @ A.T for shapes, _, _ in layers for p in shapes])
    at = np.array([fl['x'], fl['y']])
    for _ in range(8):
        lo, hi = at + pts.min(0) * r - EDGE, at + pts.max(0) * r + EDGE - [w, h]
        if max(-lo.min(), hi.max()) <= 6:
            break
        r *= .96
    at = at + np.maximum(-lo, 0) - np.maximum(hi, 0)
    fl = dict(fl, x=at[0], y=at[1])
    m = int(r * 1.35) + 8
    x0, y0 = int(fl['x']) - m, int(fl['y']) - m
    n = 2 * m
    big = np.zeros((n * S, n * S, 4), np.float32)

    def lay(shapes, colour, width=0.0):
        """Shapes grown by `width` px, laid over."""
        mask = np.zeros(big.shape[:2], np.uint8)
        for p in shapes:
            q = turn(p) * r @ A.T
            q = np.round((q + [fl['x'] - x0, fl['y'] - y0]) * S * 16).astype(np.int32)
            cv2.fillPoly(mask, [q], 255, cv2.LINE_AA, 4)
        if width:
            mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(2 * width * S) | 1,) * 2))
        k = (mask / 255.0)[..., None].astype(np.float32)
        big[..., :3] = big[..., :3] * (1 - k) + bgr(colour) * k
        big[..., 3:] = np.maximum(big[..., 3:], k)

    for shapes, colour, line in layers:
        if line:
            lay(shapes, line, 4.2)
        lay(shapes, colour)
    pm = big.copy()
    pm[..., :3] *= pm[..., 3:]
    pm = cv2.resize(pm, (n, n), interpolation=cv2.INTER_AREA)
    X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(w, x0 + n), min(h, y0 + n)
    pm = pm[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]
    t = rgba[Y0:Y1, X0:X1]
    ta = t[..., 3:] / 255
    oa = pm[..., 3:] + ta * (1 - pm[..., 3:])
    t[..., :3] = np.where(oa > 0, (pm[..., :3] + t[..., :3] * ta * (1 - pm[..., 3:])) / np.maximum(oa, 1e-4), t[..., :3])
    t[..., 3:] = oa * 255


# ---- looking at it ----------------------------------------------------------------------------------------------
def show_marks(i, f=1.5):
    from build_cats import source
    s = source(i)
    a = s[..., 3:] / 255.0
    im = (s[..., :3] * a + 235 * (1 - a)).astype(np.uint8)
    d = read(i)
    tint = np.array([[0, 0, 0], [255, 120, 60], [60, 200, 60], [60, 60, 255], [255, 60, 255], [60, 255, 255], [120, 120, 120], [0, 0, 0]], np.float32)
    im = (im * .75 + tint[d['parts']] * .25 * (d['art'][..., 3:] > 60)).astype(np.uint8)
    im = cv2.resize(im, None, fx=f, fy=f, interpolation=cv2.INTER_CUBIC)
    mk = d['mk']
    P = lambda p: (int(p[0] * f), int(p[1] * f))
    def el(e, col):
        cv2.ellipse(im, P(e), (int(e[2] * f), int(e[3] * f)), e[4] if len(e) > 4 else 0, 0, 360, col, 1, cv2.LINE_AA)
    el(mk['head'], (0, 0, 0))
    for e in mk['cheeks']: el(e, (90, 60, 255))
    for e in mk['warm']: el(e, (0, 110, 255))
    for e in mk['cool'] + mk['under']: el(e, (60, 60, 60))
    for k in ('muz', 'chest'):
        if mk[k]: el(mk[k], (255, 255, 255))
    for p in mk['paws']:
        q = p if len(p) == 5 else (p[0], p[1], p[0], p[1], p[2])
        cv2.circle(im, P(q), int(q[4] * f), (255, 255, 0), 1, cv2.LINE_AA)
        cv2.circle(im, P(q[2:]), int(q[4] * f), (255, 255, 0), 1, cv2.LINE_AA)
    for k in ('earL', 'earR'):
        if mk[k]: cv2.polylines(im, [np.array([P(p) for p in mk[k]])], True, (255, 0, 160), 1, cv2.LINE_AA)
    if mk['tail']: cv2.polylines(im, [np.array([P(p) for p in mk['tail'][0]])], False, (0, 0, 180), 2, cv2.LINE_AA)
    cv2.putText(im, str(i), (4, 16), 0, .5, (0, 0, 0), 1, cv2.LINE_AA)
    return im


def sheet(rows, bg=255):
    W = max(sum(x.shape[1] for x in r) for r in rows)
    out = []
    for r in rows:
        hh = max(x.shape[0] for x in r)
        line = np.full((hh, W, 3), bg, np.uint8)
        x = 0
        for im in r:
            line[:im.shape[0], x:x + im.shape[1]] = im
            x += im.shape[1]
        out.append(line)
    return np.vstack(out)


def main():
    from build_cats import draw
    what, out, ids = sys.argv[1], sys.argv[2], [int(v) for v in sys.argv[3:]]
    if what == 'marks':
        ims = [show_marks(i) for i in ids]
        cv2.imwrite(out, sheet([ims[k:k + 4] for k in range(0, len(ims), 4)]))
        return
    f = float(os.environ.get('SCALE', '0.5'))
    coats = os.environ.get('COATS', ','.join(COATS)).split(',')
    rows = []
    for back in ((242, 249, 255), (54, 38, 46)) if not os.environ.get('LIGHT') else ((242, 249, 255),):
        for coat in coats:
            r = []
            for i in ids:
                pm = draw(i, coat).astype(np.float32)
                pm[..., :3] *= pm[..., 3:] / 255
                pm = cv2.resize(pm, None, fx=f, fy=f, interpolation=cv2.INTER_AREA if f < 1 else cv2.INTER_CUBIC)
                r.append(np.clip(pm[..., :3] + np.array(back, np.float32) * (1 - pm[..., 3:] / 255), 0, 255).astype(np.uint8))
            hh = max(x.shape[0] for x in r)
            r = [cv2.copyMakeBorder(x, hh - x.shape[0], 0, 0, 0, cv2.BORDER_CONSTANT, value=back) for x in r]
            rows.append([np.hstack(r)])
    cv2.imwrite(out, sheet(rows))


if __name__ == '__main__':
    main()
