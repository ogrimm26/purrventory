#!/usr/bin/env python3
"""Upscale the cut cat sprites 3x (art/cut/NN.png → art/up/NN.png).

The sheet draws each cat about 100 px tall, which is soft on a phone screen. EDSR (a super-resolution
network, run through OpenCV's dnn_superres) keeps the flat-colour edges crisp. Its weights are not in the
repo: pass the path to EDSR_x3.pb (github.com/Saafke/EDSR_Tensorflow, models/EDSR_x3.pb). Without it the
script falls back to Lanczos. The results are committed, so the build does not need either.

Colour and alpha are upscaled separately: colour is first extended into the transparent area (so edges
pick up no dark or white fringe), alpha is upscaled smoothly and then firmed up again.
"""
import glob
import os
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CUT, UP = os.path.join(ROOT, 'art/cut'), os.path.join(ROOT, 'art/up')
K = 3
UPPAD = 18  # art/up keeps a margin of 6 sheet pixels (18 here) around each cut sprite (from_sheet)


def smooth_alpha(A):
    """Smooth the upscaled edge before firming it, so curves stay round instead of stepping."""
    A = cv2.GaussianBlur(A.astype(np.float32), (0, 0), 1.3)
    A = 255 / (1 + np.exp(-(A - 128) / 22))
    return np.clip(A, 0, 255).astype(np.uint8)


def realpha():
    """Recompute only the alpha of art/up from art/cut (no super-resolution needed)."""
    for f in sorted(glob.glob(os.path.join(CUT, '[0-9][0-9].png'))):
        a = cv2.imread(f, cv2.IMREAD_UNCHANGED)[..., 3]
        up = cv2.imread(os.path.join(UP, os.path.basename(f)), cv2.IMREAD_UNCHANGED)
        pad = 6
        A = cv2.copyMakeBorder(a, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
        A = cv2.resize(A, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)[pad * K:-pad * K, pad * K:-pad * K]
        up[..., 3] = smooth_alpha(A)
        cv2.imwrite(os.path.join(UP, os.path.basename(f)), up)


def from_sheet(model):
    """Best edges: super-resolve each sprite's area of the original sheet (cat on its white background), then
    take alpha from the contrast with the background at 3x, so silhouettes are as smooth as the drawing's
    own anti-aliasing. The cut sprite (art/cut) decides what belongs to this cat (neighbours, dropped marks
    and the restored petals), and its smoothed alpha fills white areas the contrast can't see."""
    import json
    sheet = cv2.imread(os.path.join(ROOT, 'art/source/cats-sheet.png'))
    pos = json.load(open(os.path.join(CUT, 'pos.json')))
    sr = cv2.dnn_superres.DnnSuperResImpl_create()
    sr.readModel(model)
    sr.setModel('edsr', K)
    bg = np.array([254, 254, 254], np.float32)
    pad = 6
    for f in sorted(glob.glob(os.path.join(CUT, '[0-9][0-9].png'))):
        i = int(os.path.basename(f)[:2])
        cut = cv2.imread(f, cv2.IMREAD_UNCHANGED)
        x, y = pos[str(i)]
        h, w = cut.shape[:2]
        H0, W0 = sheet.shape[:2]
        x0, y0, x1, y1 = x - pad, y - pad, x + w + pad, y + h + pad
        crop = np.full((h + 2 * pad, w + 2 * pad, 3), 254, np.uint8)
        sx0, sy0, sx1, sy1 = max(0, x0), max(0, y0), min(W0, x1), min(H0, y1)
        crop[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = sheet[sy0:sy1, sx0:sx1]
        # neighbours' pixels outside this cat's (dilated) mask become background before upscaling
        a1 = cv2.copyMakeBorder(cut[..., 3], pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
        own = cv2.dilate((a1 > 10).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        crop[~own] = 254
        big = sr.upsample(crop).astype(np.float32)
        A1 = cv2.resize(a1, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
        own3 = cv2.resize(own.astype(np.uint8), None, fx=K, fy=K, interpolation=cv2.INTER_NEAREST) > 0
        d = np.abs(big - bg).sum(2)
        ca = np.clip((d - 8) / 100, 0, 1)
        core = cv2.erode((A1 > 200).astype(np.uint8), np.ones((7, 7), np.uint8)).astype(np.float32)
        core = cv2.GaussianBlur(core, (0, 0), 1.0)
        alpha = np.maximum(ca * own3, core)
        alpha = cv2.GaussianBlur(alpha, (0, 0), 0.6)
        al = np.clip(alpha, 1e-3, 1)[..., None]
        col = (big - bg * (1 - al)) / al
        col = np.where(alpha[..., None] > 0.02, col, big)
        out = np.dstack([np.clip(col, 0, 255), np.clip(alpha * 255, 0, 255)]).astype(np.uint8)
        # keep the margin: soft edges, whisker and tail tips reach past the cut sprite's box
        cv2.imwrite(os.path.join(UP, os.path.basename(f)), out)
        print(i, end=' ', flush=True)
    print()


def main(model=None):
    sr = None
    if model and os.path.exists(model):
        sr = cv2.dnn_superres.DnnSuperResImpl_create()
        sr.readModel(model)
        sr.setModel('edsr', K)
    else:
        print('EDSR weights not given: using Lanczos', file=sys.stderr)
    os.makedirs(UP, exist_ok=True)
    for f in sorted(glob.glob(os.path.join(CUT, '[0-9][0-9].png'))):
        rgba = cv2.imread(f, cv2.IMREAD_UNCHANGED)
        a = rgba[..., 3]
        m = (a > 8).astype(np.uint8)
        bgr = cv2.inpaint(rgba[..., :3], (1 - m) * 255, 3, cv2.INPAINT_TELEA) if (m == 0).any() else rgba[..., :3]
        pad = 6
        inp = cv2.copyMakeBorder(bgr, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
        big = sr.upsample(inp) if sr else cv2.resize(inp, None, fx=K, fy=K, interpolation=cv2.INTER_LANCZOS4)
        big = big[pad * K:-pad * K, pad * K:-pad * K]
        A = cv2.copyMakeBorder(a, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
        A = cv2.resize(A, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)[pad * K:-pad * K, pad * K:-pad * K]
        A = smooth_alpha(A)
        cv2.imwrite(os.path.join(UP, os.path.basename(f)), np.dstack([big, A]))
        print(os.path.basename(f), end=' ', flush=True)
    print()


if __name__ == '__main__':
    if sys.argv[1:] == ['--alpha-only']:
        realpha()
    elif len(sys.argv) > 2 and sys.argv[1] == '--from-sheet':
        from_sheet(sys.argv[2])
    else:
        main(sys.argv[1] if len(sys.argv) > 1 else None)
