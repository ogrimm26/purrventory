"""Opens the built website and uses it like a person: python3 scripts/check_web.py [dist]

Build it first with the sample food button: EXPO_PUBLIC_DEMO=1 npm run build:web. Serves `dist` under the site's own
address (/purrventory), goes through the welcome page, every tab and page, adds food and throws some out, by day on a
phone and by night on a small one. Fails on any error the page reports, on a cat that didn't come alive, and on
anything that sticks out of the screen. Needs Playwright for Python with Chromium.
"""
import functools
import http.server
import os
import sys
import threading

from playwright.sync_api import sync_playwright

DIST = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'dist')
BASE = '/purrventory'
problems = []


def problem(where, what):
    problems.append(f'{where}: {what}')
    print(f'::error title=check_web {where}::' + str(what).replace('\n', ' ')[:900])


class Site(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm', '.js': 'text/javascript'}

    def translate_path(self, path):
        path = path.split('?')[0].split('#')[0]
        path = path[len(BASE):] if path.startswith(BASE) else path
        full = os.path.join(DIST, path.lstrip('/'))
        return full if os.path.isfile(full) else os.path.join(DIST, 'index.html')

    def log_message(self, *a):
        pass


def sticks_out(page):
    """Visible words cut off at the side of the screen, outside anything that scrolls sideways."""
    return page.evaluate('''() => {
      const out = [], W = innerWidth;
      const walk = document.createTreeWalker(document.getElementById('root'), NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const el = walk.currentNode.parentElement, r = el.getBoundingClientRect();
        if (!walk.currentNode.data.trim() || !r.width || (r.right <= W + 1 && r.left >= -1)) continue;
        if (r.bottom < 0 || r.top > innerHeight || el.closest('[aria-hidden=true],[inert]')) continue;
        let p = el, side = false;
        while ((p = p.parentElement)) if (p.scrollWidth > p.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(p).overflowX)) side = true;
        if (!side) out.push(walk.currentNode.data.slice(0, 40));
      }
      return [...new Set(out)];
    }''')


def visit(browser, port, name, size, dark):
    ctx = browser.new_context(viewport={'width': size[0], 'height': size[1]}, device_scale_factor=2, has_touch=True, color_scheme='dark' if dark else 'light')
    page = ctx.new_page()
    page.set_default_timeout(20000)
    page.on('pageerror', lambda e: problem(name, f'{e} {(e.stack or "")[:600]}'))
    page.on('console', lambda m: problem(name, m.text) if m.type == 'error' and 'favicon' not in m.text else None)
    step = 'start'
    try:
        def look(what):
            page.wait_for_timeout(900)
            for words in sticks_out(page):
                problem(f'{name} {what}', f'sticks out of the screen: {words}')

        page.goto(f'http://127.0.0.1:{port}{BASE}/')
        step = 'welcome'
        page.get_by_role('textbox').nth(0).fill('Asha')
        page.get_by_role('textbox').nth(1).fill('Ravi')
        look(step)
        page.get_by_text("Let's go", exact=True).click()
        step = 'sample food'
        page.get_by_text('Fill with sample food (demo)', exact=True).click()
        page.get_by_text('Gone off', exact=True).first.wait_for()
        page.wait_for_timeout(5000)
        look('home')
        step = 'the living cat'
        if not page.locator('canvas').count():
            problem(name, 'no living cat on Home (no canvas)')
        page.get_by_label('Pet the cat').first.click()
        page.wait_for_timeout(2500)
        step = 'throw out all'
        page.get_by_text('Throw out all 2', exact=True).click()
        page.get_by_text('Undo', exact=True).first.click()
        page.get_by_text('Throw out all 2', exact=True).wait_for()
        for tab in ['Shopping', 'Places', 'Cats', 'Home']:
            step = tab
            page.get_by_role('tab', name=tab).last.click()
            look(tab)
        step = 'add'
        page.get_by_label('Add item').last.click()
        page.wait_for_timeout(800)
        page.get_by_text('Tomatoes', exact=True).first.click()
        look(step)
        page.get_by_text('Add it', exact=True).last.click()
        page.wait_for_timeout(2000)
        for path in ['/putaway', '/share', '/join', '/who']:
            step = path
            page.goto(f'http://127.0.0.1:{port}{BASE}{path}')
            page.wait_for_timeout(2500)
            look(path)
        step = 'a food'
        page.goto(f'http://127.0.0.1:{port}{BASE}/')
        page.get_by_text('Paneer', exact=True).first.click()
        look(step)
    except Exception as e:  # say which step, and what was on the screen
        words = ''
        try:
            words = page.inner_text('body')[:300]
        except Exception:
            pass
        problem(f'{name}, {step}', f'{type(e).__name__} {str(e)[:300]} | on screen: {words}')
    ctx.close()


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=DIST))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'])
    visit(browser, server.server_port, 'phone by day', (390, 844), False)
    visit(browser, server.server_port, 'small phone by night', (320, 568), True)
    browser.close()
print('\n'.join(problems) or 'the site works')
sys.exit(1 if problems else 0)
