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
        A = cv2.GaussianBlur(A, (3, 3), 0)
        A = np.clip((A.astype(np.float32) - 128) * 1.6 + 128, 0, 255).astype(np.uint8)
        cv2.imwrite(os.path.join(UP, os.path.basename(f)), np.dstack([big, A]))
        print(os.path.basename(f), end=' ', flush=True)
    print()


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else None)
