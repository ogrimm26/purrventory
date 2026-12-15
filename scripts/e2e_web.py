"""Usage: serve dist/ (npm run build:web) with COOP/COEP headers, then: python3 scripts/e2e_web.py [URL] [OUT_DIR]
End-to-end check of the polished UI at phone size (light + dark)."""
from playwright.sync_api import sync_playwright

import sys
URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8088"
OUT = sys.argv[2] if len(sys.argv) > 2 else "e2e-shots"
import os
os.makedirs(OUT, exist_ok=True)
errors = []

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type in ("error",) else None)
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

    pg.goto(URL)
    pg.wait_for_selector("text=Welcome to Purrventory", timeout=30000)
    pg.get_by_placeholder("e.g. Arjun").fill("Omar")
    pg.get_by_placeholder("e.g. Meera").fill("Priya")
    pg.get_by_label("Fluffball").first.click()
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/1-onboarding.png")
    pg.get_by_text("Let's go", exact=True).click()
    pg.wait_for_selector("text=Hi Omar!", timeout=15000)
    pg.wait_for_selector("text=Welcome home, Omar!", timeout=5000)  # toast
    pg.screenshot(path=f"{OUT}/2-home-empty.png")

    def open_add():
        pg.goto(URL)
        pg.wait_for_selector("text=Hi Omar!", timeout=15000)
        pg.get_by_label("Add item").click()
        pg.wait_for_selector("text=What is it?")

    # 1) quick pick preset
    open_add()
    pg.wait_for_selector("text=Quick picks")
    pg.screenshot(path=f"{OUT}/3-add-quick.png")
    pg.get_by_text("Paneer", exact=True).click()
    pg.wait_for_timeout(200)
    assert pg.locator("input").first.input_value() == "Paneer"
    pg.get_by_text("Already opened", exact=True).click()
    pg.screenshot(path=f"{OUT}/4-add-filled.png", full_page=True)
    pg.get_by_text("Add it", exact=True).click()
    pg.wait_for_selector('text="Quick paws"', timeout=10000)
    pg.wait_for_selector("text=Paneer is in the stash!", timeout=5000)

    # 2) use it: slider to Half, then put back in the door
    pg.get_by_text("I used some", exact=True).click()
    pg.wait_for_selector("text=How much is left now?")
    slider = pg.locator("[role=slider], [aria-valuetext]").first
    box = slider.bounding_box()
    y = box["y"] + box["height"] / 2
    x_full = box["x"] + box["width"] - 19
    x_half = box["x"] + 19 + (box["width"] - 38) * 2 / 3
    pg.mouse.move(x_full, y)
    pg.mouse.down()
    pg.mouse.move((x_full + x_half) / 2, y, steps=4)
    pg.mouse.move(x_half, y, steps=4)
    pg.mouse.up()
    pg.wait_for_selector("text=Half", timeout=3000)
    pg.screenshot(path=f"{OUT}/5-slider.png", full_page=True)
    pg.get_by_text("Next: where did it go?").click()
    pg.get_by_text("Door", exact=True).click()
    pg.wait_for_selector("text=Back in Fridge › Door", timeout=5000)
    pg.wait_for_selector("text=put it back in Fridge › Door", timeout=5000)
    pg.wait_for_selector("text=(now half)", timeout=5000)

    # 3) a made item, and a shelf item
    open_add()
    pg.get_by_text("Made it", exact=True).click()
    pg.get_by_text("Dosa batter", exact=True).click()
    pg.get_by_text("Add it", exact=True).click()
    pg.wait_for_selector('text="Quick paws"', timeout=10000)
    open_add()
    pg.locator("input").first.fill("Basmati rice")
    pg.get_by_text("Grains & dals", exact=True).click()
    pg.get_by_text("+1 year", exact=True).click()
    pg.get_by_text("Add it", exact=True).click()
    pg.wait_for_selector('text="Quick paws"', timeout=10000)

    # 4) home with filters + long-press sheet → all gone + confetti
    pg.goto(URL)
    pg.wait_for_selector("text=Eat me first", timeout=15000)
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/6-home.png", full_page=True)
    pg.get_by_text("Shelf", exact=True).first.click()
    pg.wait_for_timeout(300)
    assert pg.get_by_text("Basmati rice").count() == 1 and pg.get_by_text("Paneer", exact=True).count() == 0, "filter failed"
    pg.get_by_text("Everywhere", exact=True).click()
    row = pg.get_by_text("Dosa batter", exact=True)
    row.hover()
    pg.mouse.down()
    pg.wait_for_timeout(700)
    pg.mouse.up()
    pg.wait_for_selector("text=Used some · back in the same spot", timeout=3000)
    pg.screenshot(path=f"{OUT}/7-sheet.png")
    pg.get_by_text("All gone", exact=True).last.click()
    pg.wait_for_timeout(450)
    pg.screenshot(path=f"{OUT}/8-confetti.png")
    pg.wait_for_selector("text=All gone! Time for the shopping list.", timeout=4000)

    # 5) duplicate warning
    open_add()
    pg.locator("input").first.fill("paneer")
    pg.wait_for_selector("text=you already have", timeout=5000)

    # 6) search
    pg.goto(URL + "/search")
    pg.get_by_placeholder("e.g. paneer, jeera, oat milk…").fill("ghee")
    pg.wait_for_selector("text=Safe to buy!", timeout=5000)
    pg.screenshot(path=f"{OUT}/9-search.png")

    # 7) settings: night mode
    pg.goto(URL + "/cats")
    pg.wait_for_selector("text=Settings", timeout=10000)
    pg.screenshot(path=f"{OUT}/10-settings.png", full_page=True)
    # reminders can't run in a browser: the toggle should explain, and stay off
    pg.get_by_text("Remind me when food needs eating", exact=True).click()
    pg.wait_for_selector("text=Reminders work in the phone app", timeout=4000)
    assert pg.get_by_text("Send a test in 5 seconds").count() == 0
    pg.get_by_text("Night", exact=True).click()
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/11-settings-dark.png", full_page=True)
    pg.goto(URL)
    pg.wait_for_selector("text=Eat me first", timeout=15000)
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/12-home-dark.png", full_page=True)
    bg = pg.evaluate("getComputedStyle(document.querySelector('[data-testid], div > div > div')).backgroundColor")
    pg.goto(URL + "/places")
    pg.wait_for_selector("text=Cold Cave")
    pg.screenshot(path=f"{OUT}/13-places-dark.png", full_page=True)
    b.close()

print("\n".join(errors) or "no console errors")
