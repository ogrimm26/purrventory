#!/usr/bin/env python3
"""Draw the app's icon: the ginger cat looking over the edge of a box, after art/up/71 and the turn sheet's front view.

Writes art/svg/icon*.svg, android-*.svg and notification.svg; scripts/render_pngs.py makes the PNGs (`npm run art` runs both).
All of the cat stays inside the circle that every phone shows: 80% across on the web's "maskable" icon, 61% on Android's layers.
After a change, raise the number after "?v=" in public/index.html and public/manifest.webmanifest: phones look for a new
icon only at a new address.
"""
import math
import os
import re

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'art/svg')

FUR, EAR_BACK, STRIPE, LINE = '#FC9226', '#F47A1C', '#EE6A1B', '#96400F'
EAR, IRIS, PUPIL, NOSE = '#FFDC78', '#FFDB73', '#17100F', '#C4500F'
SCARF, SCARF_SHADE = '#8D3D6E', '#6B2A60'
PETAL, CENTRE, EDGE = '#FFFFFF', '#FFD143', '#FFF6E9'
BOX, BOX_RIM = '#F3C877', '#FFE2A0'
NIGHT, MOON = '#5B4690', '#7A62B4'  # the Home card's violet, brighter

LINE_W, EDGE_W = 9, 6  # the brown outline, and the cream sticker edge around it

# The cat, on a sheet 224 wide with its nose on x = 112
HEAD = 'M112 57C166 57 203 93 203 138C203 181 162 204 112 204C62 204 21 181 21 138C21 93 58 57 112 57Z'
EAR_R = 'M128 72C141 53 160 38 173 35C181 33 186 38 189 47C195 66 197 90 192 118Z'
EAR_R_IN = 'M149 68C157 58 166 51 172 49C175 48 177 50 178 53C182 66 185 82 183 97C174 85 162 75 149 68Z'
NECK = 'M57 190C54 206 54 236 56 262L168 262C170 236 170 206 167 190Z'
CHIN_SHADE = 'M20 180L204 180L204 186C190 206 160 213 112 213C64 213 34 206 20 186Z'
FOREHEAD = 'M100 50L125 50C123 68 119 81 113 92C106 81 102 68 100 50Z'
WHISKERS = 'M24 141L-8 133M24 152L-9 152M26 163L-6 171M200 141L232 133M200 152L233 152M198 163L230 171'
RIM = 234  # the box's edge
PAWS = (60, 164)
FLOWER_AT = (46, 84)


def mirror(d):
    """The same path on the other side of x = 112 (absolute coordinates, no H or V)."""
    n = iter(range(10**6))
    return re.sub(r'-?[\d.]+|(?<=\d)(?=-)', lambda m: (f'{224 - float(m[0]):g}' if next(n) % 2 == 0 else m[0]), d)


EAR_L = mirror(EAR_R)


def path(d, **kw):
    return f'<path d="{d}"' + ''.join(f' {k.replace("_", "-")}="{v}"' for k, v in kw.items()) + '/>'


def flower():
    x, y = FLOWER_AT
    turn = [math.radians(-78 + 72 * k) for k in range(5)]
    return f'<circle cx="{x}" cy="{y}" r="15"/>' + ''.join(
        f'<circle cx="{x + 17.6 * math.cos(a):.2f}" cy="{y + 17.6 * math.sin(a):.2f}" r="14.6"/>' for a in turn)


def paw(x):
    y = RIM - 222
    return (f'M{x - 19} {226 + y}C{x - 20} {214 + y} {x - 12} {207 + y} {x} {207 + y}C{x + 12} {207 + y} {x + 20} {214 + y} {x + 19} {226 + y}'
            f'C{x + 18} {242 + y} {x + 11} {249 + y} {x} {249 + y}C{x - 11} {249 + y} {x - 18} {242 + y} {x - 19} {226 + y}Z')


def toes(x):
    return f'M{x - 6} {RIM + 14}L{x - 6} {RIM + 22}M{x + 6} {RIM + 14}L{x + 6} {RIM + 22}'


def eyes(iris, pupil):
    return ''.join(f'<ellipse cx="{x}" cy="135" rx="22" ry="25" fill="{iris}"/><ellipse cx="{p}" cy="135" rx="11.5" ry="23.5" fill="{pupil}"/>'
                   for x, p in ((74, 79), (150, 145)))


SHAPE = path(EAR_L) + path(EAR_R) + path(HEAD) + flower() + path(NECK)


def outline(color, width, shape=SHAPE):
    return f'<g fill="{color}" stroke="{color}" stroke-width="{2 * width}" stroke-linejoin="round">{shape}</g>'


def cat():
    x, y = FLOWER_AT
    paws = ''.join(path(paw(p)) for p in PAWS)
    return (
        path(WHISKERS, stroke=EDGE, stroke_width=4.5, stroke_linecap='round', fill='none')
        + outline(EDGE, LINE_W + EDGE_W) + outline(LINE, LINE_W)
        + f'<clipPath id="neck">{path(NECK)}</clipPath><clipPath id="head">{path(HEAD)}</clipPath>'
        + path(NECK, fill=SCARF) + path(CHIN_SHADE, fill=SCARF_SHADE, clip_path='url(#neck)')
        + path(EAR_L, fill=EAR_BACK) + path(EAR_R, fill=EAR_BACK) + path(EAR_R_IN, fill=EAR)
        + path(HEAD, fill=FUR) + path(FOREHEAD, fill=STRIPE, clip_path='url(#head)')
        + eyes(IRIS, PUPIL) + f'<ellipse cx="112" cy="153" rx="4.6" ry="3" fill="{NOSE}"/>'
        + outline(LINE, 3.5, flower()) + f'<g fill="{PETAL}">{flower()}</g><circle cx="{x}" cy="{y}" r="9.6" fill="{CENTRE}"/>'
        # the box runs off the icon on every side
        + f'<rect x="-400" y="{RIM - 9}" width="1024" height="600" fill="{LINE}"/><rect x="-400" y="{RIM}" width="1024" height="600" fill="{BOX}"/>'
        + f'<rect x="-400" y="{RIM}" width="1024" height="13" fill="{BOX_RIM}"/>'
        + outline(LINE, 8, paws) + f'<g fill="{FUR}">{paws}</g>'
        + ''.join(path(toes(p), stroke=LINE, stroke_width=4, stroke_linecap='round', fill='none') for p in PAWS))


def one_colour():
    """For Android's themed icons and notifications, which keep only the shape. White is the shape and black the holes:
    render_pngs.py turns that into see-through."""
    paws = ''.join(path(paw(p)) for p in PAWS)
    x, y = FLOWER_AT
    return (
        outline('#fff', LINE_W, path(EAR_L) + path(EAR_R) + path(HEAD) + flower())
        + eyes('#000', '#fff') + '<ellipse cx="112" cy="158" rx="7" ry="5" fill="#000"/>'
        + outline('#000', 5, flower()) + f'<g fill="#fff">{flower()}</g><circle cx="{x}" cy="{y}" r="9" fill="#000"/>'
        + outline('#000', 9, paws) + outline('#fff', 3, paws))


def place(art, scale, y):
    """`art` with its nose on the middle line; `y`: where the sheet's y = 130 goes."""
    return f'<g transform="translate(256 {y}) scale({scale}) translate(-112 -130)">{art}</g>'


def sky(moon=205):
    return f'<rect width="512" height="512" fill="{NIGHT}"/><circle cx="256" cy="250" r="{moon}" fill="{MOON}"/>'


BLACK = '<rect width="512" height="512"/>'


def main():
    art = {
        'icon': sky() + place(cat(), 1.75, 246),
        'icon-maskable': sky() + place(cat(), 1.4, 236),
        'android-background': sky(156),
        'android-foreground': place(cat(), 1.07, 241),
        'android-monochrome': BLACK + place(one_colour(), 1.07, 241),
        'notification': BLACK + place(one_colour(), 1.85, 228),
    }
    for name, inner in art.items():
        with open(os.path.join(OUT, f'{name}.svg'), 'w', encoding='utf-8') as f:
            f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{inner}</svg>')


if __name__ == '__main__':
    main()
