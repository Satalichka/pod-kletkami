/* «Под клетками» — procedural pictures under the cells: palettes, chapters, compositions, paintArt. */
import * as E from '../engine.js';
import {seasonOf} from '../levels.js';
import {circ, hexA, mulberry32, pick, shade} from './util.js';
import {INK} from './icons.js';

export const PAL = {
  meadow:   {sky:['#BFE6F7','#E2F3F0','#FFF6DA'], sun:'#FFFDF2', hills:['#B8DDB0','#86C08A','#4F9B6E','#2C6E52'], water:['#9BD3E6','#5FA8C8'], tree:'#1E4F3B', mount:['#B4CEDD','#87A9BE'], snow:'#FFFFFF', roof:'#D9644A', wall:'#FFF3E0', win:'#6F98B0', sand:'#F1E3BF'},
  seaMorn:  {sky:['#CDEBF6','#E6F5F3','#FFF1D6'], sun:'#FFFFFF', hills:['#A9DCCB','#6DBBA9','#3B9590','#1F6670'], water:['#7CCAD5','#2F8FA3'], tree:'#123F48', mount:['#BCD8E1','#8DB3C4'], snow:'#FFFFFF', roof:'#E0784F', wall:'#FFF6E8', win:'#2F8FA3', sand:'#F4E6C4'},
  sunset:   {sky:['#FFE0B0','#FFB088','#F07A9C'], sun:'#FFF4D2', hills:['#E6A0A8','#C9789E','#9A5A93','#5E3A73'], water:['#F4A9A8','#8E5C9E'], tree:'#3D2550', mount:['#ECAAB4','#C47E9E'], snow:'#FFEDEF', roof:'#7A3A5A', wall:'#FFD9C4', win:'#FFE08A', sand:'#F6C9A6'},
  autumn:   {sky:['#FCEBC7','#F8C98A','#EE9A5C'], sun:'#FFF7E6', hills:['#E7B26E','#C9813F','#99582E','#5E3523'], water:['#F2BC82','#9B6040'], tree:'#3E2418', mount:['#E8BD8F','#C18B5F'], snow:'#FFF4E2', roof:'#7B2E1E', wall:'#FBE3C4', win:'#FFE6A0', sand:'#F3D3A0'},
  lavender: {sky:['#2B3474','#6C5BA8','#E99BB7'], sun:'#FFE9EF', hills:['#8C6FB4','#5F4C93','#3B3270','#211D49'], water:['#8274BA','#2F2A63'], tree:'#15122F', mount:['#A08ACB','#7461A8'], snow:'#F3E9FF', roof:'#2A2350', wall:'#4A3F7A', win:'#FFD98A', sand:'#B9A3CF', stars:true},
  night:    {sky:['#0F1A45','#2E3F7E','#7C79B8'], sun:'#F4EFCF', hills:['#4A4E8C','#33366E','#22244F','#141634'], water:['#46549A','#1A1F45'], tree:'#0C0E24', mount:['#62669F','#42467F'], snow:'#E7E9FF', roof:'#1C1D3E', wall:'#33355F', win:'#FFD27A', sand:'#5B5C8E', stars:true, moon:true},
  // chapter 4, Night: cold teal and deep blue, northern lights
  aurora:   {sky:['#061A2E','#0D3A52','#1C6468'], sun:'#F3F6E4', hills:['#1E5260','#163E4C','#0F2C38','#081C25'], water:['#1F5F70','#0A2632'], tree:'#04131B', mount:['#2F6274','#20495A'], snow:'#E2F7F2', roof:'#10303E', wall:'#2A5062', win:'#FFD27A', sand:'#4F7E84', stars:true, moon:true, lights:['#5CF2A8','#38C8C0']},
  starlit:  {sky:['#0A0F2E','#1F2462','#4B3A86'], sun:'#FFF4DC', hills:['#2E3F7E','#24316A','#1A244F','#101735'], water:['#35488E','#121A3C'], tree:'#070B1F', mount:['#46559A','#343F80'], snow:'#ECEBFF', roof:'#17204A', wall:'#2D3A72', win:'#FFC861', sand:'#5A6198', stars:true, moon:true, lights:['#F071D6','#8A7CFF']},
  // chapter 5, Winter: snow, ice, pines; a bright day and a pink frosty evening
  snow:     {sky:['#B9DFF5','#DCEFFA','#F7FBFF'], sun:'#FFFFFF', hills:['#F5F9FD','#DFEBF5','#C1D7E9','#97B6D0'], water:['#BFE3F1','#7FB4D3'], tree:'#2D5E57', mount:['#D7E7F2','#B1CADE'], snow:'#FFFFFF', roof:'#C9563E', wall:'#FFF2E2', win:'#FFD27A', sand:'#EEF4F9', winter:true},
  frost:    {sky:['#C9B8E6','#EAC7DE','#FBE3E2'], sun:'#FFF8EE', hills:['#FBF2F5','#EADCEA','#CDBAD9','#A08DBE'], water:['#D9C8E6','#9D8CC0'], tree:'#3D3B63', mount:['#EBDCEB','#CBB8D8'], snow:'#FFFFFF', roof:'#9C4767', wall:'#FFF1EF', win:'#FFD98A', sand:'#F6EDF3', winter:true},
  // chapter 6, Spring: fresh green, blossom, a rainbow after the rain
  blossom:  {sky:['#BFE9FF','#E6F6FF','#FFF0F4'], sun:'#FFFDF0', hills:['#D3EEAE','#A8DB8C','#76C170','#3F9C5E'], water:['#9EDCEF','#4BAED0'], tree:'#2F7B4F', mount:['#CBE0EC','#9FBDD1'], snow:'#FFFFFF', roof:'#E2705B', wall:'#FFF7EC', win:'#7FB3D1', sand:'#F4E7C8', spring:['#F7B6CB','#FBD3DF','#FFFFFF','#F29BB8']},
  rainbow:  {sky:['#A9CBE4','#D6E8F2','#FFF3DC'], sun:'#FFFBEA', hills:['#C3E6A2','#92D17F','#61B06A','#34824F'], water:['#8FCBE0','#4796B7'], tree:'#2A6E48', mount:['#BCD4E4','#93B2CA'], snow:'#FFFFFF', roof:'#D9644A', wall:'#FFF5E6', win:'#6F98B0', sand:'#F1E3BF', spring:['#FFFFFF','#FBE7A8','#F7C1D3'], rainbow:true}
};
export const CHAPTERS = [
  {name:'Утро', pals:['meadow','seaMorn'], names:{hills:'Утренний луг', lake:'Озеро на рассвете', sea:'Утреннее море', mountains:'Горы в дымке', village:'Деревня просыпается',
    fields:'Мельница на рассвете', forest:'Утренний лес', lighthouse:'Маяк в тумане', castle:'Замок на холме', balloons:'Шары над лугом'}},
  {name:'Закат', pals:['sunset','autumn'], names:{hills:'Тёплые холмы', lake:'Озеро на закате', sea:'Море в золоте', mountains:'Розовые вершины', village:'Вечер в деревне',
    fields:'Золотые поля', forest:'Осенний лес', lighthouse:'Маяк на закате', castle:'Закатный замок', balloons:'Шары в тёплом небе'}},
  {name:'Сумерки', pals:['lavender','night'], names:{hills:'Лиловые холмы', lake:'Тихое озеро', sea:'Вечерний прилив', mountains:'Горы засыпают', village:'Огни деревни',
    fields:'Мельница под луной', forest:'Ночной лес', lighthouse:'Свет маяка', castle:'Спящий замок', balloons:'Шары под звёздами'}},
  // From chapter 4 on a chapter has its own order of subjects (two of them its own), so no picture repeats inside it
  {name:'Ночь', pals:['aurora','starlit'], comps:['town','lake','mountains','campfire','village','sea','lighthouse','forest','balloons','castle','hills','fields'],
   names:{town:'Огни городка', lake:'Сияние над озером', mountains:'Горы под сиянием', campfire:'Костёр под звёздами', village:'Деревня спит', sea:'Ночное море',
    lighthouse:'Маяк в ночи', forest:'Светлячки в лесу', balloons:'Шары в сиянии', castle:'Замок под луной', hills:'Ночные холмы', fields:'Мельница в сиянии'}},
  {name:'Зима', pals:['snow','frost'], comps:['frozen','village','mountains','cabin','forest','castle','lake','town','lighthouse','hills','balloons','sea'],
   names:{frozen:'Каток на озере', village:'Снежная деревня', mountains:'Снежные вершины', cabin:'Домик в лесу', forest:'Зимний лес', castle:'Замок в снегу',
    lake:'Озеро подо льдом', town:'Городок в снегу', lighthouse:'Зимний маяк', hills:'Снежные холмы', balloons:'Шары над снегом', sea:'Зимнее море'}},
  {name:'Весна', pals:['blossom','rainbow'], comps:['orchard','hills','lake','waterfall','village','castle','balloons','fields','sea','lighthouse','mountains','forest'],
   names:{orchard:'Цветущий сад', hills:'Холмы в цвету', lake:'Весеннее озеро', waterfall:'Водопад', village:'Весна в деревне', castle:'Замок в цветах',
    balloons:'Шары над садами', fields:'Мельница весной', sea:'Весеннее море', lighthouse:'Весенний маяк', mountains:'Горы оттаяли', forest:'Лес проснулся'}}
];
/* Years two and three (chapters 7–18): the same six seasons, so the same palettes, with a name of their own and twelve
   subjects in the order written here, none twice in a chapter. The order avoids the palette a subject already had in
   that season, so few pairs come back, and those are drawn from another seed. The skating rink (frozen) is winter only. */
for (const [name, names] of [
  // the second year
  ['Рассвет', {balloons:'Первые шары', cabin:'Домик у опушки', orchard:'Сад в росе', fields:'Мельница на холме', waterfall:'Утренний водопад', campfire:'Завтрак у костра',
    lighthouse:'Маяк на рассвете', hills:'Росистые холмы', sea:'Тихий залив', forest:'Лес просыпается', town:'Город на рассвете', castle:'Утро в замке'}],
  ['Осень', {balloons:'Шары над осенью', waterfall:'Розовый водопад', lake:'Осеннее озеро', mountains:'Вершины на закате', lighthouse:'Маяк осенью', campfire:'Костёр на закате',
    village:'Осень в деревне', castle:'Замок в розовом небе', fields:'Мельница осенью', town:'Закат над городком', cabin:'Осенний домик', orchard:'Сад на закате'}],
  ['Вечер', {campfire:'Вечерний костёр', balloons:'Шары в сумерках', town:'Вечерний городок', cabin:'Домик в сумерках', castle:'Замок под звёздами', village:'Лиловая деревня',
    mountains:'Синие вершины', forest:'Лес в сумерках', lighthouse:'Маяк под луной', orchard:'Вечерний сад', waterfall:'Синий водопад', hills:'Вечер на холмах'}],
  ['Полночь', {lake:'Озеро в полночь', cabin:'Домик под сиянием', castle:'Полночный замок', hills:'Холмы под сиянием', mountains:'Звёздные вершины', town:'Городок под сиянием',
    fields:'Полночная мельница', waterfall:'Водопад под сиянием', sea:'Звёздное море', orchard:'Сад под сиянием', forest:'Полночный лес', campfire:'Костёр под сиянием'}],
  ['Снегопад', {forest:'Лес в снегопаде', mountains:'Белые вершины', fields:'Мельница в снегу', waterfall:'Ледяной водопад', village:'Розовый снег', frozen:'Зимний каток',
    balloons:'Шары в снегопаде', town:'Снежный городок', sea:'Морозное море', orchard:'Сад под снегом', castle:'Снежный замок', campfire:'Костёр на снегу'}],
  ['Капель', {fields:'Весенние поля', town:'Весенний городок', castle:'Весенний замок', waterfall:'Звонкий водопад', lighthouse:'Маяк весной', campfire:'Весенний костёр',
    orchard:'Яблони в цвету', lake:'Озеро в цвету', forest:'Весенний лес', mountains:'Вершины весной', cabin:'Домик весной', balloons:'Шары над цветами'}],
  // the third year
  ['Роса', {mountains:'Ясные вершины', town:'Белый городок', campfire:'Привал на лугу', lighthouse:'Маяк у залива', cabin:'Лесная сторожка', orchard:'Старый сад',
    lake:'Зеркальное озеро', hills:'Зелёные холмы', castle:'Замок в долине', waterfall:'Лесной водопад', sea:'Парус в заливе', village:'Деревня у дороги'}],
  ['Янтарь', {town:'Золотой городок', village:'Деревня на закате', balloons:'Янтарные шары', castle:'Розовый замок', sea:'Янтарное море', cabin:'Домик на закате',
    orchard:'Золотой сад', fields:'Розовые поля', waterfall:'Янтарный водопад', hills:'Малиновые холмы', campfire:'Осенний костёр', forest:'Лес на закате'}],
  ['Лаванда', {mountains:'Горы под луной', waterfall:'Лавандовый водопад', balloons:'Ночные шары', lighthouse:'Лавандовый маяк', lake:'Озеро под луной', town:'Лавандовый городок',
    orchard:'Сад под луной', campfire:'Костёр в сумерках', sea:'Море под луной', fields:'Лавандовые поля', village:'Огоньки в окнах', castle:'Лавандовый замок'}],
  ['Сияние', {cabin:'Звёздный домик', fields:'Сияние над полями', sea:'Лиловое море', mountains:'Северные горы', town:'Звёздный городок', lighthouse:'Северный маяк',
    campfire:'Ночной привал', hills:'Сияние над холмами', orchard:'Звёздный сад', village:'Северная деревня', waterfall:'Звёздный водопад', balloons:'Северные шары'}],
  ['Иней', {village:'Деревня в инее', sea:'Студёное море', town:'Городок в инее', lake:'Озеро в снегу', hills:'Розовые сугробы', forest:'Заснеженный лес',
    cabin:'Домик в инее', balloons:'Шары над сугробами', campfire:'Зимний привал', fields:'Зимняя мельница', waterfall:'Замёрзший водопад', lighthouse:'Маяк в снегу'}],
  ['Радуга', {waterfall:'Водопад после дождя', village:'Цветущая деревня', hills:'Холмы после дождя', cabin:'Домик в цветах', balloons:'Шары после дождя', castle:'Цветущий замок',
    lake:'Озеро после дождя', fields:'Цветущие поля', town:'Городок после дождя', orchard:'Розовый сад', campfire:'Костёр после дождя', sea:'Море весной'}]
]) CHAPTERS.push({name, pals:CHAPTERS[seasonOf(CHAPTERS.length)].pals, comps:Object.keys(names), names});
export const COMPS = ['hills','lake','village','sea','fields','mountains','forest','lighthouse','castle','balloons'];
export function levelArt(ch, lvl){
  const C = CHAPTERS[ch];
  return { seed:(Math.imul(ch + 1, 2654435761) ^ Math.imul(lvl, 40503) ^ 0x5bd1e995) >>> 0,
           pal:PAL[C.pals[lvl % 2]], comp:C.comps ? C.comps[lvl - 1] : COMPS[(lvl - 1 + ch * 4) % COMPS.length] };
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
  if (p.lights){ ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++){ const col = p.lights[b % p.lights.length], y0 = H * (.06 + b * .07 + r() * .05), amp = H * (.035 + r() * .04), f = 1 + r() * 2, ph = r() * 6.28, len = H * (.14 + r() * .12);
      for (let x = -10 * s; x < W + 10 * s; x += 2 * s){ const y = y0 + Math.sin(x / W * Math.PI * f + ph) * amp + Math.sin(x / W * 17 + ph) * amp * .15, a = .03 + .1 * Math.pow(Math.sin(x / W * 7 + b * 2 + ph), 2);
        const gg = ctx.createLinearGradient(0, y, 0, y + len); gg.addColorStop(0, hexA(col, 0)); gg.addColorStop(.18, hexA(col, a)); gg.addColorStop(1, hexA(col, 0));
        ctx.fillStyle = gg; ctx.fillRect(x, y, 4 * s, len); } }
    ctx.restore(); }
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
  if (p.rainbow && r() < .5){ const rx = W * (.25 + r() * .5), ry = H * .66, R = W * .62, bw = W * .022;
    ['#E8475C','#F59B42','#F7D54A','#6BC46A','#4AA3DF','#7B6BD6'].forEach((c, i) => { ctx.strokeStyle = hexA(c, .34); ctx.lineWidth = bw + 1; ctx.beginPath(); ctx.arc(rx, ry, R - i * bw, Math.PI, 2 * Math.PI); ctx.stroke(); }); }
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
    if (p.winter){ pine(x, y, sz * 1.15, p.tree); return; }
    const crown = p.spring && r() < .75 ? pick(r, p.spring) : col;
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, sz * .22); ctx.beginPath(); ctx.moveTo(x, y + sz * .2); ctx.lineTo(x, y - sz * 1.1); ctx.stroke();
    ctx.fillStyle = crown; circ(ctx, x, y - sz * 1.5, sz * .75); ctx.fill(); circ(ctx, x - sz * .38, y - sz * 1.15, sz * .5); ctx.fill(); circ(ctx, x + sz * .4, y - sz * 1.2, sz * .5); ctx.fill();
    if (crown !== col){ ctx.fillStyle = 'rgba(160,60,90,.16)'; circ(ctx, x + sz * .3, y - sz * 1.25, sz * .42); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.13)'; circ(ctx, x - sz * .25, y - sz * 1.75, sz * .3); ctx.fill(); };
  const pine = (x, y, sz, col) => { if (p.winter) col = p.tree; for (let k = 0; k < 3; k++){ const w = sz * (1 - k * .22), top = y - sz * (1.1 + k * .55);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, top - sz * .7); ctx.lineTo(x + w * .6, top + sz * .55); ctx.lineTo(x - w * .6, top + sz * .55); ctx.closePath(); ctx.fill();
      if (p.winter){ ctx.fillStyle = p.snow; ctx.beginPath(); ctx.moveTo(x, top - sz * .7); ctx.lineTo(x + w * .36, top + sz * .05); ctx.lineTo(x + w * .12, top - sz * .02); ctx.lineTo(x, top + sz * .08); ctx.lineTo(x - w * .14, top - sz * .04); ctx.lineTo(x - w * .36, top + sz * .05); ctx.closePath(); ctx.fill(); } }
    ctx.fillStyle = col;
    ctx.fillRect(x - sz * .08, y - sz * .6, sz * .16, sz * .6); };
  const house = (x, y, sz) => {
    const w = sz * 1.3, h = sz;
    ctx.fillStyle = p.wall; ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + w * .1, y - h, w * .4, h);
    ctx.fillStyle = p.roof; ctx.beginPath(); ctx.moveTo(x - w * .62, y - h + 1); ctx.lineTo(x, y - h - sz * .75); ctx.lineTo(x + w * .62, y - h + 1); ctx.closePath(); ctx.fill();
    if (p.stars){ const gg = ctx.createRadialGradient(x - w * .2, y - h * .5, 0, x - w * .2, y - h * .5, sz * 1.4); gg.addColorStop(0, hexA(p.win, .5)); gg.addColorStop(1, hexA(p.win, 0)); ctx.fillStyle = gg; circ(ctx, x - w * .2, y - h * .5, sz * 1.4); ctx.fill(); }
    ctx.fillStyle = p.win; ctx.fillRect(x - w * .32, y - h * .68, w * .24, h * .3);
    ctx.fillStyle = shade(p.roof, -.2); ctx.fillRect(x + w * .14, y - h * .5, w * .2, h * .5);
    if (p.winter){ ctx.fillStyle = p.snow; ctx.beginPath(); ctx.moveTo(x - w * .66, y - h + 2); ctx.lineTo(x, y - h - sz * .8); ctx.lineTo(x + w * .66, y - h + 2); ctx.lineTo(x + w * .4, y - h - sz * .12); ctx.lineTo(x, y - h - sz * .5); ctx.lineTo(x - w * .4, y - h - sz * .12); ctx.closePath(); ctx.fill();
      const cx0 = x + w * .3, cy0 = y - h - sz * .45; ctx.fillStyle = shade(p.roof, -.15); ctx.fillRect(cx0 - sz * .08, cy0 - sz * .35, sz * .16, sz * .4);
      for (let k = 0; k < 4; k++){ ctx.fillStyle = `rgba(255,255,255,${(.55 - k * .11).toFixed(2)})`; circ(ctx, cx0 + k * sz * .18, cy0 - sz * (.55 + k * .38), sz * (.16 + k * .07)); ctx.fill(); } } };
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
  } else if (comp === 'town'){
    // A little town climbing a hill at night, every window lit, a spire on top
    const f0 = ridgeFn(H * .5, H * .04); fillRidge(f0, H4[0]); texture(f0, 40);
    const cx = W * (.38 + r() * .24), hill = x => H * .66 - H * .16 * Math.exp(-Math.pow((x - cx) / (W * .3), 2));
    const rows = [];
    for (let row = 0; row < 3; row++){ const y0 = row * H * .055; for (let x = W * .08 + r() * 14 * s + row * 9 * s; x < W * .92; x += (26 + r() * 14) * s){ const yy = hill(x) + y0 + 6 * s; if (yy < H * .5) continue; rows.push([x, yy, (11 + row * 2.5 + r() * 3) * s]); } }
    const sp = rows.reduce((a, b) => b[1] < a[1] ? b : a, rows[0]);
    ctx.fillStyle = shade(p.wall, .08); ctx.fillRect(sp[0] - 6 * s, sp[1] - 46 * s, 12 * s, 46 * s); ctx.fillStyle = p.roof; ctx.beginPath(); ctx.moveTo(sp[0] - 8 * s, sp[1] - 46 * s); ctx.lineTo(sp[0], sp[1] - 78 * s); ctx.lineTo(sp[0] + 8 * s, sp[1] - 46 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.win; circ(ctx, sp[0], sp[1] - 36 * s, 3 * s); ctx.fill();
    fillRidge(x => hill(x) + 14 * s, H4[1]);
    rows.sort((a, b) => a[1] - b[1]).forEach(([x, y, sz]) => house(x, y, sz));
    const f2 = ridgeFn(H * .86, H * .03); fillRidge(f2, H4[2]); texture(f2, 50);
    for (let t = 0; t < 6; t++){ const x = r() * W; roundTree(x, f2(x) + 3 * s, (12 + r() * 7) * s, shade(H4[2], -.3)); }
    const f3 = ridgeFn(H * .95, H * .02); fillRidge(f3, H4[3]);
    for (let i = 0; i < 9; i++){ const x = W * (.08 + i * .105), y = f2(x) - 2 * s; ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 16 * s); ctx.stroke();
      const gg = ctx.createRadialGradient(x, y - 17 * s, 0, x, y - 17 * s, 12 * s); gg.addColorStop(0, hexA(p.win, .7)); gg.addColorStop(1, hexA(p.win, 0)); ctx.fillStyle = gg; circ(ctx, x, y - 17 * s, 12 * s); ctx.fill(); }
  } else if (comp === 'frozen'){
    // A frozen lake between snowy hills, skaters on the ice, a cabin with smoke on the shore
    const yH = H * .58;
    const f0 = ridgeFn(H * .44, H * .06); fillRidge(f0, H4[1], yH + 2); texture(f0, 50, yH);
    const f1 = ridgeFn(H * .52, H * .035); fillRidge(f1, H4[2], yH + 2);
    for (let t = 0; t < 16; t++){ const x = r() * W; pine(x, f1(x) + 3 * s, (7 + r() * 6) * s, p.tree); }
    g = ctx.createLinearGradient(0, yH, 0, H * .86); g.addColorStop(0, p.water[0]); g.addColorStop(1, p.water[1]); ctx.fillStyle = g; ctx.fillRect(0, yH, W, H - yH);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.3 * s;
    for (let i = 0; i < 14; i++){ const x = r() * W, y = yH + 10 * s + r() * H * .25, w = (30 + r() * 70) * s; ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.bezierCurveTo(x - w / 4, y - 8 * s, x + w / 4, y + 8 * s, x + w / 2, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(40,70,100,.25)'; ctx.lineWidth = 1 * s;
    for (let i = 0; i < 6; i++){ let x = r() * W, y = yH + 14 * s + r() * H * .2; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++){ x += (r() - .3) * 22 * s; y += (r() - .5) * 10 * s; ctx.lineTo(x, y); } ctx.stroke(); }
    const sk = 3 + Math.floor(r() * 3);
    for (let i = 0; i < sk; i++){ const x = W * (.12 + r() * .76), y = yH + H * (.06 + r() * .17), z = (7 + (y - yH) / H * 30) * s, sc = pick(r, ['#E8475C', '#4AA3DF', '#F59B42', '#7B6BD6']);
      ctx.fillStyle = 'rgba(40,60,90,.2)'; ctx.beginPath(); ctx.ellipse(x, y, z * .55, z * .12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK; ctx.fillRect(x - z * .14, y - z * .55, z * .28, z * .55); ctx.fillStyle = sc; ctx.beginPath(); ctx.ellipse(x, y - z * .85, z * .26, z * .38, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F4D2B5'; circ(ctx, x, y - z * 1.32, z * .17); ctx.fill(); ctx.fillStyle = sc; ctx.fillRect(x - z * .2, y - z * 1.55, z * .4, z * .14); ctx.fillRect(x, y - z * 1.12, z * .42, z * .1); }
    const fb = ridgeFn(H * .88, H * .04); fillRidge(fb, H4[0]); texture(fb, 40);
    const hx = W * (r() < .5 ? .2 + r() * .15 : .65 + r() * .15); house(hx, fb(hx) + 6 * s, 22 * s);
    for (let t = 0; t < 3; t++){ const x = hx + (t - 1) * 34 * s + (r() - .5) * 8 * s; if (Math.abs(x - hx) < 18 * s) continue; pine(x, fb(x) + 6 * s, (15 + r() * 5) * s, p.tree); }
  } else if (comp === 'orchard'){
    // Rows of blossoming trees over rolling hills, a path between them
    for (let k = 0; k < 4; k++){
      const fn = ridgeFn(H * (.48 + k * .13), H * (.03 + r() * .03)); fillRidge(fn, H4[k]); texture(fn, 60);
      if (k === 0) continue;
      const step = [0, 13, 20, 34][k] * s, sz = [0, 7, 12, 20][k] * s;
      for (let x = (r() * step); x < W + step; x += step * (.85 + r() * .3)) roundTree(x, fn(x) + 3 * s, sz * (.85 + r() * .3), shade(H4[k], -.35));
    }
    ctx.strokeStyle = hexA(p.sand, .9); ctx.lineWidth = 10 * s; const px = W * (.35 + r() * .3);
    ctx.beginPath(); ctx.moveTo(px, H * .74); ctx.bezierCurveTo(px + 50 * s, H * .82, px - 70 * s, H * .9, px + 10 * s, H * 1.02); ctx.stroke();
  } else if (comp === 'campfire'){
    // A tent and a campfire on a hill under the night sky, pines around, sparks rising
    for (let k = 0; k < 2; k++){ const fn = ridgeFn(H * (.5 + k * .08), H * .04); fillRidge(fn, H4[k]); texture(fn, 40);
      for (let t = 0; t < 7; t++){ const x = r() * W; pine(x, fn(x) + 3 * s, (7 + k * 5 + r() * 5) * s, shade(H4[k], -.3)); } }
    const fn = ridgeFn(H * .74, H * .025); fillRidge(fn, H4[2]); texture(fn, 50);
    const left = r() < .5, tx = W * (left ? .3 : .62), fx = W * (left ? .58 : .36), ty = fn(tx) + 4 * s, fy = fn(fx) + 8 * s, ts = 46 * s;
    let gg = ctx.createRadialGradient(fx, fy - 10 * s, 0, fx, fy - 10 * s, W * .42); gg.addColorStop(0, 'rgba(255,170,80,.42)'); gg.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = shade(p.wall, .25); ctx.beginPath(); ctx.moveTo(tx - ts, ty); ctx.lineTo(tx, ty - ts * .85); ctx.lineTo(tx + ts, ty); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.moveTo(tx, ty - ts * .85); ctx.lineTo(tx + ts, ty); ctx.lineTo(tx + ts * .15, ty); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,110,.75)'; ctx.beginPath(); ctx.moveTo(tx - ts * .2, ty); ctx.lineTo(tx, ty - ts * .45); ctx.lineTo(tx + ts * .2, ty); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5A3A26'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(fx - 12 * s, fy); ctx.lineTo(fx + 12 * s, fy - 5 * s); ctx.moveTo(fx + 12 * s, fy); ctx.lineTo(fx - 12 * s, fy - 5 * s); ctx.stroke();
    [['#FF7A3C', 13, 30], ['#FFB347', 9, 22], ['#FFE7A0', 5, 13]].forEach(([c, w, h]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(fx - w * s, fy - 3 * s); ctx.quadraticCurveTo(fx - w * .6 * s, fy - h * .6 * s, fx, fy - h * s); ctx.quadraticCurveTo(fx + w * .6 * s, fy - h * .6 * s, fx + w * s, fy - 3 * s); ctx.closePath(); ctx.fill(); });
    for (let i = 0; i < 14; i++){ ctx.fillStyle = `rgba(255,${180 + Math.floor(r() * 60)},90,${(.4 + r() * .5).toFixed(2)})`; circ(ctx, fx + (r() - .5) * 40 * s, fy - (36 + r() * 90) * s, (.8 + r() * 1.4) * s); ctx.fill(); }
    const f3 = ridgeFn(H * .9, H * .02); fillRidge(f3, H4[3]);
    for (let t = 0; t < 3; t++){ const x = r() * W; pine(x, f3(x) + 3 * s, (18 + r() * 6) * s, shade(H4[3], -.3)); }
  } else if (comp === 'cabin'){
    // A log cabin in a clearing of a snowy forest, a warm window, a path through the snow
    const fm = ridgeFn(H * .46, H * .06); fillRidge(fm, p.mount[0]);
    for (let k = 0; k < 2; k++){ ctx.fillStyle = hexA(p.sky[2], .25); ctx.fillRect(0, H * .3, W, H * .7);
      const fn = ridgeFn(H * (.56 + k * .08), H * .02), n = [26, 16][k]; for (let t = 0; t < n; t++){ const x = (t + .2 + r() * .6) * W / n; pine(x, fn(x) + 5 * s, ([9, 14][k] + r() * 5) * s, p.tree); }
      fillRidge(x => fn(x) + 4 * s, H4[k + 1]); texture(fn, 30); }
    const fc = ridgeFn(H * .74, H * .02); fillRidge(fc, H4[0]); texture(fc, 40);
    const cx = W * (.38 + r() * .24), cy = fc(cx) + 4 * s, cs = 30 * s;
    const gg = ctx.createRadialGradient(cx, cy - cs * .5, 0, cx, cy - cs * .5, cs * 3); gg.addColorStop(0, hexA(p.win, .35)); gg.addColorStop(1, hexA(p.win, 0)); ctx.fillStyle = gg; circ(ctx, cx, cy - cs * .5, cs * 3); ctx.fill();
    ctx.fillStyle = '#8A5A3C'; ctx.fillRect(cx - cs * .8, cy - cs * .9, cs * 1.6, cs * .9);
    ctx.strokeStyle = 'rgba(60,30,20,.35)'; ctx.lineWidth = 1.2 * s; for (let j = 1; j < 5; j++){ ctx.beginPath(); ctx.moveTo(cx - cs * .8, cy - cs * .9 + j * cs * .18); ctx.lineTo(cx + cs * .8, cy - cs * .9 + j * cs * .18); ctx.stroke(); }
    ctx.fillStyle = p.roof; ctx.beginPath(); ctx.moveTo(cx - cs, cy - cs * .85); ctx.lineTo(cx, cy - cs * 1.6); ctx.lineTo(cx + cs, cy - cs * .85); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.snow; ctx.beginPath(); ctx.moveTo(cx - cs * 1.05, cy - cs * .82); ctx.lineTo(cx, cy - cs * 1.66); ctx.lineTo(cx + cs * 1.05, cy - cs * .82); ctx.lineTo(cx + cs * .7, cy - cs * 1.02); ctx.lineTo(cx, cy - cs * 1.42); ctx.lineTo(cx - cs * .7, cy - cs * 1.02); ctx.closePath(); ctx.fill();
    ctx.fillStyle = p.win; ctx.fillRect(cx - cs * .55, cy - cs * .66, cs * .36, cs * .3); ctx.fillStyle = '#5A3A26'; ctx.fillRect(cx + cs * .15, cy - cs * .6, cs * .3, cs * .6);
    ctx.fillStyle = '#6E4A34'; ctx.fillRect(cx + cs * .45, cy - cs * 1.55, cs * .18, cs * .45);
    for (let k = 0; k < 4; k++){ ctx.fillStyle = `rgba(255,255,255,${(.6 - k * .12).toFixed(2)})`; circ(ctx, cx + cs * (.55 + k * .2), cy - cs * (1.75 + k * .4), cs * (.14 + k * .07)); ctx.fill(); }
    ctx.fillStyle = shade(H4[0], -.06); ctx.beginPath(); ctx.moveTo(cx + cs * .2, cy + 2 * s); ctx.quadraticCurveTo(cx + cs * 1.4, H * .86, cx - cs * .4, H * 1.02); ctx.lineTo(cx + cs * 1.4, H * 1.02); ctx.quadraticCurveTo(cx + cs * 1.8, H * .86, cx + cs * .45, cy + 2 * s); ctx.closePath(); ctx.fill();
    const f3 = ridgeFn(H * .93, H * .02); fillRidge(f3, H4[1]);
    for (let t = 0; t < 4; t++){ const x = r() * W; if (Math.abs(x - cx) < cs * 1.8) continue; pine(x, f3(x) + 4 * s, (20 + r() * 8) * s, p.tree); }
  } else if (comp === 'waterfall'){
    // A waterfall between two cliffs into a pool, blossoming trees on top
    const f0 = ridgeFn(H * .42, H * .05); fillRidge(f0, p.mount[1]); texture(f0, 30);
    const gx = W * (.42 + r() * .16), gw = W * .14, top = H * .36, pool = H * .76;
    const cliff = (x0, x1, edge, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x0, H); ctx.lineTo(x0, top + (r() - .5) * 20 * s); ctx.lineTo((x0 + edge) / 2, top - 8 * s + r() * 10 * s); ctx.lineTo(edge, top + 2 * s); ctx.lineTo(edge + (edge > x0 ? 6 : -6) * s, pool); ctx.lineTo(x1, pool + 10 * s); ctx.lineTo(x1, H); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(Math.min(x0, x1), top + H * .1, Math.abs(x1 - x0), 3 * s); ctx.fillRect(Math.min(x0, x1), top + H * .22, Math.abs(x1 - x0), 3 * s); };
    g = ctx.createLinearGradient(0, top, 0, pool); g.addColorStop(0, p.water[0]); g.addColorStop(1, '#FFFFFF'); ctx.fillStyle = g; ctx.fillRect(gx - gw / 2, top, gw, pool - top);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2 * s; for (let i = 0; i < 16; i++){ const x = gx - gw / 2 + r() * gw, y = top + r() * (pool - top) * .7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + (20 + r() * 40) * s); ctx.stroke(); }
    cliff(-10 * s, gx - gw / 2 - 30 * s, gx - gw / 2, H4[3]); cliff(W + 10 * s, gx + gw / 2 + 30 * s, gx + gw / 2, shade(H4[3], -.08));
    g = ctx.createLinearGradient(0, pool, 0, H); g.addColorStop(0, p.water[0]); g.addColorStop(1, p.water[1]); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(gx, pool + H * .08, W * .4, H * .1, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 18; i++){ ctx.fillStyle = `rgba(255,255,255,${(.35 + r() * .4).toFixed(2)})`; circ(ctx, gx + (r() - .5) * gw * 1.8, pool + (r() - .3) * 14 * s, (4 + r() * 8) * s); ctx.fill(); }
    for (const side of [-1, 1]) for (let t = 0; t < 4; t++){ const x = gx + side * (gw / 2 + (14 + t * 26 + r() * 10) * s); if (x < 0 || x > W) continue; roundTree(x, top + 4 * s + (r() - .5) * 8 * s, (9 + r() * 5) * s, shade(H4[2], -.3)); }
    const f3 = ridgeFn(H * .95, H * .02); fillRidge(f3, H4[2]); texture(f3, 30);
    for (let t = 0; t < 4; t++){ const x = r() * W; roundTree(x, f3(x) + 3 * s, (16 + r() * 6) * s, shade(H4[2], -.3)); }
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
  if (p.winter) for (let i = 0; i < 170; i++){ ctx.fillStyle = `rgba(255,255,255,${(.45 + r() * .45).toFixed(2)})`; circ(ctx, r() * W, r() * H, (.7 + r() * 1.8) * s); ctx.fill(); }
  if (p.spring) for (let i = 0; i < 45; i++){ ctx.fillStyle = hexA(pick(r, p.spring), .85); ctx.beginPath(); ctx.ellipse(r() * W, H * (.3 + r() * .7), (1.6 + r() * 1.6) * s, (1 + r()) * s, r() * Math.PI, 0, Math.PI * 2); ctx.fill(); }
  for (let i = 0; i < 700; i++){
    const x = r() * W, y = r() * H, l = (4 + r() * 12) * s, a = r() * Math.PI;
    ctx.strokeStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.04)'; ctx.lineWidth = (1 + r() * 2.5) * s;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .3); ctx.stroke();
  }
  g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .76); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(30,10,30,.2)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
const DAILY_PALS = ['meadow', 'seaMorn', 'sunset', 'autumn', 'lavender', 'night'];
export function dailyArt(dk){
  const h = E.hashStr(dk), keys = DAILY_PALS;
  return {seed:h, pal:PAL[keys[h % keys.length]], comp:COMPS[(h >>> 8) % COMPS.length]};
}
