#!/usr/bin/env python3
"""Build the cat sprite strips for every coat: art/up/NN.png → assets/cats/<coat>/<name>.png + src/cats/sprites.ts.

Sprites come from art/cut (cut_sheet.py), upscaled 3x in art/up (upscale_cats.py). For each animation the frames
are placed on one shared canvas: horizontally by the scarf (the neck stays put while legs, tail and head move),
or by the body's centre when the scarf is hidden; vertically exactly as drawn on the sheet, so a run bounces and
a jump rises and falls over its ground line. Frames sit side by side in one strip per animation.

Frame order: the sheet's walk has 9 frames drawn (labelled 8); frame 8 is out of step with the rest, so the walk
uses 8 frames, ordered to keep each step's change smallest. The run is reordered the same way. The jump runs
crouch → rise → stretch → squash → recover → sit (the two Land frames go between). Sleep plays back and forth.
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cat_coats import COATS, PALE_BELOW, WINDOWS, define, drop_shadow, over, recolour, whisker_mask  # noqa: E402

try:
    import imagequant
    from PIL import Image
except ImportError:  # pragma: no cover
    imagequant = None
    from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CUT, UP = os.path.join(ROOT, 'art/cut'), os.path.join(ROOT, 'art/up')
OUT, INDEX = os.path.join(ROOT, 'assets/cats'), os.path.join(ROOT, 'src/cats/sprites.ts')
K = 3  # art/up is 3x art/cut
UPPAD = 18  # art/up's margin around each cut sprite (upscale_cats.py)
SCALE = 0.8  # final size, relative to art/up: a sitting cat ends up about 250 px tall

# name: frames (sheet sprite indices), per-frame milliseconds, loop?, anchor
A = {}
def anim(name, frames, ms, loop=False, anchor='scarf', ground=None):
    """`ground`: index of the frame whose lowest point is the floor; every frame is moved up or down onto it
    (for poses that stay on the floor: the paws or the body never bob or float between drawings)."""
    ms = ms if isinstance(ms, list) else [ms] * len(frames)
    A[name] = dict(frames=frames, ms=ms, loop=loop, anchor=anchor, ground=ground)

anim('idle', [0, 1, 0, 2, 0, 3], [1600, 900, 1200, 140, 1400, 1100], loop=True)  # look, glance, blink, look aside
anim('walk', [4, 5, 12, 6, 7, 10, 11, 9], 95, loop=True)
anim('run', [13, 14, 15, 17, 18, 16], 75, loop=True)
anim('jump', [19, 20, 21, 23, 24, 22], [200, 120, 220, 130, 170, 500])
anim('sit_up', [25, 26, 27, 28, 29], [260, 120, 120, 120, 400])  # settles, then sits tall
anim('lie_down', [30, 31, 32, 33, 34], [220, 160, 160, 260, 500])
anim('sleep', [35, 36, 37, 38, 39, 38, 37, 36], 420, loop=True, anchor='body')
FACES = ['neutral', 'happy', 'excited', 'surprised', 'curious', 'thinking', 'confused', 'determined',
         'annoyed', 'angry', 'sad', 'teary', 'blush', 'love', 'wink']
for k, n in enumerate(FACES):
    anim('face_' + n, [40 + k], 0)
ACTS = ['meow', 'stretch', 'yawn', 'groom', 'shake', 'pounce', 'swat', 'chase', 'catch', 'carry', 'drop', 'dig']
for k, n in enumerate(ACTS):
    anim(n, [55 + k], 0)
PROPS = ['sit_back', 'look_back', 'peek', 'hide_box', 'box_out', 'hat', 'hood', 'eat', 'drink', 'cushion', 'read', 'idea']
for k, n in enumerate(PROPS):
    anim(n, [67 + k], 0)

# Second sheets (art/source/sheet2-*.png, repaired by fix_sheet2.py; frames 100+)
anim('turn', [100, 101, 102, 103, 104, 105], [90, 70, 70, 70, 70, 120], ground=0)  # 3/4 right → front → left profile; paws stay planted
anim('sit_l', [106, 107, 106, 108, 106, 109], [1600, 140, 1300, 1100, 1200, 1200], loop=True)  # facing left: look, blink, glance back, tail
anim('sit_up_l', [110, 111, 112, 113, 114], [220, 120, 120, 120, 380], ground=4)  # facing left: crouch → sitting tall
anim('curl', [120, 121, 122, 123, 124, 125], [260, 200, 200, 220, 260, 400], ground=5)  # lying → curled asleep (the sleeping rig is the last frame)
anim('curl_sleep', [124, 125], [1600, 1600], loop=True, anchor='body')  # breathing
anim('wake', [126, 127, 128, 129, 130], [400, 260, 320, 260, 600], anchor='body', ground=0)
anim('box', [131], 0, anchor='body')  # the empty-state picture: asleep in a box
anim('leap', [140, 141, 142, 143, 144, 145, 146, 147], [200, 110, 70, 90, 90, 80, 150, 400])

# Not used by the app: left out of the build (the art stays in art/up). The preview host takes at most 512 files.
UNUSED = ['face_excited', 'face_confused', 'face_determined', 'face_annoyed', 'face_angry', 'face_teary',
          'pounce', 'sit_back', 'hood', 'sit_l', 'curl_sleep']
for n in UNUSED:
    del A[n]
# Single-frame faces share one image per coat (one file instead of nine); each keeps its own name.
FACE_GROUP = [n for n in A if n.startswith('face_')]
A['faces'] = dict(frames=[A[n]['frames'][0] for n in FACE_GROUP], ms=[0] * len(FACE_GROUP), loop=False, anchor='scarf')

# sheet frames with a grey ground shadow drawn under the paws (the jump's two landing frames)
SHADOWED = {23, 24}

# picture frames whose non-cat parts (the cardboard box) must keep their colours in every coat
KEEP_OUTSIDE_CAT = {131}


def cat_only(src):
    """Mask of the cat in a picture with other orange things (the box): its saturated fur, closed and filled."""
    hsv = cv2.cvtColor(src[..., :3], cv2.COLOR_BGR2HSV).astype(int)
    m = ((src[..., 3] > 200) & (hsv[..., 0] >= 5) & (hsv[..., 0] <= 21) & (hsv[..., 1] >= 170)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    k, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m = (lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
    # close only small gaps (stripes, eyes, scarf): a wide closing bridges onto the box's dark inside
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    k, lab, st, _ = cv2.connectedComponentsWithStats((m == 0).astype(np.uint8), connectivity=4)
    for j in range(1, k):  # holes inside the fur (eyes, scarf, stripes) but not the box around it
        x, y, w, h, area = st[j]
        if x > 0 and y > 0 and x + w < m.shape[1] and y + h < m.shape[0] and area < 0.08 * m.size:
            m[lab == j] = 1
    m |= ((hsv[..., 0] >= 135) & (hsv[..., 0] <= 175) & (hsv[..., 1] > 60) & (src[..., 3] > 100)).astype(np.uint8)  # the scarf
    return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0  # its outline


POS = json.load(open(os.path.join(CUT, 'pos.json')))


def info(i):
    a = cv2.imread(os.path.join(CUT, f'{i:02d}.png'), cv2.IMREAD_UNCHANGED)
    x, y = POS[str(i)]
    hsv = cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2HSV)
    al = a[..., 3] > 128
    sc = al & (hsv[..., 0] >= 150) & (hsv[..., 0] <= 172) & (hsv[..., 1] > 80)
    ys, xs = np.nonzero(al)
    sx = np.nonzero(sc)[1]
    return dict(x=x, y=y, w=a.shape[1], h=a.shape[0], bot=y + ys.max(), cx=x + xs.mean(), scx=(x + sx.mean()) if len(sx) > 30 else None)


def layout(frames, anchor, ground=None):
    """Each frame's offset on the shared canvas (sheet pixels) and the canvas size."""
    D = [info(i) for i in frames]
    ax = [d['scx'] if anchor == 'scarf' and d['scx'] is not None else d['cx'] for d in D]
    x0 = min(d['x'] - a for d, a in zip(D, ax)) - 1
    x1 = max(d['x'] + d['w'] - a for d, a in zip(D, ax)) + 1
    y0 = min(d['y'] for d in D) - 1
    y1 = max(d['y'] + d['h'] for d in D) + 1
    ys = [d['y'] for d in D]
    if ground is not None:  # onto one floor; the canvas keeps its size (other code sizes cats by it)
        ys = [d['y'] + D[ground]['bot'] - d['bot'] for d in D]
        y0, y1 = min(y0, min(ys) - 1), max(y1, max(y + d['h'] for y, d in zip(ys, D)) + 1)
    offs = [(d['x'] - a - x0, y - y0) for d, a, y in zip(D, ax, ys)]
    return offs, (x1 - x0), (y1 - y0)


def quantised_png(bgra, path):
    img = Image.fromarray(bgra[..., [2, 1, 0, 3]], 'RGBA')
    if imagequant:
        img = imagequant.quantize_pil_image(img, dithering_level=0.6, max_colors=128)
    else:  # without libimagequant: Pillow's own palette, so the files stay small
        img = img.quantize(colors=128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    img.save(path)


def main():
    up = {}
    def frame(i, coat):
        key = (i, coat)
        if key not in up:
            src = cv2.imread(os.path.join(UP, f'{i:02d}.png'), cv2.IMREAD_UNCHANGED)
            if i in SHADOWED:
                src = drop_shadow(src)
            rc = recolour(src, coat, WINDOWS.get(i), K, PALE_BELOW.get(i), UPPAD)
            d = define(rc, coat, K)
            if i >= 100:  # the second sheets' long whiskers cross the cheek's outline: keep them whole, over the line
                d = over(rc, whisker_mask(src, K), d)
            if i in KEEP_OUTSIDE_CAT:  # the box keeps its own colours and ginger-brown outline in every coat
                cat = cat_only(src)[..., None]
                d = np.where(cat, d, define(src, 'ginger', K))
            up[key] = d
        return up[key]

    meta = {}
    for coat in COATS:
        os.makedirs(os.path.join(OUT, coat), exist_ok=True)
        for name, a in A.items():
            if name in FACE_GROUP:
                continue  # drawn into 'faces'
            offs, W, H = layout(a['frames'], a['anchor'], a.get('ground'))
            fw, fh = int(np.ceil(W * K)) + 2 * UPPAD, int(np.ceil(H * K)) + 2 * UPPAD
            strip = np.zeros((fh, fw * len(a['frames']), 4), np.uint8)
            for j, (i, (ox, oy)) in enumerate(zip(a['frames'], offs)):
                f = frame(i, coat)
                M = np.float32([[1, 0, ox * K + j * fw], [0, 1, oy * K]])
                # premultiply so the shift blends colour and alpha together
                pm = f.astype(np.float32)
                pm[..., :3] *= pm[..., 3:4] / 255
                pm = cv2.warpAffine(pm, M, (strip.shape[1], fh), flags=cv2.INTER_LINEAR, borderValue=0)
                cur = strip.astype(np.float32)
                cur[..., :3] *= cur[..., 3:4] / 255
                cur = cur + pm * (1 - cur[..., 3:4] / 255)
                al = np.clip(cur[..., 3:4], 1e-3, 255)
                strip = np.dstack([np.clip(cur[..., :3] * 255 / al, 0, 255), cur[..., 3]]).astype(np.uint8)
            ow, oh = round(fw * SCALE), round(fh * SCALE)
            pm = strip.astype(np.float32)
            pm[..., :3] *= pm[..., 3:4] / 255
            pm = cv2.resize(pm, (ow * len(a['frames']), oh), interpolation=cv2.INTER_AREA)
            al = np.clip(pm[..., 3:4], 1e-3, 255)
            small = np.dstack([np.clip(pm[..., :3] * 255 / al, 0, 255), pm[..., 3]]).astype(np.uint8)
            quantised_png(small, os.path.join(OUT, coat, f'{name}.png'))
            meta[name] = dict(frames=len(a['frames']), w=ow, h=oh, pad=round(UPPAD * SCALE), ms=a['ms'], loop=a['loop'])
        print(coat, flush=True)
        up.clear()

    names = [n for n in A if n != 'faces']
    for k, n in enumerate(FACE_GROUP):
        f = meta['faces']
        meta[n] = dict(frames=1, w=f['w'], h=f['h'], pad=f['pad'], ms=[0], loop=False, at=k, of=len(FACE_GROUP))
    lines = ['/* Generated by scripts/build_cats.py from art/source/cats-sheet.png (generated by the app owner in ChatGPT,',
             '   following the poses of a licensed vector set by nadzeyashanchuk). Do not edit by hand. */',
             f"export type SpriteName = {' | '.join(repr(n) for n in names)};",
             f"export type CoatId = {' | '.join(repr(c) for c in COATS)};",
             '/** One animation: `frames` frames of w×h px side by side; `ms` per frame; `loop` or play once. */',
             '/** `pad`: transparent margin (px) around each frame, for soft edges; layout uses the box inside it. */',
             '/** `at`, `of`: the frames sit at `at` in a shared image of `of` frames (the faces share one image). */',
             'export interface SpriteInfo { frames: number; w: number; h: number; pad: number; ms: number[]; loop: boolean; at?: number; of?: number }',
             'export const SPRITES: Record<SpriteName, SpriteInfo> = {']
    for n in names:
        m = meta[n]
        shared = f", at: {m['at']}, of: {m['of']}" if 'at' in m else ''
        lines.append(f"  {n}: {{ frames: {m['frames']}, w: {m['w']}, h: {m['h']}, pad: {m['pad']}, ms: {json.dumps(m['ms'])}, loop: {str(m['loop']).lower()}{shared} }},")
    lines += ['};',
              'export const SPRITE_SRC: Record<CoatId, Record<SpriteName, number>> = {']
    for c in COATS:
        lines.append(f'  {c}: {{')
        for n in names:
            lines.append(f"    {n}: require('../../assets/cats/{c}/{'faces' if n in FACE_GROUP else n}.png'),")
        lines.append('  },')
    lines += ['};', '']
    open(INDEX, 'w').write('\n'.join(lines))


if __name__ == '__main__':
    main()
