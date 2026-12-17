#!/usr/bin/env python3
"""Cut the second ChatGPT sheets (art/source/sheet2-*.png) into RGBA sprites in art/cut2/<sheet>/NN.png.

Background = near-white pixels reachable from the border (the cats' closed outlines keep the white flower and
eye highlights inside). Pieces are grouped into cats by proximity; label pills (purple, wide, flat) are dropped.
Writes pos.json with each sprite's top-left on its sheet so jump arcs keep their drawn heights.
"""
import json, os, sys
import cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def cut(name):
    im = cv2.imread(os.path.join(ROOT, f'art/source/sheet2-{name}.png'))
    H, W = im.shape[:2]
    d = np.abs(im.astype(int) - 255).max(axis=2)
    ink = (d > 18).astype(np.uint8)
    # flood the white from the border
    bg = np.zeros((H + 2, W + 2), np.uint8)
    fill = (1 - ink).copy()
    n, lab = cv2.connectedComponents(fill, connectivity=4)
    border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    back = np.isin(lab, list(border)) & (fill > 0)
    fg = (~back).astype(np.uint8)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    n, lab, st, cen = cv2.connectedComponentsWithStats(fg, connectivity=8)
    parts = []
    for j in range(1, n):
        x, y, w, h, a = st[j]
        if a < 25:
            continue
        reg = lab == j
        purple = ((hsv[..., 0] > 135) & (hsv[..., 0] < 170) & (hsv[..., 1] > 60))[reg].mean()
        orange = ((hsv[..., 0] >= 5) & (hsv[..., 0] <= 25) & (hsv[..., 1] > 120))[reg].mean()
        if purple > 0.5 and w > 2.2 * h:  # a label pill
            continue
        parts.append(dict(j=j, box=(x, y, w, h), a=a, orange=orange))
    cats = [p for p in parts if p['a'] > 3000]
    small = [p for p in parts if p['a'] <= 3000]
    groups = [[c] for c in cats]
    for s in small:  # attach a small piece to a cat whose box (grown a little) contains it, else drop it
        x, y, w, h = s['box']; cx, cy = x + w / 2, y + h / 2
        best = None
        for g in groups:
            X, Y, Wd, Hd = g[0]['box']
            if X - 6 <= cx <= X + Wd + 6 and Y - 6 <= cy <= Y + Hd + 6:
                best = g
        if best is not None:
            best.append(s)
    groups.sort(key=lambda g: (round(g[0]['box'][1] / 150), g[0]['box'][0]))
    out = os.path.join(ROOT, 'art/cut2', name); os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        os.remove(os.path.join(out, f))
    pos = {}
    for i, g in enumerate(groups):
        m = np.isin(lab, [p['j'] for p in g])
        ys, xs = np.nonzero(m)
        y0, y1, x0, x1 = ys.min() - 6, ys.max() + 7, xs.min() - 6, xs.max() + 7
        y0, x0 = max(0, y0), max(0, x0)
        crop = im[y0:y1, x0:x1]
        mm = m[y0:y1, x0:x1].astype(np.float32)
        # soft edge: alpha from distance to white at the rim
        dist = d[y0:y1, x0:x1].astype(np.float32)
        rim = (cv2.dilate(mm, np.ones((3, 3))) > 0) & (cv2.erode(mm, np.ones((3, 3))) == 0)
        alpha = mm.copy()
        alpha[rim] = np.clip(dist[rim] / 90, 0, 1)
        rgba = np.dstack([crop, (alpha * 255).astype(np.uint8)])
        cv2.imwrite(os.path.join(out, f'{i:02d}.png'), rgba)
        pos[i] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]
    json.dump(pos, open(os.path.join(out, 'pos.json'), 'w'))
    print(name, len(groups), [pos[k][2:] for k in pos])

for n in sys.argv[1:] or ['turn', 'nap', 'jump']:
    cut(n)
