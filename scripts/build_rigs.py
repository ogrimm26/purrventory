#!/usr/bin/env python3
"""Build the deformation rigs for the cats (art/up/NN.png → src/cats/rigs.ts).

A rig turns one drawn pose into a soft, bendable puppet: a triangle mesh over the drawing, a few bones
(body, chest, neck, head, ear, flower, scarf end, a chain down the tail) and, for every mesh point, how
much each bone moves it. The app bends the mesh at 60 fps (src/cats/rig.ts), so the cat breathes, swishes
its tail, tilts its head and flicks an ear between drawn frames, with the drawing itself as the texture.

Each rig's regions come from the drawing's own colours (scarf = neck; above the scarf = head; the white
flower; the pale inner ear) plus a few hand-placed lines for the tail. Region maps are blurred, so the
mesh bends smoothly at joints instead of creasing. Eyes are found as the dark pupils with their irises,
so the app can draw eyelids that close smoothly (blinks, slow blinks, sleepy half-closed eyes).

Coordinates are in art/up pixels (3x the sheet); the app scales them.
"""
import json
import os
import re

import sys

import cv2
import numpy as np
from scipy.spatial import Delaunay

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cat_coats import COATS, PALE_BELOW, WINDOWS, define, recolour  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UP = os.path.join(ROOT, 'art/up')
OUT = os.path.join(ROOT, 'src/cats/rigs.ts')
TEX = os.path.join(ROOT, 'assets/cats')
PAD = 18  # transparent margin around each rig texture, px

# ---- per-pose configuration -------------------------------------------------------------------------
# bones: name → (parent, pivot (x, y)). Tail bones are placed along the tail's centre line.
RIGS = {
    'sit': dict(
        sprite=0,
        bones={
            'body': (None, (110, 304)),
            'chest': ('body', (108, 262)),
            'neck': ('chest', (100, 190)),
            'head': ('neck', (96, 158)),
            'ear': ('head', (150, 74)),
            'flower': ('head', (51, 52)),
            'scarf': ('neck', (64, 196)),
            'tail0': ('body', (190, 288)),
            'tail1': ('tail0', (192, 248)),
            'tail2': ('tail1', (192, 208)),
            'tail3': ('tail2', (194, 168)),
            'tail4': ('tail3', (214, 146)),
            'tail5': ('tail4', (240, 148)),
        },
        tail=[(190, 300), (190, 288), (192, 248), (192, 208), (194, 168), (214, 146), (240, 148), (252, 170)],
        tail_region=lambda X, Y: (X >= 171) & (Y > 118) & ~((Y > 282) & (X < 196)),
        ear_poly=[(122, 90), (122, -20), (230, -20), (230, 106), (184, 104)],
        flower=(51, 40, 34),
        scarf_end=lambda X, Y: (Y >= 196) & (X < 92),
        body_split=250,
    ),
}

def _ellipse(X, Y, cx, cy, rx, ry):
    return ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 <= 1


# Points below were placed on art/up/125 at an earlier size; Z maps them to its current size (the second
# sheets were later scaled up 105/98 to the idle cat's height; the 18 px margin stays).
_ZK = 105 / 98
def Z(x, y):
    return ((x - 18) * _ZK + 18, (y - 18) * _ZK + 18)


def sleep_regions(al, hsv, X, Y, B, lab):
    """The curled cat of the second sheet (art/up/125: head on the right, tail wrapped along the front)."""
    U = lambda v: (v - 18) / _ZK + 18  # back to the placement size
    x, y = U(X), U(Y)
    lab[al] = B['body']
    lab[al & (x < 150) & (y < 175)] = B['chest']                       # the curled back rises and falls
    lab[al & _ellipse(x, y, 226, 146, 84, 80) & (y < 212)] = B['head']  # the face, resting on the paws
    lab[al & _ellipse(x, y, 226, 214, 50, 17)] = B['paw']               # the tucked front paw
    lab[al & _ellipse(x, y, 190, 62, 48, 42) & (y < 100)] = B['flower']


# The sleeping cat is the second sheet's curl (its last frame), so the living cat and the drawn lie-down,
# curl and wake frames are one drawing in one style (scarf, flat shading, flower) at one size.
RIGS['sleep'] = dict(
    sprite=125, padded=True,
    bones={
        'body': (None, Z(165, 228)),
        'chest': ('body', Z(100, 196)),
        'head': ('body', Z(196, 200)),
        'flower': ('head', Z(190, 96)),
        'paw': ('body', Z(200, 214)),
        'tail0': ('body', Z(52, 196)),
        'tail1': ('tail0', Z(100, 206)),
        'tail2': ('tail1', Z(150, 209)),
    },
    tail=[Z(40, 190), Z(52, 196), Z(100, 206), Z(150, 209), Z(198, 205)],
    tail_region=lambda X, Y: (Y > Z(0, 178)[1]) & (X < Z(200, 0)[0]) & (X > Z(30, 0)[0]),
    regions=sleep_regions,
)

def walk_regions(al, hsv, X, Y, B, lab):
    H, W = al.shape
    lab[al] = B['body']
    scarf = al & (hsv[..., 0] >= 150) & (hsv[..., 0] <= 172) & (hsv[..., 1] > 60)
    cols = np.where(scarf.any(0))[0]
    top = np.array([np.nonzero(scarf[:, x])[0].min() for x in cols])
    top_line = np.interp(np.arange(W), cols, top)
    head = al & (Y < top_line[None, :] + 2) & (X > 150) & (Y < 200)
    lab[scarf] = B['neck']
    lab[scarf & (Y > 212)] = B['scarf']
    lab[head] = B['head']
    ear = np.zeros((H, W), np.uint8)
    cv2.fillPoly(ear, [np.array([(268, 92), (280, 30), (345, 25), (345, 118), (300, 112)], np.int32)], 1)
    lab[al & (ear > 0) & (Y < top_line[None, :])] = B['ear']
    lab[al & _ellipse(X, Y, 210, 62, 46, 42) & (Y < 104)] = B['flower']
    # legs: below the belly line, split by the gaps between them
    lab[al & (Y > 254) & (X >= 96) & (X < 146)] = B['legBN']
    lab[al & (Y > 262) & (X >= 154) & (X < 186)] = B['legBF']
    lab[al & (Y > 262) & (X >= 186) & (X < 224)] = B['legFN']
    lab[al & (Y > 238) & (X >= 228)] = B['legFF']


RIGS['walk'] = dict(
    sprite=6, padded=True,
    bones={
        'body': (None, (190, 252)),
        'chest': ('body', (200, 250)),
        'neck': ('chest', (232, 200)),
        'head': ('neck', (232, 172)),
        'ear': ('head', (298, 100)),
        'flower': ('head', (214, 96)),
        'scarf': ('neck', (240, 212)),
        'tail0': ('body', (122, 202)),
        'tail1': ('tail0', (92, 197)),
        'tail2': ('tail1', (58, 188)),
        'tail3': ('tail2', (34, 160)),
        'tail4': ('tail3', (30, 128)),
        'tail5': ('tail4', (46, 108)),
        'legBN': ('body', (122, 250)),
        'legBF': ('body', (170, 256)),
        'legFN': ('body', (204, 254)),
        'legFF': ('body', (240, 238)),
    },
    tail=[(140, 204), (122, 202), (92, 197), (58, 188), (34, 160), (30, 128), (46, 108), (72, 110), (82, 124)],
    tail_region=lambda X, Y: (X < 128) & (Y < 224),
    regions=walk_regions,
    split=['legBN', 'legBF', 'legFN', 'legFF'],
    behind=['legBF', 'legFF'],
)

GRID = 7      # mesh spacing, px
BLUR = 4.0    # joint softness, px
# rigid parts get crisp edges, so ears, flowers and faces turn as solid pieces instead of bending
BONE_BLUR = {'ear': 1.2, 'flower': 1.2, 'head': 2.0, 'neck': 3.0, 'scarf': 2.5, 'legBN': 6.0, 'legBF': 6.0, 'legFN': 6.0, 'legFF': 6.0, 'paw': 5.0}
BLUR_BODY = 22.0  # chest/body blend (breathing)


def load(i):
    # art/up keeps an 18 px margin (= PAD) around each cut sprite already
    return cv2.imread(os.path.join(UP, f'{i:02d}.png'), cv2.IMREAD_UNCHANGED)


def lid_skin(t, eyes):
    """The same drawing with the eyes painted over in the surrounding fur (closed-eye skin). Eyelids are this
    texture shown through the lid shape, so their colour and shading match the face exactly."""
    H, W = t.shape[:2]
    hsv = cv2.cvtColor(t[..., :3], cv2.COLOR_BGR2HSV).astype(int)
    Y, X = np.mgrid[:H, :W]
    sat_fur = (hsv[..., 1] > 40) & (hsv[..., 2] > 60) & ~((hsv[..., 0] >= 18) & (hsv[..., 0] <= 34) & (hsv[..., 2] > 200) & (hsv[..., 1] > 90))
    dark_fur = (hsv[..., 2] < 90) & (hsv[..., 2] > 25) & (hsv[..., 1] < 60)
    fur = (sat_fur | dark_fur) & (t[..., 3] > 200)
    feat = np.zeros((H, W), bool)
    for e in eyes:
        cx, cy, rx, ry = e['x'] + e['w'] / 2, e['y'] + e['h'] / 2, e['w'] / 2, e['h'] / 2
        d = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2
        # the eye itself: non-fur pixels in its oval that connect to its centre (pupil, iris, outline, shine);
        # petals or other features that merely overlap the oval are left alone
        cand = (d <= 1.3) & ~fur & (t[..., 3] > 0)
        n, lab = cv2.connectedComponents(cand.astype(np.uint8), connectivity=8)
        core = (d <= 0.35) & cand
        for j in np.unique(lab[core]):
            if j:
                feat |= lab == j
    feat = cv2.dilate(feat.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) > 0
    # inpaint from fur only: every non-fur pixel is hidden from the fill
    hide = (feat | ~fur).astype(np.uint8)
    filled = cv2.inpaint(t[..., :3], hide * 255, 9, cv2.INPAINT_TELEA)
    filled = cv2.GaussianBlur(filled, (0, 0), 2.0)
    out = t.copy()
    out[..., :3] = np.where(feat[..., None], filled, t[..., :3])
    return out


def shifted(cfg):
    sh = lambda p: (p[0] + PAD, p[1] + PAD)
    c = dict(cfg)
    c['bones'] = {b: (par, sh(p)) for b, (par, p) in cfg['bones'].items()}
    c['tail'] = [sh(p) for p in cfg['tail']]
    c['ear_poly'] = [sh(p) for p in cfg['ear_poly']]
    c['flower'] = (cfg['flower'][0] + PAD, cfg['flower'][1] + PAD, cfg['flower'][2])
    tr, se = cfg['tail_region'], cfg['scarf_end']
    c['tail_region'] = lambda X, Y: tr(X - PAD, Y - PAD)
    c['scarf_end'] = lambda X, Y: se(X - PAD, Y - PAD)
    c['body_split'] = cfg['body_split'] + PAD
    return c


def sit_regions(cfg, al, hsv, X, Y, B, lab, W):
    H = al.shape[0]
    # regions, coarse to fine (later ones win)
    lab[al & (Y >= cfg['body_split'])] = B['body']
    lab[al & (Y < cfg['body_split'])] = B['chest']
    scarf = al & (hsv[..., 0] >= 150) & (hsv[..., 0] <= 172) & (hsv[..., 1] > 60)
    # scarf top edge per column: everything above it (and inside the head's column span) is head
    cols = np.where(scarf.any(0))[0]
    top = np.full(W, -1)
    for x in cols:
        top[x] = np.nonzero(scarf[:, x])[0].min()
    # extend the top line beyond the scarf's columns with its end values
    xs = np.arange(W)
    top_line = np.interp(xs, cols, top[cols])
    head = al & (Y < top_line[None, :] + 2)
    neck = scarf & ~cfg['scarf_end'](X, Y)
    lab[neck] = B['neck']
    lab[scarf & cfg['scarf_end'](X, Y)] = B['scarf']
    lab[head] = B['head']
    ear = np.zeros((H, W), np.uint8)
    cv2.fillPoly(ear, [np.array(cfg['ear_poly'], np.int32)], 1)
    lab[al & (ear > 0)] = B['ear']
    fx, fy, fr = cfg['flower']
    lab[al & ((X - fx) ** 2 + (Y - fy) ** 2 <= fr * fr) & (Y < top_line[None, :])] = B['flower']


def tail_regions(cfg, al, X, Y, B, lab, bones, H, W):
    tr = al & cfg['tail_region'](X, Y)
    # tail: nearest segment of the centre line
    pts = np.array(cfg['tail'], float)
    tb = [b for b in bones if b.startswith('tail')]
    d_best = np.full((H, W), 1e9)
    seg_of = np.zeros((H, W), int)
    for s in range(len(pts) - 1):
        p, q = pts[s], pts[s + 1]
        v = q - p
        t = np.clip(((X - p[0]) * v[0] + (Y - p[1]) * v[1]) / (v @ v), 0, 1)
        d = (X - p[0] - t * v[0]) ** 2 + (Y - p[1] - t * v[1]) ** 2
        m = d < d_best
        d_best[m] = d[m]
        seg_of[m] = s
    # segment s (0 = below the first pivot) → bone: segment 0 and 1 → tail0, segment k → tail(k-1)
    for s in range(len(pts) - 1):
        bi = B[tb[max(0, s - 1)]] if s - 1 < len(tb) else B[tb[-1]]
        lab[tr & (seg_of == s)] = bi
    return tr


def split_parts(P, tri, wv, full, parts, behind, H, W):
    """Cut the mesh between touching parts (legs): where triangles of two different parts share a point, each
    part gets its own copy of it, following that part, so they can swing past each other without smearing.
    Triangles of parts listed in `behind` are drawn first (far legs under the body), the rest after."""
    cen = P[tri].mean(1)
    tl = full[np.clip(cen[:, 1].astype(int), 0, H - 1), np.clip(cen[:, 0].astype(int), 0, W - 1)]
    tl = np.where(np.isin(tl, parts), tl, -1)
    under = tri[tl >= 0].copy()  # the uncut leg triangles, drawn first: they fill seams that open between legs
    P = list(P)
    wv = list(wv)
    tri = tri.copy()
    owner = {}
    for ti in range(len(tri)):
        L = tl[ti]
        if L < 0:
            continue
        for j in range(3):
            v = tri[ti, j]
            if v not in owner:
                owner[v] = L
            elif owner[v] != L:
                key = (v, L)
                if key not in owner:
                    w = np.array(wv[v], float).copy()
                    moved = sum(w[q] for q in parts if q != L)
                    for q in parts:
                        if q != L:
                            w[q] = 0
                    w[L] += moved
                    P.append(P[v])
                    wv.append(w)
                    owner[key] = len(P) - 1
                tri[ti, j] = owner[key]
    # draw order: parts behind first, then everything else
    order = np.argsort([0 if tl[i] in behind else 1 for i in range(len(tri))], kind='stable')
    return np.array(P), tri[order], np.array(wv), under


def build(name, cfg):
    if not cfg.get('padded'):
        cfg = shifted(cfg)
    a = load(cfg['sprite'])
    H, W = a.shape[:2]
    al = a[..., 3] > 20
    hsv = cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2HSV).astype(int)
    Y, X = np.mgrid[:H, :W]
    bones = list(cfg['bones'])
    lab = np.full((H, W), -1, int)
    B = {b: k for k, b in enumerate(bones)}

    if 'regions' in cfg:
        cfg['regions'](al, hsv, X, Y, B, lab)
    else:
        sit_regions(cfg, al, hsv, X, Y, B, lab, W)
    tr = tail_regions(cfg, al, X, Y, B, lab, bones, H, W) if 'tail' in cfg else np.zeros_like(al)

    # weights: blurred one-hot maps (body/chest blurred more), normalised over the drawing
    # the mesh covers the drawing plus its ink line and rim (define()), with a little room to spare
    a_def = define(a, 'ginger', 3)
    dil = cv2.dilate((a_def[..., 3] > 6).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) > 0
    # fill labels into the dilated margin from the nearest labelled pixel
    known = lab >= 0
    _, idx = cv2.distanceTransformWithLabels((~known).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ky, kx = np.nonzero(known)
    lut = np.zeros(idx.max() + 1, int)
    lut[1:len(ky) + 1] = lab[ky, kx]  # labels are numbered in scan order of the zero pixels
    full = lab.copy()
    full[~known] = lut[idx[~known]]
    Wm = np.zeros((len(bones), H, W), np.float32)
    for k, b in enumerate(bones):
        one = (full == k).astype(np.float32)
        s = BLUR_BODY if b in ('body', 'chest') else (BLUR * 2.5 if name == 'sleep' and b in ('head', 'paw') else BONE_BLUR.get(b, BLUR))
        Wm[k] = cv2.GaussianBlur(one, (0, 0), s)
    # keep tail weights from bleeding into the body and vice versa: tail bones only inside the tail's
    # own (dilated) region, others only outside its core
    # (the zone follows the margin labels too, so the tail's ink line and rim stay with the tail)
    tail_ids = [k for k, b in enumerate(bones) if b.startswith('tail')]
    tail_zone = cv2.dilate((tr.astype(bool) | np.isin(full, tail_ids)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    for k, b in enumerate(bones):
        if b.startswith('tail'):
            Wm[k][~tail_zone] = 0
    # nowhere may a point be left without a bone (it would collapse to the origin and drag its triangles):
    # where the blurred maps vanish (e.g. the tail's outer margin), the point follows its own region's bone
    tot = Wm.sum(0)
    empty = tot < 1e-3
    for k in range(len(bones)):
        Wm[k][empty] = (full[empty] == k).astype(np.float32)
    Wm /= np.maximum(Wm.sum(0), 1e-6)

    # mesh: grid points inside the dilated drawing, plus its outline
    pts_m = [(x, y) for y in range(0, H, GRID) for x in range(0, W, GRID) if dil[y, x]]
    cnts, _ = cv2.findContours(dil.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for c in cnts:
        c = c[:, 0, :]
        step = max(1, len(c) // max(1, int(cv2.arcLength(c.reshape(-1, 1, 2), True) / (GRID * 0.8))))
        pts_m += [tuple(p) for p in c[::step]]
    P = np.unique(np.array(pts_m, float), axis=0)
    tri = Delaunay(P).simplices
    cen = P[tri].mean(1)
    keep = dil[np.clip(cen[:, 1].astype(int), 0, H - 1), np.clip(cen[:, 0].astype(int), 0, W - 1)]
    # also drop long thin triangles that bridge across gaps (tail ↔ body)
    e = np.stack([np.linalg.norm(P[tri[:, i]] - P[tri[:, (i + 1) % 3]], axis=1) for i in range(3)], 1)
    keep &= e.max(1) < GRID * 2.2
    # triangles must not mix tail-only and body-only points (they would tear when the tail moves)
    tri = tri[keep]
    used = np.unique(tri)
    remap = -np.ones(len(P), int)
    remap[used] = np.arange(len(used))
    P = P[used]
    tri = remap[tri]

    # per-vertex weights: top 3 bones
    xi = np.clip(P[:, 0].round().astype(int), 0, W - 1)
    yi = np.clip(P[:, 1].round().astype(int), 0, H - 1)
    wv = Wm[:, yi, xi].T  # V × B
    if cfg.get('split'):
        P, tri, wv, under = split_parts(P, tri, wv, full, [B[b] for b in cfg['split']], [B[b] for b in cfg.get('behind', [])], H, W)
    else:
        under = np.zeros((0, 3), int)
    # drop triangles in the transparent margin that bridge parts far apart in the skeleton (ear ↔ tail, chest ↔
    # tail tip): they stretch when those parts move and smear the edges they touch
    parent = [bones.index(cfg['bones'][b][0]) if cfg['bones'][b][0] else -1 for b in bones]
    split = {bones.index(b) for b in cfg.get('split', [])}
    def near(a, b):
        sib = parent[a] >= 0 and parent[a] == parent[b] and not (a in split and b in split)
        return a == b or parent[a] == b or parent[b] == a or sib
    dom = wv.argmax(1)
    cen = P[tri].mean(1)
    alpha_c = a_def[np.clip(cen[:, 1].round().astype(int), 0, H - 1), np.clip(cen[:, 0].round().astype(int), 0, W - 1), 3]
    keep = np.ones(len(tri), bool)
    for ti, (i0, i1, i2) in enumerate(tri):
        d0, d1, d2 = dom[i0], dom[i1], dom[i2]
        if not (near(d0, d1) and near(d1, d2) and near(d0, d2)) and alpha_c[ti] < 40:
            keep[ti] = False
    tri = tri[keep]
    if len(under):
        under = under[np.isin(under, np.unique(tri)).all(1)] if False else under
    top3 = np.argsort(-wv, 1)[:, :3]
    w3 = np.take_along_axis(wv, top3, 1)
    w3 /= np.maximum(w3.sum(1, keepdims=True), 1e-6)

    # eyes: pupil blobs and the pale iris around them
    dark = al & (hsv[..., 2] < 80)
    n, lb, st, cen_d = cv2.connectedComponentsWithStats(dark.astype(np.uint8), 8)
    eyes = []
    for j in range(1, n):
        x, y, w, h, ar = st[j]
        if ar < 150 or h < w * 1.2:
            continue
        pale = al & (hsv[..., 0] >= 18) & (hsv[..., 0] <= 33) & (hsv[..., 1] >= 90) & (hsv[..., 2] >= 200)
        near = np.zeros_like(al)
        near[max(0, y - 8):y + h + 8, max(0, x - 22):x + w + 22] = True
        eye = (lb == j) | (pale & near & ((X - cen_d[j][0]) ** 2 / 26 ** 2 + (Y - cen_d[j][1]) ** 2 / 24 ** 2 < 1))
        eye = cv2.morphologyEx(eye.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        cs, _ = cv2.findContours(eye, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        c = max(cs, key=cv2.contourArea)
        (ex, ey), (ew, eh), ang = cv2.fitEllipse(c)
        yy, xx = np.nonzero(eye)
        # lid colour: the fur in a ring just outside the eye (orange-fur pixels of the ginger drawing)
        ring = (cv2.dilate(eye, np.ones((15, 15), np.uint8)) > 0) & ~(cv2.dilate(eye, np.ones((7, 7), np.uint8)) > 0)
        furpx = ring & al & (hsv[..., 0] >= 5) & (hsv[..., 0] <= 21) & (hsv[..., 1] >= 135) & (hsv[..., 2] >= 200)
        ry, rx = np.nonzero(furpx)
        m_ = 4.5  # lids reach a little past the eye so no outline peeks out when closed
        eyes.append(dict(x=float(xx.min()) - m_, y=float(yy.min()) - m_, w=float(xx.max() - xx.min()) + 2 * m_,
                         h=float(yy.max() - yy.min()) + 2 * m_, ring=(ry, rx)))
    eyes.sort(key=lambda e: e['x'])

    # textures for every coat, and each coat's fur colour above each eye (for the eyelids)
    lids = {}
    i = cfg['sprite']
    for coat in COATS:
        t = define(recolour(a, coat, WINDOWS.get(i), 3, PALE_BELOW.get(i), PAD), coat, 3)
        os.makedirs(os.path.join(TEX, coat), exist_ok=True)
        cv2.imwrite(os.path.join(TEX, coat, f'rig_{name}.png'), t)
        lid_path = os.path.join(TEX, coat, f'rig_{name}_lid.png')
        if eyes:  # closed-eye skin only where there are open eyes to close
            cv2.imwrite(lid_path, lid_skin(t, eyes))
        elif os.path.exists(lid_path):
            os.remove(lid_path)
        lids[coat] = ['#%02x%02x%02x' % tuple(int(v) for v in np.median(t[e['ring'][0], e['ring'][1], :3], 0)[::-1]) for e in eyes]
    for e in eyes:
        del e['ring']

    return dict(
        sprite=cfg['sprite'], w=W, h=H, pad=PAD,
        bones=[dict(name=b, parent=(bones.index(cfg['bones'][b][0]) if cfg['bones'][b][0] else -1),
                    x=float(cfg['bones'][b][1][0]), y=float(cfg['bones'][b][1][1])) for b in bones],
        pos=np.round(P, 2).ravel().tolist(),
        tri=tri.ravel().tolist(),
        under=under.ravel().tolist(),
        bi=top3.ravel().tolist(),
        bw=np.round(w3, 4).ravel().tolist(),
        eyes=eyes, lids=lids,
    ), (P, tri, full, Wm)


STRIP_OF = {'sit': ('idle', 0), 'sleep': ('curl', 5), 'walk': ('walk', 0)}  # the drawn frame each rig matches


def fit(name, rig):
    """Scale that makes the rig's drawing the same size as the matching drawn strip at the same box height
    (the rig textures keep more outline inside their box), so a cat doesn't grow or shrink when it changes
    between the rig and a drawn pose."""
    src = open(os.path.join(ROOT, 'src/cats/sprites.ts')).read()
    n, f = STRIP_OF[name]
    w, h, pad = map(int, re.search(n + r': \{ frames: \d+, w: (\d+), h: (\d+), pad: (\d+)', src).groups())
    a = cv2.imread(os.path.join(ROOT, f'assets/cats/ginger/{n}.png'), cv2.IMREAD_UNCHANGED)[:, f * w:(f + 1) * w, 3]
    ys = np.nonzero(a > 128)[0]
    strip = (ys.max() - ys.min()) / (h - 2 * pad)
    t = cv2.imread(os.path.join(ROOT, f'assets/cats/ginger/rig_{name}.png'), cv2.IMREAD_UNCHANGED)[..., 3]
    ys = np.nonzero(t > 128)[0]
    mine = (ys.max() - ys.min()) / (rig['h'] - 2 * rig['pad'])
    return round(float(strip / mine), 4)


def main():
    out = {}
    for name, cfg in RIGS.items():
        rig, dbg = build(name, cfg)
        rig['fit'] = fit(name, rig)
        out[name] = rig
        print(name, 'verts', len(rig['pos']) // 2, 'tris', len(rig['tri']) // 3, 'eyes', len(rig['eyes']))
        np.savez_compressed(f'/tmp/rig_{name}.npz', P=dbg[0], tri=dbg[1], lab=dbg[2])
    with open(OUT, 'w') as f:
        f.write('/* Generated by scripts/build_rigs.py. Do not edit by hand. */\n')
        f.write('import type { RigData } from \'./rig\';\n')
        names = list(out)
        f.write(f"export type RigName = {' | '.join(repr(n) for n in names)};\n")
        f.write('export const RIGS: Record<RigName, RigData> = ' + json.dumps(out, separators=(',', ':')) + ';\n')
        for var, suf in (('RIG_SRC', ''), ('RIG_LID', '_lid')):
            typ = 'number' if not suf else 'number | null'
            f.write(f'export const {var}: Record<string, Record<RigName, {typ}>> = {{\n')
            for coat in COATS:
                ent = [f"{n}: require('../../assets/cats/{coat}/rig_{n}{suf}.png')" if (not suf or out[n]['eyes']) else f'{n}: null' for n in names]
                f.write(f'  {coat}: {{ ' + ', '.join(ent) + ' },\n')
            f.write('};\n')


if __name__ == '__main__':
    main()
