/* «Под клетками» — the level map: one continuous scene (road, river, bridges, props), nodes, pin, map header, transitions. */
import {$, circ, mulberry32, pick, reduceMotion, rrect} from './util.js';
import {albumClaimable, openChest, openLevel} from './screens.js';
import {SEASONS, seasonOf} from '../levels.js';
import {CHAPTERS, levelArt, paintArt} from './art.js';
import {CHEST_SIZE, LEVELS, TIER_NAMES, gnum, levelCfg, todayKey} from './config.js';
import {chestFill, chestReady, dailyOpen, frontier, isDone, key, levelOpen, save, starsOf} from './save.js';
import {closePopup, tintKit} from './ui.js';
import {endSession, later} from './session.js';
import {G, hideNudge, tutPlace} from './game.js';
import {I} from './icons.js';
import {FXS, IMG, SET, SPR, WIDE_MIN, need, spriteReady, spriteSrc} from './sprites.js';
import {SCN} from './scene-data.js';
import {LOTS, REGIONS} from './world.js';
import {lotScenes, variantScene} from './lots.js';
import {layoutLots, lotTap, playStory, refreshLots, storyReady} from './village.js';
import {musicChapter, sClick} from './audio.js';
import {renderCoins} from './economy.js';

function renderDailyBtn(){
  const b = $('#dailyBtn'), open = dailyOpen();
  b.innerHTML = I.cal.replace('DAY', new Date().getDate()) + (open && !save.daily[todayKey()] ? '<span class="dot"></span>' : '');
  b.classList.toggle('locked', !open);
}
export function renderSide(){ $('#galleryBtn').innerHTML = I.frame + (albumClaimable() ? '<span class="dot"></span>' : ''); }
/* =========================================================
   Map: one continuous picture. A single smooth road, a single river weaving along it,
   chapters blending into each other, 3D props placed on the land.
   ========================================================= */
const MAPC = {spacing:104, river:70, top:220, bottom:170, blend:260, chunk:500};
const NLEV = CHAPTERS.length * LEVELS;
// the river crosses the road after these levels; from chapter 7 on, twice a chapter
const CROSS = [3, 8, 13, 17, 22, 27, 32];
for (let g = SEASONS * LEVELS; g < NLEV; g += LEVELS) CROSS.push(g + 4, g + 9);
const nodeYbG = g => MAPC.bottom + (g - 1) * MAPC.spacing + CROSS.filter(c => c < g).length * MAPC.river;
const totalH = nodeYbG(NLEV) + MAPC.top;
/* New chapters are added at the top and push everything below them down by GROWN px. What is scattered by its place on
   the map (the river's waves, grass, flowers, trees) is seeded from the bottom or from y - GROWN, so the land already
   there stays as it was. The village scenes stay too while GROWN is a multiple of SCENE_CELL (6): keep it so. */
const GROWN = totalH - (nodeYbG(SEASONS * LEVELS) + MAPC.top);
export let mapW = 0;
let nodeEls = {}, pinEl = null;
function nodePos(ch, lvl){
  const g = ch * LEVELS + lvl, amp = Math.min(mapW, 560) * .3;
  return {x: mapW / 2 + Math.sin((g - 1) * .55 + .3) * amp, y: totalH - nodeYbG(g)};
}
// Colours of the land, one set per season.
const MAPPAL = [
  {grass:'#8ED15C', grassD:'#74BF49', grassL:'#AEE57B', tuft:'#5FA83B', bank:'#B98A55', bankD:'#7E5531', water:'#5DCBEE', waterD:'#3AA7DA', foam:'#F2FDFF', road:'#F5E2AB', roadE:'#CFAA6E', stone:['#E2C98E','#FFF3CC'], dots:['#FFFFFF','#FF9EC4','#FFE36E'], lily:'#5DB84A'},
  {grass:'#F2B246', grassD:'#E39A30', grassL:'#F9CD72', tuft:'#CF8320', bank:'#B0703F', bankD:'#743F20', water:'#56C7C7', waterD:'#2E9DA5', foam:'#F1FFFD', road:'#FCEBC0', roadE:'#D5A85F', stone:['#ECD199','#FFF5DA'], dots:['#E8552E','#FFDD55','#C8411F'], lily:'#7FB33C'},
  {grass:'#5E4DA0', grassD:'#4D3D8B', grassL:'#7A67BA', tuft:'#42347B', bank:'#45387C', bankD:'#2A2156', water:'#3E50AA', waterD:'#27347C', foam:'#B2C2FF', road:'#9384D2', roadE:'#5A4B9C', stone:['#7D6EBF','#B6AAEA'], dots:['#8CF5FF','#C9A8FF','#FFE27A'], lily:'#3E9C86'},
  {grass:'#22485F', grassD:'#1A3B51', grassL:'#2C5870', tuft:'#143245', bank:'#284866', bankD:'#162E48', water:'#2A4A96', waterD:'#1B3372', foam:'#A6D4FF', road:'#78A3BE', roadE:'#456F8B', stone:['#618CA8','#A3C8DC'], dots:['#FFF3A6','#9CF5E0','#FFFFFF'], lily:'#3E9C86'},
  {grass:'#D9E7F3', grassD:'#C3D7EA', grassL:'#ECF4FB', tuft:'#A9C1D9', bank:'#9DB5CF', bankD:'#7690AF', water:'#8CCFEE', waterD:'#5AAFDA', foam:'#FFFFFF', road:'#F2F7FC', roadE:'#9FB6CF', stone:['#C6D6E6','#FFFFFF'], dots:['#FFFFFF','#BFDCF7','#A9C9EA'], lily:'#8FBFD6'},
  {grass:'#9BDA68', grassD:'#83C953', grassL:'#BAEA8A', tuft:'#69B346', bank:'#BE8F5E', bankD:'#855B34', water:'#6CD2F2', waterD:'#43B0E0', foam:'#F4FDFF', road:'#FBE7C2', roadE:'#D8B07A', stone:['#ECD6A4','#FFF6DD'], dots:['#FFFFFF','#FFB3D1','#FFE36E','#C9A8FF'], lily:'#62BC50'}
];
function mixHex(a, b, t){ const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map(sh => Math.round(((p >> sh) & 255) * (1 - t) + ((q >> sh) & 255) * t)); return `rgb(${c[0]},${c[1]},${c[2]})`; }
const EDGES = CHAPTERS.map((_, ch) => ch ? totalH - (nodeYbG(ch * LEVELS) + nodeYbG(ch * LEVELS + 1)) / 2 : totalH);   // y where chapter ch begins
function chapterAt(y){
  let c = 0;
  for (let ch = 1; ch < CHAPTERS.length; ch++){ let t = Math.min(1, Math.max(0, (EDGES[ch] - y) / (2 * MAPC.blend) + .5)); c += t * t * (3 - 2 * t); }
  return c;
}
function palAt(y, k){ const c = chapterAt(y), i = Math.min(CHAPTERS.length - 1, Math.floor(c)), j = Math.min(CHAPTERS.length - 1, i + 1); return mixHex(MAPPAL[seasonOf(i)][k], MAPPAL[seasonOf(j)][k], c - i); }
const chapterPick = (y, r) => { const c = chapterAt(y), i = Math.floor(c); return Math.min(CHAPTERS.length - 1, r() < c - i ? i + 1 : i); };
function catmull(P, step){
  const out = [];
  for (let i = 0; i < P.length - 1; i++){
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(4, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / step));
    for (let k = i ? 1 : 0; k <= n; k++){ const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push({x:.5 * (2*p1.x + (-p0.x + p2.x)*t + (2*p0.x - 5*p1.x + 4*p2.x - p3.x)*t2 + (-p0.x + 3*p1.x - 3*p2.x + p3.x)*t3),
                y:.5 * (2*p1.y + (-p0.y + p2.y)*t + (2*p0.y - 5*p1.y + 4*p2.y - p3.y)*t2 + (-p0.y + 3*p1.y - 3*p2.y + p3.y)*t3)}); }
  }
  return out;
}
const tracePath = (ctx, L) => { ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); };
function offsetLine(L, d){ return L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2; return {x:p.x + Math.cos(ang) * d, y:p.y + Math.sin(ang) * d}; }); }
/* Mini-scenes. The map is cut into SCENE_CELL cells; each holds bits: near the road, on the river bank, in the water,
   under a level button, taken by a scene, on a path. A scene's masks (scene-data.js) are spans of the same cells. */
const SCENE_CELL = 6;   // CSS px: must match CELL in tools/world/build_scenes.py
const ROAD_BIT = 1, BANK_BIT = 2, WATER_BIT = 4, NODE_BIT = 8, SCN_BIT = 16, PATH_BIT = 32, OUT_BIT = 128;
function occupancy(W, road, river, nodes){
  const C = SCENE_CELL, GW = Math.ceil(W / C), GH = Math.ceil(totalH / C) + 1, g = new Uint8Array(GW * GH);
  const at = (x, y) => { const gx = Math.floor(x / C), gy = Math.floor(y / C); return gx < 0 || gx >= GW || gy < 0 || gy >= GH ? OUT_BIT : g[gy * GW + gx]; };
  const mark = (x, y, rx, ry, bit) => {
    for (let gy = Math.max(0, Math.floor((y - ry) / C)); gy <= Math.min(GH - 1, Math.floor((y + ry) / C)); gy++)
      for (let gx = Math.max(0, Math.floor((x - rx) / C)); gx <= Math.min(GW - 1, Math.floor((x + rx) / C)); gx++){
        const dx = (gx + .5) * C - x, dy = (gy + .5) * C - y; if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) g[gy * GW + gx] |= bit; } };
  const any = (x0, y0, x1, y1, bits) => { for (let y = y0; y <= y1 + C - 1; y += C) for (let x = x0; x <= x1 + C - 1; x += C) if (at(Math.min(x, x1), Math.min(y, y1)) & bits) return true; return false; };
  for (const p of road) mark(p.x, p.y, 32, 32, ROAD_BIT);   // the road is 60 px wide with its edge
  for (const p of river){ mark(p.x, p.y, 46, 46, BANK_BIT); mark(p.x, p.y, 22, 22, WATER_BIT); }
  for (const n of nodes) mark(n.x, n.y + 4, 54, 46, NODE_BIT);   // the button with its wooden side, and a little air
  return {at, mark, any};
}
const cellsOf = {};   // scene name → {body, foot}: flat [dx, dy, …] lists of cell centres from the anchor
function sceneCells(name){
  if (cellsOf[name]) return cellsOf[name];
  const flat = L => { const o = []; for (const [dy, x0, x1] of L) for (let dx = x0; dx <= x1; dx += SCENE_CELL) o.push(dx, dy); return o; };
  return (cellsOf[name] = {body:flat(SCN[name].body), foot:flat(SCN[name].foot)});
}
// A lot (world.js, LOTS) takes the room of everything that may ever stand on it: the masks of all its scenes together,
// so building never moves a tree or a neighbour. suf: '' or '_wide'.
function lotCells(id, suf){
  const k = 'lot:' + id + suf; if (cellsOf[k]) return cellsOf[k];
  const join = part => { const seen = new Set(), o = []; for (const n of lotScenes(id)){ const L = sceneCells(n + suf)[part];
    for (let i = 0; i < L.length; i += 2){ const q = L[i] + ',' + L[i + 1]; if (!seen.has(q)){ seen.add(q); o.push(L[i], L[i + 1]); } } } return o; };
  return (cellsOf[k] = {body:join('body'), foot:join('foot')});
}
// The box of a lot's room, CSS px from its anchor: x0…x1, y0…y1 on the ground, top: the highest thing that may stand there.
export function lotBox(it){
  const {foot, body} = lotCells(it.lot, it.suf), side = (L, k, f) => f(...L.filter((_, i) => i % 2 === k)), h = SCENE_CELL / 2;
  return {x0:side(foot, 0, Math.min) - h, x1:side(foot, 0, Math.max) + h, y0:side(foot, 1, Math.min) - h, y1:side(foot, 1, Math.max) + h, top:side(body, 1, Math.min) - h};
}
export const onScene = (key, it, x, y) => { const B = sceneCells(key).body, h = SCENE_CELL / 2; for (let i = 0; i < B.length; i += 2) if (Math.abs(it.x + B[i] - x) <= h && Math.abs(it.y + B[i + 1] - y) <= h) return true; return false; };
export const sceneTop = key => sceneCells(key).body.reduce((m, v, i) => i % 2 && v < m ? v : m, 0);
const itemCells = o => o.lot ? lotCells(o.lot, o.suf) : sceneCells(o.name.slice(6));
/* Each region scene goes beside its levels: the anchor is searched on a grid between the two nodes, the scene must
   keep its whole picture off the road, the buttons and other scenes, and its lot off the river (a pier is the other
   way round: its wet points must stand in the water). Of the places that fit, the one whose door is about 75 px from
   the road and nearest the middle of the levels wins. Then a path from the door to the road, if a short one fits. */
function placeScenes(occ, road, river, nodes, dist, items){
  const C = SCENE_CELL, placed = [], paths = [];
  const nodeY = g => nodes[Math.min(nodes.length, Math.max(1, g)) - 1].y;
  // the best spot for one scene (m: its data, cells: its masks), or null
  const findRoom = (sp, m, cells) => {
    const bank = sp.at === 'bank';
    const fits = (X, Y) => {
      const B = cells.body, F = cells.foot;
      for (let i = 0; i < B.length; i += 2) if (occ.at(X + B[i], Y + B[i + 1]) & (ROAD_BIT | NODE_BIT | SCN_BIT | OUT_BIT)) return false;
      if (bank){
        if (occ.at(X, Y) & WATER_BIT) return false;
        return m.wet.every(([dx, dy]) => occ.at(X + dx, Y + dy) & WATER_BIT);
      }
      for (let i = 0; i < F.length; i += 2) if (occ.at(X + F[i], Y + F[i + 1]) & BANK_BIT) return false;
      return true;
    };
    let best = null; const step = (mapW >= WIDE_MIN ? 3 : 2) * C;
    // its own levels first; on a narrow screen there may be no room there, then one level more on each side, then two
    for (let wide = 0; wide <= 2 && !best; wide++){
      const g0 = sp.levels[0] - wide, g1 = sp.levels[1] + wide, yTop = nodeY(g1) - 20, yBot = nodeY(g0) + 50, yMid = (nodeY(sp.levels[0]) + nodeY(sp.levels[1])) / 2;
      const near = road.filter(p => p.y > yTop - 400 && p.y < yBot + 400);   // only this stretch of road matters
      const tryAt = (X, Y) => { if (Y < yTop || Y > yBot || !fits(X, Y)) return;
        // a scene with a door wants it about 75 px from the road; a doorless one (nature) stands about 170 px away
        const d = m.door ? dist(near, X + m.door[0], Y + m.door[1], 400) : dist(near, X, Y, 400), score = Math.abs(d - (m.door ? 75 : 170)) + Math.abs(Y - yMid) * .25;
        if (!best || score < best.score) best = {X, Y, score};
        top.push({X, Y, score}); };
      // every other cell first (every third on a wide map), then the cells around the best few of those
      const top = [];
      for (let Y = Math.ceil(yTop / C) * C; Y <= yBot; Y += step){
        // on a wide screen look no farther than 300 px from the road: a scene is part of the street
        const rx = near.reduce((a, p) => Math.abs(p.y - Y) < Math.abs(a.y - Y) ? p : a, near[0]).x;
        for (let X = Math.max(C, Math.ceil((rx - 300) / C) * C); X < Math.min(mapW, rx + 300); X += step) tryAt(X, Y);
      }
      for (const {X, Y} of top.sort((a, b) => a.score - b.score).slice(0, 2)) for (let dx = -step + C; dx < step; dx += C) for (let dy = -step + C; dy < step; dy += C) if (dx || dy) tryAt(X + dx, Y + dy);
    }
    return best;
  };
  for (const R of REGIONS) for (const sp of R.scenes){
    // on a wide map the fuller version first, once its picture is here (some scenes exist only wide); if it finds no
    // room, the compact one
    if (sp.minW && mapW < sp.minW) continue;
    const name = sp.lot ? variantScene(sp.lot, Object.keys(LOTS[sp.lot].variants)[0], 1) : sp.name;   // a lot's variants share the door
    const keys = [mapW >= WIDE_MIN && SCN[name + '_wide'] && name + '_wide', SCN[name] && name].filter(Boolean);
    let best = null, key, m, cells;
    for (const k of keys){ key = k; m = SCN[k]; cells = sp.lot ? lotCells(sp.lot, k.slice(name.length)) : sceneCells(k); best = findRoom(sp, m, cells); if (best) break; }
    if (!keys.length) continue;
    if (!best){ placed.push({name:sp.lot || sp.name, lot:sp.lot, missed:true}); continue; }
    const {X, Y} = best, path = m.door && scenePath(occ, road, river, nodes, dist, X + m.door[0], Y + m.door[1]);
    const B = cells.body; for (let i = 0; i < B.length; i += 2) occ.mark(X + B[i] + C / 2, Y + B[i + 1] + C / 2, C * .6, C * .6, SCN_BIT);
    if (path){ paths.push(path); for (const p of path) occ.mark(p.x, p.y, 8, 8, PATH_BIT); }
    if (sp.lot) items.push({name:'lot_' + sp.lot, lot:sp.lot, suf:key.slice(name.length), x:X, y:Y, s:.5});   // not painted: village.js puts it there
    else items.push({name:'scene_' + key, x:X, y:Y, s:.5});
    placed.push({name:sp.lot || key, lot:sp.lot, x:X, y:Y, path:!!path});
  }
  return {placed, paths};
}
// A soft curve from a door to the road's edge: joins the road away from the buttons, never over the river or another scene.
function scenePath(occ, road, river, nodes, dist, sx, sy){
  const maxLen = mapW >= WIDE_MIN ? 230 : 170;   // a wide map has room for longer paths
  const cand = road.filter(q => Math.abs(q.y - sy) < 170 && !nodes.some(n => (n.x - q.x) ** 2 + (n.y - q.y) ** 2 < 44 * 44))
    .map(q => ({q, L:Math.hypot(q.x - sx, q.y - sy)})).filter(c => c.L <= maxLen).sort((a, b) => a.L - b.L);
  // the nearest spot of the road the path reaches without the river or another scene in the way
  const rv = river.filter(q => Math.abs(q.y - sy) < maxLen + 80);   // only the river near this door matters
  for (const {q:p, L:L0} of cand.slice(0, 40)){
    const L = L0 || 1, ex = p.x + (sx - p.x) / L * 20, ey = p.y + (sy - p.y) / L * 20;
    const mx = (sx + ex) / 2 + (ey - sy) * .18, my = (sy + ey) / 2 - (ex - sx) * .18, pts = [];
    for (let i = 0; i <= 24; i++){ const t = i / 24, u = 1 - t; pts.push({x:u * u * sx + 2 * u * t * mx + t * t * ex, y:u * u * sy + 2 * u * t * my + t * t * ey}); }
    if (!pts.some(q => (occ.at(q.x, q.y) & SCN_BIT) || dist(rv, q.x, q.y, 60) < 40)) return pts;
  }
  return null;
}
export let SCENE = null;
function buildScene(){
  const W = mapW, fit = Math.min(1, W / 520);
  const nodes = []; for (let ch = 0; ch < CHAPTERS.length; ch++) for (let l = 1; l <= LEVELS; l++) nodes.push(nodePos(ch, l));
  const road = catmull([{x:nodes[0].x - 40, y:totalH + 120}, ...nodes, {x:nodes[nodes.length - 1].x + 40, y:-120}], 6);
  const roadXAt = y => { let lo = 0, hi = road.length - 1; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (road[m].y > y) lo = m; else hi = m; } const a = road[lo], b = road[hi], t = (a.y - y) / Math.max(1e-6, a.y - b.y); return a.x + (b.x - a.x) * Math.min(1, Math.max(0, t)); };
  const crossY = CROSS.map(g => totalH - (nodeYbG(g) + nodeYbG(g + 1)) / 2);
  const A = Math.max(185, W * .42), hw = 100, river = [];
  for (let y = totalH + 80; y >= -80; y -= 7){
    let kBelow = crossY.filter(cy => cy > y).length, D = A * (kBelow % 2 ? -1 : 1);
    for (const cy of crossY){ if (Math.abs(y - cy) < hw){ const sb = (crossY.filter(c2 => c2 > cy + hw - 1e-6).length % 2) ? -1 : 1, u = (cy + hw - y) / (2 * hw); D = A * sb * Math.cos(Math.PI * u); } }
    D += Math.sin((y - GROWN) / 85) * 18 + Math.sin((y - GROWN) / 230) * 22;
    river.push({x:roadXAt(y) + D, y});
  }
  // soften the bends: several box-blur passes over the river's x so no sharp corners remain
  for (let pass = 0; pass < 5; pass++){
    const xs = river.map(p => p.x);
    for (let i = 0; i < river.length; i++){ let sum = 0, n = 0; for (let k = -11; k <= 11; k++){ const j = i + k; if (j < 0 || j >= river.length) continue; sum += xs[j]; n++; } river[i].x = sum / n; }
  }
  // is any point of the line within rad of (x, y)? The lines are cut into bands by height, so only the points around y are looked at
  const BANDH = 64, banded = L => { const B = new Map(); for (const p of L){ const b = Math.floor(p.y / BANDH); B.has(b) ? B.get(b).push(p) : B.set(b, [p]); } return B; };
  const roadB = banded(road), riverB = banded(river);
  const near = (B, x, y, rad) => { const r2 = rad * rad;
    for (let b = Math.floor((y - rad) / BANDH); b <= Math.floor((y + rad) / BANDH); b++) for (const p of B.get(b) || []) if ((p.x - x) ** 2 + (p.y - y) ** 2 <= r2) return true;
    return false; };
  const dist = (L, x, y, lim = 400) => { let m = lim * lim; for (const p of L){ if (Math.abs(p.y - y) > lim) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  // bridges: runs of road samples that pass over the river
  const bridges = []; let run = [];
  for (const p of road){ if (near(riverB, p.x, p.y, 46)) run.push(p); else if (run.length){ bridges.push(run); run = []; } }
  if (run.length) bridges.push(run);
  const bridgeSegs = bridges.map(seg => { const i0 = road.indexOf(seg[0]), i1 = road.indexOf(seg[seg.length - 1]); return road.slice(Math.max(0, i0 - 3), i1 + 4); });
  // props
  const items = [], taken = new Map();   // taken: what stands where, by band of height
  const occ = occupancy(W, road, river, nodes);
  const scenes = placeScenes(occ, road, river, nodes, dist, items);
  // trees and the rest keep off the scenes and their paths: their foot off both, a tree's crown off the scenes
  const crowded = (x, y, rad) => { for (let b = Math.floor((y - 110) / BANDH); b <= Math.floor((y + 110) / BANDH); b++) for (const t of taken.get(b) || []) if ((t.x - x) ** 2 + ((t.y - y) * 1.4) ** 2 < (t.r + rad) ** 2) return true; return false; };
  const isTaken = (x, y, rad) => crowded(x, y, rad)
    || occ.any(x - rad, y - rad * .7, x + rad, y + rad * .7, SCN_BIT | PATH_BIT) || (rad >= 20 && occ.any(x - rad * .8, y - 120, x + rad * .8, y, SCN_BIT));
  const TREE = 1.2;   // trees and bushes a bit larger than true scale, in step with the village scenes
  const add = (name, x, y, s, rad) => { items.push({name, x, y, s}); if (rad){ const b = Math.floor(y / BANDH); taken.has(b) ? taken.get(b).push({x, y, r:rad}) : taken.set(b, [{x, y, r:rad}]); } };
  const free = (x, y, roadPad, riverPad) => !near(roadB, x, y, roadPad) && !near(riverB, x, y, riverPad);
  const place = (a, b) => mulberry32((Math.imul(a, 2654435761) ^ Math.imul(b, 40503) ^ 4242) >>> 0);   // each spot has its own dice
  for (let g = 2; g <= NLEV; g += 3){
    const ch = Math.floor((g - 1) / LEVELS), lvl = (g - 1) % LEVELS + 1, n = nodePos(ch, lvl), S = SET[seasonOf(ch)], r = place(g, 7);
    if (REGIONS.some(R => R.chapter === ch)) continue;   // a region's chapter has mini-scenes instead
    const sides = n.x < W / 2 ? [1, -1] : [-1, 1];
    let placed = false;
    for (const side of sides){
      for (const off of [150, 120, 185]){ const x = n.x + side * off * (.7 + fit * .3), y = n.y + 6;
        if (x < 40 || x > W - 40 || !free(x, y, 82, 76) || isTaken(x, y, 50)) continue;
        const hero = S.hero[Math.floor((g - 2) / 3) % S.hero.length], m = SPR[hero]; if (!m) continue;
        const s = Math.min(.66, (124 * (.75 + fit * .25)) / m.h); add(hero, x, y, s, m.w * s * .55);
        for (let k = 0; k < 3; k++){ const px = x - side * (40 + r() * 26) * fit, py = y + 16 + (r() - .5) * 40; if (free(px, py, 44, 44) && !isTaken(px, py, 10)) add(pick(r, S.props), px, py, .42 + r() * .12, 14); }
        placed = true; break;
      }
      if (placed) break;
    }
  }
  for (let ch = 0; ch < CHAPTERS.length; ch++){ const S = SET[seasonOf(ch)]; if (!S.lamp) continue;
    for (let l = 1; l <= LEVELS; l++){ const n = nodePos(ch, l), side = n.x < W / 2 ? -1 : 1, x = n.x + side * 60, y = n.y + 8;
      if (x > 16 && x < W - 16 && free(x, y, 40, 44) && !isTaken(x, y, 14)) add(S.lamp, x, y, .5, 14); } }
  /* Nature over the whole map, evenly (author, 5 Dec): one group per cell of a jittered grid on all free ground —
     a clump of trees, a bush, or flowers and small things (no rocks: flowers replaced them earlier) — and some cells
     left as open meadow. Before, trees walled the screen edges and the ground between the road and the river stayed
     empty on a wide screen. */
  const CELL = 112, gx = Math.max(3, Math.round(W / CELL)), cw = W / gx;
  // from the bottom row up, each cell with its own dice: a chapter added on top changes nothing below it
  const y00 = (40 + GROWN) % CELL;
  for (let row = Math.floor((totalH - 41 - y00) / CELL); row >= 0; row--) for (let k = 0; k < gx; k++){
    const y0 = y00 + row * CELL, r = place(Math.round((totalH - y0) / CELL), k), roll = r();
    if (roll < .14) continue;   // open meadow
    for (let t = 0; t < 12; t++){   // on a phone the free ground is narrow: try several spots in the cell
      const x = (k + .05 + r() * .9) * cw, y = y0 + (.05 + r() * .9) * CELL, S = SET[seasonOf(chapterPick(y, r))];
      if (roll < .5){   // trees: one to three, a small grove
        if (!free(x, y, 70, 56) || isTaken(x, y, 26)) continue;
        const n = 1 + Math.floor(r() * 2.6);
        for (let m = 0; m < n; m++){ const px = x + (m ? (r() - .5) * 70 : 0), py = y + (m ? (r() - .5) * 34 : 0);
          if (m && (!free(px, py, 70, 56) || isTaken(px, py, 22))) continue;
          add(pick(r, r() < .8 ? S.trees : S.bushes), px, py, (.5 + r() * .22) * TREE, 24); }
      } else if (roll < .7){   // a bush
        if (!free(x, y, 56, 50) || isTaken(x, y, 20)) continue;
        add(pick(r, S.bushes), x, y, (.48 + r() * .18) * TREE, 20);
      } else {   // flowers and small things, two or three together
        if (!free(x, y, 46, 42) || isTaken(x, y, 10)) continue;
        for (let m = 0, n = 2 + Math.floor(r() * 2); m < n; m++){ const px = x + (m ? (r() - .5) * 44 : 0), py = y + (m ? (r() - .5) * 22 : 0);
          if (m && (!free(px, py, 46, 42) || isTaken(px, py, 10))) continue;
          const nm = pick(r, S.small);   // flowers (nat_*) are rendered bigger than the bushes: about half the scale
          add(nm, px, py, (.3 + r() * .12) * (nm.startsWith('nat_') ? .55 : 1), 10); }
      }
      break;
    }
  }
  items.sort((a, b) => a.y - b.y);
  // is the ground free within rad of a point: no road, river, button, scene or path (village.js, for Точка)
  const bare = (x, y, rad) => !occ.any(x - rad, y - rad * .7, x + rad, y + rad * .5, ROAD_BIT | BANK_BIT | NODE_BIT | SCN_BIT | PATH_BIT | OUT_BIT);
  SCENE = {road, river, bridgeSegs, items, nodes, paths:scenes.paths, placed:scenes.placed, bare};
}
function vgrad(ctx, top, h, key){ const g = ctx.createLinearGradient(0, top, 0, top + h); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, palAt(top + h * i / 12, key)); return g; }
function drawBridge(ctx, seg){
  if (seg.length < 2) return;
  ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  ctx.save(); ctx.translate(0, 8); ctx.strokeStyle = 'rgba(10,8,30,.3)'; ctx.lineWidth = 64; tracePath(ctx, seg); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = '#6E3F22'; ctx.lineWidth = 64; tracePath(ctx, seg); ctx.stroke();
  ctx.strokeStyle = '#BC8350'; ctx.lineWidth = 56; tracePath(ctx, seg); ctx.stroke();
  let acc = 0; ctx.strokeStyle = '#8A5631'; ctx.lineWidth = 2;
  for (let i = 1; i < seg.length; i++){
    const p = seg[i - 1], q = seg[i]; acc += Math.hypot(q.x - p.x, q.y - p.y); if (acc < 8) continue; acc = 0;
    const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2, cx = Math.cos(a) * 27, cy = Math.sin(a) * 27;
    ctx.beginPath(); ctx.moveTo(q.x - cx, q.y - cy); ctx.lineTo(q.x + cx, q.y + cy); ctx.stroke();
  }
  for (const side of [-1, 1]){
    const rail = offsetLine(seg, 30 * side);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#6E3F22'; ctx.lineWidth = 7; tracePath(ctx, rail); ctx.stroke();
    ctx.strokeStyle = '#D69A60'; ctx.lineWidth = 3; ctx.save(); ctx.translate(0, -1.5); tracePath(ctx, rail); ctx.stroke(); ctx.restore();
    for (const p of [rail[0], rail[rail.length - 1]]){ ctx.fillStyle = '#6E3F22'; rrect(ctx, p.x - 5, p.y - 13, 10, 17, 3); ctx.fill(); ctx.fillStyle = '#C98E58'; rrect(ctx, p.x - 4, p.y - 13, 8, 5, 2); ctx.fill(); }
  }
}
function paintChunk(ctx, W, top, h){
  const S = SCENE, inView = p => p.y > top - 200 && p.y < top + h + 200;
  // the scatter (grass patches, tufts, dots, ripples, lilies, stones) is seeded by where it is on the map, not by the
  // chunk: each chunk draws all of it that reaches into it, so it runs on across the chunks' seams
  const seed = (k, salt) => mulberry32((Math.imul(k, 2654435761) ^ salt) >>> 0), BAND = 250;
  const bands = (pad, f) => { for (let b = Math.floor((top - GROWN - pad) / BAND); b * BAND + GROWN < top + h + pad; b++) f(b * BAND + GROWN, b); };
  ctx.save(); ctx.translate(0, -top); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = vgrad(ctx, top, h, 'grass'); ctx.fillRect(0, top, W, h);
  bands(60, (y0, b) => { const r = seed(b, 11); for (let i = 0; i < BAND / 20; i++){ const y = y0 + r() * BAND; ctx.fillStyle = palAt(y, r() < .5 ? 'grassD' : 'grassL'); ctx.globalAlpha = .35; ctx.beginPath(); ctx.ellipse(r() * W, y, 50 + r() * 130, 18 + r() * 38, 0, 0, Math.PI * 2); ctx.fill(); } });
  ctx.globalAlpha = 1; ctx.lineWidth = 2;
  bands(10, (y0, b) => { const r = seed(b, 22); for (let i = 0; i < BAND / 5; i++){ const x = r() * W, y = y0 + r() * BAND; ctx.strokeStyle = palAt(y, 'tuft'); ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x - 1.5, y - 5); ctx.moveTo(x, y); ctx.lineTo(x + .5, y - 7); ctx.moveTo(x + 3, y); ctx.lineTo(x + 4, y - 4); ctx.stroke(); } });
  bands(5, (y0, b) => { const r = seed(b, 33); for (let i = 0; i < BAND / 8; i++){ const y = y0 + r() * BAND; ctx.fillStyle = pick(r, MAPPAL[seasonOf(chapterPick(y, r))].dots); circ(ctx, r() * W, y, 1.4 + r() * 1.6); ctx.fill(); } });
  const riv = S.river.filter(inView), i0 = S.river.indexOf(riv[0]);
  if (riv.length > 1){
    ctx.save(); ctx.translate(0, 7); ctx.strokeStyle = vgrad(ctx, top, h, 'bankD'); ctx.lineWidth = 86; tracePath(ctx, riv); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = vgrad(ctx, top, h, 'bank'); ctx.lineWidth = 86; tracePath(ctx, riv); ctx.stroke();
    ctx.strokeStyle = vgrad(ctx, top, h, 'waterD'); ctx.lineWidth = 66; tracePath(ctx, riv); ctx.stroke();
    ctx.strokeStyle = vgrad(ctx, top, h, 'water'); ctx.lineWidth = 50; tracePath(ctx, riv); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 18; tracePath(ctx, offsetLine(riv, -8)); ctx.stroke();
    for (const side of [-1, 1]){ ctx.strokeStyle = vgrad(ctx, top, h, 'foam'); ctx.globalAlpha = .75; ctx.lineWidth = 3; tracePath(ctx, offsetLine(riv, 31 * side)); ctx.stroke(); }
    ctx.globalAlpha = 1;
    for (let i = (6 - i0 % 6) % 6; i < riv.length; i += 6){ const p = riv[i], r = seed(i0 + i, 44); if (r() < .5) continue; const o = (r() - .5) * 30, w = 6 + r() * 8; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x + o - w, p.y); ctx.quadraticCurveTo(p.x + o, p.y - 3, p.x + o + w, p.y); ctx.stroke(); }
    for (let i = ((3 - i0) % 17 + 17) % 17; i < riv.length; i += 17){ const p = riv[i], r = seed(i0 + i, 55); if (r() < .45 || S.road.some(q => Math.abs(q.y - p.y) < 50 && Math.abs(q.x - p.x) < 60)) continue; const x = p.x + (r() - .5) * 26, y = p.y;
      ctx.fillStyle = palAt(y, 'lily'); ctx.beginPath(); ctx.ellipse(x, y, 9, 5.5, 0, .5, Math.PI * 2 - .1); ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(x - 2, y - 1.5, 4, 2, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  for (const P of S.paths){   // paths from the scenes' doors, under the road so they join it
    if (!P.some(inView)) continue;
    for (const [w, k] of [[11, 'roadE'], [8, 'road']]){ ctx.strokeStyle = palAt(P[0].y, k); ctx.lineWidth = w; tracePath(ctx, P); ctx.stroke(); }
  }
  const road = S.road.filter(inView), j0 = S.road.indexOf(road[0]);
  if (road.length > 1){
    ctx.save(); ctx.translate(0, 6); ctx.strokeStyle = 'rgba(20,14,40,.16)'; ctx.lineWidth = 64; tracePath(ctx, road); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = vgrad(ctx, top, h, 'roadE'); ctx.lineWidth = 60; tracePath(ctx, road); ctx.stroke();
    ctx.strokeStyle = vgrad(ctx, top, h, 'road'); ctx.lineWidth = 50; tracePath(ctx, road); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 18; tracePath(ctx, road); ctx.stroke();
    for (let i = 0; i < road.length - 1; i++){
      const r = seed(j0 + i, 66); if (r() < .4) continue;
      const p = road[i], q = road[i + 1], ang = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2, off = (r() - .5) * 40, st = MAPPAL[seasonOf(chapterPick(p.y, r))].stone;
      ctx.fillStyle = pick(r, st); ctx.beginPath(); ctx.ellipse(p.x + Math.cos(ang) * off, p.y + Math.sin(ang) * off, 2.5 + r() * 3.5, 1.8 + r() * 2, r() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const seg of S.bridgeSegs) if (seg.some(inView)) drawBridge(ctx, seg);
  if (top < 140){ const r = seed(0, 77); ctx.fillStyle = 'rgba(255,255,255,.95)'; for (let x = -20; x < W + 40; x += 34){ circ(ctx, x, 8 + r() * 14, 24 + r() * 22); ctx.fill(); } ctx.fillStyle = 'rgba(255,255,255,.6)'; for (let x = -10; x < W + 40; x += 40){ circ(ctx, x, 44 + r() * 14, 20 + r() * 18); ctx.fill(); } }
  for (const it of S.items){
    if (it.y < top - 240 || it.y > top + h + 260) continue;
    const m = SPR[it.name], im = IMG[it.name]; if (!m || !im || !im.naturalWidth) continue;
    ctx.drawImage(im, it.x - m.ax * it.s, it.y - m.ay * it.s, m.w * it.s, m.h * it.s);
  }
  ctx.restore();
}
tintKit();
export function renderChest(){
  const b = $('#chestBtn'), f = chestFill();
  b.innerHTML = `${I.star}<span class="cbar"><i style="width:${f / CHEST_SIZE * 100}%"></i></span><span>${f}/${CHEST_SIZE}</span>${I.chest.replace('<svg', '<svg class="ch"')}`;
  b.classList.toggle('ready', chestReady());
  b.setAttribute('aria-label', chestReady() ? 'Сундук готов, открыть' : `Звёзды до сундука: ${f} из ${CHEST_SIZE}`);
}
/* The map is made once: chunks of the scene, a button per level and the pin. The scene is painted again only when
   the width changes, and all of it is made anew once more when the sprites arrive. Coming back to the map only
   updates the nodes, the pin and the header. */
/* Level key → its 140×108 picture: it never changes, so it is painted once, and only when its button first comes
   within NEAR px of the screen (thumbView): a player far along the map does not wait for two hundred of them. */
const thumbs = {}, thumbQ = new Map();   // thumbQ: canvases not painted yet → [chapter, level]
function thumb(ch, l){
  const k = key(ch, l); if (thumbs[k]) return thumbs[k];
  const c = document.createElement('canvas'); c.width = 140; c.height = 108; thumbQ.set(c, [ch, l]);
  return (thumbs[k] = c);
}
function thumbView(){
  if (!thumbQ.size) return;
  const sc = $('#mapScroll'), v0 = sc.scrollTop - NEAR, v1 = sc.scrollTop + sc.clientHeight + NEAR;
  for (const [c, [ch, l]] of thumbQ){ const {y} = nodePos(ch, l); if (y > v0 && y < v1){ thumbQ.delete(c); paintThumb(c, ch, l); } }
}
function paintThumb(c, ch, l){
  const cf = levelCfg(ch, l), tw = 140, th = Math.round(tw * cf.rows / cf.cols), tmp = document.createElement('canvas'); tmp.width = tw; tmp.height = th; paintArt(tmp.getContext('2d'), tw, th, levelArt(ch, l));
  const sh = Math.min(th, tw * 108 / 140); c.getContext('2d').drawImage(tmp, 0, (th - sh) / 2, tw, sh, 0, 0, 140, 108);
}
let regions = [];
const nodeState = {};   // level key → what its button shows now: rebuilt only when this changes
function createMap(){
  const map = $('#map');
  map.style.height = totalH + 'px'; map.innerHTML = ''; nodeEls = {}; regions = []; mapW = 0;
  for (const k in nodeState) delete nodeState[k];
  for (let top = 0; top < totalH; top += MAPC.chunk){
    const h = Math.min(MAPC.chunk, totalH - top), c = document.createElement('canvas'); c.className = 'region'; c.style.top = top + 'px'; c.style.height = h + 'px';
    map.appendChild(c); regions.push({c, top, h, on:false});   // painted near the screen (chunkView)
  }
  for (let ch = 0; ch < CHAPTERS.length; ch++) for (let l = 1; l <= LEVELS; l++){
    const b = document.createElement('button');
    b.addEventListener('click', () => { sClick(); openLevel(ch, l); });
    map.appendChild(b); nodeEls[key(ch, l)] = b;
  }
  pinEl = document.createElement('div'); pinEl.className = 'pin'; pinEl.innerHTML = I.pin;
  map.appendChild(pinEl);
}
/* The painted map exists only near the screen (iteration 8): a chunk is painted when it comes within NEAR px of the
   screen and emptied when it is farther than FAR, so the canvases hold about three chunks however long the map is.
   Its sprites load on demand; a chunk painted before they came is painted again when they are here. One chunk a frame.
   Until painted, a chunk shows its grass colour. */
const NEAR = 1200, FAR = 3000;
let chunkGen = 0, chunkQ = [], chunkRaf = 0;
const chunkNames = R => [...new Set(SCENE.items.filter(it => !it.lot && it.y >= R.top - 240 && it.y <= R.top + R.h + 260).map(it => it.name))];
function paintOne(R){
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5), c = R.c;
  c.width = Math.round(mapW * dpr); c.height = Math.round(R.h * dpr);
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr); paintChunk(ctx, mapW, R.top, R.h);
}
function chunkStep(){
  chunkRaf = 0; const R = chunkQ.shift(); if (!R) return;
  if (R.on){ const g = chunkGen, names = chunkNames(R), late = names.filter(n => !spriteReady(n));
    paintOne(R);
    if (late.length) need(late).then(() => { if (g === chunkGen && R.on && !chunkQ.includes(R)){ chunkQ.push(R); if (!chunkRaf) chunkRaf = requestAnimationFrame(chunkStep); } }); }
  if (chunkQ.length) chunkRaf = requestAnimationFrame(chunkStep);
}
function chunkView(){
  if (!SCENE || !mapW) return;
  const sc = $('#mapScroll'), v0 = sc.scrollTop, v1 = v0 + sc.clientHeight, mid = (v0 + v1) / 2;
  for (const R of regions){
    const near = R.top + R.h > v0 - NEAR && R.top < v1 + NEAR, far = R.top + R.h < v0 - FAR || R.top > v1 + FAR;
    if (near && !R.on){ R.on = true; chunkQ.push(R); }
    else if (far && R.on){ R.on = false; R.c.width = R.c.height = 0; chunkQ = chunkQ.filter(q => q !== R); }
  }
  chunkQ.sort((a, b) => Math.abs(a.top + a.h / 2 - mid) - Math.abs(b.top + b.h / 2 - mid));   // the one on screen first
  if (chunkQ.length && !chunkRaf) chunkRaf = requestAnimationFrame(chunkStep);
}
function paintRegions(){
  chunkGen++; chunkQ = [];
  for (const R of regions){ R.on = false; R.c.width = R.c.height = 0; R.c.style.background = palAt(R.top + R.h / 2, 'grass'); }
  requestAnimationFrame(() => requestAnimationFrame(() => { chunkView(); thumbView(); }));   // after the scroll to the current level (main.js)
}
// What moves on the map (iterations 5–6): a windmill's sails, people and animals at their work, chimney smoke, rings
// on the water by a pier, glints on the river. DOM over the painted chunks, CSS animations of transform and opacity only; an item animates only near the
// screen (class on, set on scroll) and never while the map screen is hidden (styles.css). With reduced motion the
// sails, people and animals stand still and the rest is left out.
let fxEl = null, fxItems = [], fxRange = '';
// is (x, y) on the scene drawn by map item o (its body mask)? Smoke does not rise into the scene behind a chimney.
function sceneHit(o, x, y){
  if (!o.lot && !o.name.startsWith('scene_')) return false;
  const B = itemCells(o).body, h = SCENE_CELL / 2;
  for (let i = 0; i < B.length; i += 2) if (Math.abs(o.x + B[i] - x) <= h && Math.abs(o.y + B[i + 1] - y) <= h) return true;
  return false;
}
// A person or animal on the map (iteration 6). s (scene-data.js fx.live): its sheet (a row of frames per act and facing,
// frames w × h CSS px, the ground point at ax, ay in a frame), acts [name, weight, [min s, max s]] ([0, 0]: once),
// rows [act, facing, row, frames, seconds], the spots it may stand on (nodes, CSS px from the scene's anchor; the first
// is where it starts) and the steps between them (edges [a, b, facing from a to b]; back is facing + 2), step: seconds a
// step. It picks an act and keeps it a while, or (a roamer, now and then) walks 1–3 steps one way; only near the
// screen and while the map is shown (elsewhere it waits where it is). Facings 0..3 are the four diagonals; a roamer
// acts facing the viewer (0 or 3), so after a step away (1 or 2) it turns round.
let fxTimers = new Set();
const fxAfter = (f, sec) => { const t = setTimeout(() => { fxTimers.delete(t); f(); }, sec * 1000); fxTimers.add(t); return t; };
const FRONT = [0, 0, 3, 3];
function actor(e, s, r, sy){
  const img = e.firstChild, n0 = s.nodes[0];
  if (reduceMotion){ show(s.rows[0]); return; }
  let node = 0, dir = s.home || 0, pend = 0, busy = false;
  const rowOf = (act, d) => s.rows.find(q => q[0] === act && q[1] === d) || s.rows.find(q => q[0] === act && q[1] === FRONT[d]) || s.rows.find(q => q[0] === act);
  function show(q){ img.style.top = -q[2] * s.h + 'px'; e.style.setProperty('--n', q[3]); e.style.setProperty('--fw', s.w + 'px'); e.style.setProperty('--t', q[4] + 's');
    img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; return q; }
  const later = (f, sec) => { pend = fxAfter(() => { if (e.isConnected) f(); }, sec); };   // gone from the map (a lot rebuilt): it stops
  const live = () => e.classList.contains('on') && $('#mapScreen').classList.contains('active') && !document.hidden;
  const go = (j, d, then) => { const [x, y] = s.nodes[j], cy = s.nodes[node][1]; show(rowOf('walk', d));
    e.style.zIndex = Math.round(sy + Math.max(y, cy)); e.style.transition = `transform ${s.step}s linear`;
    e.style.transform = `translate(${(x - n0[0]).toFixed(1)}px,${(y - n0[1]).toFixed(1)}px)`; node = j; dir = d;
    later(then, s.step); };
  function next(){
    if (!live()){ later(next, 2); return; }
    const ways = s.edges.flatMap(([a, b, d]) => a === node ? [[b, d]] : b === node ? [[a, (d + 2) % 4]] : []);
    if (ways.length && r() < .4){   // a walk: one way, 1–3 steps while the lattice goes on that way
      const d = ways[Math.floor(r() * ways.length)][1]; let left = 1 + Math.floor(r() * 3); busy = true;
      const step = () => { const w = s.edges.flatMap(([a, b, dd]) => a === node && dd === d ? [b] : b === node && (dd + 2) % 4 === d ? [a] : []);
        if (!w.length || !left--){ e.style.zIndex = Math.round(sy + s.nodes[node][1]); busy = false; next(); return; }
        go(w[0], d, step); };
      step(); return; }
    let k = r() * s.acts.reduce((t, a) => t + a[1], 0), act = s.acts[0];
    for (const a of s.acts){ k -= a[1]; if (k < 0){ act = a; break; } }
    const q = show(rowOf(act[0], dir)), [lo, hi] = act[2], dur = q[4];
    dir = q[1]; later(next, hi ? Math.max(1, Math.round((lo + r() * (hi - lo)) / dur)) * dur : dur);
  }
  // a tap (iteration 7): a person waves, an animal hops; not in the middle of a walk
  const react = ['wave', 'call', 'hop'].find(a => s.rows.some(q => q[0] === a));
  e._ground = () => [parseFloat(e.style.left) + s.ax + s.nodes[node][0] - n0[0], parseFloat(e.style.top) + s.ay + s.nodes[node][1] - n0[1]];
  e._poke = () => { if (busy || !react || !live()) return false;
    clearTimeout(pend); fxTimers.delete(pend); const q = show(rowOf(react, dir)); dir = q[1]; later(next, q[4] * 2); return true; };
  show(rowOf(s.acts[0][0], dir)); later(next, r() * 3);
}
// One moving thing on the map; own: whose it is, so a lot can be taken off the map and put back (dropFx).
export function addFx(cls, x, y, html, style = '', own = ''){
  const e = document.createElement('div'); e.className = cls; e.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;` + style; e.innerHTML = html;
  fxEl.appendChild(e); fxItems.push({e, y, img:e.querySelector('img[data-src]'), own}); return e;
}
export function dropFx(own){ fxItems = fxItems.filter(f => { if (f.own !== own) return true; f.e.remove(); return false; }); }
export function fxSoon(){ fxRange = ''; requestAnimationFrame(fxView); }   // look again at what is near the screen
// Everything that moves in a scene (key: its name in scene-data.js) standing at map item it. Returns its people and
// animals: [{e, s}], s from scene-data.js.
// sceneParts: sails, smoke, rings on the water.
export function sceneActors(it, key, own){
  return ((SCN[key].fx || {}).live || []).map(s => {
    const [nx, ny] = s.nodes[0], e = addFx('fx-live', it.x + nx - s.ax, it.y + ny - s.ay,
      `<img data-src="${spriteSrc(s.img)}" data-half alt="">`, `width:${s.w}px;height:${s.h}px;z-index:${Math.round(it.y + ny)}`, own);
    fxItems[fxItems.length - 1].y = it.y + ny;
    actor(e, s, mulberry32(Math.round(it.x * 7 + it.y * 13 + nx * 3 + ny)), it.y); return {e, s}; });
}
export function sceneParts(it, key, r, own){
  const m = SCN[key], fx = m.fx || {};
  for (const s of fx.spin || []){
    const z = s.size / 2, [a, b, c, d] = s.m;   // the face-on picture, turned, then laid onto the view
    addFx('fx-spin', it.x + s.at[0], it.y + s.at[1], `<img data-src="${spriteSrc(s.img)}" alt="" style="width:${z}px;height:${z}px;left:${-z / 2}px;top:${-z / 2}px">`, `transform:matrix(${a},${b},${c},${d},0,0)`, own); }
  if (reduceMotion) return;
  for (const [dx, dy] of fx.smoke || []) if (!SCENE.items.some(o => o !== it && (sceneHit(o, it.x + dx + 8, it.y + dy - 18) || sceneHit(o, it.x + dx + 12, it.y + dy - 34)))) addFx('fx-smoke', it.x + dx, it.y + dy, '<i></i><i></i><i></i>', `--d:${(-r() * 3).toFixed(2)}s`, own);
  if (m.wet) for (const [dx, dy] of m.wet) addFx('fx-ripple', it.x + dx, it.y + dy + 2, '<i></i><i></i>', `--d:${(-r() * 3).toFixed(2)}s`, own);
}
function layoutFx(){
  if (fxEl) fxEl.remove(); fxItems = []; fxRange = ''; fxTimers.forEach(clearTimeout); fxTimers.clear();
  fxEl = document.createElement('div'); fxEl.className = 'map-fx'; fxEl.setAttribute('aria-hidden', 'true');
  const r = mulberry32(911), add = addFx, scenes = SCENE.items.filter(it => it.name.startsWith('scene_'));
  for (const it of scenes) sceneActors(it, it.name.slice(6));
  for (const it of scenes) sceneParts(it, it.name.slice(6), r);
  if (!reduceMotion) for (let i = 4; i < SCENE.river.length; i += 9 + Math.floor(r() * 6)){
    const p = SCENE.river[i], q = SCENE.river[Math.min(SCENE.river.length - 1, i + 1)];
    if (SCENE.road.some(t => Math.abs(t.y - p.y) < 46 && Math.abs(t.x - p.x) < 60)) continue;   // not on a bridge
    const ang = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2, o = (r() - .5) * 28;
    add('fx-glint', p.x + Math.cos(ang) * o, p.y + Math.sin(ang) * o, '', `--d:${(-r() * 5).toFixed(2)}s;--w:${(8 + r() * 8).toFixed(0)}px`);
  }
  if (!reduceMotion) ambient(add, mulberry32(912));   // its own dice: the glints above use more of them the longer the river
  $('#map').appendChild(fxEl); layoutLots();
  requestAnimationFrame(() => requestAnimationFrame(fxView));   // after the scroll to the current level
}
/* Atmosphere of the village (iteration 7), only where the scenes stand (fxZone): cloud shadows drifting with the wind
   (the footprint of KayKit's clouds, tools/world/cloud_shadows.py), warm patches of morning sun with motes in them,
   butterflies over the flowers, now and then a flock of birds across the screen. Birds and butterflies are not
   models: no pack has them, they are drawn here (svg and css). All of it CSS animation of transform, opacity and
   offset-distance, paused off screen like the rest; none of it with reduced motion. */
let fxZone = null;
const BIRD = '<svg viewBox="0 0 20 10"><path d="M0 7Q5 0 10 6Q15 0 20 7Q15 3 10 8Q5 3 0 7Z"/><path d="M0 3Q5 9 10 5Q15 9 20 3Q15 6 10 7Q5 6 0 3Z"/></svg>';
// a smooth closed loop (or open line) through points, as an svg path for offset-path
export function smoothPath(P, closed){
  const n = P.length, at = i => P[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))], f = v => v.toFixed(1);
  let d = `M${f(P[0][0])} ${f(P[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++){ const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`; }
  return d;
}
function ambient(add, r){
  const ys = SCENE.items.filter(it => it.lot || it.name.startsWith('scene_')).map(it => it.y);
  if (!ys.length){ fxZone = null; return; }
  const y0 = Math.min(...ys) - 260, y1 = Math.max(...ys) + 160; fxZone = [y0, y1];
  const TOP = 100000;   // above the scenes and their people, still under the buttons (they are not in .map-fx)
  // sun: a warm patch every ~650 px, from one side and then the other, breathing slowly, a few motes floating in it
  for (let y = y1 - 120, side = r() < .5 ? 0 : 1; y > y0; y -= 560 + r() * 180, side ^= 1){
    const R = 200 + r() * 90, x = side ? mapW - R * .35 : R * .35, motes = [];
    for (let i = 0; i < 6; i++){ const a = r() * Math.PI * 2, d = r() * R * .6;
      motes.push(`<i style="left:${(Math.cos(a) * d).toFixed(0)}px;top:${(Math.sin(a) * d * .6).toFixed(0)}px;--mx:${(6 + r() * 14).toFixed(0)}px;--my:${(-14 - r() * 22).toFixed(0)}px;--t:${(6 + r() * 5).toFixed(1)}s;--d:${(-r() * 10).toFixed(1)}s"></i>`); }
    add('fx-sun', x, y, `<div style="width:${2 * R}px;height:${1.3 * R}px;left:${-R}px;top:${-.65 * R}px;--d:${(-r() * 9).toFixed(1)}s"></div>` + motes.join(''), `z-index:${TOP}`);
  }
  // cloud shadows: one every ~600 px, crossing the whole width with the wind (left to right) at ~9 px a second
  for (let y = y1 - 200 - r() * 200, k = 0; y > y0; y -= 520 + r() * 220, k++){
    const name = k % 3 !== 1 ? 'fx_cloud_big' : 'fx_cloud_small', [w, h] = FXS[name], run = mapW + w, t = run / (8 + r() * 3);
    add('fx-cloud', -w, y, `<img data-src="${spriteSrc(name)}" alt="" style="width:${w}px;height:${h}px;top:${-h / 2}px">`, `z-index:${TOP + 1};--dx:${run}px;--t:${t.toFixed(0)}s;--d:${(-r() * t).toFixed(0)}s`);
  }
  // butterflies: over flowers in the village, one by each of a few of them (not two close together), a loop each
  const COL = ['#FFFFFF', '#FFE45C', '#9FD8FF', '#FFB65C'], spots = [];
  for (const it of SCENE.items) if (/flower|bloom/.test(it.name) && it.y > y0 && it.y < y1 && spots.every(p => Math.hypot(p.x - it.x, p.y - it.y) > 230)) spots.push(it);
  for (const it of spots){
    const P = [], n = 6, rx = 22 + r() * 16, ry = 12 + r() * 8;
    for (let i = 0; i < n; i++){ const a = i / n * Math.PI * 2; P.push([Math.cos(a) * rx * (.6 + r() * .6), -16 + Math.sin(a) * ry * (.6 + r() * .6) - r() * 10]); }
    add('fx-bfly', it.x, it.y - 6, `<div style="offset-path:path('${smoothPath(P, true)}');--t:${(9 + r() * 6).toFixed(1)}s;--d:${(-r() * 9).toFixed(1)}s;--c:${pick(r, COL)}"><i></i><i></i></div>`, `z-index:${Math.round(it.y) + 30}`);
  }
}
// a flock across the screen (every 20–40 s, while the village is on screen) or up from a tree (a tap): birds along
// smooth paths, the element gone when they are
function flock(x, y, n, up){
  const fl = document.createElement('div'); fl.className = 'fx-flock on'; fl.style.cssText = `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;z-index:100002`;
  const dir = up ? (x < mapW / 2 ? -1 : 1) : (Math.random() < .5 ? 1 : -1);
  let longest = 0;
  for (let i = 0; i < n; i++){
    const P = [], ox = up ? (Math.random() - .5) * 10 : -dir * i * 16, oy = up ? (Math.random() - .5) * 8 : (i % 2 ? 9 : -7) * Math.ceil(i / 2);
    if (up){ const far = mapW * .7 + 120; for (let k = 0; k <= 4; k++){ const t = k / 4; P.push([ox + dir * far * t * t + dir * 20 * t, oy - 40 * t - 240 * t * t + Math.sin(t * 6 + i) * 6]); } }
    else { const run = mapW + 120, sx = dir > 0 ? -60 - x : mapW + 60 - x; for (let k = 0; k <= 6; k++){ const t = k / 6; P.push([sx + ox + dir * run * t, oy + Math.sin(t * 5 + i * .7) * 14 - 30 * t]); } }
    const t = up ? 3.2 + Math.random() : (mapW + 120) / 85, w = 17 + Math.random() * 5; longest = Math.max(longest, t);
    fl.insertAdjacentHTML('beforeend', `<div style="width:${w.toFixed(0)}px;height:${(w / 2).toFixed(0)}px;offset-path:path('${smoothPath(P, false)}');--t:${t.toFixed(1)}s;--d:${(-Math.random() * .3).toFixed(2)}s;--f:${(.26 + Math.random() * .1).toFixed(2)}s${up ? ';animation-timing-function:ease-in' : ''}">${BIRD}</div>`);
  }
  fxEl.appendChild(fl); setTimeout(() => fl.remove(), (longest + .5) * 1000);
}
function flocks(){
  setTimeout(flocks, (20 + Math.random() * 20) * 1000);   // not in fxTimers: a new layout keeps this going
  const sc = $('#mapScroll');
  if (reduceMotion || !fxEl || !fxZone || document.hidden || !$('#mapScreen').classList.contains('active')) return;
  const v0 = sc.scrollTop, v1 = v0 + sc.clientHeight; if (v1 < fxZone[0] || v0 > fxZone[1]) return;
  flock(0, v0 + sc.clientHeight * (.15 + Math.random() * .5), 3 + Math.floor(Math.random() * 3), false);
}
// taps on the map (not on a button): a person or animal there reacts (actor, _poke), a tree lets birds go
const TREES = new Set(SET.flatMap(s => s.trees));
let treeRest = new WeakMap();
$('#map').addEventListener('click', ev => {
  if (!fxEl || ev.target.closest('button, .pin')) return;
  const b = $('#map').getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
  if (lotTap(x, y, 'first')) return;   // Точка, a camp or a blot
  if (reduceMotion){ lotTap(x, y); return; }
  let best = null, bd = 1e9;
  for (const e of fxEl.querySelectorAll('.fx-live.on')){ if (!e._ground) continue;
    const [gx, gy] = e._ground(), hw = Math.max(14, (parseFloat(e.style.width) * .5 - 8) / 1.7 + 4), hh = Math.max(24, (parseFloat(e.style.height) - 8) / 1.9);
    if (Math.abs(x - gx) < hw && y < gy + 8 && y > gy - hh){ const d = Math.hypot(x - gx, (y - gy + hh / 2) * .7); if (d < bd){ bd = d; best = e; } } }
  if (best && best._poke()){ lotTap(x, y, best); return; }   // someone who lives on a lot also says something
  if (lotTap(x, y)) return;   // a building on a lot: its window
  if (!fxZone || y < fxZone[0] || y > fxZone[1]) return;   // birds only in the village, like the rest of its atmosphere
  for (const it of SCENE.items){ if (!TREES.has(it.name)) continue; const m = SPR[it.name]; if (!m) continue;
    const l = it.x - m.ax * it.s, t = it.y - m.ay * it.s, w = m.w * it.s, h = m.h * it.s;
    if (x > l + w * .1 && x < l + w * .9 && y > t && y < t + h * .85){
      if (performance.now() - (treeRest.get(it) || -1e9) < 6000) return;
      treeRest.set(it, performance.now()); flock(x, t + h * .3, 2 + Math.floor(Math.random() * 2), true); return; } }
});
setTimeout(flocks, 8000);
function fxView(){
  const sc = $('#mapScroll'), y0 = sc.scrollTop - 250, y1 = sc.scrollTop + sc.clientHeight + 250, key = Math.round(y0 / 100) + ':' + Math.round(y1 / 100);
  if (key === fxRange) return; fxRange = key;
  // an item animates within 250 px of the screen; its picture loads within 900 px and is let go beyond FAR
  for (const {e, y, img} of fxItems){ e.classList.toggle('on', y > y0 && y < y1);
    if (!img) continue; const has = img.hasAttribute('src');
    if (!has && y > y0 - 650 && y < y1 + 650){ if ('half' in img.dataset) img.onload = () => { img.style.width = img.naturalWidth / 2 + 'px'; img.style.height = img.naturalHeight / 2 + 'px'; }; img.src = img.dataset.src; }
    else if (has && (y < y0 - FAR || y > y1 + FAR)) img.removeAttribute('src'); }
}
let fxRaf = 0;
$('#mapScroll').addEventListener('scroll', () => { if (!fxRaf) fxRaf = requestAnimationFrame(() => { fxRaf = 0; fxView(); chunkView(); thumbView(); }); }, {passive:true});
function layoutMap(w){
  mapW = w; buildScene(); paintRegions(); layoutFx();
  for (let ch = 0; ch < CHAPTERS.length; ch++) for (let l = 1; l <= LEVELS; l++){ const {x, y} = nodePos(ch, l), b = nodeEls[key(ch, l)]; b.style.left = x + 'px'; b.style.top = y + 'px'; }
}
function renderNode(ch, l, cur){
  const k = key(ch, l), b = nodeEls[k], done = isDone(ch, l), open = levelOpen(ch, l), tier = levelCfg(ch, l).tier;
  const isCur = cur.ch === ch && cur.lvl === l && !done;
  b.className = 'node' + (done ? ' done' : '') + (!open ? ' locked' : isCur ? ' cur' : '') + (done ? '' : tier === 1 ? ' hard' : tier === 2 ? ' vhard' : '');
  const state = done ? 'done' + starsOf(ch, l) : open ? 'open' : 'locked';
  if (nodeState[k] === state) return;
  nodeState[k] = state;
  b.setAttribute('aria-label', `Уровень ${gnum(ch, l)}, глава ${CHAPTERS[ch].name}${tier ? ', ' + TIER_NAMES[tier].toLowerCase() : ''}${done ? ', пройден' : open ? '' : ', закрыт'}`);
  if (done){
    b.replaceChildren(thumb(ch, l));
    b.insertAdjacentHTML('beforeend', `<span class="nst">${[0, 1, 2].map(i => i < starsOf(ch, l) ? I.star : I.starOff).join('')}</span>`);
  } else b.innerHTML = open ? `<span class="num">${gnum(ch, l)}</span>` : I.lock;
  if (tier && !done) b.insertAdjacentHTML('beforeend', `<span class="badge-tier">${I.flame}</span>`);
}
// Puts the pin on a node at once, without the slide its transition would give.
function placePin(ch, lvl){
  const {x, y} = nodePos(ch, lvl), left = x + 'px', top = y + 'px';
  if (pinEl.style.left === left && pinEl.style.top === top) return;
  pinEl.style.transition = 'none'; pinEl.style.left = left; pinEl.style.top = top;
  void pinEl.offsetWidth; pinEl.style.transition = '';
}
export function renderMap(){
  if (!pinEl) createMap();
  const w = $('#mapScroll').clientWidth || window.innerWidth;
  if (w !== mapW) layoutMap(w);
  const cur = frontier();
  for (let ch = 0; ch < CHAPTERS.length; ch++) for (let l = 1; l <= LEVELS; l++) renderNode(ch, l, cur);
  thumbView();
  placePin(cur.ch, cur.lvl);
  renderChest(); renderDailyBtn(); renderSide(); refreshLots();
  const cta = $('#cta'); cta.textContent = `Уровень ${gnum(cur.ch, cur.lvl)}`; cta.onclick = () => { sClick(); openLevel(cur.ch, cur.lvl); };
  renderCoins();
}
export function scrollToY(y, smooth = true){ const sc = $('#mapScroll'); sc.scrollTo({top:Math.max(0, y - sc.clientHeight * .5), behavior:smooth && !reduceMotion ? 'smooth' : 'auto'}); }
export function scrollToNode(ch, lvl, smooth){
  const sc = $('#mapScroll'), {y} = nodePos(ch, lvl);
  sc.scrollTo({top:Math.max(0, y - sc.clientHeight * .55), behavior:smooth && !reduceMotion ? 'smooth' : 'auto'});
}
export function showScreen(name){ $('#mapScreen').classList.toggle('active', name === 'map'); $('#gameScreen').classList.toggle('active', name === 'game'); }
export function showMap(){ endSession(); hideNudge(); showScreen('map'); tutPlace(); renderMap(); const cur = frontier(); scrollToNode(cur.ch, cur.lvl, false); musicChapter(cur.ch); storySoon(); }
// The village has something to show (a lot whose level is done): shown once the player is on the map with no window open.
export function storySoon(){ if (storyReady()) later(reduceMotion ? 0 : 700, () => { if ($('#mapScreen').classList.contains('active') && $('#modal').hidden) playStory(); }); }
export function nextOf(ch, lvl){ if (lvl < LEVELS) return {ch, lvl:lvl + 1}; if (ch < CHAPTERS.length - 1) return {ch:ch + 1, lvl:1}; return null; }
export function goNext(nx){
  const from = {ch:G.ch, lvl:G.lvl};
  endSession(); closePopup(true); showScreen('map'); renderMap();
  const fp = nodePos(from.ch, from.lvl); pinEl.style.transition = 'none'; pinEl.style.left = fp.x + 'px'; pinEl.style.top = fp.y + 'px';
  scrollToNode(from.ch, from.lvl, false);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    pinEl.style.transition = ''; const tp = nodePos(nx.ch, nx.lvl); pinEl.style.left = tp.x + 'px'; pinEl.style.top = tp.y + 'px';
    scrollToNode(nx.ch, nx.lvl, true);
    const n = nodeEls[key(nx.ch, nx.lvl)]; if (n) n.classList.add('pop');
    later(reduceMotion ? 0 : 1100, () => {
      if (!$('#mapScreen').classList.contains('active') || !$('#modal').hidden) return;
      if (storyReady()) playStory(); else if (chestReady()) openChest(); else if (levelOpen(nx.ch, nx.lvl)) openLevel(nx.ch, nx.lvl);
    });
  }));
}
let mapToastT = 0;
export function mapToast(msg){ const t = $('#mapToast'); t.textContent = msg; t.classList.add('show'); clearTimeout(mapToastT); mapToastT = setTimeout(() => t.classList.remove('show'), 1800); }
let mapResizeT = 0, lastMapW = 0;
new ResizeObserver(() => {
  const w = $('#mapScroll').clientWidth; if (!w || Math.abs(w - lastMapW) < 2) return; lastMapW = w;
  clearTimeout(mapResizeT); mapResizeT = setTimeout(() => { const sc = $('#mapScroll'), ratio = sc.scrollTop / Math.max(1, totalH); renderMap(); sc.scrollTop = ratio * totalH; }, 150);
}).observe($('#mapScroll'));
