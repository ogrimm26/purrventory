"""Rasterise art/svg into app icons (assets/) and a preview sheet (art/cats-preview.png).

Usage: python3 scripts/render_pngs.py   (after `node scripts/export-svgs.ts`)
Needs: pip install cairosvg pillow
"""
import io
import os

import cairosvg
from PIL import Image, ImageDraw, ImageFont

SVG = "art/svg"
ASSETS = "assets"


def png(name, size):
    data = cairosvg.svg2png(url=f"{SVG}/{name}.svg", output_width=size, output_height=size)
    return Image.open(io.BytesIO(data)).convert("RGBA")


def save_assets():
    png("icon", 1024).save(f"{ASSETS}/icon.png")
    png("android-foreground", 1024).save(f"{ASSETS}/android-icon-foreground.png")
    png("android-background", 1024).save(f"{ASSETS}/android-icon-background.png")
    png("android-monochrome", 1024).save(f"{ASSETS}/android-icon-monochrome.png")
    png("splash", 1024).save(f"{ASSETS}/splash-icon.png")
    png("icon", 48).save(f"{ASSETS}/favicon.png")


def preview():
    coats = ["ginger", "grey", "tuxedo", "calico", "siamese", "midnight", "cream", "lilac", "peach"]
    moods = ["neutral", "happy", "smug", "shocked", "sad", "sleepy", "love"]
    mood_labels = ["no date", "fresh", "use soon", "today!", "expired", "empty", "petted"]
    cell, pad, left, top = 150, 10, 130, 60
    w = left + len(moods) * cell + pad
    h = top + len(coats) * cell + pad
    sheet = Image.new("RGBA", (w, h), "#FFF8EE")
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
    except OSError:
        font = ImageFont.load_default()
    for j, lab in enumerate(mood_labels):
        d.text((left + j * cell + cell // 2, top // 2), lab, fill="#3D2C2E", font=font, anchor="mm")
    for i, coat in enumerate(coats):
        d.text((10, top + i * cell + cell // 2), coat, fill="#3D2C2E", font=font, anchor="lm")
        for j, mood in enumerate(moods):
            im = png(f"{coat}-{mood}", cell - 14)
            sheet.alpha_composite(im, (left + j * cell + 7, top + i * cell + 7))
    os.makedirs("art", exist_ok=True)
    sheet.convert("RGB").save("art/cats-preview.png")


if __name__ == "__main__":
    save_assets()
    preview()
    print("done")
