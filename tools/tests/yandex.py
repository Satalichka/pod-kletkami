"""Tests of the archive for Yandex Games (tools/build_yandex.py): the start, the save in the cloud, ads, the pause.

    python3 tools/tests/yandex.py            # needs Playwright, like regress.py
    python3 tools/tests/yandex.py ads        # only the tests with this in the name

Their SDK works only on their site, so /sdk.js here is a stand-in written after their documentation (December 2026): it checks
what the game does with the SDK, not the SDK itself. Its cloud lives in window.name, so it outlives a reload.
"""
import asyncio, functools, http.server, json, os, pathlib, subprocess, sys, tempfile, threading
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
SDK = r"""
(() => {
  const F = window.FAKE || {}, on = {}, wait = ms => new Promise(r => setTimeout(r, ms));
  const kept = () => { try{ return JSON.parse(window.name); }catch{ return {id:F.id || 'anna', clouds:F.clouds || {}, writes:0}; } };
  const keep = k => { window.name = JSON.stringify(k); };
  if (!window.name) keep(kept());
  const log = window.SDKLOG = [], fire = e => { log.push(e); (on[e] || []).forEach(f => f()); };
  window.FIRE = fire; window.CLOUD = () => { const k = kept(); return k.clouds[k.id]; }; window.KEPT = kept; window.KEEP = keep;
  const run = async (kind, cb) => {
    log.push(kind); const how = (window.HOW || {})[kind] || 'shown'; await wait(60);
    if (how === 'silent') return;
    if (how === 'error'){ cb.onError && cb.onError({}); cb.onClose && cb.onClose(false); return; }
    if (how === 'refused'){ cb.onClose && cb.onClose(false); return; }
    cb.onOpen && cb.onOpen(); const tell = e => { if (!window.NOPAUSE) fire(e); }; tell('game_api_pause'); log.push('open'); await wait(window.ADTIME || 300);
    if (kind === 'rewarded' && how !== 'closed') cb.onRewarded && cb.onRewarded();
    cb.onClose && cb.onClose(true); tell('game_api_resume');
  };
  const player = () => ({
    getUniqueID:() => kept().id, isAuthorized:() => false,
    getData:async () => { log.push('getData'); await wait(F.getDelay || 5); if (F.getFail) throw new Error('no cloud'); const k = kept(); return structuredClone(k.clouds[k.id] || {}); },
    setData:async (d, flush) => { log.push('setData'); const k = kept(); k.writes++; if (!window.SETFAIL) k.clouds[k.id] = structuredClone(d); keep(k); await wait(20); if (window.SETFAIL) throw new Error('refused'); }
  });
  window.YaGames = {init:async () => { log.push('init'); await wait(F.initDelay || 5); if (F.paused) setTimeout(() => fire('game_api_pause'), 1); return {
    EVENTS:{EXIT:'EXIT', HISTORY_BACK:'HISTORY_BACK', ACCOUNT_SELECTION_DIALOG_OPENED:'ACCOUNT_SELECTION_DIALOG_OPENED', ACCOUNT_SELECTION_DIALOG_CLOSED:'ACCOUNT_SELECTION_DIALOG_CLOSED'},
    environment:{i18n:{get lang(){ log.push('lang'); return 'ru'; }}}, features:{LoadingAPI:{ready:() => log.push('ready')}},
    on:(e, f) => { (on[e] = on[e] || []).push(f); return () => {}; }, off(){}, getPlayer:async () => { log.push('getPlayer'); return player(); },
    adv:{showRewardedVideo:o => { run('rewarded', o.callbacks); }, showFullscreenAdv:o => { run('full', o.callbacks); }}
  }; }};
})();"""
LIB = """const $ = s => document.querySelector(s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (f, ms = 5000) => { const t = performance.now(); while (!f()){ if (performance.now() - t > ms) throw new Error('never: ' + f); await sleep(20); } };
  const get = k => JSON.parse(localStorage.getItem(k) || 'null'), n = e => SDKLOG.filter(x => x === e).length, title = () => $('#modal').hidden ? '' : $('#panel .ptitle b').textContent;
  const btn = t => $('#modal').hidden ? undefined : [...document.querySelectorAll('#panel .pactions button')].find(b => b.textContent.includes(t)), G = () => __pk.G, bad = [], ok = (v, what) => { if (!v) bad.push(what); };
  const hit = async () => { do __pk.hitMine(G().mine.findIndex((m, i) => m && !G().st[i])); while (!G().over); await until(() => title() === 'Ещё одна жизнь?'); };
  const level = async (ch, l) => { __pk.startLevel(ch, l, []); await __pk.begin(Math.floor(G().N / 2)); };
  const win = async () => { __pk.win(); await until(() => btn('Дальше'), 9000); };"""
def done(n, **more): return dict(v=2, progress={f'{k // 12}-{k % 12 + 1}': 3 for k in range(n)}, coins=100, hints=0, tut=True, lots={}, **more)
def cloud(save, rev='r1', id='anna', **more): return {id: {'pk-save': save, 'rev': rev, **more}}

TESTS = []
def test(name, js, fake=None, local=None, setup='', then=None, sdk=True, wait=True, search='?dev'):
    TESTS.append(dict(name=name, js=js, fake=fake or {}, local=local or {}, setup=setup, then=then, sdk=sdk, wait=wait, search=search))

# --- start
test('start: the SDK, the language, the cloud, then the game, and ready once it is drawn', """
  await until(() => n('ready')); await sleep(300); const order = SDKLOG.filter(x => x !== 'setData');
  ok(order.join() === 'init,lang,getPlayer,getData,ready', 'order: ' + order); ok($('#cta').textContent === 'Уровень 1', 'the map is not there: ' + $('#cta').textContent);
  await until(() => CLOUD()); ok(CLOUD()['pk-save'].coins === 60, 'the first save is not in the cloud'); ok(get('pk-cloud').id === 'anna', 'no mark');""")
test('start: a player of the game sees no debug tools', "await until(() => n('ready')); ok(!window.__pk, 'window.__pk'); __ok = 1;", search='')
test('start: no SDK (blocked or down): the game runs, no ads and no placeholder', """
  await until(() => $('#cta').textContent === 'Уровень 15'); await level(1, 1); await hit(); ok(!btn('рекламу'), 'an ad is offered'); ok(btn('+1 за'), 'no offer for coins');
  ok(!$('.ad-stub'), 'placeholder');""", sdk=False, local={'pk-save': done(14)}, wait=False)
test('start: the SDK does not answer for long: the game starts, and says ready when it does', """
  const t = performance.now(); await until(() => window.__pk, 12000); ok(!n('lang'), 'started after the SDK'); await until(() => n('ready'), 9000); ok(n('ready') === 1, 'ready ' + n('ready'));""",
  fake={'initDelay': 10500}, wait=False)
test('start: under the ad of the platform the game is silent, then it sounds', """
  await until(() => window.__pk); $('#mapSettings').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); await sleep(100); ok(!__pk.mus.timer, 'music under the ad');
  FIRE('game_api_resume'); $('#mapSettings').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); await sleep(100); ok(__pk.mus.timer, 'no music after the ad');""", fake={'paused': True})

# --- cloud
STAT = {'v': 1, 'from': {'day': '2026-12-01', 'coins': 60, 'done': 0}, 'rows': {'0-1': {'tries': 7}}}
test('cloud: a new device goes on from the cloud, counters too', """
  ok($('#cta').textContent === 'Уровень 31', 'the map is at ' + $('#cta').textContent); ok(get('pk-save').coins === 777, 'coins ' + get('pk-save').coins);
  ok(get('pk-stats').rows['0-1'].tries === 7, 'counters'); ok(get('pk-cloud').id === 'anna', 'mark');""",
  fake={'clouds': cloud({**done(30), 'coins': 777}, **{'pk-stats': STAT})})
test('cloud: what was saved here and not sent stays and is sent', """
  ok($('#cta').textContent === 'Уровень 13', 'the map is at ' + $('#cta').textContent); await until(() => CLOUD().rev !== 'r1');
  ok(Object.keys(CLOUD()['pk-save'].progress).length === 12, 'the cloud was not brought up to date'); await until(() => !get('pk-cloud').dirty); ok(get('pk-cloud').rev === CLOUD().rev, 'mark');""",
  fake={'clouds': cloud(done(10))}, local={'pk-save': done(12), 'pk-cloud': {'id': 'anna', 'rev': 'r1', 'dirty': True}})
test('cloud: a version sent without an answer is ours', "ok($('#cta').textContent === 'Уровень 11' && get('pk-save').coins === 5, 'the map is at ' + $('#cta').textContent + ', coins ' + get('pk-save').coins);",
  fake={'clouds': cloud(done(10), rev='r2')}, local={'pk-save': {**done(10), 'coins': 5}, 'pk-cloud': {'id': 'anna', 'rev': 'r1', 'sent': 'r2', 'dirty': True}})
test('cloud: played on another device since', "ok($('#cta').textContent === 'Уровень 21', 'the map is at ' + $('#cta').textContent);",
  fake={'clouds': cloud(done(20), rev='r5')}, local={'pk-save': done(12), 'pk-cloud': {'id': 'anna', 'rev': 'r1', 'dirty': False}})
test('cloud: both went on, more stars win: here', "ok($('#cta').textContent === 'Уровень 26', 'the map is at ' + $('#cta').textContent); await until(() => Object.keys(CLOUD()['pk-save'].progress).length === 25);",
  fake={'clouds': cloud(done(20), rev='r5')}, local={'pk-save': done(25), 'pk-cloud': {'id': 'anna', 'rev': 'r1', 'dirty': True}})
test('cloud: both went on, more stars win: there', "ok($('#cta').textContent === 'Уровень 21', 'the map is at ' + $('#cta').textContent);",
  fake={'clouds': cloud(done(20), rev='r5')}, local={'pk-save': done(15), 'pk-cloud': {'id': 'anna', 'rev': 'r1', 'dirty': True}})
test('cloud: another player in the same browser gets their own save', "ok($('#cta').textContent === 'Уровень 6', 'the map is at ' + $('#cta').textContent); await sleep(600); ok(!KEPT().clouds.boris, 'wrote for the other player');",
  fake={'clouds': cloud(done(5))}, local={'pk-save': done(40), 'pk-cloud': {'id': 'boris', 'rev': 'b1', 'dirty': True}})
test('cloud: signing in and picking the save of the account', """
  for (let w = -1; w !== KEPT().writes;){ w = KEPT().writes; await sleep(4300); }   __pk.setStreak(1); FIRE('ACCOUNT_SELECTION_DIALOG_OPENED'); await sleep(900); ok(CLOUD()['pk-save'].streak !== 1, 'wrote while the player was choosing');
  const k = KEPT(); k.id = 'account'; k.clouds.account = {rev:'a1', 'pk-save':{...k.clouds.anna['pk-save'], coins:4242}}; KEEP(k); setTimeout(() => FIRE('ACCOUNT_SELECTION_DIALOG_CLOSED'), 50);""",
  fake={'clouds': cloud(done(5))}, then="await until(() => window.__pk && n('ready')); ok(get('pk-save').coins === 4242 && get('pk-cloud').id === 'account', 'not the save of the account: ' + localStorage.getItem('pk-save'));")
test('cloud: out of reach at the start: played from here, and the cloud is not written over', """
  await level(0, 2); __pk.win(); await sleep(1500); ok(!n('setData'), 'wrote over a cloud nobody has read'); ok(get('pk-save').progress['0-2'], 'not saved here');""", fake={'getFail': True, 'clouds': cloud(done(30))})
test('cloud: answers too late: left alone, the next start takes it', """
  await until(() => window.__pk, 12000); __pk.setStreak(1); await until(() => n('ready'), 5000); await sleep(200); __pk.setStreak(2); await sleep(1000); ok(!n('setData'), 'wrote over it'); ok(Object.keys(CLOUD()['pk-save'].progress).length === 30, 'the cloud has changed');
  ok(get('pk-save').streak === 2 && !Object.keys(get('pk-save').progress).length, 'the save under the running game was replaced');""",
  fake={'getDelay': 9500, 'clouds': cloud(done(30))}, wait=False)
test('cloud: a win is there in a second, a crowd of saves is one write', """
  await until(() => CLOUD()); await sleep(4200); const w = KEPT().writes; await level(0, 2); const t = performance.now(); __pk.win(); await until(() => CLOUD()['pk-save'].progress['0-2']);
  ok(performance.now() - t < 1000, `after ${performance.now() - t} ms`); for (let k = 0; k < 60; k++){ __pk.setStreak(k); await sleep(50); }
  await until(() => CLOUD()['pk-save'].streak === 59, 6000); ok(KEPT().writes - w <= 3, `${KEPT().writes - w} writes`);""")
test('cloud: a write is refused: tried again, nothing is lost here', """
  await until(() => CLOUD()); await sleep(300); window.SETFAIL = 1; __pk.setStreak(3); await sleep(4600); ok(n('setData') === 2, 'writes ' + n('setData')); ok(get('pk-cloud').dirty, 'taken for sent'); ok(get('pk-save').streak === 3, 'lost here');
  __pk.setStreak(4); await sleep(1000); ok(n('setData') === 2, 'hurries after a refusal'); Object.defineProperty(document, 'hidden', {get:() => true, configurable:true}); window.SETFAIL = 0; document.dispatchEvent(new Event('visibilitychange')); await sleep(200);
  ok(CLOUD()['pk-save'].streak === 4, 'not sent on leaving'); ok(!get('pk-cloud').dirty, 'mark');""")
test('cloud: a browser without localStorage', """
  ok($('#cta').textContent === 'Уровень 31', 'the map is at ' + $('#cta').textContent); __pk.setStreak(2); await until(() => CLOUD()['pk-save'].streak === 2, 6000);
  ok(Object.keys(CLOUD()['pk-save'].progress).length === 30, 'the cloud: ' + JSON.stringify(CLOUD()['pk-save']));""",
  fake={'clouds': cloud(done(30))}, setup="Object.defineProperty(window, 'localStorage', {get(){ throw new DOMException('denied', 'SecurityError'); }});")
test('cloud: a save from a newer version of the game is not written over', """
  __pk.setStreak(5); await sleep(1200); ok(CLOUD().rev === 'r1' && !n('setData'), 'written over');""", fake={'clouds': cloud({**done(30), 'v': 99})}, local={'pk-save': done(40), 'pk-cloud': {'id': 'anna', 'rev': 'r0', 'dirty': True}})

# --- ads
P = {'pk-save': done(30), 'pk-cloud': {'id': 'anna', 'rev': 'r1', 'dirty': False}}
C = {'clouds': cloud(done(30))}
test('ads: a life for an ad watched to the end; silence and no clock meanwhile', """
  document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); await sleep(60); ok(__pk.mus.timer, 'no music to begin with'); window.ADTIME = 1500; window.NOPAUSE = 1;
  await level(1, 1); await hit(); const time = G().elapsed; btn('рекламу').click(); ok($('.ad-wait'), 'nothing covers the window'); await until(() => n('open')); await sleep(300);
  ok(!__pk.mus.timer, 'music under the ad'); await sleep(700); ok(G().over, 'the life came before the end'); await until(() => !G().over); ok(G().hearts === 1, 'lives'); ok(!$('.ad-wait'), 'still covered'); ok(G().elapsed === time, 'the clock ran'); await sleep(100); ok(__pk.mus.timer, 'no music after');""", fake=C, local=P)
test('ads: closed early, no life, the window stays', """
  window.HOW = {rewarded:'closed'}; await level(1, 1); await hit(); btn('рекламу').click(); await until(() => n('game_api_resume')); await sleep(100);
  ok(G().over && title() === 'Ещё одна жизнь?', 'window: ' + title()); ok(!$('.ad-note'), 'a note about a failure'); ok(btn('рекламу') === document.activeElement, 'focus is lost'); window.HOW = {}; btn('рекламу').click(); await until(() => !G().over);""", fake=C, local=P)
test('ads: no ad came: a note, the window stays', """
  window.HOW = {rewarded:'error'}; await level(1, 1); await hit(); btn('рекламу').click(); await until(() => $('.ad-note')); ok(G().over && title() === 'Ещё одна жизнь?' && !$('.ad-wait'), 'window: ' + title());
  const r = $('.ad-note').getBoundingClientRect(); ok(r.left >= 0 && r.right <= innerWidth && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === $('.ad-note'), 'the note is not seen'); await sleep(3200); ok(!$('.ad-note'), 'the note stays');""", fake=C, local=P)
test('ads: Yandex had no ad to show and said no error: a note too', """
  window.HOW = {rewarded:'refused'}; await level(1, 1); await hit(); btn('рекламу').click(); await until(() => $('.ad-note')); ok(G().over && title() === 'Ещё одна жизнь?' && !$('.ad-wait'), 'window: ' + title());""", fake=C, local=P)
test('ads: while an ad is loading nothing under it can be pressed', """
  window.HOW = {rewarded:'silent'}; await level(1, 1); await hit(); btn('рекламу').click(); const b = btn('Сдаться').getBoundingClientRect();
  ok(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).closest('.ad-wait'), 'the button under it can be pressed'); await sleep(500); ok(n('rewarded') === 1, 'asked twice');
  await until(() => $('.ad-note'), 21000); ok(!$('.ad-wait') && title() === 'Ещё одна жизнь?', 'the player is stuck');""", fake=C, local=P)
test('ads: a hint for an ad', """
  await level(1, 1); G().free = 0; __pk.useHint(); await until(() => btn('рекламу')); btn('рекламу').click(); await until(() => G().hintsUsed === 1); ok(get('pk-save').hints === 0, 'hints ' + get('pk-save').hints);""", fake=C, local=P)
test('ads: between levels, after a win from level 8 on, and not twice in a minute', """
  await level(0, 7); await win(); btn('Дальше').click(); await sleep(400); ok(!n('full'), 'after level 7');
  await level(0, 8); await win(); btn('Дальше').click(); btn('Дальше') && btn('Дальше').click(); await until(() => n('open')); ok(!$('#modal').hidden, 'the next level is already there'); await until(() => $('#mapScreen').classList.contains('active')); ok(n('full') === 1, 'asked ' + n('full'));
  await level(0, 9); await win(); btn('Дальше').click(); await sleep(300); ok(n('full') === 1, 'twice in a minute'); ok($('#mapScreen').classList.contains('active'), 'stuck in the window');""", fake=C, local=P)
test('ads: between levels, none right after an ad for a life', """
  await level(1, 1); await hit(); btn('рекламу').click(); await until(() => !G().over); await win(); btn('Дальше').click(); await sleep(300); ok(!n('full'), 'an ad after an ad'); ok($('#mapScreen').classList.contains('active'), 'stuck');""", fake=C, local=P)
for how in ('refused', 'error', 'silent'):
    test(f'ads: between levels, {how}: the game goes on', """
  window.HOW = {full:'%s'}; await level(1, 1); await win(); const t = performance.now(); btn('Дальше').click(); await until(() => $('#mapScreen').classList.contains('active'), 2600); ok(n('full') === 1, 'not asked');
  await sleep(2200); ok($('#mapScreen').classList.contains('active') || title(), 'moved on twice');""" % how, fake=C, local=P)

# --- pause
test('pause: the clock and the sound stop with the platform', """
  document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); await level(1, 1); await sleep(700); ok(G().elapsed > 300, 'the clock does not run'); FIRE('game_api_pause'); await sleep(300); const t = G().elapsed; ok(!__pk.mus.timer, 'music');
  await sleep(900); ok(G().elapsed === t, 'the clock runs'); FIRE('game_api_resume'); await sleep(700); ok(G().elapsed > t && G().elapsed - t < 1300, `after the pause ${G().elapsed - t} ms`); ok(__pk.mus.timer, 'no music after');""", fake=C, local=P)

def serve(folder):
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    class Server(http.server.ThreadingHTTPServer): request_queue_size = 128; daemon_threads = True
    srv = Server(('127.0.0.1', 0), functools.partial(H, directory=folder)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}/index.html'

async def run(browser, url, t, gate):
    async with gate:
        ctx = await browser.new_context(viewport={'width': 375, 'height': 812}); page = await ctx.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        async def sdk(route): await (route.fulfill(content_type='text/javascript', body=SDK) if t['sdk'] else route.abort())
        await page.route('**/sdk.js', sdk)
        put = ''.join(f'localStorage.setItem({json.dumps(k)}, {json.dumps(json.dumps(v))});' for k, v in t['local'].items())
        # what this browser holds before the first visit; a reload finds what the game has left
        await page.add_init_script(f"window.FAKE = {json.dumps(t['fake'])}; if (!window.name){{ {put} }} {t['setup']}")
        res = []
        try:
            await page.goto(url + t['search'])
            if t['wait']: await page.wait_for_function("window.SDKLOG && SDKLOG.includes('ready')", timeout=40000)   # a busy computer starts four pages at once slowly
            body = lambda js: '(async () => { ' + LIB.replace("G = () => __pk.G", "G = () => window.__pk.G") + ' let __ok = 0; ' + js + ' return bad; })()'
            res = await page.evaluate(body(t['js']))
            if t['then']:
                await page.wait_for_timeout(600); res += await page.evaluate(body(t['then']))
        except Exception as e: res = [str(e).split('\n')[0]]
        res += [f'page error: {e}' for e in errors[:3]]
        print(('ok   ' if not res else 'FAIL ') + t['name'] + ('' if not res else f': {res[:4]}'), flush=True)
        await ctx.close(); return bool(res)

async def main():
    only = ' '.join(sys.argv[1:]); tests = [t for t in TESTS if only in t['name']]
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, 'site'); subprocess.run([sys.executable, str(ROOT/'tools/build_yandex.py'), '--here', out], check=True)
        url = serve(out); exe = os.environ.get('CHROME'); gate = asyncio.Semaphore(3)
        async with async_playwright() as p:
            browser = await p.chromium.launch(executable_path=exe) if exe else await p.chromium.launch()
            failed = sum(await asyncio.gather(*[run(browser, url, t, gate) for t in tests])); await browser.close()
    if not tests: sys.exit('no test with this in the name')
    print('all passed' if not failed else f'{failed} of {len(tests)} failed'); sys.exit(1 if failed else 0)

asyncio.run(main())
