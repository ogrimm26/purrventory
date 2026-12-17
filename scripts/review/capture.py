"""Review kit: seeds a realistic household, captures every screen (light and dark) and frame
sheets of each cat animation, for critics (human or agent) to look at.

    python3 scripts/review/capture.py <out_dir> [base_url]

Needs a web export served at base_url (default http://127.0.0.1:8088), Playwright and Chrome.
Frame sheets carry a time stamp under each frame (ms since the action), so motion can be judged.
"""
import os, sys, time
import cv2
import numpy as np
from playwright.sync_api import sync_playwright

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:8088'
os.makedirs(OUT, exist_ok=True)
errs = []

# today is whatever the machine says; dates are relative to it
import datetime as dt
T = dt.date.today()
d = lambda n: (T + dt.timedelta(days=n)).strftime('%d/%m/%Y')
ITEMS = [  # name, expiry (None = none), opened
    ('Milk', d(-2), False),
    ('Paneer', d(0), False),
    ('Curd', d(2), True),
    ('Spinach', d(3), False),
    ('Basmati rice', None, False),
    ('Amul butter 500 g', d(40), True),
    ('Jeera', None, False),
    ('Tomato ketchup', d(120), True),
]


def burst(pg, name, secs, clip):
    """Screenshots as fast as possible for `secs`; returns [(path, ms)]."""
    out, t0, n = [], time.time(), 0
    while time.time() - t0 < secs:
        p = f'{OUT}/_{name}_{n:03d}.jpg'
        pg.screenshot(path=p, type='jpeg', quality=85, clip=clip)
        out.append((p, int((time.time() - t0) * 1000)))
        n += 1
    return out


def sheet(frames, name, cols=8, width=170, every=1):
    ims = []
    for p, ms in frames[::every]:
        im = cv2.imread(p)
        im = cv2.resize(im, (width, int(im.shape[0] * width / im.shape[1])))
        lab = np.full((18, width, 3), 255, np.uint8)
        cv2.putText(lab, f'{ms} ms', (4, 13), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (40, 40, 40), 1, cv2.LINE_AA)
        ims.append(np.vstack([im, lab]))
    while len(ims) % cols:
        ims.append(np.full_like(ims[0], 255))
    cv2.imwrite(f'{OUT}/{name}.png', np.vstack([np.hstack(ims[r:r + cols]) for r in range(0, len(ims), cols)]))
    if not os.environ.get('KEEP_FRAMES'):  # KEEP_FRAMES=1 keeps the raw frames, to measure from
        for p, _ in frames:
            os.remove(p)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    def shot(n, full_page=False):
        """A screenshot; full_page makes the viewport tall instead (the app scrolls inside its own view)."""
        if full_page:
            pg.set_viewport_size({'width': 390, 'height': 2400}); time.sleep(0.8)
            pg.screenshot(path=f'{OUT}/{n}.png')
            pg.set_viewport_size({'width': 390, 'height': 844}); time.sleep(0.4)
        else:
            pg.screenshot(path=f'{OUT}/{n}.png')

    pg.goto(URL); pg.wait_for_selector('text=Welcome to Purrventory', timeout=30000)
    time.sleep(1.5); shot('01_onboarding')
    pg.get_by_placeholder('e.g. Arjun').fill('Omar'); pg.get_by_placeholder('e.g. Meera').fill('Priya')
    pg.get_by_text("Let's go", exact=True).click(); pg.wait_for_selector('text=Nothing here yet', timeout=15000)
    time.sleep(2.5); shot('02_home_empty')

    for i, (name, exp, opened) in enumerate(ITEMS):
        pg.goto(URL + '/add'); pg.wait_for_selector('text=Quick picks')
        pg.locator('input').first.fill(name)
        if exp:
            pg.get_by_placeholder('DD/MM/YYYY, or tap above').fill(exp)
        if opened:
            pg.get_by_text('Already opened', exact=True).click()
        if i == 0:
            time.sleep(0.8); shot('03_add_form', full_page=True)
        pg.get_by_text('Add it', exact=True).click(); time.sleep(1.4)
        if i == 0:
            shot('04_after_add_item_page')

    pg.goto(URL); pg.wait_for_selector('text=Hi Omar!'); time.sleep(3)
    shot('05_home_full_list'); shot('05b_home_full_page', full_page=True)
    time.sleep(6); shot('06_home_after_notice_read')

    # mascot taps: leap, leap, happy hop
    clip = {'x': 0, 'y': 40, 'width': 390, 'height': 360}
    pet = pg.locator('[aria-label="Pet the cat"]').first
    pet.click(); sheet(burst(pg, 'leap', 2.6, clip), 'anim_mascot_tap_leap', every=2)
    time.sleep(2.5); pet.click(); time.sleep(4)
    pet.click(); sheet(burst(pg, 'pop', 1.8, clip), 'anim_mascot_tap3_hop', every=2)

    # napper on the stats
    time.sleep(2)
    nap = pg.locator('[aria-label="Sleeping cat"]').first
    if nap.count():
        bb = nap.bounding_box()
        c2 = {'x': 120, 'y': max(0, bb['y'] - 170), 'width': 270, 'height': 300}
        nap.click(); sheet(burst(pg, 'nap1', 3.2, c2), 'anim_napper_poked', every=3)
        time.sleep(3); sheet(burst(pg, 'nap2', 9.5, c2), 'anim_napper_returns', every=8)

    # swipe a gone-off item
    row = pg.get_by_text('Milk', exact=True).first; bb = row.bounding_box(); y = bb['y'] + bb['height'] / 2
    pg.mouse.move(320, y); pg.mouse.down()
    for i in range(1, 16):
        pg.mouse.move(320 - i * 16, y); time.sleep(0.02)
    shot('07_swiping_gone_off')
    pg.mouse.up(); time.sleep(0.8); shot('08_after_swipe_undo_toast')
    pg.get_by_text('Undo', exact=True).click(); time.sleep(1)

    # item page, use flow
    pg.get_by_text('Curd', exact=True).first.click(); time.sleep(2); shot('09_item_page', full_page=True)
    pg.get_by_text('I used some').first.click(); time.sleep(1.2); shot('10_used_some_amount')

    # search
    pg.goto(URL + '/search'); time.sleep(2.5); shot('11_search_empty')
    pg.locator('input').first.fill('milk'); time.sleep(1.5); shot('12_search_found')
    pg.locator('input').first.fill('olive oil'); time.sleep(1.5); shot('13_search_not_found')
    pg.locator('input').first.fill('')
    peek = pg.locator('[aria-label="Peeking cat"]')
    for _ in range(50):
        bb = peek.bounding_box() if peek.count() else None
        if bb and bb['y'] < 95:
            break
        time.sleep(0.4)
    c3 = {'x': 190, 'y': 20, 'width': 200, 'height': 130}
    sheet(burst(pg, 'pk0', 0.6, c3), 'anim_peeker_up', every=2)
    peek.click(force=True); sheet(burst(pg, 'pk1', 1.0, c3), 'anim_peeker_tapped_ducks', every=2)

    # places, a place, cats
    pg.goto(URL + '/places'); time.sleep(2.5); shot('14_places', full_page=True)
    pg.goto(URL + '/cats'); time.sleep(2.5); shot('15_cats_settings', full_page=True)

    # dark mode
    pg.emulate_media(color_scheme='dark')
    for path, n in [('', '16_dark_home'), ('/search', '17_dark_search'), ('/places', '18_dark_places')]:
        pg.goto(URL + path); time.sleep(3); shot(n)
    ctx.close(); b.close()

with open(f'{OUT}/console_errors.txt', 'w') as f:
    f.write('\n'.join(errs) or 'none')
print('done', len(os.listdir(OUT)), 'files; console errors:', len(errs))
