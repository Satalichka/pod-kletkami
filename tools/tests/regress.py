"""Regression tests for «Под клетками», run in a real browser served over http (so the generation worker runs).

    python3 tools/tests/regress.py            # uses Playwright's Chromium
    CHROME=/usr/bin/google-chrome python3 tools/tests/regress.py

Needs: pip install playwright && playwright install chromium (or CHROME pointing at a Chrome binary).
Every test starts from a clean save. Exit code 1 if anything fails.
"""
import asyncio, os, sys, tempfile, pathlib, shutil, threading, functools, http.server, json
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
GAME = (ROOT / 'pod-kletkami.html').read_text(encoding='utf-8')
PAGE = ('<!doctype html><html lang="ru"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1"></head><body>\n' + GAME + '\n</body></html>')

SLEEP = 'const sleep = ms => new Promise(r => setTimeout(r, ms));'
# Fresh save with the tutorial done, so level 1 does not open its tutorial popup.
FRESH = "localStorage.clear(); localStorage.setItem('pk8-tut', 'true');"

TESTS = {}
def test(name):
    def deco(js): TESTS[name] = js; return js
    return deco

test('rules hold on every level, with and without boosters')('''async () => {
  const bad = [];
  for (let ch = 0; ch < 3; ch++) for (let l = 1; l <= 12; l++) for (const b of [[], ['flags', 'wide', 'life']]){
    __pk.startLevel(ch, l, b); await __pk.begin(Math.floor(__pk.G.N / 2));
    const p = __pk.checkBoard(); if (p.length) bad.push(`${ch * 12 + l}${b.length ? '+boost' : ''}: ${p[0]}`);
  }
  __pk.showMap(); return bad; }''')

test('a hint in flight does not touch the next board')('''async () => { ''' + SLEEP + '''
  __pk.startLevel(0, 5, []); await __pk.begin(40); __pk.useHint(); await sleep(300);
  __pk.startLevel(0, 5, []); await sleep(2600);
  const G = __pk.G; let open = 0; for (let i = 0; i < G.N; i++) if (G.st[i] === 1) open++;
  const bad = []; if (open) bad.push(`new board has ${open} open cells before the first move`);
  if (__pk.hinting) bad.push('input still blocked by the old hint');
  return bad; }''')

test('a win in progress does not pop up over the next board')('''async () => { ''' + SLEEP + '''
  __pk.startLevel(0, 6, []); await __pk.begin(45); __pk.win(); await sleep(400);
  __pk.startLevel(0, 6, []); await sleep(4500);
  return document.querySelector('#modal').hidden ? [] : ['popup open: ' + document.querySelector('#panel .ptitle b').textContent]; }''')

test('a loss in progress does not pop up over the next board')('''async () => { ''' + SLEEP + '''
  __pk.startLevel(0, 6, []); await __pk.begin(45);
  const G = __pk.G; G.hearts = 1; const m = G.mine.indexOf(1); __pk.hitMine(m); await sleep(200);
  __pk.startLevel(0, 6, []); await sleep(1500);
  return document.querySelector('#modal').hidden ? [] : ['popup open: ' + document.querySelector('#panel .ptitle b').textContent]; }''')

test('the win reward is saved at once')('''async () => { ''' + SLEEP + '''
  const c0 = +localStorage.getItem('pk3-coins') || 60;
  __pk.startLevel(0, 2, []); await __pk.begin(30); __pk.win(); await sleep(100);
  const c1 = +localStorage.getItem('pk3-coins'), want = c0 + 20 + 10;
  return c1 === want ? [] : [`saved coins ${c1}, expected ${want} right after the win`]; }''')

# Tests whose name is in PRE get extra save data before the page loads.
PRE = {'chest coins are saved when it is opened':
       "localStorage.setItem('pk3-progress', JSON.stringify({'0-1':3, '0-2':3, '0-3':3, '0-4':3}));"}

test('chest coins are saved when it is opened')('''async () => { ''' + SLEEP + '''
  const c0 = +localStorage.getItem('pk3-coins') || 60;
  __pk.openChest(); document.querySelector('#panel .btn.primary').click(); await sleep(50);
  const c1 = +localStorage.getItem('pk3-coins');
  return c1 === c0 + 50 ? [] : [`saved coins ${c1}, expected ${c0 + 50} right after «Открыть»`]; }''')

test('a coin under a cell is saved the moment it is opened')('''async () => {
  __pk.startLevel(0, 4, []); await __pk.begin(40);
  const G = __pk.G, c0 = +localStorage.getItem('pk3-coins') || 60, cell = [...G.coinCells][0];
  G.st.fill(0); __pk.showOpened([[cell, 0]]);
  const c1 = +localStorage.getItem('pk3-coins');
  return c1 === c0 + 2 ? [] : [`saved coins ${c1}, expected ${c0 + 2}`]; }''')

test('a board is never started without a guess-free layout')('''async () => {
  __pk.startLevel(1, 5, []); const G = __pk.G; G.cfg = {...G.cfg, maxAdv:-1};   // nothing can satisfy this: forces the fallback
  await __pk.begin(Math.floor(G.N / 2)); const p = __pk.checkBoard();
  return G.adv >= 0 && !p.length ? [] : [`adv ${G.adv}, problems: ${p.join('; ')}`]; }''')

test('boards are generated in the worker')('''async () => {
  __pk.startLevel(1, 3, []); await __pk.begin(50);
  return __pk.genMode === 'worker' && __pk.G.started ? [] : [`generation ran in the ${__pk.genMode}`]; }''')

test('the first tap opens the board once it is generated')('''async () => { ''' + SLEEP + '''
  __pk.startLevel(0, 5, []); await sleep(50);
  const cell = document.querySelectorAll('#grid .cell')[40], o = {bubbles:true, button:0, pointerType:'mouse', isPrimary:true};
  cell.dispatchEvent(new PointerEvent('pointerdown', o)); cell.dispatchEvent(new PointerEvent('pointerup', o)); await sleep(600);
  const G = __pk.G; let open = 0; for (let i = 0; i < G.N; i++) if (G.st[i] === 1) open++;
  return G.started && open > 1 && G.first === 40 ? [] : [`started ${G.started}, open ${open}, first ${G.first}`]; }''')

test('leaving while the board is generated does not start the old board')('''async () => { ''' + SLEEP + '''
  __pk.startLevel(2, 12, ['wide']); const p = __pk.begin(100); __pk.startLevel(0, 3, []); const ok = await p;
  const G = __pk.G; return !ok && !G.started && G.N === 64 ? [] : [`old board leaked: ok ${ok}, started ${G.started}, N ${G.N}`]; }''')

test('daily picture: the same board on every play')('''async () => { ''' + SLEEP + '''
  const dk = '2026-12-02', sig = () => Array.from(__pk.G.mine).join('');
  __pk.startDaily(dk); await sleep(400); const a = sig(), sa = __pk.G.started;
  __pk.startDaily(dk); await sleep(400); const b = sig();
  window.__dailySig = a;
  return sa && a === b && a.includes('1') ? [] : ['daily board differs between plays or did not open']; }''')

def serve():
    root = pathlib.Path(tempfile.mkdtemp())
    (root / 'index.html').write_text(PAGE, encoding='utf-8')
    for d in ('src', 'ui', 'sprites'):
        if (ROOT / d).is_dir(): shutil.copytree(ROOT / d, root / d)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Quiet, directory=str(root))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}/index.html'

async def main():
    url = serve(); daily = {}
    exe = os.environ.get('CHROME')
    failed = 0
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else await p.chromium.launch()
        for vw, vh in [(375, 812), (1280, 900)]:
            page = await browser.new_page(viewport={'width': vw, 'height': vh})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            await page.route('**/*', lambda r: r.abort() if 'fonts.g' in r.request.url else r.continue_())
            await page.goto(url); await page.evaluate(FRESH); await page.reload(); await page.wait_for_timeout(400)
            for name, js in TESTS.items():
                await page.evaluate(FRESH + PRE.get(name, '')); await page.reload(); await page.wait_for_timeout(300)
                res = await page.evaluate(js)
                ok = not res
                failed += not ok
                print(f"{'ok  ' if ok else 'FAIL'} [{vw}x{vh}] {name}" + ('' if ok else f": {res[:3]}"))
            daily[vw] = await page.evaluate('window.__dailySig || ""')
            if errors: failed += 1; print(f'FAIL [{vw}x{vh}] page errors: {errors[:5]}')
            await page.close()
        await browser.close()
    same = len(set(daily.values())) == 1 and '' not in daily.values()
    failed += not same
    print(f"{'ok  ' if same else 'FAIL'} daily picture: the same board on a phone and on a desktop")
    print('all passed' if not failed else f'{failed} failed')
    sys.exit(1 if failed else 0)

asyncio.run(main())
