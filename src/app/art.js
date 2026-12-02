/* «Под клетками» — procedural pictures under the cells: palettes, chapters, compositions, paintArt. */
import * as E from '../engine.js';
import {circ, hexA, mulberry32, pick, shade} from './util.js';
import {INK} from './icons.js';

export const PAL = {
  meadow:   {sky:['#BFE6F7','#E2F3F0','#FFF6DA'], sun:'#FFFDF2', hills:['#B8DDB0','#86C08A','#4F9B6E','#2C6E52'], water:['#9BD3E6','#5FA8C8'], tree:'#1E4F3B', mount:['#B4CEDD','#87A9BE'], snow:'#FFFFFF', roof:'#D9644A', wall:'#FFF3E0', win:'#6F98B0', sand:'#F1E3BF'},
  seaMorn:  {sky:['#CDEBF6','#E6F5F3','#FFF1D6'], sun:'#FFFFFF', hills:['#A9DCCB','#6DBBA9','#3B9590','#1F6670'], water:['#7CCAD5','#2F8FA3'], tree:'#123F48', mount:['#BCD8E1','#8DB3C4'], snow:'#FFFFFF', roof:'#E0784F', wall:'#FFF6E8', win:'#2F8FA3', sand:'#F4E6C4'},
  sunset:   {sky:['#FFE0B0','#FFB088','#F07A9C'], sun:'#FFF4D2', hills:['#E6A0A8','#C9789E','#9A5A93','#5E3A73'], water:['#F4A9A8','#8E5C9E'], tree:'#3D2550', mount:['#ECAAB4','#C47E9E'], snow:'#FFEDEF', roof:'#7A3A5A', wall:'#FFD9C4', win:'#FFE08A', sand:'#F6C9A6'},
  autumn:   {sky:['#FCEBC7','#F8C98A','#EE9A5C'], sun:'#FFF7E6', hills:['#E7B26E','#C9813F','#99582E','#5E3523'], water:['#F2BC82','#9B6040'], tree:'#3E2418', mount:['#E8BD8F','#C18B5F'], snow:'#FFF4E2', roof:'#7B2E1E', wall:'#FBE3C4', win:'#FFE6A0', sand:'#F3D3A0'},
  lavender: {sky:['#2B3474','#6C5BA8','#E99BB7'], sun:'#FFE9EF', hills:['#8C6FB4','#5F4C93','#3B3270','#211D49'], water:['#8274BA','#2F2A63'], tree:'#15122F', mount:['#A08ACB','#7461A8'], snow:'#F3E9FF', roof:'#2A2350', wall:'#4A3F7A', win:'#FFD98A', sand:'#B9A3CF', stars:true},
  night:    {sky:['#0F1A45','#2E3F7E','#7C79B8'], sun:'#F4EFCF', hills:['#4A4E8C','#33366E','#22244F','#141634'], water:['#46549A','#1A1F45'], tree:'#0C0E24', mount:['#62669F','#42467F'], snow:'#E7E9FF', roof:'#1C1D3E', wall:'#33355F', win:'#FFD27A', sand:'#5B5C8E', stars:true, moon:true}
};
export const CHAPTERS = [
  {name:'Утро', pals:['meadow','seaMorn'], names:{hills:'Утренний луг', lake:'Озеро на рассвете', sea:'Утреннее море', mountains:'Горы в дымке', village:'Деревня просыпается',
    fields:'Мельница на рассвете', forest:'Утренний лес', lighthouse:'Маяк в тумане', castle:'Замок на холме', balloons:'Шары над лугом'}},
  {name:'Закат', pals:['sunset','autumn'], names:{hills:'Тёплые холмы', lake:'Озеро на закате', sea:'Море в золоте', mountains:'Розовые вершины', village:'Вечер в деревне',
    fields:'Золотые поля', forest:'Осенний лес', lighthouse:'Маяк на закате', castle:'Закатный замок', balloons:'Шары в тёплом небе'}},
  {name:'Сумерки', pals:['lavender','night'], names:{hills:'Лиловые холмы', lake:'Тихое озеро', sea:'Вечерний прилив', mountains:'Горы засыпают', village:'Огни деревни',
    fields:'Мельница под луной', forest:'Ночной лес', lighthouse:'Свет маяка', castle:'Спящий замок', balloons:'Шары под звёздами'}}
];
export const COMPS = ['hills','lake','village','sea','fields','mountains','forest','lighthouse','castle','balloons'];
export function levelArt(ch, lvl){
  return { seed:(Math.imul(ch + 1, 2654435761) ^ Math.imul(lvl, 40503) ^ 0x5bd1e995) >>> 0,
           pal:PAL[CHAPTERS[ch].pals[lvl % 2]], comp:COMPS[(lvl - 1 + ch * 4) % COMPS.length] };
}
export const levelName = (ch, lvl) => CHAPTERS[ch].names[levelArt(ch, lvl).comp];
export function paintArt(ctx, W, H, art){
  const {seed, pal:p, comp} = art, r = mulberry32(seed), s = Math.sqrt(W * H) / 500;
  ctx.save(); ctx.clearRect(0, 0, W, H); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const horizon = comp === 'sea' || comp === 'lake' || comp === 'lighthouse' ? .56 : .62;
  let g = ctx.createLinearGradient(0, 0, 0, H * horizon);
  g.addColorStop(0, p.sky[0]); g.addColorStop(.55, p.sky[1]); g.addColorStop(1, p.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (p.stars) for (let i = 0; i < 120; i++){ ctx.fillStyle = `rgba(255,255,240,${(.25 + r() * .6).toFixed(2)})`; circ(ctx, r() * W, r() * H * .5, (.5 + r() * 1.1) * s); ctx.fill(); }
  const sx = W * (.2 + r() * .6), sy = H * (.12 + r() * .14), sr = Math.min(W, H) * (p.moon ? .05 : .055 + r() * .03);
  g = ctx.createRadialGradient(sx, sy, sr * .8, sx, sy, sr * 2.6); g.addColorStop(0, hexA(p.sun, .3)); g.addColorStop(1, hexA(p.sun, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = p.sun; circ(ctx, sx, sy, sr); ctx.fill();
  if (p.moon){ ctx.fillStyle = 'rgba(180,170,130,.3)'; [[-.3,-.2,.22],[.25,.15,.16],[-.05,.38,.12]].forEach(([dx, dy, rr]) => { circ(ctx, sx + dx * sr, sy + dy * sr, rr * sr); ctx.fill(); }); }
  const nc = p.stars ? 1 : 2 + Math.floor(r() * 3);
  for (let k = 0; k < nc; k++){
    const cx = r() * W, cy = H * (.06 + r() * .22), cw = W * (.07 + r() * .08);
    ctx.fillStyle = p.stars ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.42)';
    for (let j = 0; j < 5; j++){ ctx.beginPath(); ctx.ellipse(cx + (j - 2) * cw * .45, cy + Math.sin(j * 1.7) * cw * .12, cw * (.35 + r() * .2), cw * (.18 + r() * .1), 0, 0, Math.PI * 2); ctx.fill(); }
  }
  if (!p.stars){ const nb = 2 + Math.floor(r() * 4), bx = W * (.15 + r() * .6), by = H * (.2 + r() * .15);
    ctx.strokeStyle = 'rgba(40,30,50,.55)'; ctx.lineWidth = 1.6 * s;
    for (let i = 0; i < nb; i++){ const x = bx + i * 16 * s + r() * 10 * s, y = by + (r() - .5) * 18 * s, w = (5 + r() * 3) * s;
      ctx.beginPath(); ctx.moveTo(x - w, y - w * .3); ctx.quadraticCurveTo(x - w * .4, y - w * .7, x, y); ctx.quadraticCurveTo(x + w * .4, y - w * .7, x + w, y - w * .3); ctx.stroke(); } }
  const ridgeFn = (base, amp) => { const f1 = .8 + r() * 1.6, f2 = 2 + r() * 3, a1 = r() * 6.28, a2 = r() * 6.28;
    return x => base - amp * (Math.sin(x / W * Math.PI * f1 + a1) * .75 + Math.sin(x / W * Math.PI * f2 + a2) * .25); };
  const fillRidge = (fn, col, bottom = H) => { ctx.beginPath(); ctx.moveTo(0, bottom); for (let x = 0; x <= W + 1; x += W / 90) ctx.lineTo(x, fn(x)); ctx.lineTo(W, bottom); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); };
  const texture = (fn, n, bottom = H) => { for (let i = 0; i < n; i++){
      const x = r() * W, y0 = fn(x), y = y0 + Math.pow(r(), 1.6) * Math.max(0, bottom - y0) * .6 + 3 * s, len = (6 + r() * 16) * s;
      ctx.strokeStyle = r() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(40,20,40,.08)'; ctx.lineWidth = (1.5 + r() * 3) * s;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len * .5, y - len * .15, x + len, y + (r() - .5) * len * .2); ctx.stroke(); } };
  const roundTree = (x, y, sz, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, sz * .22); ctx.beginPath(); ctx.moveTo(x, y + sz * .2); ctx.lineTo(x, y - sz * 1.1); ctx.stroke();
    ctx.fillStyle = col; circ(ctx, x, y - sz * 1.5, sz * .75); ctx.fill(); circ(ctx, x - sz * .38, y - sz * 1.15, sz * .5); ctx.fill(); circ(ctx, x + sz * .4, y - sz * 1.2, sz * .5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.13)'; circ(ctx, x - sz * .25, y - sz * 1.75, sz * .3); ctx.fill(); };
  const pine = (x, y, sz, col) => { ctx.fillStyle = col; for (let k = 0; k < 3; k++){ const w = sz * (1 - k * .22), top = y - sz * (1.1 + k * .55);
      ctx.beginPath(); ctx.moveTo(x, top - sz * .7); ctx.lineTo(x + w * .6, top + sz * .55); ctx.lineTo(x - w * .6, top + sz * .55); ctx.closePath(); ctx.fill(); }
    ctx.fillRect(x - sz * .08, y - sz * .6, sz * .16, sz * .6); };
  const house = (x, y, sz) => {
    const w = sz * 1.3, h = sz;
    ctx.fillStyle = p.wall; ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + w * .1, y - h, w * .4, h);
    ctx.fillStyle = p.roof; ctx.beginPath(); ctx.moveTo(x - w * .62, y - h + 1); ctx.lineTo(x, y - h - sz * .75); ctx.lineTo(x + w * .62, y - h + 1); ctx.closePath(); ctx.fill();
    if (p.stars){ const gg = ctx.createRadialGradient(x - w * .2, y - h * .5, 0, x - w * .2, y - h * .5, sz * 1.4); gg.addColorStop(0, hexA(p.win, .5)); gg.addColorStop(1, hexA(p.win, 0)); ctx.fillStyle = gg; circ(ctx, x - w * .2, y - h * .5, sz * 1.4); ctx.fill(); }
    ctx.fillStyle = p.win; ctx.fillRect(x - w * .32, y - h * .68, w * .24, h * .3);
    ctx.fillStyle = shade(p.roof, -.2); ctx.fillRect(x + w * .14, y - h * .5, w * .2, h * .5); };
  const shimmer = (x, y0, y1, col) => { ctx.strokeStyle = col; for (let y = y0; y < y1; y += 5 * s){ const w = (6 + r() * 22) * s * (1 - (y - y0) / (y1 - y0) * .4); ctx.lineWidth = 1.6 * s; ctx.beginPath(); ctx.moveTo(x - w + (r() - .5) * 10 * s, y); ctx.lineTo(x + w + (r() - .5) * 10 * s, y); ctx.stroke(); } };
  const H4 = p.hills;
  if (comp === 'hills' || comp === 'village'){
    for (let k = 0; k < 4; k++){
      const fn = ridgeFn(H * (.45 + k * .135), H * (.035 + r() * .05));
      fillRidge(fn, H4[k]); texture(fn, 130);
      if (comp === 'village' && k === 2){
        const nh = 3 + Math.floor(r() * 3), start = W * (.1 + r() * .3);
        for (let i = 0; i < nh; i++){ const x = start + i * W * (.09 + r() * .05); if (x > W * .95) break; house(x, fn(x) + 4 * s, (13 + r() * 5) * s); }
      }
      if (k > 0){ const nt = Math.floor(r() * 4) + (k === 3 ? 1 : 0), tc = shade(H4[k], -.3);
        for (let t = 0; t < nt; t++){ const x = r() * W; roundTree(x, fn(x) + 2 * s, (7 + k * 4) * s * (.8 + r() * .5), tc); } }
    }
    if (comp === 'village'){ ctx.strokeStyle = hexA(p.sand, .85); ctx.lineWidth = 9 * s; const px = W * (.3 + r() * .4);
      ctx.beginPath(); ctx.moveTo(px, H * .7); ctx.bezierCurveTo(px + 60 * s, H * .78, px - 80 * s, H * .88, px + 20 * s, H * 1.02); ctx.stroke(); }
  } else if (comp === 'lake'){
    const yH = H * horizon;
    const f0 = ridgeFn(H * .46, H * .05); fillRidge(f0, H4[0], yH + 2); texture(f0, 60, yH);
    const f1 = ridgeFn(H * .52, H * .035); fillRidge(f1, H4[1], yH + 2); texture(f1, 50, yH);
    for (let t = 0; t < 5; t++){ const x = r() * W; roundTree(x, f1(x) + 2 * s, (6 + r() * 4) * s, shade(H4[1], -.3)); }
    g = ctx.createLinearGradient(0, yH, 0, H * .86); g.addColorStop(0, shade(p.sky[2], -.06)); g.addColorStop(.35, p.water[0]); g.addColorStop(1, p.water[1]);
    ctx.fillStyle = g; ctx.fillRect(0, yH, W, H - yH);
    ctx.fillStyle = hexA(H4[1], .35); ctx.beginPath(); ctx.moveTo(0, yH); for (let x = 0; x <= W + 1; x += W / 90) ctx.lineTo(x, yH + (yH - f1(x)) * .7); ctx.lineTo(W, yH); ctx.closePath(); ctx.fill();
    shimmer(sx, yH + 6 * s, H * .8, hexA(p.sun, .35));
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.2 * s;
    for (let i = 0; i < 40; i++){ const x = r() * W, y = yH + r() * (H * .3), w = (5 + r() * 18) * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke(); }
    const fn = ridgeFn(H * .9, H * .03); fillRidge(fn, H4[3]); texture(fn, 50);
    ctx.strokeStyle = shade(H4[3], -.25); ctx.lineWidth = 1.6 * s;
    for (let i = 0; i < 70; i++){ const x = r() * W, b = fn(x) + 4 * s, h = (10 + r() * 26) * s; ctx.beginPath(); ctx.moveTo(x, b); ctx.quadraticCurveTo(x + 2 * s, b - h * .6, x + (r() - .5) * 8 * s, b - h); ctx.stroke(); }
    if (r() < .7){ const bx = W * (.2 + r() * .6), by = H * .7; ctx.fillStyle = shade(p.roof, -.15); ctx.beginPath(); ctx.moveTo(bx - 22 * s, by); ctx.quadraticCurveTo(bx, by + 10 * s, bx + 22 * s, by); ctx.closePath(); ctx.fill(); ctx.fillStyle = hexA(p.roof, .25); ctx.beginPath(); ctx.ellipse(bx, by + 7 * s, 24 * s, 3 * s, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (comp === 'sea'){
    const yH = H * horizon;
    g = ctx.createLinearGradient(0, yH, 0, H); g.addColorStop(0, p.water[0]); g.addColorStop(1, p.water[1]);
    ctx.fillStyle = g; ctx.fillRect(0, yH, W, H - yH);
    shimmer(sx, yH + 4 * s, H * .9, hexA(p.sun, .45));
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.6 * s;
    for (let i = 0; i < 70; i++){ const x = r() * W, y = yH + 8 * s + Math.pow(r(), .8) * (H - yH), w = (4 + r() * 10) * s * (1 + (y - yH) / H * 2);
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - w * .45, x + w, y); ctx.stroke(); }
    const SW = W * .75, ex = r() < .5 ? -W * .3 : W * .55, fn = x => H * 1.04 - H * .22 * Math.sin(Math.max(0, Math.min(1, (x - ex) / SW)) * Math.PI);
    ctx.beginPath(); ctx.moveTo(ex, H); for (let x = ex; x <= ex + SW; x += W / 90) ctx.lineTo(x, fn(x)); ctx.lineTo(ex + SW, H); ctx.closePath(); ctx.fillStyle = p.sand; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2 * s; ctx.beginPath(); for (let x = ex; x <= ex + SW; x += W / 90) x === ex ? ctx.moveTo(x, fn(x) - 2 * s) : ctx.lineTo(x, fn(x) - 2 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex, H); for (let x = ex; x <= ex + SW; x += W / 90) ctx.lineTo(x, fn(x) + 10 * s + Math.sin(x / W * 40) * 2 * s); ctx.lineTo(ex + SW, H); ctx.closePath(); ctx.fillStyle = H4[2]; ctx.fill();
    ctx.strokeStyle = shade(H4[2], -.2); ctx.lineWidth = 1.5 * s;
    for (let i = 0; i < 50; i++){ const x = ex + r() * SW, b = fn(x) + 12 * s, h = (6 + r() * 14) * s; ctx.beginPath(); ctx.moveTo(x, b); ctx.lineTo(x + (r() - .5) * 6 * s, b - h); ctx.stroke(); }
    const bx = ex < 0 ? W * (.55 + r() * .3) : W * (.12 + r() * .3), by = yH + H * (.06 + r() * .06), bs = (16 + r() * 8) * s;
    ctx.fillStyle = shade(p.roof, -.1); ctx.beginPath(); ctx.moveTo(bx - bs, by); ctx.lineTo(bx + bs, by); ctx.lineTo(bx + bs * .7, by + bs * .35); ctx.lineTo(bx - bs * .7, by + bs * .35); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.wall; ctx.beginPath(); ctx.moveTo(bx, by - bs * 1.9); ctx.lineTo(bx, by - 2 * s); ctx.lineTo(bx + bs * .9, by - 2 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(p.wall, -.12); ctx.beginPath(); ctx.moveTo(bx - 2 * s, by - bs * 1.5); ctx.lineTo(bx - 2 * s, by - 2 * s); ctx.lineTo(bx - bs * .6, by - 2 * s); ctx.closePath(); ctx.fill();
  } else if (comp === 'mountains'){
    const range = (base, hgt, n, col, snowy) => {
      const pts = [[-20 * s, base]]; let x = -20 * s;
      for (let i = 0; i < n; i++){ const w = W / n * (.7 + r() * .6); pts.push([x + w * .5, base - hgt * (.45 + r() * .55)]); x += w; pts.push([x, base - hgt * (.05 + r() * .25)]); }
      pts.push([W + 20 * s, base]);
      ctx.beginPath(); ctx.moveTo(0, H); pts.forEach(q => ctx.lineTo(q[0], q[1])); ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.08)';
      for (let i = 1; i < pts.length - 1; i += 2){ const [px, py] = pts[i], [nx, ny] = pts[i + 1]; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.lineTo(px + (nx - px) * .2, base); ctx.closePath(); ctx.fill(); }
      if (snowy) for (let i = 1; i < pts.length - 1; i += 2){ const [px, py] = pts[i]; if (py > base - hgt * .62) continue; const d = hgt * .16;
        ctx.fillStyle = p.snow; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + d * .7, py + d); ctx.lineTo(px + d * .25, py + d * .8); ctx.lineTo(px, py + d * 1.05); ctx.lineTo(px - d * .3, py + d * .75); ctx.lineTo(px - d * .7, py + d); ctx.closePath(); ctx.fill(); }
    };
    range(H * .58, H * .38, 4, p.mount[0], true);
    ctx.fillStyle = hexA(p.sky[2], .35); ctx.fillRect(0, H * .45, W, H * .15);
    range(H * .66, H * .28, 5, p.mount[1], true);
    const f2 = ridgeFn(H * .74, H * .03); fillRidge(f2, H4[2]); texture(f2, 70);
    for (let t = 0; t < 9; t++){ const x = r() * W; pine(x, f2(x) + 3 * s, (8 + r() * 6) * s, shade(H4[2], -.3)); }
    const f3 = ridgeFn(H * .88, H * .04); fillRidge(f3, H4[3]); texture(f3, 60);
    for (let t = 0; t < 4; t++){ const x = r() * W; pine(x, f3(x) + 3 * s, (14 + r() * 8) * s, shade(H4[3], -.32)); }
  } else if (comp === 'fields'){
    // Striped crop fields rolling to the horizon, a windmill on the near hill
    const windmill = (x, y, sz) => {
      ctx.fillStyle = p.wall; ctx.beginPath(); ctx.moveTo(x - sz * .45, y); ctx.lineTo(x - sz * .28, y - sz * 1.6); ctx.lineTo(x + sz * .28, y - sz * 1.6); ctx.lineTo(x + sz * .45, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.beginPath(); ctx.moveTo(x + sz * .05, y); ctx.lineTo(x + sz * .03, y - sz * 1.6); ctx.lineTo(x + sz * .28, y - sz * 1.6); ctx.lineTo(x + sz * .45, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.roof; ctx.beginPath(); ctx.moveTo(x - sz * .38, y - sz * 1.56); ctx.quadraticCurveTo(x, y - sz * 2.2, x + sz * .38, y - sz * 1.56); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shade(p.roof, -.25); ctx.fillRect(x - sz * .1, y - sz * .42, sz * .2, sz * .42);
      if (p.stars){ ctx.fillStyle = p.win; ctx.fillRect(x - sz * .08, y - sz * 1.1, sz * .16, sz * .2); }
      const hx = x, hy = y - sz * 1.62, a0 = r() * Math.PI / 2;
      for (let k = 0; k < 4; k++){
        ctx.save(); ctx.translate(hx, hy); ctx.rotate(a0 + k * Math.PI / 2);
        ctx.strokeStyle = shade(p.roof, -.35); ctx.lineWidth = 1.6 * s; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sz * 1.35, 0); ctx.stroke();
        ctx.fillStyle = hexA(p.stars ? p.wall : '#FFFFFF', .9); ctx.fillRect(sz * .28, sz * .02, sz * 1.02, sz * .26);
        ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 1 * s; for (let j = 1; j < 4; j++){ ctx.beginPath(); ctx.moveTo(sz * (.28 + j * .25), sz * .02); ctx.lineTo(sz * (.28 + j * .25), sz * .28); ctx.stroke(); }
        ctx.restore();
      }
      ctx.fillStyle = shade(p.roof, -.35); circ(ctx, hx, hy, sz * .1); ctx.fill();
    };
    for (let k = 0; k < 4; k++){
      const fn = ridgeFn(H * (.47 + k * .13), H * (.03 + r() * .04));
      fillRidge(fn, H4[k]);
      if (k >= 1){
        ctx.save(); ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W + 1; x += W / 90) ctx.lineTo(x, fn(x)); ctx.lineTo(W, H); ctx.closePath(); ctx.clip();
        const n = 5 + k * 3, tilt = (r() - .5) * W * .9;
        ctx.strokeStyle = k % 2 ? 'rgba(255,240,190,.16)' : 'rgba(60,30,10,.11)'; ctx.lineWidth = W / n * .42;
        for (let i = -3; i < n + 3; i++){ const x0 = i * W / n; ctx.beginPath(); ctx.moveTo(x0, fn(x0) - 4 * s); ctx.quadraticCurveTo(x0 + tilt * .25, H * .92, x0 + tilt, H * 1.08); ctx.stroke(); }
        ctx.restore();
      }
      texture(fn, 50);
      if (k === 1){ const x = W * (.2 + r() * .6); windmill(x, fn(x) + 3 * s, (26 + r() * 6) * s); }
      if (k === 2){ const x0 = r() * W * .5, nt = 4 + Math.floor(r() * 4), tc = shade(H4[2], -.3); for (let t = 0; t < nt; t++){ const x = x0 + t * 14 * s; roundTree(x, fn(x) + 2 * s, (7 + r() * 2) * s, tc); } }
      if (k === 3){ const nt = 1 + Math.floor(r() * 2), tc = shade(H4[3], -.3); for (let t = 0; t < nt; t++){ const x = r() * W; roundTree(x, fn(x) + 2 * s, (16 + r() * 6) * s, tc); } }
    }
  } else if (comp === 'forest'){
    // Layers of pines fading into the haze, a path into the woods
    const fm = ridgeFn(H * .48, H * .07); fillRidge(fm, p.mount[0]);
    let last = null;
    for (let k = 0; k < 3; k++){
      ctx.fillStyle = hexA(p.sky[2], .2); ctx.fillRect(0, H * .3, W, H * .7);
      const fn = ridgeFn(H * (.58 + k * .12), H * .025), tc = shade(H4[k + 1], -.2 - k * .07), n = [24, 16, 9][k], base = [8, 13, 22][k];
      for (let t = 0; t < n; t++){ const x = (t + .2 + r() * .6) * W / n; pine(x, fn(x) + 5 * s, (base + r() * base * .5) * s, tc); }
      fillRidge(x => fn(x) + 4 * s, H4[k + 1]); texture(fn, 40); last = fn;
    }
    const px = W * (.35 + r() * .3), py = last(px) + 6 * s;
    // a winding path that widens towards the viewer
    const dx = r() < .5 ? -1 : 1, P = [[px, py], [px + dx * 40 * s, py + (H - py) * .35], [px - dx * 60 * s, py + (H - py) * .7], [px - dx * 10 * s, H * 1.02]];
    const bz = t => { const u = 1 - t; return [0, 1].map(k => u * u * u * P[0][k] + 3 * u * u * t * P[1][k] + 3 * u * t * t * P[2][k] + t * t * t * P[3][k]); };
    const L = [], R = [];
    for (let i = 0; i <= 30; i++){ const t = i / 30, [x, y] = bz(t), w = (2 + t * t * 34) * s; L.push([x - w, y]); R.push([x + w, y]); }
    ctx.fillStyle = hexA(p.sand, .85); ctx.beginPath(); L.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); R.reverse().forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill();
    for (let i = 0; i < (p.stars ? 40 : 14); i++){
      const x = r() * W, y = H * (.55 + r() * .4), rr = (1 + r() * 1.6) * s, c = p.stars ? p.win : '#FFFFFF';
      const gg = ctx.createRadialGradient(x, y, 0, x, y, rr * 5); gg.addColorStop(0, hexA(c, p.stars ? .8 : .35)); gg.addColorStop(1, hexA(c, 0));
      ctx.fillStyle = gg; circ(ctx, x, y, rr * 5); ctx.fill();
    }
  } else if (comp === 'lighthouse'){
    // A rocky cape with a striped lighthouse above the sea
    const yH = H * horizon;
    g = ctx.createLinearGradient(0, yH, 0, H); g.addColorStop(0, p.water[0]); g.addColorStop(1, p.water[1]);
    ctx.fillStyle = g; ctx.fillRect(0, yH, W, H - yH);
    shimmer(sx, yH + 4 * s, H * .9, hexA(p.sun, .4));
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.6 * s;
    for (let i = 0; i < 60; i++){ const x = r() * W, y = yH + 8 * s + Math.pow(r(), .8) * (H - yH), w = (4 + r() * 10) * s * (1 + (y - yH) / H * 2);
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - w * .45, x + w, y); ctx.stroke(); }
    const left = r() < .5, dir = left ? 1 : -1, e = left ? 0 : W, X = f => e + dir * W * f;
    ctx.fillStyle = H4[3]; ctx.beginPath(); ctx.moveTo(X(0), H); ctx.lineTo(X(0), H * .6); ctx.lineTo(X(.26), H * .585);
    ctx.quadraticCurveTo(X(.4), H * .62, X(.44), H * .78); ctx.lineTo(X(.52), H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.moveTo(X(.3), H * .6); ctx.quadraticCurveTo(X(.4), H * .62, X(.44), H * .78); ctx.lineTo(X(.52), H); ctx.lineTo(X(.36), H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = H4[2]; ctx.beginPath(); ctx.moveTo(X(0), H * .6 - 3 * s); ctx.lineTo(X(.26), H * .585 - 3 * s); ctx.quadraticCurveTo(X(.34), H * .6, X(.37), H * .63); ctx.lineTo(X(0), H * .64); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(X(.44), H * .79); ctx.quadraticCurveTo(X(.48), H * .9, X(.53), H * .99); ctx.stroke();
    const lx = X(.15), ly = H * .6, lh = H * .3, wb = W * .075, wt = W * .05;
    if (p.stars){ const bx = lx, by = ly - lh - H * .03;
      [[-1, .25], [1, .25]].forEach(([d]) => { const gg = ctx.createLinearGradient(bx, by, bx + d * W * .6, by); gg.addColorStop(0, hexA(p.win, .45)); gg.addColorStop(1, hexA(p.win, 0));
        ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + d * W * .7, by - H * .07); ctx.lineTo(bx + d * W * .7, by + H * .05); ctx.closePath(); ctx.fill(); }); }
    ctx.save(); ctx.beginPath(); ctx.moveTo(lx - wb / 2, ly); ctx.lineTo(lx - wt / 2, ly - lh); ctx.lineTo(lx + wt / 2, ly - lh); ctx.lineTo(lx + wb / 2, ly); ctx.closePath(); ctx.clip();
    ctx.fillStyle = p.stars ? '#E9E6F5' : '#FFFFFF'; ctx.fillRect(lx - wb, ly - lh, wb * 2, lh);
    ctx.fillStyle = p.stars ? '#8E3A55' : '#E0533D'; for (let k = 0; k < 3; k++) ctx.fillRect(lx - wb, ly - lh + lh * (.18 + k * .3), wb * 2, lh * .14);
    ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(lx + wb * .08, ly - lh, wb, lh); ctx.restore();
    ctx.fillStyle = INK; ctx.fillRect(lx - wt * .75, ly - lh - 2 * s, wt * 1.5, 3 * s);
    ctx.fillStyle = p.stars ? p.win : '#FFF2B0'; ctx.fillRect(lx - wt * .38, ly - lh - H * .055, wt * .76, H * .053);
    ctx.fillStyle = p.stars ? '#8E3A55' : '#E0533D'; ctx.beginPath(); ctx.moveTo(lx - wt * .55, ly - lh - H * .055); ctx.lineTo(lx, ly - lh - H * .1); ctx.lineTo(lx + wt * .55, ly - lh - H * .055); ctx.closePath(); ctx.fill();
    house(X(.3), ly - 1 * s, 11 * s);
  } else if (comp === 'castle'){
    // A castle on a round hill, fields and trees in front
    const f0 = ridgeFn(H * .5, H * .05); fillRidge(f0, H4[0]); texture(f0, 60);
    const cx = W * (.35 + r() * .3), f1 = x => H * .63 - H * .13 * Math.exp(-Math.pow((x - cx) / (W * .24), 2)) + Math.sin(x / W * 9) * H * .006;
    const top = f1(cx) + 3 * s, cw = W * .2, ch = H * .075, tw = W * .055, th = H * .14;
    const crenel = (x0, y0, w) => { const n = Math.max(3, Math.round(w / (6 * s))), cwid = w / (n * 2 - 1); for (let i = 0; i < n; i++) ctx.fillRect(x0 + i * cwid * 2, y0 - cwid * .9, cwid, cwid * .9); };
    const tower = (x, w, h) => {
      ctx.fillStyle = p.wall; ctx.fillRect(x - w / 2, top - h, w, h); ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fillRect(x + w * .1, top - h, w * .4, h);
      ctx.fillStyle = p.roof; ctx.beginPath(); ctx.moveTo(x - w * .62, top - h); ctx.lineTo(x, top - h - w * 1.3); ctx.lineTo(x + w * .62, top - h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.win; ctx.fillRect(x - w * .12, top - h * .7, w * .24, h * .16);
    };
    ctx.fillStyle = p.wall; ctx.fillRect(cx - cw / 2, top - ch, cw, ch); crenel(cx - cw / 2, top - ch, cw);
    ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(cx, top - ch, cw / 2, ch);
    tower(cx - cw / 2, tw, th); tower(cx + cw / 2, tw, th); tower(cx + cw * .08, tw * 1.25, th * 1.35);
    const fx = cx + cw * .08, fy = top - th * 1.35 - tw * 1.25 * 1.3;
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 12 * s); ctx.stroke();
    ctx.fillStyle = p.stars ? p.win : '#E8475C'; ctx.beginPath(); ctx.moveTo(fx, fy - 12 * s); ctx.lineTo(fx + 9 * s, fy - 9.5 * s); ctx.lineTo(fx, fy - 7 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(p.roof, -.3); ctx.beginPath(); ctx.moveTo(cx - cw * .1, top); ctx.lineTo(cx - cw * .1, top - ch * .5); ctx.quadraticCurveTo(cx - cw * .02, top - ch * .75, cx + cw * .06, top - ch * .5); ctx.lineTo(cx + cw * .06, top); ctx.closePath(); ctx.fill();
    if (p.stars) for (let i = 0; i < 4; i++){ ctx.fillStyle = p.win; ctx.fillRect(cx - cw * .4 + i * cw * .24, top - ch * .7, 3 * s, 4 * s); }
    fillRidge(f1, H4[1]); texture(f1, 60);
    ctx.strokeStyle = hexA(p.sand, .85); ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(cx - cw * .02, top + 2 * s); ctx.bezierCurveTo(cx + 40 * s, H * .7, cx - 60 * s, H * .78, cx - 10 * s, H * .86); ctx.stroke();
    for (let k = 2; k < 4; k++){ const fn = ridgeFn(H * (.73 + (k - 2) * .14), H * .03); fillRidge(fn, H4[k]); texture(fn, 80);
      const nt = 2 + Math.floor(r() * 3), tc = shade(H4[k], -.3); for (let t = 0; t < nt; t++){ const x = r() * W; if (Math.abs(x - cx) < W * .12 && k === 2) continue; roundTree(x, fn(x) + 2 * s, (9 + (k - 2) * 7) * s * (.8 + r() * .4), tc); } }
  } else if (comp === 'balloons'){
    // A big sky with hot-air balloons over low hills
    for (let k = 0; k < 4; k++){
      const fn = ridgeFn(H * (.64 + k * .1), H * (.025 + r() * .03)); fillRidge(fn, H4[k]); texture(fn, 70);
      if (k > 0){ const nt = 1 + Math.floor(r() * 3), tc = shade(H4[k], -.3); for (let t = 0; t < nt; t++){ const x = r() * W; roundTree(x, fn(x) + 2 * s, (5 + k * 4) * s * (.8 + r() * .4), tc); } }
    }
    const COL = [[p.roof, p.wall], [p.win, p.roof], [H4[1], p.sun], [p.water[1], '#FFFFFF'], ['#E8475C', '#FFE07A']];
    const list = Array.from({length:3 + Math.floor(r() * 3)}, () => ({x:W * (.08 + r() * .84), y:H * (.16 + r() * .36), sz:(14 + r() * 26) * s, c:pick(r, COL)})).sort((a, b) => a.sz - b.sz);
    for (const b of list){
      const {x, y, sz} = b, [c1, c2] = b.c;
      ctx.strokeStyle = 'rgba(60,40,30,.6)'; ctx.lineWidth = 1 * s; ctx.beginPath(); ctx.moveTo(x - sz * .3, y + sz * .6); ctx.lineTo(x - sz * .16, y + sz * .95); ctx.moveTo(x + sz * .3, y + sz * .6); ctx.lineTo(x + sz * .16, y + sz * .95); ctx.stroke();
      ctx.fillStyle = '#7A4B2A'; ctx.fillRect(x - sz * .17, y + sz * .93, sz * .34, sz * .24);
      ctx.save(); ctx.beginPath(); ctx.moveTo(x - sz * .32, y + sz * .62); ctx.bezierCurveTo(x - sz * 1.05, y + sz * .1, x - sz * .85, y - sz * 1.0, x, y - sz * 1.0);
      ctx.bezierCurveTo(x + sz * .85, y - sz * 1.0, x + sz * 1.05, y + sz * .1, x + sz * .32, y + sz * .62); ctx.closePath(); ctx.fillStyle = c1; ctx.fill(); ctx.clip();
      ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(x, y - sz * .15, sz * .58, sz * 1.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x, y - sz * .15, sz * .28, sz * 1.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x + sz * .15, y - sz, sz, sz * 2);
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(x - sz * .4, y - sz * .45, sz * .14, sz * .3, -.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  for (let i = 0; i < 700; i++){
    const x = r() * W, y = r() * H, l = (4 + r() * 12) * s, a = r() * Math.PI;
    ctx.strokeStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.04)'; ctx.lineWidth = (1 + r() * 2.5) * s;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .3); ctx.stroke();
  }
  g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .76); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(30,10,30,.2)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
export function dailyArt(dk){
  const h = E.hashStr(dk), keys = Object.keys(PAL);
  return {seed:h, pal:PAL[keys[h % keys.length]], comp:COMPS[(h >>> 8) % COMPS.length]};
}
