#!/usr/bin/env python3
"""Draw the ball of yarn, flat like the second sheets' cat (art/cut/150.png, art/up/150.png and pos.json).

The first sheet's swat drawing has a ball, but painted: soft shading and hairline strands that turn to grey mush
beside the flat cat. This one is its size and colour (the scarf's purple, so every coat's ball matches its scarf),
in three flat tones, with a few round-ended strands as wide as the cat's own leg lines. No loose end: it rolls.
Run once; build_cats.py then builds the `yarn` strip from it, with the same ink line and rim as every cat.
"""
import json
import os

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
I, R, PAD, S = 150, 43.0, 18, 8  # sprite index, radius and margin (art/up px), supersampling
BASE, DARK, LIGHT = (150, 88, 172), (104, 52, 128), (184, 130, 204)  # BGR: a lighter scarf purple, its shade, its light

n = int(2 * R + 2) + 2 * PAD
c = n * S / 2
Y, X = np.mgrid[:n * S, :n * S].astype(np.float32)
x, y = (X + .5 - c) / (R * S), (Y + .5 - c) / (R * S)  # unit ball
img = np.zeros((n * S, n * S, 3), np.float32)
img[:] = BASE


def strand(cx, cy, r, a0, a1, colour, w=4.6):
    """An arc of a circle (unit-ball units, degrees), round-ended, w px wide."""
    cv2.ellipse(img, (int(c + cx * R * S), int(c + cy * R * S)), (int(r * R * S),) * 2, 0, a0, a1, colour, int(w * S), cv2.LINE_AA)
    for a in (a0, a1):
        p = np.deg2rad(a)
        cv2.circle(img, (int(c + (cx + r * np.cos(p)) * R * S), int(c + (cy + r * np.sin(p)) * R * S)), int(w * S / 2), colour, -1, cv2.LINE_AA)


def bundle(cx, cy, r0, r1, lines):
    """A band of yarn wrapped over what is already there: base colour between two radii, dark lines along it."""
    d = np.hypot(x - cx, y - cy)
    img[(d > r0) & (d < r1)] = BASE
    for k in range(lines):
        strand(cx, cy, r0 + (r1 - r0) * k / (lines - 1), 0, 360, DARK, 3.6)


# three wound bands crossing each other, one light strand on the top one
bundle(1.25, -0.75, 0.75, 1.75, 5)
bundle(-0.55, 1.45, 0.55, 1.35, 4)
bundle(-1.35, -0.75, 0.62, 1.62, 5)
strand(-1.35, -0.75, 1.245, 14, 40, LIGHT, 4.4)
alpha = (x * x + y * y <= 1).astype(np.float32) * 255
up = cv2.resize(np.dstack([img, alpha]), (n, n), interpolation=cv2.INTER_AREA)
up = np.clip(up + .5, 0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(ROOT, f'art/up/{I}.png'), up)
cut = up[PAD:-PAD, PAD:-PAD]
cv2.imwrite(os.path.join(ROOT, f'art/cut/{I}.png'), cv2.resize(cut, (cut.shape[1] // 3,) * 2, interpolation=cv2.INTER_AREA))
p = os.path.join(ROOT, 'art/cut/pos.json')
pos = json.load(open(p))
pos[str(I)] = [0, 0]
json.dump(pos, open(p, 'w'))
