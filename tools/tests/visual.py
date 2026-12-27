"""Visual diff for «Под клетками»: the same screens from two versions of the game, compared pixel by pixel
and by the computed style of every element.

For refactors that must not change the look (CSS cleanup, module moves, storage changes):

    git worktree add /tmp/pk-base HEAD          # the version before your change (any commit or tag)
    python3 tools/tests/visual.py /tmp/pk-base  # compares it with the working copy
    git worktree remove /tmp/pk-base

    CHROME=/usr/bin/google-chrome python3 tools/tests/visual.py OLD_DIR [NEW_DIR]

Screens: the map and its popups (level, hard level, settings, calendar, gallery, shop, chest), boards (a level,
a hard level, the daily picture), pause, the offer of one more life and the loss after it, win and the first-level tutorial; with an empty purse and no hints
(the buy plus, level 36 whole and zoomed with the small map, pause and loss with a streak at stake, the chapter
finale, the empty shop, the days gallery); and buttons under the mouse (hovered, pressed, disabled),
at 375×812 and 1280×900.
Boards use fixed seeds, the clock shows 0:00, animations are off and reduced motion is on (no confetti, no brush).
Both versions must have the same DOM: the style check compares element by element.
The font is src/fonts/ since the step after 9f275d4; versions up to 9f275d4 load it from Google Fonts and need the
network to look the same.
Diff images and style diffs go to /tmp/pk-visual. Exit code 1 if anything differs.
"""
import asyncio, json, os, re, sys, pathlib, threading, functools, http.server
from playwright.async_api import async_playwright
from PIL import Image, ImageChops

NEW = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else pathlib.Path(__file__).resolve().parents[2])
OLD = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
OUT = pathlib.Path('/tmp/pk-visual')

SLEEP = 'const sleep = ms => new Promise(r => setTimeout(r, ms));'
# A tap on a board cell the way the game sees it.
TAP = ("const tap = i => { const c = document.querySelectorAll('#grid .cell')[i], o = {bubbles:true, button:0, pointerType:'mouse', isPrimary:true};"
       " c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o)); };")
def js(body): return f'async () => {{ {SLEEP} {TAP} {body} }}'
CLOSE = "document.querySelector('#modal').hidden = true;"
# The offer of one more life, refused: the blots come out, then the loss.
GIVE_UP = js("const b = [...document.querySelectorAll('#panel .btn')].find(b => b.textContent === 'Сдаться'); if (b){ b.click(); await sleep(700); }")
# (name, script, wait ms). Each runs on the page as the last one left it.
SCREENS = [
    ('map', None, 0),
    ('level', '__pk.openLevel(0, 5)', 500),
    ('hard', '__pk.openLevel(0, 6)', 500),
    ('settings', '__pk.openSettings()', 500),
    ('calendar', '__pk.openCalendar()', 500),
    ('gallery', '__pk.openGallery(0)', 500),
    ('shop', '__pk.openShop()', 500),
    ('chest', '__pk.openChest()', 500),
    ('board', js(CLOSE + "__pk.startLevel(0, 5, [], 12345); await sleep(300); tap(40); await sleep(900);"), 0),
    ('pause', js("__pk.openPause(); await sleep(500);"), 0),
    ('lose', js(CLOSE + "const G = __pk.G; G.hearts = 1; __pk.hitMine(G.mine.indexOf(1)); await sleep(700);"), 0),
    ('lose-over', GIVE_UP, 0),
    ('board-hard', js(CLOSE + "__pk.startLevel(0, 6, ['flags'], 777); await sleep(300); tap(45); await sleep(1500);"), 0),
    ('win', js(CLOSE + "__pk.startLevel(0, 2, [], 4242); await sleep(300); tap(30); await sleep(700); __pk.win(); await sleep(2600);"), 0),
    ('daily', js(CLOSE + "__pk.startDaily('2026-12-01'); await sleep(1200);"), 0),
]
# A fixed save: a few levels done (level 6, a hard one, is open), some coins, one daily picture.
SAVE = ("localStorage.clear(); localStorage.setItem('pk8-tut', 'true');"
        "localStorage.setItem('pk3-progress', JSON.stringify({'0-1':3, '0-2':2, '0-3':3, '0-4':1, '0-5':3}));"
        "localStorage.setItem('pk3-coins', '120'); localStorage.setItem('pk6-daily', JSON.stringify({'2026-12-01':3}));")
# A player with no coins and no hints, a streak of 3 and chapter 1 done: what the main save never shows (the plus to
# buy hints, a big board whole and zoomed with the small map, the streak warnings, the chapter finale, an empty purse).
BROKE = ("localStorage.clear(); localStorage.setItem('pk8-tut', 'true');"
         "localStorage.setItem('pk3-progress', JSON.stringify(Object.fromEntries(Array.from({length:11}, (_, k) => ['0-' + (k + 1), 3]))));"
         "localStorage.setItem('pk3-coins', '0'); localStorage.setItem('pk3-scan', '0'); localStorage.setItem('pk6-streak', '3');")
ZOOM = ("const st = document.querySelector('#stage'), r = st.getBoundingClientRect();"
        " st.dispatchEvent(new WheelEvent('wheel', {ctrlKey:true, deltaY:-600, clientX:r.left + r.width / 2, clientY:r.top + r.height / 2, bubbles:true, cancelable:true}));")
BROKE_SCREENS = [
    ('big-board', js(CLOSE + "__pk.startLevel(2, 12, [], 4242); await sleep(800);"), 0),
    ('big-zoomed', js(ZOOM + "await sleep(600);"), 0),
    # the streak is at stake once the first move is made on a level not yet won
    ('pause-streak', js("tap(150); await sleep(900); __pk.openPause(); await sleep(500);"), 0),
    ('chapter-win', js(CLOSE + "__pk.startLevel(0, 12, [], 4242); await sleep(300); tap(60); await sleep(900); __pk.win(); await sleep(2600);"), 0),
    ('lose-streak', js(CLOSE + "__pk.startLevel(1, 1, [], 4242); await sleep(300); tap(60); await sleep(900); const G = __pk.G; G.hearts = 1; __pk.hitMine(G.mine.indexOf(1)); await sleep(700);"), 0),
    ('lose-streak-over', GIVE_UP, 0),
    ('shop-broke', '__pk.openShop()', 500),
    ('chapter-done', '__pk.openChapterDone(0)', 900),
    ('gallery-days', "__pk.openGallery('days')", 500),
]
# The first visit: the level 1 popup opens by itself; the tutorial board is started with a fixed seed.
TUTORIAL = js(CLOSE + "__pk.startLevel(0, 1, [], 999); await sleep(900);")
# Buttons under the mouse: (name, element, what the mouse does). Pressed = the button is held down.
MOUSE = [('cta-hover', '#cta', 'hover'), ('cta-press', '#cta', 'press'), ('round-press', '#mapSettings', 'press'),
         ('cell-hover', '#grid .cell:nth-child(5)', 'hover'), ('cta-disabled', '#cta', 'disabled')]
FREEZE = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'
# The clock is the only thing on a board that depends on time.
STILL = "if (__pk.G){ __pk.G.elapsed = 0; const t = document.querySelector('#timeHud span'); if (t) t.textContent = '0:00'; }"
# Computed style of every element (and of its ::before/::after when they exist), keyed by its place in the DOM:
# its id if it has one, otherwise its parent's key and its position. Custom properties (--x) are left out: what they
# change shows in the real properties that use them.
STYLES = '''() => {
  const out = {}, gone = cs => cs.display === 'none' || cs.content === 'none' || cs.content === 'normal';
  const take = cs => { const o = {}; for (let k = 0; k < cs.length; k++){ const p = cs[k]; if (!p.startsWith('--')) o[p] = cs.getPropertyValue(p); } return o; };
  const walk = (el, path) => {
    out[path] = take(getComputedStyle(el));
    for (const ps of ['::before', '::after']){ const cs = getComputedStyle(el, ps); if (!gone(cs)) out[path + ps] = take(cs); }
    if (el.tagName.toLowerCase() === 'svg') return;   // icon internals: drawn by the icons, not by the stylesheet
    [...el.children].forEach((c, i) => walk(c, c.id ? '#' + c.id : `${path}>${c.tagName.toLowerCase()}:${i}`));
  };
  walk(document.body, 'body'); return out; }'''

def serve(d):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    # The map asks for many sprites at once; the default listen queue (5) drops some of them (connection reset).
    class Server(http.server.ThreadingHTTPServer): request_queue_size = 128; daemon_threads = True
    srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(d)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}/index.html?dev'

async def snap(page, tag, vw, name, styles):
    await page.evaluate(STILL)
    await page.screenshot(path=str(OUT / f'{tag}_{vw}_{name}.png'))
    styles[name] = await page.evaluate(STYLES)

async def shots(browser, url, tag, vw, vh):
    styles, errors = {}, []
    async def open_page(save):
        page = await browser.new_page(viewport={'width': vw, 'height': vh}, reduced_motion='reduce')
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto(url); await page.evaluate(save); await page.reload(); await page.wait_for_timeout(1500)
        await page.evaluate('document.fonts.ready.then(() => 0)')
        await page.add_style_tag(content=FREEZE)
        return page
    page = await open_page(SAVE)
    for name, script, wait in SCREENS:
        if script: await page.evaluate(script)
        await page.wait_for_timeout(wait or 100)
        await snap(page, tag, vw, name, styles)
        if not script or not script.startswith('async'): await page.evaluate(CLOSE)
    await page.close()
    page = await open_page("localStorage.clear();")
    await page.evaluate(TUTORIAL); await snap(page, tag, vw, 'tutorial', styles)
    await page.close()
    page = await open_page(BROKE)
    for name, script, wait in BROKE_SCREENS:
        await page.evaluate(script); await page.wait_for_timeout(wait or 100)
        await snap(page, tag, vw, name, styles)
        if not script.startswith('async'): await page.evaluate(CLOSE)
    await page.close()
    page = await open_page(SAVE)
    for name, sel, how in MOUSE:
        if sel.startswith('#grid'): await page.evaluate(js("__pk.startLevel(0, 5, [], 12345); await sleep(300);"))
        el = page.locator(sel)
        if how == 'disabled': await el.evaluate('b => b.disabled = true')
        else:
            await el.hover()
            if how == 'press': await page.mouse.down()
        await page.wait_for_timeout(100); await snap(page, tag, vw, name, styles)
        await page.mouse.move(1, vh - 1); await page.mouse.up()   # let go away from the button: no click
        if how == 'disabled': await el.evaluate('b => b.disabled = false')
    await page.close()
    return styles, errors

def style_diff(a, b):
    """Differences between two style maps: elements only on one side, and properties that changed.
    Image addresses differ by the server's port only, so the origin is left out."""
    host = lambda v: re.sub(r'https?://127\.0\.0\.1:\d+', '', v) if v else v
    out = []
    for path in sorted(set(a) | set(b)):
        if path not in a or path not in b: out.append((path, 'only in ' + ('new' if path in b else 'old'), '', '')); continue
        for p in sorted(set(a[path]) | set(b[path])):
            if host(a[path].get(p)) != host(b[path].get(p)): out.append((path, p, a[path].get(p), b[path].get(p)))
    return out

async def main():
    if not OLD: print(__doc__); sys.exit(2)
    OUT.mkdir(exist_ok=True)
    old, new = serve(OLD), serve(NEW); exe = os.environ.get('CHROME'); bad = 0
    names = [s[0] for s in SCREENS] + ['tutorial'] + [s[0] for s in BROKE_SCREENS] + [m[0] for m in MOUSE]
    async with async_playwright() as p:
        # Partial raster lets the same page come out a few pixels different between loads (antialiasing at node edges).
        args = ['--disable-partial-raster']
        browser = await p.chromium.launch(executable_path=exe, args=['--no-sandbox', *args]) if exe else await p.chromium.launch(args=args)
        for vw, vh in [(375, 812), (1280, 900)]:
            (s1, e1), (s2, e2) = await shots(browser, old, 'old', vw, vh), await shots(browser, new, 'new', vw, vh)
            for name in names:
                a = Image.open(OUT / f'old_{vw}_{name}.png').convert('RGB'); b = Image.open(OUT / f'new_{vw}_{name}.png').convert('RGB')
                d = ImageChops.difference(a, b); n = sum(1 for px in d.get_flattened_data() if max(px) > 24) if hasattr(d, 'get_flattened_data') else sum(1 for px in d.getdata() if max(px) > 24)
                if n: d.point(lambda v: 255 if v > 24 else 0).save(OUT / f'diff_{vw}_{name}.png')
                sd = style_diff(s1[name], s2[name])
                if sd: (OUT / f'styles_{vw}_{name}.json').write_text(json.dumps(sd, ensure_ascii=False, indent=1))
                bad += bool(n) + bool(sd)
                msg = []
                if n: msg.append(f'{n} px, box {d.getbbox()}')
                if sd: msg.append(f'{len(sd)} style differences, e.g. {sd[0]}')
                print(f"{'same' if not msg else 'DIFF'} [{vw}x{vh}] {name}" + (': ' + '; '.join(msg) if msg else ''))
            for tag, e in (('old', e1), ('new', e2)):
                if e: bad += 1; print(f'page errors in {tag} [{vw}x{vh}]: {e[:3]}')
        await browser.close()
    print('no visual changes' if not bad else f'{bad} differences, images and style diffs in {OUT}')
    sys.exit(1 if bad else 0)

asyncio.run(main())
