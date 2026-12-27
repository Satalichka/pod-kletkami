/* «Под клетками» — the board: start, input, flood fill, hints, tutorial, win/lose, HUD, timer, board effects. */
import * as E from '../engine.js';
import * as L from '../levels.js';
import {$, $$, circ, fmtTime, pick, reduceMotion, rnd, rrect, shade} from './util.js';
import {renderCoins, showFound, syncCoins} from './economy.js';
import {adReady, showAd} from './ads.js';
import {paused} from './platform.js';
import {BLOTS, GHOSTS, I, INK} from './icons.js';
import {AD_REVIVES, BLOT, BOOST_FROM, CUPS, FLAG, HIDDEN, OPEN, PRICES, dailyCfg, dayTitle, gnum, levelCfg} from './config.js';
import {confetti} from './fx.js';
import {cupTier, monthDone, openCalendar, openChest, openGallery, openLose, openPause, openRevive, openSettings, openShop, openWin} from './screens.js';
import {dailyArt, levelArt, levelName, paintArt} from './art.js';
import {endSession, later, onSessionEnd, session} from './session.js';
import {freeBoosts, isDone, key, persist, save, starsEarned, starsOf} from './save.js';
import {genWorkerGet, generateAsync} from './gen.js';
import {tally} from './stats.js';
import {musicChapter, musicDuck, sBoom, sBrush, sCascade, sClick, sFlag, sHint, sNudge, sPop, sWin} from './audio.js';
import {PLUS, closePopup} from './ui.js';
import {renderSide, showScreen} from './map.js';
import {drawMinimap} from './minimap.js';

export let mode = 'dig', G = null, NB = [], cells = [];
const board = $('#board'), grid = $('#grid'), pic = $('#pic'), mask = $('#mask'), fxc = $('#fx');
const pctx = pic.getContext('2d'), mctx = mask.getContext('2d'), fctx = fxc.getContext('2d');
export const gameActive = () => $('#gameScreen').classList.contains('active');
/* =========================================================
   FX
   ========================================================= */
let parts = [], fxRun = false, fxW = 0, fxH = 0, CS = 30;
function fxStart(){ if (!fxRun){ fxRun = true; requestAnimationFrame(fxTick); } }
function fxTick(){
  fctx.clearRect(0, 0, fxW, fxH);
  parts = parts.filter(p => p.life > 0);
  for (const p of parts){ p.life--; p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy;
    fctx.fillStyle = p.col.replace('A', Math.min(1, p.life / p.max * 1.6).toFixed(3)); circ(fctx, p.x, p.y, p.size); fctx.fill(); }
  if (parts.length) requestAnimationFrame(fxTick); else { fxRun = false; fctx.clearRect(0, 0, fxW, fxH); }
}
function burst(n, make){ if (reduceMotion) return; for (let i = 0; i < n; i++) parts.push(make(i)); fxStart(); }
const cellXY = i => [(i % G.cols + .5) * CS, (Math.floor(i / G.cols) + .5) * CS];
function fxHit(i){ const [x, y] = cellXY(i);
  burst(24, () => { const a = rnd(0, 6.28), v = rnd(1, 4.5); return {x, y, vx:Math.cos(a) * v, vy:Math.sin(a) * v - 1, g:.18, drag:.96, life:rnd(30, 55) | 0, max:55, size:rnd(1.5, CS * .13), col:`rgba(${pick(Math.random, ['37,48,122','20,26,74','75,92,192'])},A)`}; }); }
function fxWin(){ const cols = ['224,83,61','53,87,212','43,140,94','242,181,42','116,69,196','240,122,156'];
  burst(80, () => ({x:rnd(fxW * .1, fxW * .9), y:fxH + 10, vx:rnd(-2, 2), vy:-rnd(fxH / 70, fxH / 45), g:.22, drag:.99, life:rnd(60, 100) | 0, max:100, size:rnd(3, 7), col:`rgba(${pick(Math.random, cols)},A)`})); }
// A safe hidden cell a careful player could deduce from the visible numbers, with the numbers that prove it.
function deducibleSafe(){
  const k = new Int8Array(G.N);
  // the engine's codes: 0 unknown, 1 open, 2 a blot the player knows (hit, or flagged by a booster)
  for (let i = 0; i < G.N; i++) k[i] = G.st[i] === OPEN ? 1 : G.st[i] === BLOT || G.given.has(i) ? 2 : 0;
  return E.deducibleSafe(G.grid, G.adj, k);
}
/* =========================================================
   Board layout & painting
   ========================================================= */
/* A board is shown whole at first. A big one has small cells then: two fingers (or Ctrl and the wheel) zoom in up to
   ZOOM_MAX, and the zoomed board scrolls under the head and the foot, with a small map of the whole board in a corner.
   Below FINGER_CS a cell is small for a finger: the start message says the board can be zoomed. */
const ZOOM_MAX = 52, FINGER_CS = 34;
let paintedKey = '', fitCS = 30;
const stage = $('#stage');
const sizeBoard = () => { board.style.width = CS * G.cols + 'px'; board.style.height = CS * G.rows + 'px'; board.style.setProperty('--cs', CS + 'px'); };
function fitBoard(){
  if (!G) return;
  const st = stage, cs = getComputedStyle(st);
  const aw = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 22;
  const ah = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 28;
  if (aw <= 0 || ah <= 0) return;
  fitCS = Math.max(14, Math.min(64, Math.floor(Math.min(aw / G.cols, ah / G.rows))));
  CS = Math.min(64, Math.max(fitCS, G.zoomCS || 0));
  const W = CS * G.cols, H = CS * G.rows;
  sizeBoard();
  const dpr = Math.min(window.devicePixelRatio || 1, 2), pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (fxc.width !== pw || fxc.height !== ph){ fxc.width = pw; fxc.height = ph; mask.width = pw; mask.height = ph; }
  fctx.setTransform(dpr, 0, 0, dpr, 0, 0); mctx.setTransform(dpr, 0, 0, dpr, 0, 0); fxW = W; fxH = H;
  const k = `${G.artKey}|${pw}|${ph}`;
  if (k !== paintedKey){ pic.width = pw; pic.height = ph; paintArt(pctx, pw, ph, G.art); paintedKey = k; }
  const small = fitCS < FINGER_CS;
  if (small !== G.small){ G.small = small; if (!G.started && !G.tut) say(startMsg(), true); }
  if (G.tut) tutPlace();
  minimap();
}
const minimap = () => drawMinimap(stage, board, G);
// The part of the board on screen, in board pixels.
function visiblePart(){
  const b = board.getBoundingClientRect(), r = stage.getBoundingClientRect();
  const x0 = Math.max(0, r.left - b.left), x1 = Math.min(b.width, r.right - b.left), y0 = Math.max(0, r.top - b.top), y1 = Math.min(b.height, r.bottom - b.top);
  return {x0, x1, y0, y1};
}
// Scroll so these cells (a hint and the numbers that prove it) are in view. Returns how long it takes.
function scrollToCells(list){
  const xs = list.map(i => i % G.cols), ys = list.map(i => Math.floor(i / G.cols));
  const x0 = Math.min(...xs) * CS, x1 = (Math.max(...xs) + 1) * CS, y0 = Math.min(...ys) * CS, y1 = (Math.max(...ys) + 1) * CS;
  const b = board.getBoundingClientRect(), r = stage.getBoundingClientRect(), m = 10;
  if (b.left + x0 >= r.left + m && b.left + x1 <= r.right - m && b.top + y0 >= r.top + m && b.top + y1 <= r.bottom - m) return 0;
  stage.scrollTo({left:stage.scrollLeft + b.left + (x0 + x1) / 2 - (r.left + r.width / 2), top:stage.scrollTop + b.top + (y0 + y1) / 2 - (r.top + r.height / 2), behavior:reduceMotion ? 'auto' : 'smooth'});
  return reduceMotion ? 0 : 450;
}
// Zoom to cell size cs keeping the board point under (mx, my) on screen in place. Pictures stretch until commit.
function zoomAt(cs, mx, my, commit){
  const b0 = board.getBoundingClientRect(), fx = (mx - b0.left) / CS, fy = (my - b0.top) / CS;
  CS = Math.max(fitCS, Math.min(ZOOM_MAX, cs));
  if (commit){ G.zoomCS = Math.round(CS); fitBoard(); } else sizeBoard();
  const b = board.getBoundingClientRect(); stage.scrollLeft += b.left - (mx - fx * CS); stage.scrollTop += b.top - (my - fy * CS);
  minimap(); if (G.tut) tutPlace();
}
// Before the brush the whole board comes back into view, so the whole picture shows. Returns how long it takes.
function zoomToFit(){
  if (CS <= fitCS) return 0;
  const fr = $('#stage .frame'), a = fr.getBoundingClientRect();
  G.zoomCS = fitCS; fitBoard();
  if (reduceMotion) return 0;
  const b = fr.getBoundingClientRect();
  fr.style.transformOrigin = '0 0'; fr.style.transition = 'none';
  fr.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`;
  void fr.offsetWidth; fr.style.transition = 'transform .55s cubic-bezier(.3,0,.2,1)'; fr.style.transform = '';
  later(600, () => { fr.style.transition = ''; fr.style.transformOrigin = ''; minimap(); });   // while it shrinks the board still counts as wider
  return 650;
}
new ResizeObserver(() => fitBoard()).observe($('#stage'));
/* =========================================================
   Game flow
   ========================================================= */
let brushTok = 0, lastAct = 0, coachShown = false, msgT = 0, lastTick = performance.now();
const START_MSG = 'Нажмите на любую клетку';
// One line even on a 320 px phone (longer text is cut with «…»).
const ZOOM_MSG = matchMedia('(pointer: coarse)').matches ? 'Увеличьте поле двумя пальцами' : 'Увеличьте поле: Ctrl и колёсико';
const startMsg = () => G && G.small ? ZOOM_MSG : START_MSG;
function say(text, sticky){
  const m = $('#msg'); m.textContent = text || ''; m.classList.toggle('show', !!text);
  m.classList.remove('pop'); void m.offsetWidth; if (text) m.classList.add('pop');
  clearTimeout(msgT); if (!sticky && text) msgT = setTimeout(() => say(G && !G.started ? startMsg() : '', true), 1800);
}
// A board comes either from a chapter level or from a calendar day.
// `seed` is for tests and for replaying a reported board; players always get a random one.
export function startLevel(ch, lvl, boost = [], seed = null){
  startBoard({kind:'level', ch, lvl, cfg:levelCfg(ch, lvl), art:levelArt(ch, lvl), artKey:key(ch, lvl), name:levelName(ch, lvl),
              title:`Уровень ${gnum(ch, lvl)}`, fresh:!isDone(ch, lvl), boost, seed});
}
export function startDaily(dk){
  const cfg = dailyCfg(dk), first = L.dailyStart(cfg);
  startBoard({kind:'daily', dk, cfg, seed:E.hashStr('daily-' + dk), art:dailyArt(dk), artKey:'d' + dk, name:`Картина дня, ${dayTitle(dk)}`, title:dayTitle(dk), fresh:false, boost:[]});
  // Everyone starts from the same opening, so everyone solves the same board.
  begin(first).then(ok => { if (ok){ showOpened(floodReveal(first)); after(); } });
}
// Starting over keeps only the free streak boosters (paid ones were spent on the last try).
export function restartCurrent(){
  if (G.kind === 'daily') startDaily(G.dk);
  else startLevel(G.ch, G.lvl, G.lvl >= BOOST_FROM || G.ch ? freeBoosts() : []);
}
function startBoard(spec){
  endSession(); closePopup(true);
  const cfg = spec.cfg, boost = new Set(spec.boost), N = cfg.cols * cfg.rows, eff = {...cfg, hearts:cfg.hearts + boost.has('life'), free:cfg.free + boost.has('hint')};
  G = {...spec, boost, cfg, eff, rows:cfg.rows, cols:cfg.cols, M:cfg.mines, N, mine:new Uint8Array(N), adj:new Int8Array(N), st:new Uint8Array(N),
       given:new Set(), grid:E.makeGrid(cfg.rows, cfg.cols), seed:spec.seed != null ? spec.seed : E.randomSeed(), pending:false,
       started:false, over:false, won:false, hearts:eff.hearts, free:eff.free, hintsUsed:0, mistakes:0, elapsed:0, first:-1, adv:0,
       coinCells:new Set(), coinsFound:0, revives:0, adRevives:0, streakBefore:null,
       // coins lie under the cells only of a board not won yet
       paid:spec.kind === 'daily' ? !save.daily[spec.dk] : spec.fresh, zoomCS:0, small:false};
  G.row = !G.paid ? 'again' : G.kind === 'daily' ? 'daily' : key(G.ch, G.lvl);   // the row of the counters, stats.js
  NB = G.grid.NB; genWorkerGet();
  const pal = spec.art.pal, gs = $('#gameScreen');
  gs.style.setProperty('--g1', pal.sky[1]); gs.style.setProperty('--g2', shade(pal.hills[2], -.1));
  const sub = $('#gSub');
  sub.textContent = spec.kind === 'daily' ? 'Картина дня' : ['', 'Сложный', 'Очень сложный'][cfg.tier];
  sub.className = cfg.tier === 1 ? 'hard' : cfg.tier === 2 ? 'vhard' : '';
  paintBackdrop(spec.art);
  $('#gLevel').textContent = spec.title;
  $('#msg').classList.remove('tut'); $('.msg-slot').classList.remove('tall');
  G.tut = spec.kind === 'level' && spec.ch === 0 && spec.lvl === 1 && !tutDone ? {} : null;
  resetView();
  showScreen('game');
  musicChapter(spec.kind === 'level' ? spec.ch : 0);
  if (G.tut){ setMode('dig'); requestAnimationFrame(() => requestAnimationFrame(tutUpdate)); }
  requestAnimationFrame(fitBoard);
}
function resetView(){
  brushTok++; parts = [];
  grid.style.setProperty('--cols', G.cols); grid.style.setProperty('--rows', G.rows);
  grid.style.opacity = ''; grid.innerHTML = ''; cells = [];
  mask.style.transition = 'none'; mask.style.opacity = '0'; mctx.clearRect(0, 0, mask.width, mask.height);
  // Tiles differ slightly in tint; the tints come from the board's seed, so the same board always looks the same.
  const frag = document.createDocumentFragment(), tint = E.mulberry32(G.seed ^ 0x5bd1e995);
  for (let i = 0; i < G.N; i++){ const el = document.createElement('div'); el.className = 'cell'; el.dataset.i = i; el.style.setProperty('--tb', (.95 + tint() * .1).toFixed(3)); frag.appendChild(el); cells.push(el); }
  grid.appendChild(frag);
  board.classList.remove('won'); board.querySelectorAll('.spot,.target,.proof').forEach(e => e.remove());
  lastAct = performance.now(); coachShown = false; hideNudge(); prevHearts = G.hearts;
  say(START_MSG, true);
  updateHUD();
}
function renderCell(i, delay = 0){
  const el = cells[i], s = G.st[i];
  el.style.setProperty('--d', delay + 'ms');
  el.classList.toggle('open', s === OPEN || s === BLOT);
  el.classList.toggle('num', s === OPEN && G.adj[i] > 0);
  el.classList.toggle('given', s === FLAG && G.given.has(i));
  el.classList.remove('done', 'ready', 'reveal', 'wrong');
  if (s === OPEN) el.innerHTML = G.adj[i] ? `<span class="n n${G.adj[i]}">${G.adj[i]}</span>` : '';
  else if (s === FLAG) el.innerHTML = `<span class="ic">${I.flag}</span>`;
  else if (s === BLOT) el.innerHTML = `<span class="ic">${BLOTS[i % BLOTS.length]}</span>`;
  else el.innerHTML = '';
}
function floodReveal(i){
  const out = [], q = [[i, 0]], seen = new Set([i]);
  for (let h = 0; h < q.length; h++){
    const [x, d] = q[h];
    if (G.st[x] !== HIDDEN || G.mine[x]) continue;
    G.st[x] = OPEN; out.push([x, d]);
    if (G.adj[x] === 0) for (const y of NB[x]) if (!seen.has(y) && G.st[y] === HIDDEN){ seen.add(y); q.push([y, d + 1]); }
  }
  return out;
}
export function showOpened(list){
  const step = reduceMotion ? 0 : 30; let maxd = 0;
  for (const [i, d] of list){
    const del = Math.min(d * step, 900); maxd = Math.max(maxd, d); renderCell(i, del);
    if (G.coinCells.has(i)){ G.coinCells.delete(i); G.coinsFound += 2; showFound(2, cells[i], del + 150); }
  }
  if (list.length) sCascade(maxd + 1, step || 40);
}
export function hitMine(i){
  G.st[i] = BLOT; G.hearts--; G.mistakes++; tally(G.row, {blots:1});
  renderCell(i); sBoom(); fxHit(i);
  if (!reduceMotion){ board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
  if (navigator.vibrate) try{ navigator.vibrate(60); }catch(e){}
  if (G.hearts > 0) say(G.hearts === 1 ? 'Клякса! Осталась одна жизнь' : 'Клякса! Минус одна жизнь');
  updateHUD();
  if (G.hearts <= 0) lose();
}
// The first tap: build the board around it. Resolves true when the board is ready, false if the player left meanwhile.
export async function begin(i){
  if (G.started || G.pending) return false;
  const g = G; g.pending = true;
  const r = await generateAsync({rows:g.rows, cols:g.cols, mines:g.M, first:i, wide:g.boost.has('wide'), minAdv:g.cfg.minAdv, maxAdv:g.cfg.maxAdv, seed:g.seed,
    ...(g.kind === 'daily' ? {maxTries:L.DAILY_TRIES, budgetMs:Infinity} : {budgetMs:1500})});
  if (G !== g) return false;
  g.pending = false; g.first = i; g.mine = r.mine; g.adj = r.adj; g.adv = r.adv; g.M = r.mines;
  if (r.short || r.relaxed) console.warn(`[pk] board easier than planned (seed ${g.seed}, first ${i}): adv ${r.adv} < ${g.cfg.minAdv}${r.relaxed ? ', relaxed' : ''}, ${g.cols}x${g.rows}, ${g.M} blots`);
  // Coins under cells and bonus flags are placed from the board's seed too: the same board is the same game.
  const banned = new Set([i, ...NB[i]]), c = [], rng = E.mulberry32(g.seed ^ 0x27d4eb2f);
  for (let k = 0; k < G.N; k++) if (!G.mine[k] && !banned.has(k)) c.push(k);
  for (let k = 0; G.paid && k < G.cfg.coins && c.length; k++) G.coinCells.add(c.splice(Math.floor(rng() * c.length), 1)[0]);
  G.started = true; lastTick = performance.now(); tally(G.row, {tries:1});
  say('', true); updateHUD();
  if (G.boost.has('flags')){
    const r0 = Math.floor(i / G.cols), c0 = i % G.cols, ms = [];
    for (let k = 0; k < G.N; k++) if (G.mine[k]) ms.push([k, Math.hypot(Math.floor(k / G.cols) - r0, k % G.cols - c0) + rng() * 1.5]);
    ms.sort((a, b) => a[1] - b[1]).slice(0, 3).forEach(([k], n) => { G.given.add(k); G.st[k] = FLAG; later(500 + n * 220, () => { renderCell(k); sFlag(true); }); });
  }
  return true;
}
export function act(){ lastAct = performance.now(); coachShown = false; hideNudge(); }
function primary(i){
  if (!G || G.over || G.pending || hinting) return;
  if (G.tut && mode === 'dig' && !tutAllow('open', i)) return;
  act();
  const s = G.st[i];
  if (mode === 'flag' && (s === HIDDEN || s === FLAG)){ if (G.started) toggleFlag(i); else say('Сначала откройте первую клетку'); return; }
  if (s === HIDDEN){
    if (!G.started){ begin(i).then(ok => { if (ok){ showOpened(floodReveal(i)); after(); } }); return; }
    if (G.mine[i]) hitMine(i); else showOpened(floodReveal(i));
    after();
  } else if (s === OPEN && G.adj[i] > 0) chord(i);
}
function toggleFlag(i){
  if (!G || G.over || !G.started) return;
  const s = G.st[i]; if (s !== HIDDEN && s !== FLAG) return;
  if (G.given.has(i)){ say('Этот флажок поставил бонус'); return; }
  if (G.tut && !tutAllow('flag', i)) return;
  act();
  G.st[i] = s === HIDDEN ? FLAG : HIDDEN; renderCell(i); sFlag(G.st[i] === FLAG);
  if (navigator.vibrate) try{ navigator.vibrate(15); }catch(e){}
  after();
}
function chord(i){
  if (G.tut) return;
  let f = 0; const hid = [];
  for (const y of NB[i]){ if (G.st[y] === FLAG || G.st[y] === BLOT) f++; else if (G.st[y] === HIDDEN) hid.push(y); }
  if (!hid.length) return;
  if (f !== G.adj[i]){
    sNudge();
    hid.forEach(y => { cells[y].classList.remove('nudge'); void cells[y].offsetWidth; cells[y].classList.add('nudge'); setTimeout(() => cells[y].classList.remove('nudge'), 400); });
    return;
  }
  const opened = [];
  for (const y of hid){ if (G.over) break; if (G.mine[y]) hitMine(y); else for (const [x, d] of floodReveal(y)) opened.push([x, d + 1]); }
  showOpened(opened); after();
}
/* hint: a spotlight glides over the board and lands on a cell you could have worked out */
export let hinting = false;
onSessionEnd(() => { hinting = false; brushTok++; });
const hintsLeft = () => (G ? G.free : 0) + save.hints;
export function useHint(){
  if (!G || G.over || hinting) return;
  if (G.tut){ sNudge(); return; }
  if (!G.started){ say('Сначала откройте первую клетку'); return; }
  if (hintsLeft() <= 0){ openShop(); return; }
  const ded = deducibleSafe();
  let i = ded ? ded.cell : -1;
  if (i < 0){
    const front = [], any = [];
    for (let k = 0; k < G.N; k++){ if (G.st[k] !== HIDDEN || G.mine[k]) continue; any.push(k); if (NB[k].some(y => G.st[y] === OPEN)) front.push(k); }
    const list = front.length ? front : any; if (!list.length) return;
    i = list[Math.floor(Math.random() * list.length)];
  }
  if (G.free > 0) G.free--; else { save.hints--; persist(); }
  G.hintsUsed++; tally(G.row, {hints:1}); act(); hinting = true; sHint(); updateHUD();
  const wait = scrollToCells([i, ...(ded ? ded.proof : [])]);
  if (wait) later(wait, () => spotlight(i, ded)); else spotlight(i, ded);
}
function spotlight(i, ded){
  const s = session, [tx, ty] = cellXY(i), W = fxW, H = fxH, spot = document.createElement('div'); spot.className = 'spot'; board.appendChild(spot);
  // The light starts from the middle of what is on screen: the whole board, or the part of a zoomed one in view.
  const v = visiblePart(), cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2, R0 = Math.max(v.x1 - v.x0, v.y1 - v.y0);
  const dur = reduceMotion ? 0 : 700, t0 = performance.now(), R1 = CS * .75;
  const draw = k => { const e = 1 - Math.pow(1 - k, 3), x = cx + (tx - cx) * e, y = cy + (ty - cy) * e, R = R0 + (R1 - R0) * e;
    spot.style.background = `radial-gradient(circle at ${x}px ${y}px, rgba(24,17,44,0) 0, rgba(24,17,44,0) ${R}px, rgba(24,17,44,${(.55 * e).toFixed(2)}) ${R * 1.6 + 6}px)`; };
  const land = () => {
    const marks = (ded ? ded.proof : []).map(p => { const [px, py] = cellXY(p), m = document.createElement('div'); m.className = 'proof'; Object.assign(m.style, {left:(px - CS / 2) + 'px', top:(py - CS / 2) + 'px', width:CS + 'px', height:CS + 'px'}); board.appendChild(m); return m; });
    // One plain line whatever the proof (author, 3 Dec): the player paid for an open cell, not a lesson; the gold frames show the proof.
    say('Здесь чисто — открываю', true);
    later(reduceMotion ? 0 : 1600, () => { marks.forEach(m => m.remove()); say('', true); spot.style.transition = 'opacity .3s'; spot.style.opacity = '0'; setTimeout(() => spot.remove(), 320);
      hinting = false;
      // The engine reads player flags as unknown, so the safe cell may carry a wrong flag: take it off and open (author, 3 Dec).
      if (!G.over && G.st[i] === FLAG && !G.mine[i]){ G.st[i] = HIDDEN; renderCell(i); }
      if (!G.over && G.st[i] === HIDDEN){ showOpened(floodReveal(i)); after(); } });
  };
  const step = now => { if (s !== session){ spot.remove(); return; } const k = dur ? Math.min(1, (now - t0) / dur) : 1; draw(k); if (k < 1) requestAnimationFrame(step); else land(); };
  requestAnimationFrame(step);
}
/* Tutorial on the very first level: a hand shows where to tap, one move at a time.
   open a cell → switch to «Отметить» → flag a sure blot → back to «Открыть» → open a safe cell. */
let tutDone = save.tut || starsEarned() > 0;
export function resetTutorial(){ tutDone = save.tut = false; persist(); }
const HAND = `<svg viewBox="0 0 48 52"><g fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round" transform="translate(0 2)"><rect x="17" y="3" width="9" height="26" rx="4.5"/><rect x="24" y="16" width="8" height="12" rx="4"/><rect x="30" y="18" width="7.5" height="11" rx="3.7"/><rect x="35.5" y="21" width="6.5" height="10" rx="3.2"/><rect x="13" y="21" width="29" height="22" rx="9"/><rect x="7" y="23" width="9" height="15" rx="4.5" transform="rotate(-32 11 30)"/></g><g fill="#fff"><rect x="17" y="3" width="9" height="26" rx="4.5"/><rect x="24" y="16" width="8" height="12" rx="4"/><rect x="30" y="18" width="7.5" height="11" rx="3.7"/><rect x="35.5" y="21" width="6.5" height="10" rx="3.2"/><rect x="13" y="21" width="29" height="22" rx="9"/><rect x="7" y="23" width="9" height="15" rx="4.5" transform="rotate(-32 11 30)"/></g><rect x="19" y="5" width="3" height="9" rx="1.5" fill="#E7E2F2"/></svg>`;
function tutState(){
  const T = G.tut;
  if (!G.started) return 'start';
  if (T.mine == null){
    // a number whose closed neighbours are all blots: the first thing a player can be sure of
    let best = null;
    for (let i = 0; i < G.N; i++){
      if (G.st[i] !== OPEN || !G.adj[i]) continue;
      const hid = NB[i].filter(y => G.st[y] === HIDDEN);
      if (hid.length && hid.length === G.adj[i] && (!best || hid.length < best.hid.length)) best = {i, hid};
    }
    if (!best) return 'end';
    T.num = best.i; T.mine = best.hid[0]; T.hidN = best.hid.length;
  }
  if (G.st[T.mine] !== FLAG) return mode === 'flag' ? 'flag' : 'tool-flag';
  if (T.safe == null){
    // Best: a number whose blots all carry a flag already — exactly what «все кляксы найдены» says.
    // In the tutorial the only flag is the one the hand asked for, so it sits on a blot.
    for (let i = 0; i < G.N && T.safe == null; i++){
      if (G.st[i] !== OPEN || !G.adj[i]) continue;
      const fl = NB[i].filter(y => G.st[y] === FLAG || G.st[y] === BLOT || G.given.has(y)).length, hid = NB[i].filter(y => G.st[y] === HIDDEN);
      if (fl === G.adj[i] && hid.length){ T.safe = hid[0]; T.proof = [i]; T.kind = 'done'; }
    }
    // Otherwise any deduction; its proof may need a chain of numbers, so the text stays plain (kind 'chain').
    if (T.safe == null){ const d = deducibleSafe(); if (!d) return 'end'; T.safe = d.cell; T.proof = d.proof; T.kind = d.kind === 'done' && d.proof.length === 1 ? 'done' : 'chain'; }
  }
  if (G.st[T.safe] === HIDDEN) return mode === 'dig' ? 'open' : 'tool-dig';
  return 'end';
}
const TUT_TEXT = {
  start:'Нажмите на клетку, чтобы открыть её. Первый ход всегда безопасный',
  'tool-flag':'У этой цифры одна закрытая соседка, значит, там клякса. Включите «Отметить»',
  flag:'Теперь нажмите на клетку с кляксой, чтобы поставить флажок',
  'tool-dig':'Флажок стоит! Вернитесь в режим «Открыть»',
  open:'Все кляксы этой цифры найдены, значит, соседняя клетка безопасна. Откройте её'
};
function tutUpdate(){
  const T = G && G.tut; if (!T) return;
  T.step = tutState();
  if (T.step === 'end'){ tutEnd(); return; }
  if (T.step === 'start' && T.start == null) T.start = Math.floor(G.rows / 2) * G.cols + Math.floor(G.cols / 2);
  T.target = {start:cells[T.start], 'tool-flag':$('#tool [data-mode="flag"]'), flag:cells[T.mine], 'tool-dig':$('#tool [data-mode="dig"]'), open:cells[T.safe]}[T.step];
  T.marks = T.step === 'tool-flag' || T.step === 'flag' ? [T.num] : T.step === 'start' ? [] : T.proof;
  $('.msg-slot').classList.add('tall'); $('#msg').classList.add('tut');
  if (T.step === 'tool-flag' && T.hidN > 1){ say(`Закрытых соседей у этой цифры столько же, сколько клякс, значит, все они кляксы. Включите «Отметить»`, true); tutPlace(); return; }
  say(T.step === 'open' && T.kind !== 'done' ? 'Здесь чисто. Откройте эту клетку' : TUT_TEXT[T.step], true);
  tutPlace();
}
export function tutPlace(){
  const T = G && G.tut;
  board.querySelectorAll('.proof.tutp').forEach(e => e.remove());
  let hand = $('#hand'), ring = $('#tapRing');
  if (!T || !T.target || !gameActive()){ if (hand) hand.hidden = true; if (ring) ring.hidden = true; return; }
  if (!hand){ hand = document.createElement('div'); hand.id = 'hand'; hand.innerHTML = HAND; $('#flyLayer').appendChild(hand);
    ring = document.createElement('div'); ring.id = 'tapRing'; $('#flyLayer').appendChild(ring); }
  (T.marks || []).forEach(p => { const [px, py] = cellXY(p), d = document.createElement('div'); d.className = 'proof tutp';
    Object.assign(d.style, {left:(px - CS / 2) + 'px', top:(py - CS / 2) + 'px', width:CS + 'px', height:CS + 'px'}); board.appendChild(d); });
  const app = $('#app').getBoundingClientRect(), r = T.target.getBoundingClientRect(), x = r.left + r.width / 2 - app.left, y = r.top + r.height / 2 - app.top;
  hand.hidden = false; ring.hidden = false;
  hand.style.transform = `translate(${x - 20}px, ${y - 3}px)`;
  Object.assign(ring.style, {left:x + 'px', top:y + 'px', width:Math.max(r.width, 34) + 'px', height:Math.max(r.width, 34) + 'px'});
}
// Only the move the hand points at goes through; anything else gets a gentle nudge.
function tutAllow(kind, i){
  const T = G.tut, ok = T.step === 'start' ? kind === 'open' && i === T.start : T.step === 'open' ? kind === 'open' && i === T.safe
    : (T.step === 'flag' || T.step === 'tool-flag') ? kind === 'flag' && i === T.mine : false;
  if (!ok){
    sNudge(); const h = $('#hand'); if (h){ h.classList.remove('shake'); void h.offsetWidth; h.classList.add('shake'); }
    if (T.step === 'tool-flag' && i === T.mine) say('Сначала включите «Отметить» внизу', true);
  }
  return ok;
}
function tutEnd(){
  if (!G || !G.tut) return;
  G.tut = null; tutDone = save.tut = true; persist();
  board.querySelectorAll('.proof.tutp').forEach(e => e.remove());
  const h = $('#hand'), r = $('#tapRing'); if (h) h.hidden = true; if (r) r.hidden = true;
  $('#msg').classList.remove('tut'); $('.msg-slot').classList.remove('tall');
  if (!G.over){ say('Отлично! Дальше сами'); confetti(40, 'top'); }
}
addEventListener('resize', () => { if (G && G.tut) requestAnimationFrame(tutPlace); });
function after(){ if (!G.over) updateNumbers(); updateHUD(); checkWin(); if (G.tut) tutUpdate(); minimap(); }
function updateNumbers(){
  const {fade, rings} = G.eff;
  for (let i = 0; i < G.N; i++){
    if (G.st[i] !== OPEN || !G.adj[i]) continue;
    let hid = 0, fl = 0;
    for (const y of NB[i]){ const s = G.st[y]; if (s === HIDDEN) hid++; else if (s === FLAG || s === BLOT) fl++; }
    cells[i].classList.toggle('done', fade && hid === 0);
    cells[i].classList.toggle('ready', rings && hid > 0 && fl === G.adj[i]);
  }
}
export const openedCount = () => { let n = 0; for (let i = 0; i < G.N; i++) if (G.st[i] === OPEN) n++; return n; };
function checkWin(){ if (!G.over && G.started && openedCount() === G.N - G.M) win(); }
function brushReveal(){
  const tok = ++brushTok, W = fxW, H = fxH, cs = CS;
  mctx.globalCompositeOperation = 'source-over'; mctx.globalAlpha = 1; mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = 'rgba(255,251,243,.52)'; mctx.fillRect(0, 0, W, H);
  const ins = Math.max(1.2, cs * .055);
  for (let i = 0; i < G.N; i++){
    if (G.st[i] === OPEN || G.st[i] === BLOT) continue;
    const x = (i % G.cols) * cs, y = Math.floor(i / G.cols) * cs;
    mctx.fillStyle = '#CEC3B2'; mctx.fillRect(x, y, cs, cs);
    const g = mctx.createLinearGradient(x, y, x, y + cs); g.addColorStop(0, '#FFFDF7'); g.addColorStop(1, '#EFE6D7');
    mctx.fillStyle = g; rrect(mctx, x + ins, y + ins, cs - ins * 2, cs - ins * 2, cs * .22); mctx.fill();
  }
  mask.style.transition = 'none'; mask.style.opacity = '1'; grid.style.opacity = '0'; board.classList.add('won');
  const finish = () => { if (tok !== brushTok) return; mask.style.transition = 'opacity .6s ease'; mask.style.opacity = '0'; };
  if (reduceMotion || !W){ mctx.clearRect(0, 0, mask.width, mask.height); finish(); return 0; }
  const bw = Math.min(W, H) / 4.6, gap = bw * .6, rows = Math.ceil(H / gap) + 1, strokes = [], step = Math.min(115, 1300 / rows);
  for (let k = 0; k < rows; k++){
    const dir = k % 2 ? -1 : 1, y0 = k * gap + rnd(-5, 5), drift = rnd(-.04, .04) * H;
    strokes.push({x0:dir > 0 ? -bw * .4 : W + bw * .4, x1:dir > 0 ? W + bw * .4 : -bw * .4, y0, y1:y0 + drift, wob:rnd(3, 9), ph:rnd(0, 6), start:k * step, dur:380, last:0});
  }
  strokes.forEach(st => setTimeout(() => { if (tok === brushTok) sBrush(); }, st.start));
  const t0 = performance.now(), ease = q => 1 - Math.pow(1 - q, 2);
  const frame = now => {
    if (tok !== brushTok) return;
    const t = now - t0; let alive = false;
    mctx.globalCompositeOperation = 'destination-out'; mctx.fillStyle = '#000';
    for (const st of strokes){
      const p = Math.min(1, Math.max(0, (t - st.start) / st.dur));
      if (p < 1) alive = true;
      if (p <= st.last) continue;
      const a = ease(st.last), b = ease(p), len = Math.abs(st.x1 - st.x0), n = Math.max(1, Math.ceil((b - a) * len / 4));
      for (let j = 1; j <= n; j++){
        const q = a + (b - a) * j / n, x = st.x0 + (st.x1 - st.x0) * q, y = st.y0 + (st.y1 - st.y0) * q + Math.sin(q * 6 + st.ph) * st.wob;
        const taper = Math.min(1, .35 + q * 4, .35 + (1 - q) * 4);
        for (let bi = 0; bi < 9; bi++){ mctx.globalAlpha = .5 + Math.random() * .5; circ(mctx, x + rnd(-2, 2), y + (bi / 8 - .5) * bw * taper, bw * .08); mctx.fill(); }
      }
      st.last = p;
    }
    mctx.globalAlpha = 1; mctx.globalCompositeOperation = 'source-over';
    if (alive) requestAnimationFrame(frame); else finish();
  };
  requestAnimationFrame(frame);
  return strokes[strokes.length - 1].start + 380;
}
// The first win pays for the level and its stars, the next ones only for stars not earned before.
const pay = (prev, stars) => prev ? 5 * Math.max(0, stars - prev) : G.cfg.reward + 5 * (stars - 1);
export function win(){
  G.over = true; G.won = true; hideNudge();
  for (let i = 0; i < G.N; i++) if (G.mine[i] && G.st[i] === HIDDEN){ G.st[i] = FLAG; renderCell(i); }
  updateHUD();
  const stars = G.mistakes === 0 ? 3 : G.mistakes === 1 ? 2 : 1;
  let reward, cup = null;
  if (G.kind === 'daily'){
    const prev = +save.daily[G.dk] || 0, month = G.dk.slice(0, 7);
    if (stars > prev) save.daily[G.dk] = stars;
    reward = pay(prev, stars);
    // Monthly cup: count the days of this month that are done, see if a new cup is reached
    const done = monthDone(month), got = +save.cups[month] || 0, tier = cupTier(month, done);
    if (tier > got){ save.cups[month] = tier; cup = CUPS[tier - 1]; reward += cup.coins; }
  } else {
    const prev = starsOf(G.ch, G.lvl);
    if (stars > prev) save.progress[key(G.ch, G.lvl)] = stars;
    reward = pay(prev, stars);
    if (G.fresh) save.streak++;
  }
  reward += G.coinsFound;
  save.coins += reward;   // stars, streak and coins saved now in one write, shown when the reward coins fly in
  persist(); tally(G.row, {wins:1, got:reward});
  say('Картина проявляется…', true);
  const show = () => {
    const dur = brushReveal();
    later(dur, () => { musicDuck(3); sWin(); fxWin(); });
    later(dur + 1300, () => { say('', true); openWin({stars, reward, cup}); });
  };
  const zoom = zoomToFit();
  if (zoom) later(zoom, show); else show();
}
// The streak burns when a new level is lost or abandoned; going on after a loss restores it.
export const streakAtStake = () => G && G.kind === 'level' && G.fresh && G.started && save.streak > 0;
export function burnStreak(){ if (streakAtStake() && !G.over){ save.streak = 0; persist(); } }
/* The last life is gone. While the player can still go on, the blots stay hidden: shown before the offer, they would sell
   the answers. They come out when the player gives up or has nothing to go on with. */
export const revivePrice = () => PRICES.revive[Math.min(G.revives, PRICES.revive.length - 1)];
export const canReviveForAd = () => G.adRevives < AD_REVIVES && adReady();
function lose(){
  if (streakAtStake()){ G.streakBefore = save.streak; save.streak = 0; persist(); }
  G.over = true; hideNudge(); tally(G.row, {out:1});
  cells.forEach(c => c.classList.remove('ready'));
  updateHUD();
  if (canReviveForAd() || save.coins >= revivePrice()) later(reduceMotion ? 0 : 900, openRevive); else giveUp();
}
export function giveUp(){
  closePopup(true);
  const rng = E.mulberry32(G.seed ^ 0x1b873593);   // the order the blots show up in, the same for the same board
  for (let i = 0; i < G.N; i++){
    if (G.mine[i] && G.st[i] === HIDDEN){ cells[i].classList.add('reveal'); cells[i].style.setProperty('--d', (rng() * 300 | 0) + 'ms'); cells[i].innerHTML = `<span class="ic">${GHOSTS[i % GHOSTS.length]}</span>`; }
    if (!G.mine[i] && G.st[i] === FLAG) cells[i].classList.add('wrong');
  }
  later(reduceMotion ? 0 : 900, openLose);
}
export function reviveForCoins(){
  const price = revivePrice(); if (!G.over || save.coins < price) return;
  save.coins -= price; tally(G.row, {coinLife:1, life:price}); goOn();
}
export async function reviveForAd(){
  const g = G; if (!await showAd('life') || G !== g || !G.over) return;
  G.adRevives++; tally(G.row, {adLife:1}); goOn();
}
function goOn(){
  G.revives++;
  if (G.streakBefore != null){ save.streak = G.streakBefore; G.streakBefore = null; }
  persist(); syncCoins();
  G.over = false; G.hearts = 1; lastTick = performance.now();
  updateNumbers(); updateHUD(); closePopup(true); act(); sPop(); say('Ещё одна жизнь. Осторожнее!');
}
/* =========================================================
   HUD, timer, stuck nudge
   ========================================================= */
let prevHearts = 3;
export function updateHUD(){
  const max = Math.max(G.eff.hearts, G.hearts);
  $('#lives').innerHTML = Array.from({length:max}, (_, k) => k < G.hearts ? I.heart : I.heartOff.replace('<svg', k < prevHearts && k >= G.hearts ? '<svg class="just"' : '<svg')).join('');
  $('#lives').setAttribute('aria-label', `Жизни: ${G.hearts}`);
  prevHearts = G.hearts;
  let marked = 0; for (let i = 0; i < G.N; i++) if (G.st[i] === FLAG || G.st[i] === BLOT) marked++;
  $('#blotHud').innerHTML = `${BLOTS[0]}<span>${G.M - marked}</span>`;
  $('#blotHud').setAttribute('aria-label', `Осталось клякс: ${G.M - marked}`);
  renderTime();
  const n = hintsLeft(), badge = $('#hintN');
  if (n > 0) badge.textContent = n; else badge.innerHTML = PLUS; badge.classList.toggle('buy', n <= 0);
  renderCoins();
}
function renderTime(){ if (G) $('#timeHud').innerHTML = `${I.clock}<span>${fmtTime(G.elapsed)}</span>`; }
setInterval(() => {
  const now = performance.now(), dt = now - lastTick; lastTick = now;
  if (!G || !G.started || G.over || !gameActive() || !$('#modal').hidden || document.hidden || paused) return;
  G.elapsed += dt; renderTime();
  if (hinting) return;
  const idle = now - lastAct;
  if (idle > 12000) $('#hintBtn').classList.add('nudge');
  if (idle > 24000 && !coachShown){
    coachShown = true; const c = $('#coach');
    c.textContent = hintsLeft() > 0 ? 'Застряли? Подсказка покажет клетку, которую можно открыть.' : 'Застряли? Возьмите подсказку.';
    c.hidden = false;
  }
}, 250);
export function hideNudge(){ $('#hintBtn').classList.remove('nudge'); $('#coach').hidden = true; }
function paintBackdrop(art){
  const c = $('#bgArt'); c.width = 90; c.height = 160;
  paintArt(c.getContext('2d'), 90, 160, art);
}
/* =========================================================
   Controls
   ========================================================= */
export function setMode(m){ mode = m; $$('#tool button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m))); if (G && G.tut && gameActive()) tutUpdate(); }
$$('#tool button').forEach(b => b.addEventListener('click', () => { sClick(); setMode(b.dataset.mode); }));
$$('.ti').forEach(s => s.outerHTML = I[s.dataset.i]);
$('#hintBtn').insertAdjacentHTML('afterbegin', I.bulb);
$('#hintBtn').addEventListener('click', useHint);
$('#pauseBtn').innerHTML = I.pause;
 $('#pauseBtn').addEventListener('click', () => { sClick(); openPause(); });
$('#mapSettings').innerHTML = I.gear;
 $('#mapSettings').addEventListener('click', () => { sClick(); openSettings(); });
$('#chestBtn').addEventListener('click', () => { sClick(); openChest(); });
$('#dailyBtn').addEventListener('click', () => { sClick(); openCalendar(); });
$('#galleryBtn').addEventListener('click', () => { sClick(); openGallery(); });
setInterval(() => { if ($('#mapScreen').classList.contains('active')) renderSide(); }, 30000);
let pressIdx = -1, pressTimer = 0, longFired = false, peeked = [];
const idxOf = e => { const c = e.target.closest && e.target.closest('.cell'); return c ? +c.dataset.i : -1; };
grid.addEventListener('contextmenu', e => e.preventDefault());
grid.addEventListener('pointerdown', e => {
  if (notTap(e)) return;
  const i = idxOf(e); if (i < 0 || hinting) return;
  if (e.button === 2){ e.preventDefault(); act(); if (G.st[i] === OPEN && G.adj[i]) chord(i); else toggleFlag(i); return; }
  if (e.button !== 0) return;
  pressIdx = i; longFired = false; clearTimeout(pressTimer);
  if (e.pointerType !== 'mouse') pressTimer = setTimeout(() => { longFired = true; if (G.st[i] === HIDDEN || G.st[i] === FLAG) toggleFlag(i); }, 380);
});
grid.addEventListener('pointerup', e => {
  clearTimeout(pressTimer);
  if (e.button !== 0) return;
  if (wasMoved()){ pressIdx = -1; return; }
  const i = idxOf(e);
  if (longFired){ longFired = false; pressIdx = -1; return; }
  if (i >= 0 && i === pressIdx) primary(i);
  pressIdx = -1;
});
grid.addEventListener('pointercancel', () => { clearTimeout(pressTimer); pressIdx = -1; });
function clearPeek(){ peeked.forEach(y => cells[y] && cells[y].classList.remove('peek')); peeked = []; }
grid.addEventListener('pointerleave', () => { clearTimeout(pressTimer); clearPeek(); });
grid.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  clearPeek(); const i = idxOf(e);
  if (i < 0 || !G || G.over || !G.eff.rings || G.st[i] !== OPEN || !G.adj[i]) return;
  peeked = NB[i].filter(y => G.st[y] === HIDDEN); peeked.forEach(y => cells[y].classList.add('peek'));
});
/* Taps, drags and zoom. A finger that moves more than 10 px scrolls and opens nothing, and a long press is cancelled
   by moving; a second finger never opens a cell. Two fingers pinch the zoom, Ctrl and the wheel (or a trackpad pinch)
   zoom on a computer, and a mouse drags a zoomed board. */
let drag = null, pinch = null, pinchEnd = 0, wheelT = 0;
const cancelPress = () => { clearTimeout(pressTimer); pressIdx = -1; };
// true: this press is not a tap (a second finger, or during a pinch)
function notTap(e){
  if (!e.isPrimary || pinch){ cancelPress(); return true; }
  drag = {x:e.clientX, y:e.clientY, sl:stage.scrollLeft, st:stage.scrollTop, mouse:e.pointerType === 'mouse', moved:false};
  return false;
}
const wasMoved = () => !!pinch || performance.now() - pinchEnd < 300 || !!(drag && drag.moved);
addEventListener('pointermove', e => {
  if (!drag || !e.isPrimary) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 10){ drag.moved = true; cancelPress(); }
  if (drag.moved && drag.mouse){ stage.scrollLeft = drag.sl - dx; stage.scrollTop = drag.st - dy; }
});
addEventListener('pointerup', () => { setTimeout(() => { drag = null; }); });
grid.addEventListener('pointercancel', () => { drag = null; });
const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
const mid = t => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
stage.addEventListener('touchstart', e => {
  if (e.touches.length !== 2 || !G || G.over) return;
  cancelPress(); pinch = {d0:dist(e.touches), cs0:CS};
}, {passive:true});
stage.addEventListener('touchmove', e => {
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault();
  const [mx, my] = mid(e.touches); zoomAt(pinch.cs0 * dist(e.touches) / pinch.d0, mx, my, false);
}, {passive:false});
const pinchStop = e => {
  if (!pinch || e.touches.length >= 2) return;
  pinch = null; pinchEnd = performance.now();
  const r = board.getBoundingClientRect(); zoomAt(CS, r.left + r.width / 2, r.top + r.height / 2, true);
};
stage.addEventListener('touchend', pinchStop); stage.addEventListener('touchcancel', pinchStop);
stage.addEventListener('wheel', e => {
  if (!e.ctrlKey || !G || G.over) return;
  e.preventDefault();
  zoomAt(CS * Math.exp(-e.deltaY * .01), e.clientX, e.clientY, false);
  clearTimeout(wheelT); wheelT = setTimeout(() => zoomAt(CS, e.clientX, e.clientY, true), 150);
}, {passive:false});
stage.addEventListener('scroll', () => { minimap(); if (G && G.tut) tutPlace(); }, {passive:true});
addEventListener('resize', () => requestAnimationFrame(minimap));
// Debug: the board must follow the classic rule everywhere. Returns a list of problems (empty = fine).
export function checkBoard(){ return E.checkBoard(G.grid, G.mine, G.adj, G.started ? G.first : -1, [...G.given]); }
