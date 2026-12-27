"""Regression tests for «Под клетками», run in a real browser served over http (so the generation worker runs).

    python3 tools/tests/regress.py            # uses Playwright's Chromium
    CHROME=/usr/bin/google-chrome python3 tools/tests/regress.py

Needs: pip install playwright && playwright install chromium (or CHROME pointing at a Chrome binary).
Every test starts from a clean save. Exit code 1 if anything fails.
"""
import asyncio, json, os, sys, pathlib, threading, functools, http.server
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]   # served as is: index.html, src/, ui/, sprites/

SLEEP = 'const sleep = ms => new Promise(r => setTimeout(r, ms));'
# The saved game: one key, pk-save (src/app/save.js). Tests read coins and stars from it.
SAVED = "const saved = () => JSON.parse(localStorage.getItem('pk-save') || 'null') || {};"
# Fresh save with the tutorial done, so level 1 does not open its tutorial popup.
FRESH = "localStorage.clear(); localStorage.setItem('pk8-tut', 'true');"

TESTS = {}
def test(name):
    def deco(js): TESTS[name] = js; return js
    return deco

test('rules hold on every level, with and without boosters')('''async () => {
  const bad = [];
  for (let ch = 0; ch < 18; ch++) for (let l = 1; l <= 12; l++) for (const b of [[], ['flags', 'wide', 'life']]){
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

test('a hint on a wrongly flagged safe cell takes the flag off and opens it')('''async () => { ''' + SLEEP + '''
  __pk.startLevel(0, 5, [], 4242); await sleep(50);
  const cell = document.querySelectorAll('#grid .cell')[40], o = {bubbles:true, button:0, pointerType:'mouse', isPrimary:true};
  cell.dispatchEvent(new PointerEvent('pointerdown', o)); cell.dispatchEvent(new PointerEvent('pointerup', o)); await sleep(800);
  const G = __pk.G, flagged = [];
  for (let i = 0; i < G.N; i++) if (G.st[i] === 0 && !G.mine[i]){ G.st[i] = 2; flagged.push(i); }
  __pk.useHint(); await sleep(3000);
  const opened = flagged.filter(i => G.st[i] === 1), bad = [];
  if (G.hintsUsed !== 1) bad.push(`hints used ${G.hintsUsed}`);
  if (!opened.length) bad.push('the hinted cell kept its wrong flag and stayed closed');
  if (__pk.hinting) bad.push('input still blocked');
  return bad; }''')

test('with no hints left the bulb shows a small plus to buy more')('''async () => { ''' + SLEEP + '''
  __pk.startLevel(2, 1, []); await sleep(300);
  const b = document.querySelector('#hintN'), svg = b.querySelector('svg'), bad = [];
  if (!b.classList.contains('buy') || !svg) return ['no plus badge with 0 hints'];
  const r = svg.getBoundingClientRect(), br = b.getBoundingClientRect();
  if (r.width > 16 || r.height > 16) bad.push(`plus is ${r.width}x${r.height} px, should be 14`);
  if (br.width > 30 || br.height > 30) bad.push(`badge is ${br.width}x${br.height} px, should be 28`);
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

test('the win reward is saved at once')('''async () => { ''' + SLEEP + SAVED + '''
  const c0 = saved().coins;
  __pk.startLevel(0, 2, []); await __pk.begin(30); __pk.win(); await sleep(100);
  const c1 = saved().coins, want = c0 + 20 + 10;
  return c1 === want ? [] : [`saved coins ${c1}, expected ${want} right after the win`]; }''')

# Tests whose name is in PRE get extra save data before the page loads.
PRE = {'chest coins are saved when it is opened':
       "localStorage.setItem('pk3-progress', JSON.stringify({'0-1':3, '0-2':3, '0-3':3, '0-4':3}));"}

test('chest coins are saved when it is opened')('''async () => { ''' + SLEEP + SAVED + '''
  const c0 = saved().coins;
  __pk.openChest(); document.querySelector('#panel .btn.primary').click(); await sleep(50);
  const c1 = saved().coins;
  return c1 === c0 + 50 ? [] : [`saved coins ${c1}, expected ${c0 + 50} right after «Открыть»`]; }''')

# Coins under the cells: they wait beside the counter and are paid with the win, once per level.
test('coins under cells are paid at the win, and only the first time')('''async () => { ''' + SLEEP + SAVED + '''
  const bad = [], G = () => __pk.G, c0 = saved().coins, pill = () => document.querySelector('#gCoins').textContent;
  __pk.startLevel(0, 4, []); await __pk.begin(40);
  const cell = [...G().coinCells][0]; __pk.showOpened([[cell, 0]]); await sleep(1500);
  if (saved().coins !== c0) bad.push(`saved before the win: ${saved().coins}, expected ${c0}`);
  if (pill() !== c0 + '+2') bad.push('the counter shows ' + pill());
  __pk.startLevel(0, 4, []); if (pill() !== '' + c0) bad.push('after starting over the counter shows ' + pill());
  await __pk.begin(40); __pk.showOpened([[[...G().coinCells][0], 0]]); __pk.win(); await sleep(50);
  if (saved().coins !== c0 + 20 + 10 + 2) bad.push(`after the win ${saved().coins}, expected ${c0 + 32}`);
  __pk.startLevel(0, 4, []); await __pk.begin(40); if (G().coinCells.size) bad.push('coins under the cells of a level already won');
  __pk.win(); await sleep(50); if (saved().coins !== c0 + 32) bad.push(`winning again paid ${saved().coins - c0 - 32}`);
  return bad; }''')

# The last life: an offer to go on (an ad once on a board, coins dearer each time); the blots come out only after a refusal.
LOSS = '''const $ = q => document.querySelector(q), btn = s => [...document.querySelectorAll('#panel .pactions .btn')].find(b => b.textContent.includes(s));
  const title = () => $('#modal').hidden ? '' : $('#panel .ptitle b').textContent, until = async (f, ms) => { for (let t = 0; t < ms; t += 50){ if (f()) return true; await sleep(50); } return false; };
  const G = () => __pk.G, blots = () => document.querySelectorAll('#grid .cell.reveal').length, hit = async () => { __pk.hitMine(G().mine.findIndex((m, i) => m && !G().st[i])); await until(title, 3000); };
  const start = async () => { __pk.startLevel(1, 2, []); await __pk.begin(80); };'''
PRE['after the last life the board goes on for an ad once, then for coins'] = "localStorage.setItem('pk-save', JSON.stringify({v:2, progress:{'0-1':3}, coins:200, streak:2, tut:true}));"
test('after the last life the board goes on for an ad once, then for coins')('''async () => { ''' + SLEEP + SAVED + LOSS + ''' const bad = [];
  await start(); if (G().hearts !== 1) bad.push(`lives on level 14: ${G().hearts}`);
  await hit(); if (title() !== 'Ещё одна жизнь?') return [...bad, 'window: ' + title()];
  if (blots()) bad.push(`${blots()} blots are shown before the player has refused`);
  if (saved().streak !== 0) bad.push('the streak is not burnt while the offer is open');
  btn('рекламу').click(); await sleep(200); if (!$('.ad-stub')) return [...bad, 'no ad'];
  $('.ad-stub .btn').click(); await sleep(100);
  if (G().hearts || !G().over || title() !== 'Ещё одна жизнь?') bad.push('an ad closed early gave a life');
  btn('рекламу').click(); await until(() => !G().over, 6000);
  if (G().hearts !== 1 || title() || saved().coins !== 200 || saved().streak !== 2) bad.push(`after the ad: lives ${G().hearts}, window «${title()}», coins ${saved().coins}, streak ${saved().streak}`);
  await hit(); if (btn('рекламу')) bad.push('a second ad on one board'); if (!btn('120')) return [...bad, 'the second life is not 120: ' + $('#panel').textContent];
  btn('120').click(); await sleep(100); if (G().over || saved().coins !== 80 || G().mistakes !== 2) bad.push(`after paying: over ${G().over}, coins ${saved().coins}`);
  await hit(); if (title() !== 'Жизни закончились' || !blots() || btn('+1')) bad.push(`with 80 coins and the ad used: «${title()}», blots ${blots()}`);
  if (saved().streak !== 0) bad.push('the streak is still there after the loss');
  return bad; }''')

# With level 1 done its window does not open by itself half a second after the start.
PRE['giving up shows the blots, then the loss'] = "localStorage.setItem('pk-save', JSON.stringify({v:2, progress:{'0-1':3}, coins:60, tut:true}));"
test('giving up shows the blots, then the loss')('''async () => { ''' + SLEEP + SAVED + LOSS + ''' const bad = [];
  await start(); await hit(); if (!btn('60')) bad.push('the first life is not 60: ' + $('#panel').textContent);
  btn('Сдаться').click(); await sleep(100); if (title() || !blots()) bad.push(`right after: «${title()}», blots ${blots()}`);
  await until(title, 3000); if (title() !== 'Жизни закончились') bad.push('window: ' + title());
  if (saved().coins !== 60) bad.push('coins ' + saved().coins);
  btn('Заново').click(); await sleep(50); if (title() || G().started || G().revives || G().hearts !== 1) bad.push('the level did not start over');
  return bad; }''')

PRE['a hint for an ad is used at once, the next one after a minute'] = "localStorage.setItem('pk-save', JSON.stringify({v:2, progress:{'0-1':3}, coins:60, hints:0, tut:true}));"
test('a hint for an ad is used at once, the next one after a minute')('''async () => { ''' + SLEEP + SAVED + LOSS + ''' const bad = [];
  __pk.startLevel(2, 1, [], 4242); await __pk.begin(110); __pk.showOpened([]); __pk.useHint(); await sleep(100);
  if (title() !== 'Подсказки' || !btn('рекламу')) return ['no ad in the shop: ' + title()];
  btn('рекламу').click(); await until(() => G().hintsUsed, 6000); await until(() => !__pk.hinting, 4000);
  if (G().hintsUsed !== 1 || saved().hints !== 0 || title()) bad.push(`hints used ${G().hintsUsed}, left ${saved().hints}, window «${title()}»`);
  __pk.useHint(); await sleep(100); const b = btn('Через'); if (!b || !b.disabled) bad.push('the next ad is offered at once: ' + $('#panel').textContent);
  return bad; }''')

PRE['a streak gives a wide start, a hint and flags, never a life'] = "localStorage.setItem('pk-save', JSON.stringify({v:2, progress:{'0-1':3, '0-2':3, '0-3':3, '0-4':3}, coins:60, streak:3, chests:1, tut:true}));"
test('a streak gives a wide start, a hint and flags, never a life')('''async () => { ''' + SLEEP + '''
  __pk.openLevel(0, 5); const free = [...document.querySelectorAll('#panel .boost.free')].map(b => b.dataset.b).join(), bad = [];
  if (free !== 'wide,flags') bad.push('free in the level window: ' + free);
  document.querySelector('#panel .pactions .btn.primary').click(); await sleep(50);
  const G = __pk.G, got = [...G.boost].sort().join();
  if (got !== 'flags,hint,wide') bad.push('on the board: ' + got);
  if (G.hearts !== 2 || G.free !== G.cfg.free + 1) bad.push(`lives ${G.hearts}, free hints ${G.free} of ${G.cfg.free}`);
  return bad; }''')

# The counters behind the prices (stats.js): every coin that comes or goes is in them, so the start plus the counts is the balance.
STATS = "const stats = () => JSON.parse(localStorage.getItem('pk-stats') || 'null') || {}, row = k => JSON.stringify((stats().rows || {})[k] || {}, Object.keys((stats().rows || {})[k] || {}).sort());"
PRE['the counters hold every try, blot, life, hint and coin'] = """const done = {}; for (let k = 0; k < 24; k++) done[`${Math.floor(k / 12)}-${k % 12 + 1}`] = 3;
  localStorage.setItem('pk-save', JSON.stringify({v:2, progress:done, coins:500, hints:0, chests:6, tut:true, lots:{pen:{on:'', own:{}, tier:0}}}));"""
test('the counters hold every try, blot, life, hint and coin')("""async () => { """ + SLEEP + SAVED + LOSS + STATS + """ const bad = [];
  const is = (what, k, want) => { const w = JSON.stringify(want, Object.keys(want).sort()); if (row(k) !== w) bad.push(`${what}: ${k} is ${row(k)}, expected ${w}`); };
  const main = () => $('#panel .pactions .btn.primary');
  __pk.openLevel(2, 1); $('.boost[data-b="life"]').click(); main().click(); await __pk.begin(80); __pk.showOpened([]);
  is('a try with a paid booster', '2-1', {tries:1, boost:40});
  __pk.hitMine(G().mine.findIndex((m, i) => m && !G().st[i])); is('one blot, a life left', '2-1', {tries:1, boost:40, blots:1});
  await hit(); btn('рекламу').click(); await until(() => !G().over, 6000);
  await hit(); btn('120').click(); await sleep(50);
  is('two times out, on for an ad and for coins', '2-1', {tries:1, boost:40, blots:3, out:2, adLife:1, coinLife:1, life:120});
  __pk.useHint(); $('[data-buy="h1"]').click(); main().click(); await sleep(50); main().click(); __pk.useHint(); await until(() => !__pk.hinting, 4000);
  __pk.win(); const got = saved().coins - 500 + 40 + 120 + 30;
  is('won', '2-1', {tries:1, boost:40, blots:3, out:2, adLife:1, coinLife:1, life:120, hint:30, hints:1, wins:1, got});
  __pk.startLevel(2, 1, []); await __pk.begin(80); __pk.win(); await sleep(50);
  if (stats().rows.again.wins !== 1 || stats().rows['2-1'].tries !== 1) bad.push('a replay is counted with the new level: ' + row('2-1') + row('again'));
  __pk.startLevel(2, 2, []); await __pk.begin(80); await hit(); btn('Сдаться').click(); await sleep(50); is('gave up', '2-2', {tries:1, blots:1, out:1});
  __pk.startLevel(2, 3, []); await __pk.begin(80); __pk.showMap(); is('left', '2-3', {tries:1});
  __pk.openChest(); main().click(); __pk.openLot('pen'); main().click(); await sleep(50);
  is('off the board', 'map', {chest:50, lot:40});
  let sum = stats().from.coins; for (const r of Object.values(stats().rows)) for (const f in r) sum += r[f] * ({got:1, chest:1, album:1, dev:1, life:-1, hint:-1, boost:-1, lot:-1}[f] || 0);
  if (sum !== saved().coins) bad.push(`by the counters ${sum} coins, in the save ${saved().coins}`);
  const lines = __pk.statsText().split('\\n').map(l => l.split('\\t')), at = (r, c) => lines.find(l => l[0] === r)[lines[1].indexOf(c)];
  if (at('25', 'проигрышей') !== '0' || at('26', 'проигрышей') !== '1' || at('27', 'брошено') !== '1' || at('Все новые уровни', 'попыток') !== '3') bad.push('the table: ' + JSON.stringify(lines));
  __pk.openStats(); if (title() !== 'Статистика' || document.querySelectorAll('.stable tbody tr').length !== 5) bad.push('the window: ' + $('#panel').textContent);
  return bad; }""")

PRE['counters of the wrong kind are cleaned'] = ("localStorage.setItem('pk-stats', JSON.stringify({v:1, from:{day:'2026-12-01', coins:60, done:0}, rows:{'0-2':{tries:2, blots:-1, wins:'x', foo:3}, x:{tries:1}, daily:7}}));"
  "localStorage.setItem('pk-save', JSON.stringify({v:2, progress:{'0-1':3}, coins:60, tut:true}));")
test('counters of the wrong kind are cleaned')("""async () => { """ + STATS + """
  __pk.startLevel(0, 3, []); await __pk.begin(30); const got = JSON.stringify(stats().rows), want = '{"0-2":{"tries":2},"0-3":{"tries":1}}';
  return got === want && stats().from.day === '2026-12-01' ? [] : [JSON.stringify(stats())]; }""")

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
  sessionStorage.setItem('pk-test-daily', a);   // read by the runner after all tests: it survives the reloads
  return sa && a === b && a.includes('1') ? [] : ['daily board differs between plays or did not open']; }''')

# Saves: one versioned key, built once from the keys of older versions.
OLD_SAVE = ("localStorage.setItem('pk3-progress', JSON.stringify({'0-1':3, '0-2':1})); localStorage.setItem('pk3-coins', '77');"
            "localStorage.setItem('pk3-scan', '4'); localStorage.setItem('pk5-chests', '0'); localStorage.setItem('pk6-streak', '2');"
            "localStorage.setItem('pk6-daily', JSON.stringify({'2026-12-01':2})); localStorage.setItem('pk6-cups', JSON.stringify({'2026-11':1}));"
            "localStorage.setItem('pk7-albums', JSON.stringify({'0-all':1})); localStorage.setItem('pk3-sound', 'false');"
            "localStorage.setItem('pk8-music', 'false'); localStorage.setItem('pk3-unlock', 'true'); localStorage.setItem('pk3-assist', 'true');")
PRE['old keys are moved into pk-save'] = OLD_SAVE
PRE['with no hints left the bulb shows a small plus to buy more'] = "localStorage.setItem('pk3-scan', '0');"
test('old keys are moved into pk-save')('''async () => { ''' + SAVED + '''
  const s = saved(), bad = [];
  const want = {v:2, lots:{pen:{on:'sheep', own:{sheep:1}, tier:1}}, progress:{'0-1':3, '0-2':1}, coins:77, hints:4, chests:0, streak:2, daily:{'2026-12-01':2}, cups:{'2026-11':1},
                albums:{'0-all':1}, tut:true, sound:false, music:false, unlockAll:true};
  for (const [k, v] of Object.entries(want)) if (JSON.stringify(s[k]) !== JSON.stringify(v)) bad.push(`${k}: ${JSON.stringify(s[k])}, expected ${JSON.stringify(v)}`);
  if ('assist' in s) bad.push('pk3-assist was carried over');
  if (localStorage.getItem('pk3-coins') !== '77') bad.push('old keys were removed (they stay for a rollback)');
  if (document.querySelector('.coins span').textContent !== '77') bad.push('coins on screen: ' + document.querySelector('.coins span').textContent);
  return bad; }''')

# Every key unreadable: the game starts with the defaults and no page errors (errors are collected for each page).
PRE['broken saves give the defaults'] = ''.join(f"localStorage.setItem('{k}', '{{not json');" for k in
  ['pk-save', 'pk3-progress', 'pk3-coins', 'pk3-scan', 'pk5-chests', 'pk6-streak', 'pk6-daily', 'pk6-cups', 'pk7-albums', 'pk3-sound', 'pk8-music', 'pk3-unlock'])
test('broken saves give the defaults')('''async () => { ''' + SAVED + '''
  const s = saved(), bad = [];
  if (s.v !== 2 || JSON.stringify(s.lots) !== '{}' || s.coins !== 60 || s.hints !== 1 || JSON.stringify(s.progress) !== '{}' || s.sound !== true || s.music !== true || s.unlockAll !== false)
    bad.push('save: ' + JSON.stringify(s));
  return bad; }''')

PRE['values of the wrong kind are cleaned'] = ("localStorage.setItem('pk-save', JSON.stringify({v:1, progress:[3], coins:-5, hints:'x', chests:2.7,"
  " streak:null, daily:{'2026-12-01':'3', bad:{}}, cups:'no', albums:{'0-all':true}, tut:'yes', sound:0, music:false, unlockAll:1}));")
test('values of the wrong kind are cleaned')('''async () => { ''' + SAVED + '''
  const s = saved(), want = {v:2, lots:{}, progress:{}, coins:0, hints:1, chests:2, streak:0, daily:{'2026-12-01':3}, cups:{}, albums:{},
                             tut:false, sound:true, music:false, unlockAll:false};
  const bad = []; for (const [k, v] of Object.entries(want)) if (JSON.stringify(s[k]) !== JSON.stringify(v)) bad.push(`${k}: ${JSON.stringify(s[k])}, expected ${JSON.stringify(v)}`);
  return bad; }''')

# Lots of the village (format 2): only known lots and paid variants, a step from 1 to 3.
PRE['lots of the wrong kind are cleaned'] = ("localStorage.setItem('pk-save', JSON.stringify({v:2, progress:{'0-1':3}, coins:9, lots:{pen:{on:'mill', own:{hens:1, cows:1}, tier:9},"
  " field:{on:'farm', own:{}, tier:2}, moon:{on:'x'}}}));")
test('lots of the wrong kind are cleaned')('''async () => { ''' + SAVED + '''
  const got = JSON.stringify(saved().lots), want = JSON.stringify({pen:{on:'hens', own:{hens:1}, tier:3}, field:{on:'', own:{}, tier:0}});
  return got === want ? [] : [`${got}, expected ${want}`]; }''')

# A lot from its blot to the last step: its people come after level 1, a variant and each step are paid once, going back is free.
PRE['a lot is met, built, improved and changed'] = "localStorage.setItem('pk-save', JSON.stringify({v:2, progress:{'0-1':3}, coins:240, tut:true, lots:{}}));"
test('a lot is met, built, improved and changed')('''async () => { ''' + SLEEP + SAVED + '''
  const bad = [], $ = q => document.querySelector(q), until = async (q, ms) => { for (let t = 0; t < ms; t += 50){ if ($(q)) return true; await sleep(50); } return false; };
  const map = $('#map'), go = () => $('.pactions .btn.primary').click(), is = (what, on, tier, coins) => { const s = saved(), p = s.lots.pen || {};
    if (p.on !== on || p.tier !== tier || s.coins !== coins) bad.push(`${what}: ${JSON.stringify(p)}, coins ${s.coins}`);
    if (document.querySelectorAll('.lot-badge').length > 1) bad.push(what + ': more than one badge on the lot'); };
  for (let t = 0; t < 4000 && !saved().lots.pen; t += 50) await sleep(50);
  map.click(); if (!await until('.lotpick', 3000)) return ['no window to choose from after the story: ' + JSON.stringify(saved().lots)];
  is('met', '', 0, 240);
  go(); await sleep(600); is('built', 'sheep', 1, 200);
  __pk.openLot('pen'); go(); await sleep(600); is('step 2', 'sheep', 2, 140);
  __pk.openLot('pen'); if (!$('.pactions .btn.primary').textContent.includes('90')) bad.push('step 3 is not 90: ' + $('.pactions').textContent);
  go(); await sleep(600); is('step 3', 'sheep', 3, 50);
  const change = v => { __pk.openLot('pen'); $('.btn-row .btn').click(); $(`.lotcard[data-v="${v}"]`).click(); go(); };
  change('hens'); await sleep(600); is('changed', 'hens', 3, 10);
  change('sheep'); await sleep(600); is('changed back for nothing', 'sheep', 3, 10);
  if (document.querySelectorAll('.fx-blot').length !== 1) bad.push('blots on the map: ' + document.querySelectorAll('.fx-blot').length + ', expected 1');
  return bad; }''')

# A save written by a newer version of the game: play from it, never overwrite it.
FUTURE = json.dumps({'v': 99, 'coins': 500, 'progress': {'0-1': 3}, 'newField': [1, 2]}, separators=(',', ':'))
PRE['a save from a newer version is not overwritten'] = f"localStorage.setItem('pk-save', {json.dumps(FUTURE)});"
test('a save from a newer version is not overwritten')('''async () => { ''' + SLEEP + '''
  const before = localStorage.getItem('pk-save'), bad = [];
  if (document.querySelector('.coins span').textContent !== '500') bad.push('coins on screen: ' + document.querySelector('.coins span').textContent);
  __pk.startLevel(0, 2, []); await __pk.begin(30); __pk.win(); await sleep(100);
  if (localStorage.getItem('pk-save') !== before) bad.push('overwritten: ' + localStorage.getItem('pk-save'));
  if (localStorage.getItem('pk-stats')) bad.push('counters of a game that is not saved: ' + localStorage.getItem('pk-stats'));
  __pk.showMap(); return bad; }''')

test('the font is our own and nothing is loaded from other sites')('''async () => {
  await document.fonts.ready; const bad = [];
  const face = [...document.fonts].find(f => f.family.replace(/"/g, '') === 'Fredoka');
  if (!face || face.status !== 'loaded') bad.push('Fredoka is not loaded: ' + (face ? face.status : 'no @font-face'));
  const away = performance.getEntriesByType('resource').map(e => e.name).filter(u => new URL(u).origin !== location.origin);
  if (away.length) bad.push('loaded from other sites: ' + away.slice(0, 3).join(', '));
  return bad; }''')

# The map: built once, then only its nodes, pin and header are brought up to date.
test('the map shows a win when you come back to it')('''async () => { ''' + SLEEP + '''
  __pk.startLevel(0, 1, []); await __pk.begin(24); __pk.win(); await sleep(100); __pk.showMap();
  const node = n => document.querySelector(`#map .node[aria-label^="Уровень ${n},"]`), n1 = node(1), n2 = node(2), pin = document.querySelector('#map .pin'), bad = [];
  if (!n1.classList.contains('done') || !n1.querySelector('canvas') || n1.querySelectorAll('.nst svg').length !== 3) bad.push('level 1 is not shown as done: ' + n1.className);
  if (!n2.classList.contains('cur') || n2.getAttribute('aria-label').includes('закрыт')) bad.push('level 2 is not the current one: ' + n2.className);
  if (pin.style.left !== n2.style.left || pin.style.top !== n2.style.top) bad.push('the pin is not on level 2');
  if (document.querySelector('#cta').textContent !== 'Уровень 2') bad.push('button: ' + document.querySelector('#cta').textContent);
  if (document.querySelectorAll('#map .node').length !== 216 || document.querySelectorAll('#map .pin').length !== 1) bad.push('nodes or pins were added');
  return bad; }''')

# The second year: the road goes on after level 72, the gallery gets a row of years, the pictures on the buttons are painted.
YEAR = "localStorage.setItem('pk3-progress', JSON.stringify(Object.fromEntries(Array.from({length:%d}, (_, k) => [`${Math.floor(k / 12)}-${k %% 12 + 1}`, 3]))));"
PRE['after level 72 the road goes on to level 73'] = YEAR % 72
test('after level 72 the road goes on to level 73')('''async () => { ''' + SLEEP + '''
  await sleep(500); const bad = [], node = n => document.querySelector(`#map .node[aria-label^="Уровень ${n},"]`);
  if (document.querySelector('#cta').textContent !== 'Уровень 73') bad.push('button: ' + document.querySelector('#cta').textContent);
  if (!node(73).classList.contains('cur') || !node(74).classList.contains('locked')) bad.push('73: ' + node(73).className + ', 74: ' + node(74).className);
  const c = node(72).querySelector('canvas'), px = c && c.getContext('2d').getImageData(70, 54, 1, 1).data;
  if (!px || !px[3]) bad.push('the picture of level 72 is not painted');
  __pk.openGallery(); await sleep(300);
  const t = [...document.querySelectorAll('#panel .gtabs.years .gtab')].map(b => b.textContent).join(',');
  if (t !== 'Год 1,Год 2') bad.push('years in the gallery: ' + t);
  document.querySelectorAll('#panel .gtabs.years .gtab')[1].click(); await sleep(300);
  const names = [...document.querySelectorAll('#panel .gtabs:not(.years) .gtab')].map(b => b.textContent).join(',');
  if (names !== 'Рассвет,Осень,Вечер,Полночь,Снегопад,Капель,Дни') bad.push('chapters of year 2: ' + names);
  return bad; }''')

test('the title of every chapter finale fits the screen')('''async () => { ''' + SLEEP + '''
  const bad = [], panel = document.querySelector('#panel');
  for (let ch = 0; ch < 18; ch++){
    __pk.openChapterDone(ch); await sleep(20);
    const t = panel.querySelector('.ptitle b'), w = panel.offsetWidth, lines = Math.round(t.offsetHeight / (parseFloat(getComputedStyle(t).fontSize) * 1.1));
    if (w > Math.min(380, innerWidth - 28) || t.scrollWidth > w || lines > 1) bad.push(`${t.textContent}: window ${w}, title ${t.scrollWidth}, lines ${lines}`);
  }
  return bad; }''')

PRE['in the first year the gallery has no row of years'] = YEAR % 30
test('in the first year the gallery has no row of years')('''async () => { ''' + SLEEP + '''
  __pk.openGallery(0); await sleep(300); const n = document.querySelectorAll('#panel .gtab').length;
  return !document.querySelector('#panel .gtabs.years') && n === 7 ? [] : [`${n} tabs, years: ${!!document.querySelector('#panel .gtabs.years')}`]; }''')

test('coming back to the map takes under 30 ms')('''async () => { ''' + SLEEP + '''
  __pk.showMap(); const t = [];
  for (let i = 0; i < 5; i++){ await sleep(30); const a = performance.now(); __pk.showMap(); t.push(performance.now() - a); }
  t.sort((a, b) => a - b); return t[2] < 30 ? [] : [`showMap took ${t[2].toFixed(1)} ms (median of 5)`]; }''')

# Tests whose name is in AFTER run a second check after the page is reloaded.
AFTER = {}
test('a win survives a reload')('''async () => { ''' + SLEEP + SAVED + '''
  window.__c0 = saved().coins; __pk.startLevel(0, 1, []); await __pk.begin(24); __pk.win(); await sleep(100);
  sessionStorage.setItem('c0', String(window.__c0)); return []; }''')
AFTER['a win survives a reload'] = '''() => { ''' + SAVED + '''
  const s = saved(), c0 = +sessionStorage.getItem('c0'), bad = [];
  if (s.progress['0-1'] !== 3) bad.push('stars after reload: ' + s.progress['0-1']);
  if (s.coins !== c0 + 20 + 10) bad.push(`coins after reload ${s.coins}, expected ${c0 + 30}`);
  if (!document.querySelector('[aria-label^="Уровень 2"]') || document.querySelector('[aria-label^="Уровень 2"]').getAttribute('aria-label').includes('закрыт'))
    bad.push('level 2 is not open on the map');
  return bad; }'''

# The page as players open it: no ?dev. A save with level 1 done (no level popup at start) and the dev switch
# «all levels open» turned on.
PLAYER_SAVE = FRESH + "localStorage.setItem('pk3-progress', '{\"0-1\":3}'); localStorage.setItem('pk3-unlock', 'true');"
PLAYER = '''async () => { ''' + SLEEP + SAVED + '''
  const bad = [];
  if ('__pk' in window) bad.push('window.__pk is there');
  document.querySelector('#mapSettings').click(); await sleep(400);
  if (!document.querySelector('#panel .credits')) bad.push('settings did not open');
  if (document.querySelector('#panel .dev')) bad.push('the dev block is in settings');
  const n3 = document.querySelector('#map .node[aria-label^="Уровень 3,"]');
  if (!n3.classList.contains('locked')) bad.push('«all levels open» works without ?dev');
  if (saved().unlockAll !== true) bad.push('the dev switch was dropped from the save');
  return bad; }'''

# A big board on a touch phone (level 36, 16x20): it starts whole with a tip, two fingers zoom it in, then it scrolls
# with a small map; taps, drags and long presses still work; the win zooms back out. Real touches through CDP.
CELL_AT = """(free) => { const G = __pk.G, s = document.querySelector('#stage').getBoundingClientRect();
  for (let i = 0; i < G.N; i++){ if (G.st[i] !== 0) continue; const r = document.querySelectorAll('#grid .cell')[i].getBoundingClientRect();
    if (r.left > s.left + 40 && r.right < s.right - 80 && r.top > s.top + 40 && r.bottom < s.bottom - 100) return [i, r.left + r.width / 2, r.top + r.height / 2]; } return null; }"""
BOARD = """() => { const s = document.querySelector('#stage'), G = __pk.G, m = document.querySelector('#minimap');
  return {cols:G.cols, rows:G.rows, more:s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1,
    cs:parseFloat(getComputedStyle(document.querySelector('#board')).getPropertyValue('--cs')), map:!!m && !m.hidden,
    msg:document.querySelector('#msg').textContent}; }"""
async def big_board_checks(browser, url):
    ctx = await browser.new_context(viewport={'width': 375, 'height': 812}, has_touch=True, is_mobile=True)
    page = await ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto(url); await page.evaluate(FRESH + "localStorage.setItem('pk3-progress', '{\"0-1\":3}');"); await page.reload(); await page.wait_for_timeout(1200)
    await page.evaluate("__pk.startLevel(2, 12, [], 4242)"); await page.wait_for_timeout(600)
    cdp = await ctx.new_cdp_session(page); bad = []
    async def touch(x, y, moves=(), hold=0):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
        for mx, my in moves: await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': mx, 'y': my}]}); await page.wait_for_timeout(16)
        if hold: await page.wait_for_timeout(hold)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await page.wait_for_timeout(400)
    b = await page.evaluate(BOARD)
    if [b['cols'], b['rows']] != [16, 20] or b['more'] or b['map']: bad.append(f'start: {b}')
    if 'двумя пальцами' not in b['msg']: bad.append(f'no zoom tip at the start: «{b["msg"]}»')
    cx, cy = 187, 400
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': cx - 20, 'y': cy, 'id': 1}, {'x': cx + 20, 'y': cy, 'id': 2}]})
    for k in range(1, 13):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': cx - 20 - 12 * k, 'y': cy, 'id': 1}, {'x': cx + 20 + 12 * k, 'y': cy, 'id': 2}]}); await page.wait_for_timeout(16)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await page.wait_for_timeout(500)
    b = await page.evaluate(BOARD)
    if not b['more'] or not b['map'] or b['cs'] < 34: bad.append(f'after two fingers apart: {b}')
    i, x, y = await page.evaluate(CELL_AT); await touch(x, y); await page.wait_for_timeout(1200)
    if not await page.evaluate('__pk.G.started'): bad.append('a tap did not open the board')
    i, x, y = await page.evaluate(CELL_AT); await touch(x, y, [(x + 6 * k, y + 4 * k) for k in range(1, 11)])
    if await page.evaluate(f'__pk.G.st[{i}]') != 0: bad.append('a drag opened or flagged a cell')
    i, x, y = await page.evaluate(CELL_AT); await touch(x, y, hold=600)
    if await page.evaluate(f'__pk.G.st[{i}]') != 2: bad.append('a long press did not put a flag')
    await page.evaluate("__pk.win()"); await page.wait_for_timeout(900)
    b = await page.evaluate(BOARD)
    if b['more'] or b['map']: bad.append(f'the whole board is not in view before the brush: {b}')
    await ctx.close()
    return bad + [f'page error: {e}' for e in errors[:3]]

def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    # The map asks for many sprites at once; the default listen queue (5) drops some of them (connection reset).
    class Server(http.server.ThreadingHTTPServer): request_queue_size = 128; daemon_threads = True
    srv = Server(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}/index.html?dev'

async def view_checks(browser, url, vw, vh, daily):
    """All tests at one screen size, one after another in one page; returns how many failed."""
    failed = 0
    page = await browser.new_page(viewport={'width': vw, 'height': vh})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto(url); await page.evaluate(FRESH); await page.reload(); await page.wait_for_timeout(400)
    for name, js in TESTS.items():
        await page.evaluate(FRESH + PRE.get(name, '')); await page.reload(); await page.wait_for_timeout(300)
        res = await page.evaluate(js)
        if not res and name in AFTER:
            await page.reload(); await page.wait_for_timeout(300); res = await page.evaluate(AFTER[name])
        ok = not res
        failed += not ok
        print(f"{'ok  ' if ok else 'FAIL'} [{vw}x{vh}] {name}" + ('' if ok else f": {res[:3]}"), flush=True)
    daily[vw] = await page.evaluate("sessionStorage.getItem('pk-test-daily') || ''")
    await page.goto(url.replace('?dev', '')); await page.evaluate(PLAYER_SAVE); await page.reload(); await page.wait_for_timeout(300)
    res = await page.evaluate(PLAYER); failed += bool(res)
    print(f"{'FAIL' if res else 'ok  '} [{vw}x{vh}] without ?dev: no debug tools" + (f": {res[:3]}" if res else ''))
    if errors: failed += 1; print(f'FAIL [{vw}x{vh}] page errors: {errors[:5]}')
    await page.close()
    return failed

async def main():
    url = serve(); daily = {}
    exe = os.environ.get('CHROME')
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else await p.chromium.launch()
        # the phone and the desktop side by side: two pages of their own, nothing shared
        views = await asyncio.gather(view_checks(browser, url, 375, 812, daily), view_checks(browser, url, 1280, 900, daily))
        # the touch screen after them: on a busy computer the finger moves late, and a drag turns into a long press (380 ms)
        res = await big_board_checks(browser, url)
        failed = sum(views) + bool(res)
        print(f"{'FAIL' if res else 'ok  '} [375x812 touch] big board: whole at start with a tip, pinch zoom, small map, tap, drag, long press, whole at the win" + (f": {res[:3]}" if res else ''))
        await browser.close()
    same = len(set(daily.values())) == 1 and '' not in daily.values()
    failed += not same
    print(f"{'ok  ' if same else 'FAIL'} daily picture: the same board on a phone and on a desktop")
    print('all passed' if not failed else f'{failed} failed')
    sys.exit(1 if failed else 0)

asyncio.run(main())
