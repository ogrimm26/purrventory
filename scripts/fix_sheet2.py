#!/usr/bin/env python3
"""Repair the second ChatGPT sheets and add them to the sprite set.

Reads art/cut2/<sheet>/NN.png (scripts/cut_sheet2.py) and writes, at the main sheet's scale,
art/cut/NNN.png + art/up/NNN.png (indices from 100) and their entries in art/cut/pos.json,
so scripts/build_cats.py builds them like every other frame. Also writes art/cut2/fixed.png,
a before/after sheet of every repair.

Repairs (found by zooming each frame):
  turn 00, 01, 08  3/4 view looking right with whiskers only past the far cheek → near-side whiskers added
  turn 02          front view had whiskers on one cheek only → mirrored onto the other
  turn 08, nap 07  floating "twitch" marks → removed (the app animates the ear instead)
  jump 02          eye drawn a stronger yellow than the rest, and whiskers on the back of the head → eye recoloured, whiskers removed
  nap 04-07        nose and whiskers missing in the curled frames → drawn, as on the frames that have them
Flower outlines firmed up in the main sheet's darkest ginger (see flower_outline).
Irises recoloured from peach to the main sheet's pale yellow (see iris_yellow).
Every sheet is scaled so its sitting cat is as tall as the main sheet's; the sheets match each other by the flower.
"""
import json
import os

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C2, CUT, UP = (os.path.join(ROOT, p) for p in ('art/cut2', 'art/cut', 'art/up'))
K, UPPAD = 3, 18
# The new sheets draw the flower bigger relative to the cat, so they are matched on the sitting cat's height
# (main sheet: the idle cat as it shows, ~105 px, ears to paws; turn sheet frame 0: 199 px) and the sheets to each other by the flower.
MAIN_FLOWER = 45.3 * 105 / 199  # = the flower width a new-sheet cat has once scaled to the main cat's height
FLOWER = dict(turn=45.3, nap=49.5, jump=46.0)  # the same on each new sheet (front-facing / curled frames)
FIRST = dict(turn=100, nap=120, jump=140)


def load(sheet, i):
    return cv2.imread(os.path.join(C2, sheet, f'{i:02d}.png'), cv2.IMREAD_UNCHANGED)


def hsv(a):
    return cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2HSV).astype(int)


def grey(a):
    """Whisker strokes: thin grey lines, kept only as pieces long enough to be strokes (no stray specks)."""
    h = hsv(a)
    g = ((a[..., 3] > 40) & (h[..., 1] < 75) & (h[..., 2] > 70) & (h[..., 2] < 222)).astype(np.uint8)
    k, lab, st, _ = cv2.connectedComponentsWithStats(g, connectivity=8)
    keep = [j for j in range(1, k) if st[j, 4] >= 12 and max(st[j, 2], st[j, 3]) >= 10]
    return np.isin(lab, keep)


def eyes_x(a):
    """x of the dark pupils (large dark blobs in the upper half)."""
    h = hsv(a)
    dark = ((a[..., 3] > 200) & (h[..., 2] < 70)).astype(np.uint8)
    dark[a.shape[0] // 2 + 20:] = 0
    k, _, st, cen = cv2.connectedComponentsWithStats(dark)
    xs = [cen[j][0] for j in range(1, k) if st[j, 4] > 60]
    return xs


def interior(a, wh):
    """Whisker pixels lying over the fur (inside the silhouette), as opposed to over the background."""
    body = ((a[..., 3] > 128) & ~wh).astype(np.uint8)
    closed = cv2.morphologyEx(body, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    ff = closed.copy()
    m = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, m, (0, 0), 2)
    filled = (ff != 2)
    return wh & filled


def erase(a, wh):
    """Remove whisker pixels: over fur → paint the fur back (inpaint), over background → transparent."""
    a = a.copy()
    wh = cv2.dilate(wh.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    wh &= a[..., 3] > 0
    inn = interior(a, wh)
    out = wh & ~inn
    a[..., 3][out] = 0
    if inn.any():
        a[..., :3] = cv2.inpaint(a[..., :3], inn.astype(np.uint8) * 255, 4, cv2.INPAINT_TELEA)
    return a


def patch(a, wh):
    """The whisker strokes as a small RGBA image (colour + their own alpha), with their bounding box."""
    ys, xs = np.nonzero(wh)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    p = a[y0:y1, x0:x1].copy()
    m = wh[y0:y1, x0:x1]
    # whisker alpha: how much darker than white (they are thin grey lines on the drawing's white)
    v = hsv(a)[y0:y1, x0:x1, 2]
    p[..., 3] = np.where(m, np.clip((255 - v) * 2.4, 0, 255), 0).astype(np.uint8)
    p[..., :3] = np.where(m[..., None], p[..., :3], 0)
    return p, (x0, y0)


def paste(a, p, x, y):
    """Composite p over a at (x, y), growing a's canvas if needed. Returns new a and the shift applied."""
    H, W = a.shape[:2]
    h, w = p.shape[:2]
    L, T = max(0, -x), max(0, -y)
    R, B = max(0, x + w - W), max(0, y + h - H)
    if L or T or R or B:
        a = cv2.copyMakeBorder(a, T, B, L, R, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
        x, y = x + L, y + T
    dst = a[y:y + h, x:x + w].astype(np.float32)
    src = p.astype(np.float32)
    sa, da = src[..., 3:4] / 255, dst[..., 3:4] / 255
    oa = sa + da * (1 - sa)
    rgb = (src[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-3)
    a[y:y + h, x:x + w] = np.dstack([rgb, oa * 255]).astype(np.uint8)
    return a, (L, T)


def right_edge(a, y, x_from=None):
    """Right edge of the face on row y: walking right from x_from (the near eye) to the first clear pixel,
    so the tail or a paw further right on the same row is not mistaken for the cheek."""
    if x_from is None:
        ex = eyes_x(a)
        x_from = int(max(ex)) if ex else a.shape[1] // 2
    best = 0
    for yy in range(max(0, y - 2), min(a.shape[0], y + 3)):
        x = int(x_from)
        while x < a.shape[1] - 1 and a[yy, x, 3] > 100:
            x += 1
        best = max(best, x - 1)
    return best


def add_near_whiskers(a):
    """3/4 view looking right: whiskers were drawn only past the far (left) cheek. Keep those (in a 3/4 view the
    far whiskers do show past the cheek) and add the near ones, mirrored, from the cheek beside the muzzle."""
    ex = eyes_x(a)
    wh = grey(a)
    wh[:, int(min(ex)) - 12:] = False
    wh[int(a.shape[0] * 0.6):] = False
    p, (x0, y0) = patch(a, wh)
    p = p[:, ::-1]
    ys = np.nonzero(p[..., 3].max(axis=1) > 60)[0]
    ymid = y0 + int(ys.mean())
    edge = right_edge(a, ymid)
    a, _ = paste(a, p, edge - 5, y0 + 4)
    return a


def mirror_whiskers(a):
    """Front view: copy the left cheek's whiskers onto the right cheek, mirrored about the face centre."""
    ex = eyes_x(a)
    cx = float(np.mean(ex))
    wh = grey(a)
    wh[:, int(min(ex)) - 12:] = False
    wh[int(a.shape[0] * 0.6):] = False
    p, (x0, y0) = patch(a, wh)
    w = p.shape[1]
    nx = int(round(2 * cx - (x0 + w)))
    a, _ = paste(a, p[:, ::-1], nx, y0)
    return a


def drop_marks(a):
    """Remove pieces not connected to the cat (twitch marks, sparkles)."""
    m = (a[..., 3] > 30).astype(np.uint8)
    k, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    big = 1 + int(np.argmax(st[1:, 4]))
    a = a.copy()
    a[..., 3][(lab != big) & (lab > 0)] = 0
    return a


def fix_eye(a):
    """Jump 02: the near eye is yellow; the others are the pale peach of every other frame."""
    h = hsv(a)
    ex = eyes_x(a)
    y = (a[..., 3] > 100) & (h[..., 0] >= 21) & (h[..., 0] <= 36) & (h[..., 1] > 100)
    xs = np.arange(a.shape[1])[None, :]
    y &= np.abs(xs - max(ex)) < 30
    h2 = h.copy()
    h2[..., 0][y] = 19
    h2[..., 1][y] = np.clip(h[..., 1][y] * 135 / 230, 90, 140)
    h2[..., 2][y] = np.maximum(h[..., 2][y], 250)
    rgb = cv2.cvtColor(h2.astype(np.uint8), cv2.COLOR_HSV2BGR)
    a = a.copy()
    a[..., :3][y] = rgb[y]
    return a


def line_marks(a):
    """Thin non-fur strokes and dots: whiskers (grey to brownish) and the black nose dot."""
    h = hsv(a)
    return (a[..., 3] > 30) & ((h[..., 1] < 150) | (h[..., 2] < 110)) & ~((h[..., 1] < 45) & (h[..., 2] > 225))


def remove_back_whiskers(a):
    """Jump 02 has a second muzzle (whiskers and a nose dot) on the back of its head: remove it. The strokes lie
    on the background behind the head; the dot sits on the head's outline and is painted over with it."""
    ex = eyes_x(a)
    h = hsv(a)
    g = grey(a)
    g[:, int(max(ex)) - 45:] = False
    g[int(a.shape[0] * 0.55):] = False
    ys, xs = np.nonzero(g)
    y0, y1, x0, x1 = ys.min() - 4, ys.max() + 5, xs.min() - 3, xs.max() + 10
    box = np.zeros(g.shape, bool)
    box[y0:y1, x0:x1] = True
    strokes = box & (a[..., 3] > 20) & (h[..., 1] < 110) & (h[..., 2] > 80)
    dot = box & (a[..., 3] > 20) & (h[..., 2] < 70)
    # the dot sits on the head's outline: paint it with that outline's colour, keeping the silhouette whole
    ink = (a[..., 3] > 200) & (h[..., 0] >= 3) & (h[..., 0] <= 20) & (h[..., 1] > 180) & (h[..., 2] < 215) & ~dot
    near = cv2.dilate(dot.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
    a = a.copy()
    if (ink & near).any():
        a[..., :3][cv2.dilate(dot.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = np.median(a[ink & near][:, :3], axis=0)
    return erase(a, strokes)


def closed_eye_y(a):
    """Row of the nearer (right-hand) closed eye: the right-most dark stroke in the upper part of the face."""
    h = hsv(a)
    dark = ((a[..., 3] > 200) & (h[..., 2] < 90)).astype(np.uint8)
    k, lab, st, cen = cv2.connectedComponentsWithStats(dark)
    c = [j for j in range(1, k) if st[j, 4] > 25 and st[j, 2] > 2 * st[j, 3]]
    j = max(c, key=lambda j: cen[j][0])
    return int(cen[j][1]), int(st[j, 0] + st[j, 2])


def add_whiskers(a):
    """Curled frames drawn without a nose and whiskers: draw them as the sheet does on the frames that have
    them (a dark nose dot on the face's edge, level with the near closed eye, and three thin brownish-grey
    whiskers fanning out), anti-aliased at 4x and laid over the drawing."""
    ey, ex = closed_eye_y(a)
    edge = right_edge(a, ey, ex)
    S = 4
    pad = 24  # room on the right only: growing the canvas left or up would move the frame on its sheet
    H, W = a.shape[:2]
    layer = np.zeros((H * S, (W + pad) * S, 4), np.uint8)
    nx, ny = edge - 1, ey + 1
    for d0, d1, ln in ((-1.5, -6.5, 15), (0.5, 0.5, 16), (2.5, 7.5, 14)):
        p0 = (int((nx - 2) * S), int((ny + d0) * S))
        p1 = (int((nx + ln) * S), int((ny + d1) * S))
        cv2.line(layer, p0, p1, (142, 158, 185, 235), int(1.3 * S), cv2.LINE_AA)
    cv2.circle(layer, (int(nx * S), int(ny * S)), int(2.3 * S), (30, 26, 42, 255), -1, cv2.LINE_AA)
    small = cv2.resize(layer, (W + pad, H), interpolation=cv2.INTER_AREA)
    out, _ = paste(a, small, 0, 0)
    xs = np.nonzero(out[..., 3].max(axis=0) > 0)[0]
    out = out[:, :max(W, xs.max() + 4)]  # trim the unused room
    return out


def iris_yellow(a):
    """The new sheets colour the eye around the pupil a pale peach, the main sheet a pale yellow. Use the main
    sheet's: it matches the idle cat the turn starts from, and the coat recolouring keeps pale yellow irises
    (peach would be taken for fur and painted over, leaving black eyes on a black cat)."""
    h = hsv(a)
    op = a[..., 3] > 150
    pupil = (op & (h[..., 2] < 80)).astype(np.uint8)
    k, lab, st, _ = cv2.connectedComponentsWithStats(pupil)
    pup = np.isin(lab, [j for j in range(1, k) if st[j, 4] > 40 and st[j, 3] > 8])
    pale = (op & (h[..., 0] >= 12) & (h[..., 0] <= 36) & (h[..., 1] >= 28) & (h[..., 1] <= 200)
            & (h[..., 2] >= 225)).astype(np.uint8)
    near = cv2.dilate(pup.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    n, lab = cv2.connectedComponents(pale, connectivity=8)
    iris = np.zeros(pale.shape, bool)
    for j in range(1, n):
        reg = lab == j
        if (reg & near).any() and reg.sum() < 1500:
            iris |= reg
    if not iris.any():
        return a
    # soft rim: widen into the anti-aliased band between iris and fur/pupil, blending by how pale it is
    h2 = h.copy()
    h2[..., 0][iris] = 22
    h2[..., 1][iris] = 147
    h2[..., 2][iris] = 254
    rgb = cv2.cvtColor(h2.astype(np.uint8), cv2.COLOR_HSV2BGR)
    a = a.copy()
    a[..., :3][iris] = rgb[iris]
    return a


def flower_outline(a):
    """Give the flower a firm outline in the main sheet's darkest ginger. The new sheets outline it in a light
    orange that the coat recolouring takes for fur: on a white or cream coat the petals then melt into the head."""
    h = hsv(a)
    white = ((a[..., 3] > 200) & (h[..., 1] < 45) & (h[..., 2] > 225)).astype(np.uint8)
    white[int(a.shape[0] * 0.6):] = 0
    k, lab, st, _ = cv2.connectedComponentsWithStats(white)
    if k < 2:
        return a
    fl = (lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
    fl = cv2.morphologyEx(fl, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    ring = (cv2.dilate(fl, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0) & ~(fl > 0)
    ring &= (a[..., 3] > 60) & (h[..., 0] >= 3) & (h[..., 0] <= 24) & (h[..., 1] > 90)
    ink = np.array([22, 100, 241], np.float32)  # #f16416, BGR
    a = a.copy()
    lab_ = cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2Lab)[..., 0].astype(np.float32)
    ink_L = 140.0
    t = np.clip((lab_ - ink_L) / 60, 0, 1)[..., None]  # only lighten-to-ink: already dark pixels stay
    mix = a[..., :3].astype(np.float32) * (1 - t) + ink * t
    a[..., :3][ring] = mix[ring].astype(np.uint8)
    return a


def fixes():
    out = {}
    T = {i: load('turn', i) for i in range(15)}
    T[0], T[1] = add_near_whiskers(T[0]), add_near_whiskers(T[1])
    T[2] = mirror_whiskers(T[2])
    T[3], T[4] = add_near_whiskers(T[3]), add_near_whiskers(T[4])  # 3/4 left: the far cheek's whiskers, as in 0 and 1
    T[8] = add_near_whiskers(drop_marks(T[8]))
    order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 10, 11, 12, 13]  # the sit-up row's crouch was cut last
    out['turn'] = [flower_outline(iris_yellow(T[i])) for i in order]
    N = {i: load('nap', i) for i in range(12)}
    N[7] = drop_marks(N[7])
    for i in (4, 5, 6, 7):
        N[i] = add_whiskers(N[i])
    out['nap'] = [flower_outline(iris_yellow(N[i])) for i in range(12)]
    J = {i: load('jump', i) for i in range(8)}
    J[2] = remove_back_whiskers(fix_eye(J[2]))
    out['jump'] = [flower_outline(iris_yellow(J[i])) for i in range(8)]
    return out, order


def place(sheet, frames, order):
    pos = json.load(open(os.path.join(C2, sheet, 'pos.json')))
    s = MAIN_FLOWER / FLOWER[sheet]
    allpos = json.load(open(os.path.join(CUT, 'pos.json')))
    for k, a in enumerate(frames):
        src = order[k] if sheet == 'turn' else k
        x, y, w, h = pos[str(src)]
        idx = FIRST[sheet] + k
        # up: at 3x the main sheet's scale, with its margin; colour bled into the clear area first
        f = K * s
        pm = a.astype(np.float32)
        pm[..., :3] *= pm[..., 3:4] / 255
        upm = cv2.resize(pm, None, fx=f, fy=f, interpolation=cv2.INTER_AREA if f < 1 else cv2.INTER_CUBIC)
        al = np.clip(upm[..., 3:4], 1e-3, 255)
        up = np.dstack([np.clip(upm[..., :3] * 255 / al, 0, 255), np.clip(upm[..., 3], 0, 255)]).astype(np.uint8)
        up = cv2.copyMakeBorder(up, UPPAD, UPPAD, UPPAD, UPPAD, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
        cv2.imwrite(os.path.join(UP, f'{idx}.png'), up)
        cut = cv2.resize(pm, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        al = np.clip(cut[..., 3:4], 1e-3, 255)
        cut = np.dstack([np.clip(cut[..., :3] * 255 / al, 0, 255), np.clip(cut[..., 3], 0, 255)]).astype(np.uint8)
        cv2.imwrite(os.path.join(CUT, f'{idx}.png'), cut)
        allpos[str(idx)] = [round(x * s), round(y * s)]
    json.dump(allpos, open(os.path.join(CUT, 'pos.json'), 'w'))


def before_after(sheet, i_before, after):
    b = load(sheet, i_before)
    tiles = []
    for a in (b, after):
        h, w = a.shape[:2]
        bg = np.full((h, w, 3), (205, 220, 230), np.float32)
        al = a[..., 3:4] / 255
        tiles.append(cv2.resize((a[..., :3] * al + bg * (1 - al)).astype(np.uint8), None, fx=1.6, fy=1.6))
    H = max(t.shape[0] for t in tiles)
    tiles = [cv2.copyMakeBorder(t, 0, H - t.shape[0], 4, 4, cv2.BORDER_CONSTANT, value=(255, 255, 255)) for t in tiles]
    return np.hstack(tiles)


if __name__ == '__main__':
    out, order = fixes()
    for sheet in ('turn', 'nap', 'jump'):
        place(sheet, out[sheet], order)
    rows = [before_after('turn', 0, out['turn'][0]), before_after('turn', 1, out['turn'][1]),
            before_after('turn', 2, out['turn'][2]), before_after('turn', 8, out['turn'][8]),
            before_after('nap', 5, out['nap'][5]), before_after('nap', 7, out['nap'][7]),
            before_after('jump', 2, out['jump'][2])]
    W = max(r.shape[1] for r in rows)
    rows = [cv2.copyMakeBorder(r, 6, 6, 0, W - r.shape[1], cv2.BORDER_CONSTANT, value=(255, 255, 255)) for r in rows]
    cv2.imwrite(os.path.join(C2, 'fixed.png'), np.vstack(rows))
    print('ok')
