"""Visual diff for «Под клетками»: the same screens from two versions of the game, compared pixel by pixel.

For refactors that must not change the look (CSS cleanup, module moves, storage changes):

    git worktree add /tmp/pk-base HEAD          # the version before your change (any commit or tag)
    python3 tools/tests/visual.py /tmp/pk-base  # compares it with the working copy
    git worktree remove /tmp/pk-base

    CHROME=/usr/bin/google-chrome python3 tools/tests/visual.py OLD_DIR [NEW_DIR]

Screens: the map and the popups that do not depend on chance (level, hard level, settings, calendar, gallery,
shop, chest), at 375×812 and 1280×900, from the same save. Animations are switched off.
The board itself is not compared: its tiles get a random tint on every start.
Diff images go to /tmp/pk-visual. Exit code 1 if any screen differs.
"""
import asyncio, os, sys, pathlib, threading, functools, http.server
from playwright.async_api import async_playwright
from PIL import Image, ImageChops

NEW = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else pathlib.Path(__file__).resolve().parents[2])
OLD = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
OUT = pathlib.Path('/tmp/pk-visual')
SCREENS = [('map', ''), ('level', '__pk.openLevel(0, 5)'), ('hard', '__pk.openLevel(0, 6)'), ('settings', '__pk.openSettings()'),
           ('calendar', '__pk.openCalendar()'), ('gallery', '__pk.openGallery(0)'), ('shop', '__pk.openShop()'), ('chest', '__pk.openChest()')]
# A fixed save: a few levels done (level 6, a hard one, is open), some coins, one daily picture.
SAVE = ("localStorage.clear(); localStorage.setItem('pk8-tut', 'true');"
        "localStorage.setItem('pk3-progress', JSON.stringify({'0-1':3, '0-2':2, '0-3':3, '0-4':1, '0-5':3}));"
        "localStorage.setItem('pk3-coins', '120'); localStorage.setItem('pk6-daily', JSON.stringify({'2026-12-01':3}));")
FREEZE = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'

def serve(d):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(d)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}/index.html'

async def shots(browser, url, tag, vw, vh):
    page = await browser.new_page(viewport={'width': vw, 'height': vh}); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.route('**/*', lambda r: r.abort() if 'fonts.g' in r.request.url else r.continue_())   # same fallback font on both sides
    await page.goto(url); await page.evaluate(SAVE); await page.reload(); await page.wait_for_timeout(1500)
    await page.add_style_tag(content=FREEZE)
    for name, js in SCREENS:
        if js: await page.evaluate(js)
        await page.wait_for_timeout(500)
        await page.screenshot(path=str(OUT / f'{tag}_{vw}_{name}.png'))
        await page.evaluate("document.querySelector('#modal').hidden = true")
    await page.close(); return errors

async def main():
    if not OLD: print(__doc__); sys.exit(2)
    OUT.mkdir(exist_ok=True)
    old, new = serve(OLD), serve(NEW); exe = os.environ.get('CHROME'); bad = 0
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else await p.chromium.launch()
        for vw, vh in [(375, 812), (1280, 900)]:
            e1 = await shots(browser, old, 'old', vw, vh); e2 = await shots(browser, new, 'new', vw, vh)
            for name, _ in SCREENS:
                a = Image.open(OUT / f'old_{vw}_{name}.png').convert('RGB'); b = Image.open(OUT / f'new_{vw}_{name}.png').convert('RGB')
                d = ImageChops.difference(a, b); n = sum(1 for px in d.get_flattened_data() if max(px) > 24) if hasattr(d, 'get_flattened_data') else sum(1 for px in d.getdata() if max(px) > 24)
                if n: bad += 1; d.point(lambda v: 255 if v > 24 else 0).save(OUT / f'diff_{vw}_{name}.png')
                print(f"{'same' if not n else 'DIFF'} [{vw}x{vh}] {name}" + (f': {n} px, box {d.getbbox()}' if n else ''))
            for tag, e in (('old', e1), ('new', e2)):
                if e: bad += 1; print(f'page errors in {tag} [{vw}x{vh}]: {e[:3]}')
        await browser.close()
    print('no visual changes' if not bad else f'{bad} differences, images in {OUT}')
    sys.exit(1 if bad else 0)

asyncio.run(main())
