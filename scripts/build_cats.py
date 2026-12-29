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
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cat_marks import M as MARKS  # noqa: E402
from cat_paint import COATS, ball, find_flower, grow, paint, whiskers  # noqa: E402
from cat_coats import SEE_THROUGH, define, drop_shadow, fill_petals, match_sheet, over, whisker_mask  # noqa: E402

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
def anim(name, frames, ms, loop=False, anchor='scarf', ground=None, scale=1.0, shift=0):
    """`ground`: index of the frame whose lowest point is the floor; every frame is moved up or down onto it
    (for poses that stay on the floor: the paws or the body never bob or float between drawings).
    `scale`: draw this strip bigger or smaller, to match another. `shift`: move the drawings sideways in their box
    (strip px; the box widens on one side, and code centres boxes), so the cat stays put when strips swap."""
    ms = ms if isinstance(ms, list) else [ms] * len(frames)
    A[name] = dict(frames=frames, ms=ms, loop=loop, anchor=anchor, ground=ground, scale=scale, shift=shift)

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
anim('sit_l', [106, 107, 106, 108, 106, 109], [1600, 140, 1300, 1100, 1200, 1200], loop=True, ground=0, scale=1.02, shift=9.6)  # the last turn frame's size and place; facing left: look, blink, glance back, tail
anim('sit_up_l', [110, 111, 112, 113, 114], [220, 120, 120, 120, 380], ground=4)  # facing left: crouch → sitting tall
anim('curl', [120, 121, 122, 123, 124, 125], [260, 200, 200, 220, 260, 400], ground=5, shift=-26.5)  # the sleeper sits mid-box; lying → curled asleep (the sleeping rig is the last frame)
anim('curl_sleep', [124, 125], [1600, 1600], loop=True, anchor='body')  # breathing
anim('wake', [126, 127, 128, 129, 130], [400, 260, 320, 260, 600], anchor='body', ground=0, scale=1.02, shift=23.1)  # starts exactly on the curl's last frame
anim('yarn', [150], 0, anchor='body')  # a ball to bat (draw_yarn.py), the size of the one in 'swat'
anim('box', [131], 0, anchor='body')  # the empty-state picture: asleep in a box
anim('leap', [140, 141, 142, 143, 144, 145, 146, 147], [200, 110, 70, 90, 90, 80, 150, 400])

# Not used by the app: left out of the build (the art stays in art/up). The preview host takes at most 512 files.
UNUSED = ['face_excited', 'face_confused', 'face_determined', 'face_annoyed', 'face_angry', 'face_teary',
          'pounce', 'sit_back', 'hood', 'curl_sleep']
for n in UNUSED:
    del A[n]
# Single-frame faces share one image per coat (one file instead of nine); each keeps its own name.
FACE_GROUP = [n for n in A if n.startswith('face_')]
anim('faces', [A[n]['frames'][0] for n in FACE_GROUP], 0)

# sheet frames with a grey ground shadow drawn under the paws (the jump's two landing frames)
SHADOWED = {23, 24}

# the second sheets' flat drawings: one tone of fur, matched to the first sheet's orange (match_sheet)
FLAT = 100

# picture frames whose non-cat parts (the cardboard box) must keep their colours in every coat (131: see draw)
KEEP_OUTSIDE_CAT = {69, 70, 71}
# the face in the box's opening (sprite 70), by hand: the box around it has the fur's own colours
PEEKING_FACE = [(63, 112), (66, 98), (74, 86), (86, 79), (88, 74), (100, 75), (110, 73), (222, 73), (221, 95), (225, 108), (223, 118), (219, 127), (68, 126)]


def cat_only(src, i):
    """Mask of the cat in the first sheet's pictures with a box: its saturated fur (head, paws), closed and filled."""
    if i == 69:  # the board it looks round
        return np.arange(src.shape[1])[None, :].repeat(src.shape[0], 0) < 122
    if i == 70:
        m = np.zeros(src.shape[:2], np.uint8)
        cv2.fillPoly(m, [np.array(PEEKING_FACE, np.int32)], 1)
        return m > 0
    hsv = cv2.cvtColor(src[..., :3], cv2.COLOR_BGR2HSV).astype(int)
    m = ((src[..., 3] > 200) & (hsv[..., 0] >= 5) & (hsv[..., 0] <= 21) & (hsv[..., 1] >= 170)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    k, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m = np.isin(lab, [j for j in range(1, k) if st[j, 4] > 250]).astype(np.uint8)
    # close only small gaps (stripes, eyes, scarf): a wide closing bridges onto the box's dark inside
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
    k, lab, st, _ = cv2.connectedComponentsWithStats((m == 0).astype(np.uint8), connectivity=4)
    for j in range(1, k):  # holes inside the fur (eyes, scarf, stripes) but not the box around it
        x, y, w, h, area = st[j]
        if x > 0 and y > 0 and x + w < m.shape[1] and y + h < m.shape[0] and area < 0.08 * m.size:
            m[lab == j] = 1
    m |= ((hsv[..., 0] >= 135) & (hsv[..., 0] <= 175) & (hsv[..., 1] > 60) & (src[..., 3] > 100)).astype(np.uint8)  # the scarf
    m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0  # its outline
    m &= (hsv[..., 0] < 21) | (hsv[..., 0] > 130)  # not the pale card beside the paws
    m[:int(0.48 * m.shape[0])] = True  # above the box there is only cat
    return m


# the cat asleep in its box (art/up/131): its shape, roughly, by hand (the box's inside is as brown as its outline),
# and the box's front rim, which hides what is below
BOX_CAT = [(212, 320), (209, 270), (212, 235), (222, 205), (238, 182), (262, 155), (290, 135), (320, 124), (352, 120), (385, 124), (414, 130),
           (412, 112), (420, 96), (438, 90), (446, 92), (450, 80), (470, 73), (490, 80), (498, 98), (515, 104), (523, 118), (535, 122), (556, 138),
           (580, 136), (600, 142), (609, 160), (608, 185), (600, 215), (604, 235), (599, 262), (585, 285), (583, 320)]
BOX_RIM = 302


def box_cat(src):
    """The sleeping cat cut out of its box (BGRA), going on a little below the box's rim so it has no edge there."""
    m = np.zeros(src.shape[:2], np.uint8)
    cv2.fillPoly(m, [np.array(BOX_CAT, np.int32)], 1)
    # follow the drawn outline where the light back panel is behind it
    g = np.where(cv2.erode(m, np.ones((13, 13))) > 0, cv2.GC_FGD, np.where(cv2.dilate(m, np.ones((11, 11))) == 0, cv2.GC_BGD, cv2.GC_PR_FGD)).astype(np.uint8)
    cv2.grabCut(cv2.cvtColor(src[..., :3], cv2.COLOR_BGR2Lab), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    cut = ((g == cv2.GC_FGD) | (g == cv2.GC_PR_FGD)).astype(np.uint8)
    m[:172] = cut[:172]
    m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.2)
    out = src.copy()
    out[BOX_RIM - 3:] = src[BOX_RIM - 4]
    out[..., 3] = np.clip((m - 0.5) * 1.6 + 0.5, 0, 1) * 255
    out[BOX_RIM + 16:] = 0
    return out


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


def quantised_png(bgra, path, colors=160):
    img = Image.fromarray(bgra[..., [2, 1, 0, 3]], 'RGBA')
    if imagequant:
        img = imagequant.quantize_pil_image(img, dithering_level=0.6, max_colors=colors)
    else:
        img = palette_image(bgra[..., [2, 1, 0, 3]], colors)
    img.save(path, optimize=True)


def palette_image(rgba, colors):
    """Without libimagequant: a k-means palette. (Pillow's own octree steps the outlines' soft edges.)"""
    px = rgba.reshape(-1, 4).astype(np.float32)
    px[:, :3] *= px[:, 3:] / 255  # compare colours as they show
    seen, inv, count = np.unique(px.round().astype(np.uint8), axis=0, return_inverse=True, return_counts=True)
    rng = np.random.default_rng(1)
    w = count ** 0.5  # flat areas matter, soft edges too
    sample = seen[rng.choice(len(seen), min(len(seen) * 4, 24000), p=w / w.sum())].astype(np.float32)
    cv2.setRNGSeed(1)
    k = min(colors - 1, len(seen))
    _, _, cen = cv2.kmeans(sample, k, None, (cv2.TERM_CRITERIA_MAX_ITER + cv2.TERM_CRITERIA_EPS, 20, 0.3), 1, cv2.KMEANS_PP_CENTERS)
    cen = np.vstack([np.zeros((1, 4), np.float32), cen])  # clear pixels stay exactly clear
    idx = cKDTree(cen).query(seen.astype(np.float32))[1]
    pal = cen.copy()
    pal[:, :3] = np.clip(pal[:, :3] * 255 / np.maximum(pal[:, 3:], 1), 0, 255)
    pal = pal.round().clip(0, 255).astype(np.uint8)
    img = Image.fromarray(idx[inv.ravel()].astype(np.uint8).reshape(rgba.shape[:2]), 'P')
    img.putpalette(pal.tobytes(), 'RGBA')
    return img


def blink(src):
    """The left profile (sprite 106) with its eye closed, on sprite 107's canvas."""
    out = np.zeros((364, 357, 4), np.uint8)
    out[:, 1:] = src[:364, :356]
    cv2.ellipse(out, (107, 137), (30, 34), 0, 0, 360, (38, 145, 254, 255), -1, cv2.LINE_AA)
    cv2.ellipse(out, (103, 130), (22, 16), 0, 20, 160, (14, 20, 30, 255), 6, cv2.LINE_AA)
    return out


def source(i):
    """Sprite i's drawing (art/up), mended and brought to the first sheet's colours."""
    src = cv2.imread(os.path.join(UP, f'{i:02d}.png'), cv2.IMREAD_UNCHANGED)
    if i in SHADOWED:
        src = drop_shadow(src)
    if i in SEE_THROUGH:
        src = fill_petals(src)
    if i == 107:  # its blink was drawn with the face turned half to the front: the same face as before and after it, eyes shut
        src = blink(source(106))
    if i == 102:  # the front view's right whiskers hang clear of the cheek: move them in to it
        hang = src[125:176, 253:300].copy()
        src[125:176, 253:300] = 0
        src[125:176, 246:293][hang[..., 3] > 0] = hang[hang[..., 3] > 0]
    return src if i == 131 else match_sheet(src, i)


def draw(i, coat, src=None, shut=False):
    """Sprite i in a coat, with its ink line and rim (BGRA, art/up size). `shut`: its open eyes painted over in fur."""
    src = source(i) if src is None else src
    if i == 150:
        return define(ball(src, coat), coat, K)
    if i == 131:  # the box as drawn, in every coat, and over it the cat with its own ink line, down to the box's rim
        cat_src = match_sheet(box_cat(src), i)
        cat = define(paint(i, coat, src=cat_src), coat, K, rim_w=0)
        cat[BOX_RIM:] = 0
        box = src.copy()  # the drawn flower's place shows beside another cat's star or bow: the box's back panel there
        box[grow(find_flower(cat_src, i)['mask'], 14)] = (*np.median(src[40:60, 300:600, :3], axis=(0, 1)), 255)
        return over(cat, np.ones(cat.shape[:2], np.float32), define(box, 'ginger', K))
    rc = paint(i, coat, shut)
    d = define(rc, coat, K)
    if i >= FLAT:  # the second sheets' long whiskers cross the cheek's outline: keep them whole, over the line
        d = over(rc, whisker_mask(src, K), d)
    elif MARKS[i]['whisk']:  # the first sheet's were cut off: new ones
        d = over(whiskers(i, d.shape[:2]), np.ones(d.shape[:2], np.float32), d)
    if i in KEEP_OUTSIDE_CAT:  # the box keeps its own colours and ginger-brown outline in every coat
        d = np.where(cat_only(src, i)[..., None], d, define(src, 'ginger', K))
    return d


def canvas(name):
    """A strip's frame canvas in art/up px: each drawing's offset, and the canvas's width and height."""
    a = A[name]
    s, sh = a['scale'], a['shift'] / SCALE
    offs, W, H = layout(a['frames'], a['anchor'], a['ground'])
    fw, fh = int(np.ceil(W * K * s + abs(2 * sh))) + 2 * UPPAD, int(np.ceil(H * K * s)) + 2 * UPPAD
    offs = [(ox * K * s + max(0, 2 * sh) + UPPAD * (1 - s), oy * K * s + UPPAD * (1 - s)) for ox, oy in offs]
    if a['ground'] is not None and a['frames'][0] >= FLAT:  # every flat cat on the floor at one height, to the pixel
        offs = [(ox, fh - UPPAD - FLOOR - s * lowest(i)) for (ox, _), i in zip(offs, a['frames'])]
    return offs, fw, fh


FLOOR = 13  # the floor's height above a flat strip's box bottom, art/up px (the ink line and rim go under it)


def lowest(i):
    a = cv2.imread(os.path.join(UP, f'{i:02d}.png'), cv2.IMREAD_UNCHANGED)[..., 3]
    return int(np.nonzero(a > 128)[0].max())


def main():
    up = {}
    def frame(i, coat):
        if (i, coat) not in up:
            up[i, coat] = draw(i, coat)
        return up[i, coat]

    meta = {}
    cv2.setNumThreads(1)
    # given names of coats or strips: just those pictures (two runs side by side are twice as fast)
    only = [a for a in sys.argv[1:] if a in COATS] or list(COATS)
    strips = [a for a in sys.argv[1:] if a in A] or list(A)
    for coat in only:
        os.makedirs(os.path.join(OUT, coat), exist_ok=True)
        for name in strips:
            a = A[name]
            if name in FACE_GROUP:
                continue  # drawn into 'faces'
            offs, fw, fh = canvas(name)
            strip = np.zeros((fh, fw * len(a['frames']), 4), np.uint8)
            for j, (i, (ox, oy)) in enumerate(zip(a['frames'], offs)):
                f = frame(i, coat)
                M = np.float32([[a['scale'], 0, ox + j * fw], [0, a['scale'], oy]])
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

    if len(only) < len(COATS) or len(strips) < len(A):
        return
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
