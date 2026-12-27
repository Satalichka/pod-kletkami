/* «Под клетками» — the lots on the map (world.js, LOTS): the ink blot and how the brush washes it off, the camp, the
   building in its steps, what its people say, the price badge; and Точка, the live drop of ink who waits by the next blot.
   What stands where is asked from lots.js; this module only shows it, in the map's layer of moving things (map.js,
   addFx) and in one of its own above the buttons (.map-lots: badges and speech bubbles). */
import {$, circ, mulberry32, reduceMotion, rnd} from './util.js';
import {LOTS} from './world.js';
import {LEVELS} from './config.js';
import {isDone, save} from './save.js';
import {lotScene, lotState, meet, newLot, stepPrice} from './lots.js';
import {SCENE, addFx, dropFx, fxSoon, lotBox, mapToast, mapW, onScene, sceneActors, sceneParts, sceneTop, scrollToY} from './map.js';
import {SCN} from './scene-data.js';
import {IMG, need, spriteSrc} from './sprites.js';
import {I} from './icons.js';
import {coinIc} from './ui.js';
import {openLot} from './screens.js';
import {later, onSessionEnd} from './session.js';
import {sBrush, sClick, sPop, tone} from './audio.js';

const shown = {};   // lot id → what is on the map there: {it: its map item, key: scene name or 'blot', people: [{e, s}], base}
let layer = null, playing = '', tok = 0;
const itemOf = id => SCENE && SCENE.items.find(o => o.lot === id);
const keyOf = id => { const n = lotScene(id); return n ? n + itemOf(id).suf : 'blot'; };
const picsOf = key => ['scene_' + key, ...['live', 'spin'].flatMap(k => ((SCN[key].fx || {})[k] || []).map(s => s.img))];

export function layoutLots(){
  if (layer) layer.remove();
  layer = document.createElement('div'); layer.className = 'map-lots'; $('#map').appendChild(layer);
  for (const id in shown) delete shown[id];
  dot = null;
  for (const id in LOTS) if (itemOf(id)) mount(id);
  placeDot();
}
// The map was opened or the progress changed: put right what differs from the save.
export function refreshLots(){
  let moved = false;
  for (const id in shown){ if (keyOf(id) !== shown[id].key){ mount(id); moved = true; } else badge(id); }
  if (moved || !dot === !!dotSpot()) placeDot();
}
function mount(id){
  const it = itemOf(id), key = keyOf(id), own = 'lot:' + id, was = shown[id], q = shown[id] = {it, key, people:[], base:null, badge:was ? was.badge : null};
  dropFx(own); if (id !== playing) dropFx('blot:' + id);
  if (key === 'blot') addBlot(id);
  else {
    const m = SCN[key];
    q.base = addFx('fx-lot', it.x, it.y, `<img data-src="${spriteSrc('scene_' + key)}" alt="" style="width:${m.w / 2}px;height:${m.h / 2}px;left:${-m.ax / 2}px;top:${-m.ay / 2}px">`, '', own);
    q.people = sceneActors(it, key, own); sceneParts(it, key, mulberry32(77), own);
  }
  badge(id); fxSoon();
}

/* ---------- the blot ---------- */
const BLOT_PAD = 18;
function blotSize(it){ const b = lotBox(it), grow = (b.x1 - b.x0) * .08; return {x:b.x0 - BLOT_PAD + 6, y:b.y0 - BLOT_PAD - grow, w:b.x1 - b.x0 + 2 * BLOT_PAD - 12, h:b.y1 - b.y0 + 2 * BLOT_PAD + grow}; }
function addBlot(id){
  const it = itemOf(id), {x, y, w, h} = blotSize(it), e = addFx('fx-blot', it.x + x, it.y + y, '<canvas></canvas>', 'z-index:99000', 'blot:' + id), c = e.firstChild;
  const dpr = Math.min(window.devicePixelRatio || 1, 2); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr); paintBlot(ctx, w, h, mulberry32(id.length * 101 + 7));
}
// A spill of ink on the ground, w × h, in the colours of the blots on the board (icons.js, blotSVG)
function paintBlot(ctx, w, h, r){
  // round lobes of different size along an oval, shallow bays between them
  const cx = w / 2, cy = h / 2, rx = w / 2 - BLOT_PAD * .7, ry = h / 2 - BLOT_PAD * .55, lobes = 9, n = lobes * 4, P = [], size = Array.from({length:lobes}, () => .9 + r() * .13);
  for (let i = 0; i < n; i++){ const a = (i + .5) / n * Math.PI * 2, k = [.8, 1, 1, .8][i % 4] * (i % 4 === 1 || i % 4 === 2 ? size[i >> 2] : 1); P.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
  const shape = () => { ctx.beginPath(); P.forEach((p, i) => { const q = P[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (i) ctx.quadraticCurveTo(p[0], p[1], mx, my); else { const z = P[n - 1]; ctx.moveTo((z[0] + p[0]) / 2, (z[1] + p[1]) / 2); ctx.quadraticCurveTo(p[0], p[1], mx, my); } }); ctx.closePath(); };
  const drops = Array.from({length:8}, (_, i) => { const a = (i + .2 + r() * .6) / 8 * Math.PI * 2, k = 2.4 + r() * 3.4; return [cx + Math.cos(a) * (w / 2 - 7), cy + Math.sin(a) * (h / 2 - 6), k]; });
  const all = () => { shape(); ctx.fill(); for (const [x, y, k] of drops){ ctx.beginPath(); ctx.ellipse(x, y, k, k * .72, 0, 0, Math.PI * 2); ctx.fill(); } };
  ctx.save(); ctx.translate(0, 2.5); ctx.fillStyle = '#0E1238'; all(); ctx.restore();
  const g = ctx.createRadialGradient(cx - rx * .3, cy - ry * .5, 4, cx, cy, rx); g.addColorStop(0, '#4B5CC0'); g.addColorStop(.55, '#25307A'); g.addColorStop(1, '#141A4A');
  ctx.fillStyle = g; all();
  ctx.fillStyle = 'rgba(255,255,255,.3)';
  for (const [dx, dy, a, b] of [[-.5, -.42, .16, .1], [-.22, -.58, .06, .06], [.38, -.3, .1, .06]]){ ctx.beginPath(); ctx.ellipse(cx + rx * dx, cy + ry * dy, rx * a, ry * b, -.12, 0, Math.PI * 2); ctx.fill(); }
}
// The brush goes over the blot in a zigzag and takes it off; then done().
function wash(id, my, done){
  const e = document.querySelector('.fx-blot[data-washed]') || blotEl(id); if (!e){ done(); return; }
  const c = e.firstChild, ctx = c.getContext('2d'), w = parseFloat(c.style.width), h = parseFloat(c.style.height), rows = Math.max(3, Math.round(h / 24)), bw = h / rows * 1.5, ROW = 300;
  const br = document.createElement('div'); br.className = 'lot-brush'; br.innerHTML = I.brush; layer.appendChild(br);
  const it = itemOf(id), o = blotSize(it), t0 = performance.now(); let last = 0, row = -1;
  const at = t => { const k = Math.min(rows - 1, Math.floor(t)), q = Math.min(1, t - k), s = q * q * (3 - 2 * q); return [k % 2 ? w * (1 - s) : w * s, (k + .5) * h / rows + (q - .5) * 6]; };
  const frame = now => {
    if (my !== tok || !c.isConnected){ br.remove(); return; }
    const t = Math.min(rows, (now - t0) / ROW); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
    if (Math.floor(t) !== row && t < rows){ row = Math.floor(t); sBrush(); }
    for (let q = last; q <= t; q += .02){ const [x, y] = at(q); for (let k = 0; k < 7; k++){ ctx.globalAlpha = .55 + Math.random() * .45; circ(ctx, x + rnd(-3, 3), y + (k / 6 - .5) * bw, bw * .17); ctx.fill(); } }
    last = t; const [x, y] = at(t); br.style.transform = `translate(${it.x + o.x + x}px,${it.y + o.y + y}px)`;
    if (t < rows) requestAnimationFrame(frame); else { br.remove(); dropFx('blot:' + id); done(); }
  };
  requestAnimationFrame(frame);
}
const blotEl = id => { const it = itemOf(id), {x} = blotSize(it); return [...document.querySelectorAll('.fx-blot')].find(e => Math.abs(parseFloat(e.style.left) - it.x - x) < 1); };

/* ---------- the story: a level is done, its blot goes, its people come ---------- */
export const storyReady = () => { const id = newLot(); return !!(id && itemOf(id)); };
export function playStory(){
  const id = newLot(), it = id && itemOf(id); if (!it || playing) return;
  meet(id);   // saved first: leaving in the middle loses nothing
  const my = ++tok, said = Object.values(LOTS[id].variants).map(v => v.says[0]);
  scrollToY(it.y);
  if (reduceMotion){ dropFx('blot:' + id); mount(id); placeDot(); openLot(id); return; }
  playing = id;
  Promise.race([need(picsOf(keyOf(id))), new Promise(r => setTimeout(r, 2500))]).then(() => {
    if (my !== tok) return;
    mount(id); runDot();
    wash(id, my, () => { let t = 150;
      said.forEach((s, i) => { later(t, () => my === tok && say(id, i, s, 1900)); t += 2000; });
      later(t, () => my === tok && endStory(true)); });
  });
}
// The end, reached or skipped with a tap: the camp stands there and the window asks who is to live here.
function endStory(open){
  const id = playing; if (!id) return;
  tok++; playing = ''; dropFx('blot:' + id); hush(); layer.querySelectorAll('.lot-brush').forEach(b => b.remove());
  if (shown[id] && shown[id].key !== keyOf(id)) mount(id); else badge(id);
  if (open && $('#mapScreen').classList.contains('active') && $('#modal').hidden) openLot(id);
}
onSessionEnd(() => { if (layer){ endStory(false); hush(); } });

/* ---------- building ---------- */
// The save has a new building or step: scroll there, load its pictures, and up it goes in a cloud of dust.
export function lotChanged(id){
  const it = itemOf(id); if (!it) return;
  scrollToY(it.y);
  need(picsOf(keyOf(id))).then(() => {
    mount(id); for (const k in shown) if (k !== id) badge(k);   // fewer coins: an arrow may go
    const q = shown[id], v = save.lots[id]; if (!v || !v.on) return;
    if (!reduceMotion){
      q.base.classList.add('grow'); for (const {e} of q.people) e.classList.add('late');
      const b = lotBox(it), m = SCN[q.key], x0 = Math.max(b.x0, -m.ax / 2), x1 = Math.min(b.x1, (m.w - m.ax) / 2);
      for (let i = 0; i < 12; i++) addFx('fx-dust', it.x + x0 + (x1 - x0) * (i + .5) / 12, it.y + b.y1 * (.2 + Math.random() * .7), `<i style="--s:${rnd(22, 40).toFixed(0)}px;--dx:${rnd(-16, 16).toFixed(0)}px;--d:${(Math.random() * .18).toFixed(2)}s"></i>`, 'z-index:99500', 'lot:' + id);
      fxSoon();
    }
    [0, .13, .26].forEach(t => tone(210, t, .07, 'square', .05, 120)); [523, 659, 784].forEach((f, k) => tone(f, .42 + k * .09, .3, 'triangle', .05));
    later(reduceMotion ? 0 : 750, () => say(id, 0, LOTS[id].variants[v.on].says[v.tier], 3600));
  });
}

/* ---------- badges and speech ---------- */
function put(cls, tag, x, y, html){ const e = document.createElement(tag); e.className = cls; e.style.left = x + 'px'; e.style.top = y + 'px'; e.innerHTML = html; layer.appendChild(e); return e; }
// Over the camp: the price of building. Over a building: an arrow, only while there are coins for its next step.
function badge(id){
  const q = shown[id]; if (q.badge){ q.badge.remove(); q.badge = null; }
  const st = lotState(id), price = stepPrice(id); if (st !== 'camp' && st !== 'built' || !price || id === playing) return;
  const poor = save.coins < price; if (st === 'built' && poor) return;
  const y = q.it.y + sceneTop(q.key);
  q.badge = st === 'camp' ? put('lot-badge' + (poor ? ' poor' : ''), 'button', q.it.x, y - 6, `${I.hammer}<span>${price}</span>${coinIc}`) : put('lot-badge up', 'button', q.it.x, y + 4, I.up);
  q.badge.setAttribute('aria-label', st === 'camp' ? `Построить, ${price} монет` : `Улучшить, ${price} монет`);
  q.badge.addEventListener('click', () => { sClick(); openLot(id); });
}
function hush(){ if (layer) layer.querySelectorAll('.bub').forEach(b => b.remove()); }
// i: which of the lot's people says it (people stand in the scene in the order of the variants at the camp)
function say(id, i, text, ms){
  const q = shown[id], p = q && q.people.filter(o => o.s.kind === 'person')[i]; if (!p) return;
  hush(); const [x, y] = p.e._ground ? p.e._ground() : [q.it.x, q.it.y], b = put('bub', 'div', 0, 0, `<span>${text}</span>`);
  b.setAttribute('role', 'status');
  const w = b.offsetWidth, left = Math.max(10, Math.min(mapW - w - 10, x - w / 2));
  b.style.left = left + 'px'; b.style.top = y - (q.it.suf ? 60 : 50) + 'px'; b.style.setProperty('--tx', Math.max(16, Math.min(w - 16, x - left)) + 'px');
  sPop(); setTimeout(() => { b.classList.add('off'); setTimeout(() => b.remove(), 250); }, ms);
}

/* ---------- taps ---------- */
// who = 'first': before the people and animals of the map get the tap; an element: that one was tapped and reacted;
// nothing: nobody was there. Returns true when the tap was for a lot or Точка.
export function lotTap(x, y, who){
  if (who === 'first'){
    if (playing){ endStory(true); return true; }
    if (dot && !dot.busy && Math.hypot(dot.x - x, (dot.y - 14 - y)) < 22){ startleDot(); return true; }
    for (const id in shown){ const q = shown[id], st = lotState(id);
      if (st === 'camp' && onScene(q.key, q.it, x, y)){ sClick(); openLot(id); return true; }
      if (q.key === 'blot'){ const o = blotSize(q.it); if (x < q.it.x + o.x || x > q.it.x + o.x + o.w || y < q.it.y + o.y || y > q.it.y + o.y + o.h) continue;
        if (st === 'new') playStory(); else mapToast(`Сначала пройдите уровень ${LOTS[id].after}`); return true; } }
    return false;
  }
  for (const id in shown){ const q = shown[id]; if (lotState(id) !== 'built') continue;
    if (who){ if (who.isConnected && q.people.some(o => o.e === who && o.s.kind === 'person')){ const v = save.lots[id]; say(id, 0, LOTS[id].variants[v.on].says[v.tier], 2600); return true; } }
    else if (onScene(q.key, q.it, x, y)){ sClick(); openLot(id); return true; } }
  return false;
}

/* ---------- Точка ---------- */
let dot = null;   // {e, x, y, busy}
// Where she waits: by the nearest blot, on the side of the road; with the blots gone, near the last level of the chapter.
function dotSpot(){
  const id = Object.keys(LOTS).find(k => shown[k] && shown[k].key === 'blot' && k !== playing);
  let c, rx, ry;
  if (id){ const it = shown[id].it, o = blotSize(it); c = {x:it.x + o.x + o.w / 2, y:it.y + o.y + o.h / 2}; rx = o.w / 2 + 8; ry = o.h / 2 + 12; }
  else if (Object.keys(shown).length && !isDone(0, LEVELS)){ c = SCENE.nodes[LEVELS - 1]; rx = 74; ry = 60; }
  else return null;
  let best = null;
  for (let k = 0; k < 3; k++) for (let a = 0; a < 24; a++){ const t = a / 24 * Math.PI * 2, x = c.x + Math.cos(t) * (rx + k * 14), y = c.y + Math.sin(t) * (ry + k * 12);
    if (x < 22 || x > mapW - 22 || !SCENE.bare(x, y, 11)) continue;
    const d = Math.min(...SCENE.road.filter(p => Math.abs(p.y - y) < 260).map(p => Math.hypot(p.x - x, p.y - y))) + k * 30 - (y - c.y) * .3;
    if (!best || d < best.d) best = {x, y, d}; }
  return best;
}
function placeDot(){
  dropFx('dot'); dot = null; const s = dotSpot(); if (!s) return;
  dot = {x:s.x, y:s.y, busy:false, e:addFx('fx-dot', s.x, s.y, `<div>${I.dot}</div>`, `z-index:${Math.round(s.y)}`, 'dot')}; fxSoon();
}
// She runs off along the road to her next place, dripping ink.
function runDot(){
  if (!dot) return;
  const d = dot, to = dotSpot(), from = {x:d.x, y:d.y}; if (!to){ placeDot(); return; }
  const near = p => SCENE.road.reduce((b, q, i) => { const k = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; return k < b.k ? {k, i} : b; }, {k:1e9, i:0}).i;
  const a = near(from), b = near(to), way = []; for (let i = a; a < b ? i <= b : i >= b; i += a < b ? 1 : -1) way.push(SCENE.road[i]);
  const pts = [from, ...way.filter((_, i) => i % 5 === 0), to], at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const len = at[at.length - 1], ms = Math.min(3600, 500 + len / .19);
  d.busy = true; d.e.classList.add('run'); d.e.style.zIndex = 99400; tone(880, 0, .12, 'sine', .05, 1500);
  const an = d.e.animate(pts.map((p, i) => ({transform:`translate(${(p.x - from.x).toFixed(1)}px,${(p.y - from.y).toFixed(1)}px)`, offset:at[i] / len})), {duration:ms, delay:350, easing:'linear', fill:'both'});
  for (let i = 2; i < pts.length - 1; i += 2) addFx('fx-drip', pts[i].x + rnd(-5, 5), pts[i].y + rnd(-3, 3), `<i style="--d:${((350 + ms * at[i] / len) / 1000).toFixed(2)}s"></i>`, '', 'drip');
  fxSoon(); setTimeout(() => dropFx('drip'), ms + 5000);
  an.onfinish = () => { if (dot === d) placeDot(); };
}
function startleDot(){   // a tap: she jumps, then hides in a puddle for a moment
  const d = dot; d.busy = true; tone(700, 0, .1, 'sine', .05, 1300); d.e.classList.add('hide');
  setTimeout(() => { d.e.classList.remove('hide'); d.busy = false; }, reduceMotion ? 0 : 2600);
}

/* ---------- a lot's picture for its window ---------- */
// The scene (with its people, animals and sails) on grass, fitted into w × h CSS px.
export function paintLot(c, id, v, tier, w, h){
  const key = `${LOTS[id].variants[v].scene}_${tier}`, m = SCN[key], dpr = Math.min(window.devicePixelRatio || 1, 2), ctx = c.getContext('2d');
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
  const grass = () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#A6DF74'); g.addColorStop(1, '#84C957'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); };
  grass();
  need(picsOf(key)).then(() => {
    if (!c.isConnected) return; grass();
    const k = Math.min((w - 14) / m.w, (h - 14) / m.h, .62), ox = (w - m.w * k) / 2 + m.ax * k, oy = (h - m.h * k) / 2 + m.ay * k;   // k: output px of the sprite → CSS px here
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy); ctx.imageSmoothingQuality = 'high';   // the anchor is (0, 0), units are sprite px (2 per CSS px)
    const im = n => IMG[n] && IMG[n].naturalWidth ? IMG[n] : null, base = im('scene_' + key); if (base) ctx.drawImage(base, -m.ax, -m.ay);
    for (const s of (m.fx || {}).spin || []) if (im(s.img)){ ctx.save(); ctx.transform(s.m[0], s.m[1], s.m[2], s.m[3], s.at[0] * 2, s.at[1] * 2); ctx.drawImage(im(s.img), -s.size / 2, -s.size / 2); ctx.restore(); }
    for (const s of [...((m.fx || {}).live || [])].sort((a, b) => a.nodes[0][1] - b.nodes[0][1])) if (im(s.img)){ const [x, y] = s.nodes[0], fw = Math.round(s.w * 2), fh = Math.round(s.h * 2);
      ctx.drawImage(im(s.img), 0, s.rows[0][2] * fh, fw, fh, (x - s.ax) * 2, (y - s.ay) * 2, fw, fh); }
  });
}
