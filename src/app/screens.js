/* «Под клетками» — popups: level, win, chapter, lose, calendar, gallery, shop, a lot of the village, chest, settings, pause. */
import {SEASONS, seasonOf, yearOf} from '../levels.js';
import {$, DEV, plural, reduceMotion} from './util.js';
import {addCoins, showGain, syncCoins} from './economy.js';
import {BLOTS, I} from './icons.js';
import {AD_HINT_GAP, BOOSTS_SOLD, BOOST_FROM, CHEST_REWARD, CHEST_SIZE, CUPS, LEVELS, MONTHS_NOM, PRICES, RULES, STREAK, dateOf, dayTitle, gnum, levelCfg, todayKey} from './config.js';
import {boostIcon, closePopup, coinIc, iconBtn, openPopup, previewCanvas, starsRow, streakHTML, tierSub} from './ui.js';
import {goNext, mapToast, nextOf, renderChest, renderMap, renderSide, showMap} from './map.js';
import {CHAPTERS, dailyArt, levelArt, levelName, paintArt} from './art.js';
import {chestFill, chestReady, dailyOpen, freeBoosts, frontier, key, levelOpen, persist, resetSave, save, starsOf} from './save.js';
import {confetti, confettiAt} from './fx.js';
import {G, act, burnStreak, canReviveForAd, gameActive, giveUp, openedCount, resetTutorial, restartCurrent, reviveForAd, reviveForCoins, revivePrice, startDaily, startLevel, streakAtStake, updateHUD, useHint} from './game.js';
import {adBreak, adReady, showAd, sinceAd} from './ads.js';
import {later} from './session.js';
import {resetStats, stats, statsTable, statsText, tally} from './stats.js';
import {LETTERS, LOTS, LOT_STEPS} from './world.js';
import {improve, lotState, putVariant, stepPrice} from './lots.js';
import {lotChanged, paintLot} from './village.js';
import {musicDuck, musicOn, sClick, sNudge, sWin, setMusic, setSound, soundOn, tone} from './audio.js';

export function openLevel(ch, lvl){
  if (!levelOpen(ch, lvl)){ mapToast(lvl === 1 ? `Откроется после главы «${CHAPTERS[ch - 1].name}»` : `Сначала пройдите уровень ${gnum(ch, lvl) - 1}`); return; }
  const cfg = levelCfg(ch, lvl), best = starsOf(ch, lvl), rule = RULES[key(ch, lvl)];
  const withBoost = ch > 0 || lvl >= BOOST_FROM, free = withBoost ? freeBoosts() : [], picked = new Set(free);
  const p = openPopup({
    title:`Уровень ${gnum(ch, lvl)}`, tier:cfg.tier, sub:tierSub(cfg.tier),
    html:`
      ${best ? starsRow(best, 'sm') : ''}
      <div class="preview${withBoost ? ' short' : ''}"><canvas></canvas>${best ? '' : '<div class="q">?</div>'}</div>
      ${best ? `<p class="pname">«${levelName(ch, lvl)}»</p>` : ''}
      <div class="facts">${I.grid}<span>${cfg.cols}×${cfg.rows}</span><i></i>${BLOTS[1]}<span>${cfg.mines}</span><i></i>${I.heart}<span>${cfg.hearts}</span></div>
      ${rule ? `<div class="rule"><b>${ch === 0 && lvl === 1 ? 'Как играть' : 'Новое правило'}</b>${rule}</div>` : ''}
      ${withBoost ? `<div class="boostbox">${streakHTML()}<div class="boosts">${BOOSTS_SOLD.map(b => `<button class="boost${free.includes(b.id) ? ' free on' : ''}" data-b="${b.id}" aria-pressed="${free.includes(b.id)}" aria-label="${b.name}. ${b.desc}">
        <span class="bi">${boostIcon(b.id)}</span><span class="bn">${b.name}</span><span class="bp">${free.includes(b.id) ? I.flame : `${coinIc}${b.price}`}</span><span class="tick">${I.check}</span></button>`).join('')}</div></div>` : ''}`,
    primary:{label:'Играть', onClick:() => {
      const cost = BOOSTS_SOLD.filter(b => picked.has(b.id) && !free.includes(b.id)).reduce((a, b) => a + b.price, 0);
      if (cost){ save.coins -= cost; persist(); syncCoins(); tally(best ? 'again' : key(ch, lvl), {boost:cost}); }
      startLevel(ch, lvl, [...picked]);
    }}
  });
  previewCanvas(p, levelArt(ch, lvl), !best);
  if (!withBoost) return;
  const play = p.querySelector('.pactions .btn.primary');
  const refresh = () => {
    const cost = BOOSTS_SOLD.filter(b => picked.has(b.id) && !free.includes(b.id)).reduce((a, b) => a + b.price, 0);
    play.innerHTML = cost ? `Играть · ${coinIc} ${cost}` : 'Играть';
    p.querySelectorAll('.boost').forEach(el => {
      const b = BOOSTS_SOLD.find(x => x.id === el.dataset.b), on = picked.has(b.id);
      el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on));
      el.classList.toggle('poor', !on && !free.includes(b.id) && cost + b.price > save.coins);
    });
  };
  p.querySelectorAll('.boost').forEach(el => el.addEventListener('click', () => {
    const b = BOOSTS_SOLD.find(x => x.id === el.dataset.b);
    if (free.includes(b.id)) return;
    if (!picked.has(b.id) && el.classList.contains('poor')){ sNudge(); el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); return; }
    sClick(); picked.has(b.id) ? picked.delete(b.id) : picked.add(b.id);
    refresh();
  }));
  refresh();
}
export function openWin({stars, reward, cup}){
  const isDaily = G.kind === 'daily', nx = isDaily ? null : nextOf(G.ch, G.lvl);
  const p = openPopup({
    title: isDaily ? 'Картина дня готова!' : G.lvl === LEVELS ? 'Глава пройдена!' : 'Уровень пройден!', tier:G.cfg.tier, closable:false,
    html:`
      ${starsRow(stars, 'big')}${stars === 3 ? '<div class="perfect">Без ошибок!</div>' : ''}
      <div class="preview"><canvas></canvas></div>
      <p class="pname">«${G.name}»</p>
      ${reward ? `<div class="wells"><span class="well big" id="rewardBox">${I.coin}<span id="rewardN">+0</span></span></div>` : ''}
      ${!isDaily && G.fresh && save.streak ? streakHTML(save.streak <= STREAK.length ? save.streak - 1 : -1) : ''}
      ${cup ? `<div class="cupwin">${cupIcon(CUPS.indexOf(cup) + 1)}<span><b>${cup.name}!</b>За ${CUPS.indexOf(cup) === 2 ? 'все дни' : cup.n + ' дней'} месяца +${cup.coins} монет</span></div>` : ''}`,
    primary: isDaily ? {label:'Календарь', onClick:() => { closePopup(true); showMap(); openCalendar(G.dk); }}
           : !isDaily && G.fresh && G.lvl === LEVELS ? {label:'Дальше', onClick:() => openChapterDone(G.ch, nx)}
           : nx ? {label:'Дальше', onClick:() => adBreak(gnum(G.ch, G.lvl), () => goNext(nx))} : {label:'На карту', onClick:() => { closePopup(true); showMap(); }}
  });
  previewCanvas(p, G.art, false);
  if (stars === 3 || cup) later(reduceMotion ? 0 : 700, () => confetti(cup ? 150 : 90));
  if (!reward) return;   // won again without a new star
  const rn = p.querySelector('#rewardN'), t0 = performance.now() + (reduceMotion ? 0 : 900);
  const tick = now => { const k = Math.max(0, Math.min(1, (now - t0) / 900)); rn.textContent = '+' + Math.round(reward * k); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  later(reduceMotion ? 0 : 900, () => showGain(reward, p.querySelector('#rewardBox')));
}
// Chapter finale: the twelve pictures fly together into one wall, with confetti; then they turn over, and on their backs
// is the artist's letter (world.js, LETTERS), if the chapter has one. «Дальше» before that turns them at once.
export function openChapterDone(ch, nx){
  const letter = LETTERS[ch]; let read = !letter;
  const turn = () => { if (read) return; read = true; p.querySelector('.mosaic').classList.add('turned'); [0, 1, 2, 3].forEach(k => tone(300 + k * 60, k * .07, .06, 'triangle', .04)); };
  const p = openPopup({
    title:`Глава «${CHAPTERS[ch].name}» пройдена!`, closable:false,
    html:`<div class="mosaic">${Array.from({length:LEVELS}, (_, k) => `<div class="mt" style="animation-delay:${(.15 + k * .09).toFixed(2)}s"><canvas></canvas></div>`).join('')}${letter ? `<div class="letter"><p>${letter}</p>${I.dot}</div>` : ''}</div>`,
    primary:{label:'Дальше', onClick:() => { if (!read){ turn(); return; } if (nx) adBreak(gnum(G.ch, G.lvl), () => goNext(nx)); else { closePopup(true); showMap(); } }}
  });
  if (letter) later(3000, () => { if (p.querySelector('.mosaic')) turn(); });
  const tw = Math.floor((Math.min(380, window.innerWidth - 28) - 76) / 4) - 6, th = Math.round(tw * 1.22);
  p.querySelectorAll('.mt canvas').forEach((c, k) => paintThumb(c, levelArt(ch, k + 1), tw, th));
  sWin(); musicDuck(3); setTimeout(() => confetti(160), reduceMotion ? 0 : 1100);
}
const openedBar = () => { const pct = Math.round(openedCount() / (G.N - G.M) * 100); return `<p>Картина проявлена на ${pct}%</p><div class="bar"><i style="width:${pct}%"></i></div>`; };
const ic = svg => svg.replace('<svg', '<svg class="i"');
// The button of an ad says both things: that it is an ad and what it gives.
const forAd = gift => `${ic(I.ad)} +1 ${ic(gift)} за рекламу`;
// The last life is gone, but the board can go on: one life for an ad (once on a board) or for coins (dearer each time).
export function openRevive(){
  const price = revivePrice(), ad = canReviveForAd(), rich = save.coins >= price;
  const coins = {label:`+1 за ${coinIc} ${price}`, onClick:reviveForCoins}, no = {label:'Сдаться', onClick:giveUp};
  const p = openPopup({
    title:'Ещё одна жизнь?', tier:G.cfg.tier, closable:false,
    html:`<div class="hero offer" aria-hidden="true">${I.heart}</div>${openedBar()}
      ${G.streakBefore ? `<div class="warn">${I.flame}<span>Продолжите, чтобы сохранить серию побед: ${G.streakBefore}</span></div>` : ''}`,
    primary:ad ? {label:forAd(I.heart), onClick:reviveForAd} : coins,
    row:ad && rich ? [coins, no] : [no]
  });
  if (!(ad && rich)) p.querySelector('.btn-row').classList.add('one');
}
export function openLose(){
  openPopup({
    title:'Жизни закончились', tier:G.cfg.tier, closable:false,
    html:`<div class="hero broken" aria-hidden="true"><span class="half">${I.heartOff}</span><span class="half r">${I.heartOff}</span></div>${openedBar()}
      ${G.streakBefore ? `<div class="warn">${I.flame}<span>Серия побед сгорела: ${G.streakBefore}</span></div>` : ''}`,
    row:[{label:'Заново', primary:true, onClick:restartCurrent}, {label:'На карту', onClick:() => { closePopup(true); showMap(); }}]
  });
}
/* Calendar of daily pictures with the monthly cups */
const daysIn = month => { const [y, m] = month.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const monthDone = month => Object.keys(save.daily).filter(k => k.startsWith(month) && save.daily[k] > 0).length;
const cupNeed = (month, t) => CUPS[t - 1].n || daysIn(month);
export function cupTier(month, done){ let t = 0; for (let k = 1; k <= CUPS.length; k++) if (done >= cupNeed(month, k)) t = k; return t; }
const cupIcon = t => I.cup.replace(/#CUPA/g, ['#E8B07A', '#E9EEF5', '#FFE07A'][t - 1]).replace(/#CUPB/g, ['#A8652F', '#9AA6B8', '#E3A11B'][t - 1]);
export function openCalendar(sel){
  if (!dailyOpen()){ mapToast('Картина дня откроется после уровня 3'); return; }
  const today = todayKey(), month = today.slice(0, 7), n = daysIn(month), d0 = (dateOf(month + '-01').getDay() + 6) % 7;
  sel = sel && sel.startsWith(month) && sel <= today ? sel : today;
  const done = monthDone(month);
  const days = Array.from({length:n}, (_, k) => {
    const dk = `${month}-${String(k + 1).padStart(2, '0')}`, st = +save.daily[dk] || 0, fut = dk > today;
    return `<button class="day${st ? ' done' : ''}${dk === today ? ' today' : ''}" data-d="${dk}" ${fut ? 'disabled' : ''} aria-label="${dayTitle(dk)}${st ? ', пройдено' : ''}">${st ? I.check : k + 1}</button>`;
  }).join('');
  const cupsHTML = CUPS.map((c, k) => { const need = cupNeed(month, k + 1), got = done >= need;
    return `<div class="cup${got ? '' : ' off'}">${cupIcon(k + 1)}<span>${got ? 'Есть' : `${Math.min(done, need)}/${need}`}</span></div>`; }).join('');
  const p = openPopup({
    title:'Картина дня',
    html:`
      <div class="cal-head">${MONTHS_NOM[+month.slice(5) - 1]}</div>
      <div class="cal">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w => `<span class="dw">${w}</span>`).join('')}${'<span></span>'.repeat(d0)}${days}</div>
      <div class="cupbox"><small>Кубки месяца</small><div class="cups">${cupsHTML}</div></div>`,
    primary:{label:'Играть', onClick:() => startDaily(sel)}
  });
  const play = p.querySelector('.pactions .btn.primary');
  const pickDay = dk => {
    sel = dk; const st = +save.daily[dk] || 0;
    p.querySelectorAll('.day').forEach(b => b.classList.toggle('sel', b.dataset.d === dk));
    play.textContent = st ? 'Сыграть ещё раз' : dk === today ? 'Играть' : `Играть ${dayTitle(dk)}`;
  };
  p.querySelectorAll('.day:not(:disabled)').forEach(b => b.addEventListener('click', () => { sClick(); pickDay(b.dataset.d); }));
  pickDay(sel);
}
/* =========================================================
   Gallery: every finished picture in a frame that shows its stars. Full albums pay out.
   ========================================================= */
const ALBUM_REWARDS = [{id:'all', coins:100, hints:0, label:'Все 12 картин главы'}, {id:'gold', coins:150, hints:2, label:'Все 12 на три звезды'}];
function albumInfo(ch){
  let got = 0, gold = 0; for (let l = 1; l <= LEVELS; l++){ const st = starsOf(ch, l); if (st) got++; if (st >= 3) gold++; }
  const ready = ALBUM_REWARDS.filter(a => !save.albums[`${ch}-${a.id}`] && (a.id === 'all' ? got : gold) >= LEVELS);
  return {got, gold, ready};
}
export const albumClaimable = () => CHAPTERS.some((_, ch) => albumInfo(ch).ready.length);
function paintThumb(canvas, art, w, h){
  const dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; paintArt(canvas.getContext('2d'), canvas.width, canvas.height, art);
}
const rewardChips = r => `${r.coins ? `<span class="chip">${coinIc}${r.coins}</span>` : ''}${r.hints ? `<span class="chip">${I.bulb.replace('<svg', '<svg class="i"')}${r.hints}</span>` : ''}`;
export function openGallery(tab){
  if (tab == null){ const f = frontier(); tab = albumInfo(f.ch).got ? f.ch : Math.max(0, f.ch - 1); }
  const isDays = tab === 'days', month = todayKey().slice(0, 7);
  // Tabs: the six chapters of one year and «Дни». A row of years above them appears once the second year is open.
  const front = frontier().ch, year = yearOf(isDays ? front : tab), dot = i => albumInfo(i).ready.length > 0;
  const years = CHAPTERS.map((_, i) => i).filter(i => seasonOf(i) === 0 && levelOpen(i, 1)).map(yearOf);
  const tabs = CHAPTERS.map((c, i) => yearOf(i) !== year ? '' : `<button class="gtab${tab === i ? ' on' : ''}${dot(i) ? ' dot' : ''}" data-t="${i}">${c.name}</button>`).join('')
    + `<button class="gtab${isDays ? ' on' : ''}" data-t="days">Дни</button>`;
  const yearTabs = years.length < 2 ? '' : `<div class="gtabs years" style="--n:${years.length}">${years.map(y => {
    const to = yearOf(front) === y ? front : y * SEASONS, has = y !== year && CHAPTERS.some((_, i) => yearOf(i) === y && dot(i));
    return `<button class="gtab${y === year ? ' on' : ''}${has ? ' dot' : ''}" data-t="${to}">Год ${y + 1}</button>`; }).join('')}</div>`;
  let body;
  if (isDays){
    const days = Object.keys(save.daily).filter(k => k.startsWith(month) && save.daily[k] > 0 && k <= todayKey()).sort();
    body = days.length ? `<div class="ggrid">${days.map(dk => `<button class="gpic" data-d="${dk}" aria-label="${dayTitle(dk)}"><canvas></canvas><span class="gday">${dateOf(dk).getDate()}</span></button>`).join('')}</div>`
      : `<p class="gempty">Здесь появятся картины дня, пройденные в этом месяце.</p>`;
  } else {
    const a = albumInfo(tab);
    body = `<div class="ggrid">${Array.from({length:LEVELS}, (_, k) => { const l = k + 1, st = starsOf(tab, l);
        return st ? `<button class="gpic" data-l="${l}" aria-label="${levelName(tab, l)}"><canvas></canvas></button>` : `<div class="gpic empty"><span>${gnum(tab, l)}</span></div>`; }).join('')}</div>
      <div class="bar"><i style="width:${a.got / LEVELS * 100}%"></i><span>Собрано ${a.got} из ${LEVELS}</span></div>
      <div class="arewards">${ALBUM_REWARDS.map(r => { const claimed = save.albums[`${tab}-${r.id}`], have = r.id === 'all' ? a.got : a.gold, ready = a.ready.includes(r);
        return `<div class="arow${claimed ? ' claimed' : ''}"><span class="frm">${r.id === 'all' ? I.frame : I.star}</span><span class="al">${r.label}<small>${claimed ? 'Получено' : `${have} из ${LEVELS}`}</small></span>
          ${claimed ? `<span class="ok">${I.check}</span>` : ready ? `<button class="btn primary sm" data-claim="${r.id}">Забрать</button>` : `<span class="rw">${rewardChips(r)}</span>`}</div>`; }).join('')}</div>`;
  }
  const p = openPopup({title:'Галерея', html:`${yearTabs}<div class="gtabs">${tabs}</div>${body}`});
  const tw = Math.floor((Math.min(380, window.innerWidth - 28) - 76) / 4) - 8, th = Math.round(tw * 1.22);
  p.querySelectorAll('.gpic[data-l]').forEach(b => { paintThumb(b.querySelector('canvas'), levelArt(tab, +b.dataset.l), tw, th); b.addEventListener('click', () => { sClick(); openPicture({ch:tab, lvl:+b.dataset.l}); }); });
  p.querySelectorAll('.gpic[data-d]').forEach(b => { paintThumb(b.querySelector('canvas'), dailyArt(b.dataset.d), tw, th); b.addEventListener('click', () => { sClick(); openPicture({dk:b.dataset.d}); }); });
  p.querySelectorAll('.gtab').forEach(b => b.addEventListener('click', () => { sClick(); openGallery(b.dataset.t === 'days' ? 'days' : +b.dataset.t); }));
  p.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => {
    const r = ALBUM_REWARDS.find(x => x.id === b.dataset.claim); save.albums[`${tab}-${r.id}`] = 1; save.hints += r.hints; persist();
    b.disabled = true; addCoins(r.coins, b); tally('map', {album:r.coins}); sWin(); confettiAt(b, 80); renderSide();
    setTimeout(() => openGallery(tab), reduceMotion ? 0 : 1000);
  }));
}
function openPicture(src){
  const isDay = !!src.dk, st = isDay ? +save.daily[src.dk] : starsOf(src.ch, src.lvl);
  const p = openPopup({
    title: isDay ? `Картина дня` : `Уровень ${gnum(src.ch, src.lvl)}`, back:() => openGallery(isDay ? 'days' : src.ch),
    html:`${starsRow(st, 'sm')}<div class="preview"><canvas></canvas></div>
      <p class="pname">«${isDay ? dayTitle(src.dk) : levelName(src.ch, src.lvl)}»</p>`,
    primary:{label:'Сыграть ещё раз', onClick:() => isDay ? startDaily(src.dk) : openLevel(src.ch, src.lvl)}
  });
  previewCanvas(p, isDay ? dailyArt(src.dk) : levelArt(src.ch, src.lvl), false);
}
const SHOP = [{id:'h1', n:1, price:PRICES.hint1, name:'1 подсказка'}, {id:'h3', n:3, price:PRICES.hint3, name:'3 подсказки', tag:'Выгодно'}];
export function openShop(){
  const wait = () => Math.ceil((AD_HINT_GAP - sinceAd('hint')) / 1000), label = () => wait() > 0 ? `${ic(I.ad)} Через ${wait()} с` : forAd(I.bulb);
  const p = openPopup({
    title:'Подсказки',
    html:`
      <p>Подсказки закончились. Подсказка покажет клетку, которую можно безопасно открыть.</p>
      <div class="shop">${SHOP.map(it => `<div class="item">${it.tag ? `<span class="tag">${it.tag}</span>` : ''}${I.bulb}<b>${it.name}</b><button class="btn primary sm" data-buy="${it.id}">${coinIc} ${it.price}</button></div>`).join('')}</div>
      <div class="wells"><span class="well">${I.coin}${save.coins}</span></div>`,
    primary:adReady() ? {label:label(), disabled:wait() > 0, onClick:hintForAd} : null
  });
  p.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => { sClick(); openConfirm(SHOP.find(x => x.id === b.dataset.buy)); }));
  const b = p.querySelector('.pactions .btn.primary'); if (!b || !b.disabled) return;
  const t = setInterval(() => { b.innerHTML = label(); b.disabled = wait() > 0; if (!b.disabled || !b.isConnected) clearInterval(t); }, 500);
}
// The player asked for a hint and had none: after the ad it is used at once.
async function hintForAd(){
  const g = G; if (!await showAd('hint')) return;
  save.hints++; persist(); tally(g ? g.row : 'map', {adHint:1}); closePopup(true);
  if (G && G === g && gameActive() && !G.over){ updateHUD(); act(); useHint(); }
}
const lack = price => { const n = price - save.coins; return `<p>Не хватает ${n} ${plural(n, 'монеты', 'монет', 'монет')}. Проходите уровни и открывайте сундуки.</p>`; };
function openConfirm(it){
  const can = save.coins >= it.price;
  openPopup({
    title:'Покупка', back:openShop,
    html:`
      <div class="hero">${I.bulb}</div>
      <p class="pname">${it.name}</p>
      ${can ? '' : lack(it.price)}`,
    primary:{label:`Купить за ${coinIc} ${it.price}`, disabled:!can, onClick:() => {
      save.coins -= it.price; save.hints += it.n; persist(); tally(G ? G.row : 'map', {hint:it.price}); syncCoins(); if (G) updateHUD();
      tone(880, 0, .1, 'square', .03); tone(1320, .08, .25, 'sine', .05);
      openPopup({title:'Готово!', html:`<div class="hero">${I.bulb}</div><p class="pname">+${it.n} ${plural(it.n, 'подсказка', 'подсказки', 'подсказок')}</p>`, primary:{label:'Отлично', onClick:() => { closePopup(true); act(); }}});
    }}
  });
}
/* A lot of the village (lots.js). Nothing built yet: who is to live here, two cards and the price. Built: a picture of the
   next step and its price; «Заменить» leads back to the two cards. */
const bodyW = () => Math.min(380, window.innerWidth - 28) - 76;
const STEP_VERB = ['Построить', 'Обжить', 'Украсить'];
export function openLot(id){
  const st = lotState(id); if (st === 'camp') return pickLot(id); if (st !== 'built') return;
  const s = save.lots[id], V = LOTS[id].variants[s.on], price = stepPrice(id), can = save.coins >= price, w = bodyW() - 16;
  const p = openPopup({
    title:V.place,
    html:`<div class="preview lotpic"><canvas></canvas>${price ? '<span class="tag">Станет так</span>' : ''}</div>
      <div class="lsteps" role="img" aria-label="Ступень ${s.tier} из ${LOT_STEPS}">${Array.from({length:LOT_STEPS}, (_, k) => `<i class="${k < s.tier ? 'on' : k === s.tier ? 'next' : ''}">${k < s.tier ? I.check : k + 1}</i>`).join('')}</div>
      ${!price || can ? '' : lack(price)}`,
    primary:price ? {label:`${STEP_VERB[s.tier]} за ${coinIc} ${price}`, disabled:!can, onClick:() => { if (improve(id)) lotBuilt(id); }} : {label:'Отлично', onClick:() => closePopup()},
    row:[{label:'Заменить', onClick:() => pickLot(id)}]
  });
  p.querySelector('.btn-row').classList.add('one');
  paintLot(p.querySelector('.lotpic canvas'), id, s.on, Math.min(LOT_STEPS, s.tier + 1), w, Math.round(w * .62));
}
function pickLot(id){
  const s = save.lots[id], V = LOTS[id].variants, w = Math.floor((bodyW() - 10) / 2) - 12; let sel = s.on || Object.keys(V)[0];
  const p = openPopup({
    title:'Кого поселим?', back:s.on ? () => openLot(id) : null,
    html:`<div class="lotpick">${Object.keys(V).map(v => `<button class="lotcard" data-v="${v}"><canvas></canvas><b>${V[v].name}</b><span>${V[v].who}</span><i class="tick">${I.check}</i></button>`).join('')}</div><div class="lack"></div>`,
    primary:{label:'', onClick:() => { if (sel === s.on){ closePopup(); return; } if (putVariant(id, sel)) lotBuilt(id); }}
  });
  const go = p.querySelector('.pactions .btn.primary');
  const refresh = () => {
    const free = !!s.own[sel], price = PRICES.lot[0], can = free || save.coins >= price;
    p.querySelectorAll('.lotcard').forEach(c => { const on = c.dataset.v === sel; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
    go.innerHTML = sel === s.on ? 'Оставить' : free ? 'Поселить' : `Построить за ${coinIc} ${price}`; go.disabled = !can;
    p.querySelector('.lack').innerHTML = can ? '' : lack(price);
  };
  p.querySelectorAll('.lotcard').forEach(c => { paintLot(c.querySelector('canvas'), id, c.dataset.v, s.tier || 1, w, Math.round(w * .74)); c.addEventListener('click', () => { sClick(); sel = c.dataset.v; refresh(); }); });
  refresh();
}
const lotBuilt = id => { syncCoins(); closePopup(true); lotChanged(id); };
export function openChest(){
  const fill = chestFill();
  if (!chestReady()){
    openPopup({
      title:'Сундук',
      html:`<div class="hero chest-closed">${I.chest}</div>
        <div class="bar gold"><i style="width:${fill / CHEST_SIZE * 100}%"></i><span>${I.star}${fill} / ${CHEST_SIZE}</span></div>`,
      primary:{label:'Играть', onClick:() => { closePopup(true); const f = frontier(); openLevel(f.ch, f.lvl); }}
    });
    return;
  }
  const p = openPopup({
    title:'Сундук', closable:false,
    html:`<div class="hero chest-ready">${I.chest}</div><div class="wells loot" hidden><span class="well big" id="chestCoins">${I.coin}+${CHEST_REWARD.coins}</span><span class="well big">${I.bulb}+${CHEST_REWARD.hints}</span></div>`,
    primary:{label:'Открыть', onClick:() => {
      const btn = p.querySelector('.pactions .btn.primary');
      if (btn.dataset.done){ closePopup(true); renderChest(); return; }
      btn.dataset.done = '1'; btn.disabled = true;
      save.chests++; save.hints += CHEST_REWARD.hints; addCoins(CHEST_REWARD.coins, $('#chestCoins'), reduceMotion ? 0 : 700); tally('map', {chest:CHEST_REWARD.coins});
      const hero = p.querySelector('.hero'); hero.classList.remove('chest-ready'); hero.classList.add('opening'); musicDuck(2);
      setTimeout(() => {
        p.querySelector('.loot').hidden = false; confettiAt(hero, 90); sWin();
        btn.textContent = 'Забрать'; btn.disabled = false;
      }, reduceMotion ? 0 : 650);
    }}
  });
}
export function openSettings(){
  const p = openPopup({
    title:'Настройки',
    html:`<div class="rows">
      <div class="srow"><span>Звук</span><button class="switch" role="switch" data-sw="sound" aria-checked="${soundOn}" aria-label="Звук"></button></div>
      <div class="srow"><span>Музыка</span><button class="switch" role="switch" data-sw="music" aria-checked="${musicOn}" aria-label="Музыка"></button></div>
    </div>${DEV ? `
    <div class="dev"><small>Для теста прототипа</small>
      <button data-dev="unlock">${save.unlockAll ? 'Закрыть уровни' : 'Открыть все уровни'}</button>
      <button data-dev="coins">+100 монет</button>
      <button data-dev="stats">Статистика</button>
      <button data-dev="tut">Обучение заново</button>
      <button data-dev="reset">Сбросить прогресс</button>
    </div>` : ''}
    <p class="credits">3D-модели: KayKit от Kay Lousberg и Stylized Nature MegaKit от Quaternius (CC0). Интерфейс: CrispKit от anipixels.</p>`
  });
  p.querySelectorAll('[data-sw]').forEach(sw => sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(on)); sClick();
    if (sw.dataset.sw === 'sound') setSound(on); else setMusic(on);
  }));
  if (!DEV) return;
  p.querySelector('[data-dev="unlock"]').addEventListener('click', e => { save.unlockAll = !save.unlockAll; persist(); e.currentTarget.textContent = save.unlockAll ? 'Закрыть уровни' : 'Открыть все уровни'; renderMap(); });
  p.querySelector('[data-dev="coins"]').addEventListener('click', e => { addCoins(100, e.currentTarget); tally('map', {dev:100}); });
  p.querySelector('[data-dev="stats"]').addEventListener('click', openStats);
  p.querySelector('[data-dev="tut"]').addEventListener('click', () => { resetTutorial(); closePopup(true); openLevel(0, 1); });
  const r = p.querySelector('[data-dev="reset"]');
  r.addEventListener('click', () => {
    if (r.dataset.armed){ resetSave(); resetStats(); resetTutorial(); syncCoins(); closePopup(true); showMap(); return; }
    r.dataset.armed = '1'; r.textContent = 'Точно? Нажмите ещё раз';
  });
}
/* Counters for the author (stats.js), only with ?dev. The icons of the summary are the headings of the table. */
export function openStats(){
  const {levels, other, total:t} = statsTable(), num = n => String(Math.round(n * 10) / 10).replace('.', ','), per = (n, d) => d ? num(n / d) : '—';
  const parts = [['жизни', t.life], ['подсказки', t.hint], ['бонусы', t.boost]].filter(q => q[1]).map(q => q.join(' ')).join(', ');
  const facts = [
    [I.grid, 'Попыток', t.tries, `пройдено уровней ${t.wins}, брошено полей ${t.left}`],
    [BLOTS[0], 'Ошибок', t.blots, `на попытку ${per(t.blots, t.tries)}`],
    [I.heartOff, 'Проигрышей', t.lost, t.tries ? `${Math.round(t.lost / t.tries * 100)} % попыток` : '—'],
    [I.heart, 'Продолжений', t.on, `за рекламу ${t.adLife}, за монеты ${t.coinLife}`],
    [I.bulb, 'Подсказок', t.hints, `из них за рекламу ${t.adHint}`],
    [I.coin, 'Монет пришло', t.came, `на пройденный уровень ${per(t.came, t.wins)}`],
    [I.coin, 'Монет ушло', t.spent, `на пройденный уровень ${per(t.spent, t.wins)}${parts ? ': ' + parts : ''}`]];
  const row = r => `<tr><th>${r.name}</th>${[r.tries, r.blots, r.lost, r.on, r.hints].map(n => `<td>${n || '·'}</td>`).join('')}<td>${r.came ? '+' + r.came : '·'}</td><td>${r.spent ? '−' + r.spent : '·'}</td></tr>`;
  const p = openPopup({
    title:'Статистика', back:openSettings,
    html:`<p>Новые уровни, с ${dayTitle(stats.from.day)}</p>
      <div class="sfacts">${facts.map(([icon, name, n, more]) => `<div>${icon}<span><b>${name}: ${n}</b><small>${more}</small></span></div>`).join('')}</div>
      ${levels.length || other.length ? `<div class="stable"><table><thead><tr><th></th>${[I.grid, BLOTS[0], I.heartOff, I.heart, I.bulb].map(i => `<td>${i}</td>`).join('')}<td>${I.coin}+</td><td>${I.coin}−</td></tr></thead><tbody>${[...levels, ...other].map(row).join('')}</tbody></table></div>` : ''}`,
    primary:{label:'Скопировать всё', onClick:async () => { const ok = await copyText(statsText()); p.querySelector('.pactions .btn').textContent = ok ? 'Скопировано' : 'Не получилось'; }}
  });
}
// The clipboard API works only over https and on this computer; a phone in the home network opens the game over http.
async function copyText(text){
  try{ await navigator.clipboard.writeText(text); return true; }catch{ /* the old way below */ }
  const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;top:0;opacity:0'; $('#panel').appendChild(a); a.select();
  let ok = false; try{ ok = document.execCommand('copy'); }catch{ /* stays false */ }
  a.remove(); return ok;
}
export function openPause(){
  const risk = streakAtStake() && !G.over;
  openPopup({
    title:'Пауза', tier:G.cfg.tier, html:risk ? `<div class="warn">${I.flame}<span>Если выйти или начать заново, серия побед сгорит: ${save.streak}</span></div>` : '',
    primary:{label:'Продолжить', onClick:() => { closePopup(true); act(); }},
    icons:[
      iconBtn(I.replay, 'Начать заново', () => { burnStreak(); restartCurrent(); }),
      iconBtn(I.map, 'На карту', () => { burnStreak(); closePopup(true); showMap(); }),
      iconBtn(soundOn ? I.soundOn : I.soundOff, 'Звуки', b => { setSound(!soundOn); b.innerHTML = soundOn ? I.soundOn : I.soundOff; }),
      iconBtn(musicOn ? I.music : I.musicOff, 'Музыка', b => { setMusic(!musicOn); b.innerHTML = musicOn ? I.music : I.musicOff; })
    ],
    onClose:() => act()
  });
}
