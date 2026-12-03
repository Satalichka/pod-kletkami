/* «Под клетками» — popups: level, win, chapter, lose, calendar, gallery, shop, chest, settings, pause. */
import {$, DEV, plural, reduceMotion} from './util.js';
import {addCoins, showGain, syncCoins} from './economy.js';
import {BLOTS, I} from './icons.js';
import {BOOSTERS, BOOST_FROM, CHEST_REWARD, CHEST_SIZE, CUPS, LEVELS, MONTHS_NOM, PRICES, RULES, STREAK_STEPS, dateOf, dayTitle, gnum, levelCfg, todayKey} from './config.js';
import {boostIcon, closePopup, coinIc, iconBtn, openPopup, previewCanvas, starsRow, streakHTML, tierSub} from './ui.js';
import {goNext, mapToast, nextOf, renderChest, renderMap, renderSide, showMap} from './map.js';
import {CHAPTERS, dailyArt, levelArt, levelName, paintArt} from './art.js';
import {chestFill, chestReady, dailyOpen, freeBoosts, frontier, key, levelOpen, persist, resetSave, save, starsOf} from './save.js';
import {confetti, confettiAt} from './fx.js';
import {G, act, burnStreak, continueGame, openedCount, protoRefit, resetTutorial, restartCurrent, startDaily, startLevel, streakAtStake, updateHUD} from './game.js';
import {PROTO, protoBind, protoHTML} from './proto.js';
import {later} from './session.js';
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
      ${withBoost ? `<div class="boostbox">${streakHTML()}<div class="boosts">${BOOSTERS.map(b => `<button class="boost${free.includes(b.id) ? ' free on' : ''}" data-b="${b.id}" aria-pressed="${free.includes(b.id)}" aria-label="${b.name}. ${b.desc}">
        <span class="bi">${boostIcon(b.id)}</span><span class="bn">${b.name}</span><span class="bp">${free.includes(b.id) ? I.flame : `${coinIc}${b.price}`}</span><span class="tick">${I.check}</span></button>`).join('')}</div></div>` : ''}`,
    primary:{label:'Играть', onClick:() => {
      const cost = BOOSTERS.filter(b => picked.has(b.id) && !free.includes(b.id)).reduce((a, b) => a + b.price, 0);
      if (cost){ save.coins -= cost; persist(); syncCoins(); }
      startLevel(ch, lvl, [...picked]);
    }}
  });
  previewCanvas(p, levelArt(ch, lvl), !best);
  if (!withBoost) return;
  const play = p.querySelector('.pactions .btn.primary');
  const refresh = () => {
    const cost = BOOSTERS.filter(b => picked.has(b.id) && !free.includes(b.id)).reduce((a, b) => a + b.price, 0);
    play.innerHTML = cost ? `Играть · ${coinIc} ${cost}` : 'Играть';
    p.querySelectorAll('.boost').forEach(el => {
      const b = BOOSTERS.find(x => x.id === el.dataset.b), on = picked.has(b.id);
      el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on));
      el.classList.toggle('poor', !on && !free.includes(b.id) && cost + b.price > save.coins);
    });
  };
  p.querySelectorAll('.boost').forEach(el => el.addEventListener('click', () => {
    const b = BOOSTERS.find(x => x.id === el.dataset.b);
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
      <div class="wells"><span class="well big" id="rewardBox">${I.coin}<span id="rewardN">+0</span></span></div>
      ${!isDaily && G.fresh && save.streak ? streakHTML(save.streak <= STREAK_STEPS.length ? save.streak - 1 : -1) : ''}
      ${cup ? `<div class="cupwin">${cupIcon(CUPS.indexOf(cup) + 1)}<span><b>${cup.name}!</b>За ${CUPS.indexOf(cup) === 2 ? 'все дни' : cup.n + ' дней'} месяца +${cup.coins} монет</span></div>` : ''}`,
    primary: isDaily ? {label:'Календарь', onClick:() => { closePopup(true); showMap(); openCalendar(G.dk); }}
           : !isDaily && G.fresh && G.lvl === LEVELS ? {label:'Дальше', onClick:() => openChapterDone(G.ch, nx)}
           : nx ? {label:'Дальше', onClick:() => goNext(nx)} : {label:'На карту', onClick:() => { closePopup(true); showMap(); }}
  });
  previewCanvas(p, G.art, false);
  if (stars === 3 || cup) later(reduceMotion ? 0 : 700, () => confetti(cup ? 150 : 90));
  const rn = p.querySelector('#rewardN'), t0 = performance.now() + (reduceMotion ? 0 : 900);
  const tick = now => { const k = Math.max(0, Math.min(1, (now - t0) / 900)); rn.textContent = '+' + Math.round(reward * k); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  later(reduceMotion ? 0 : 900, () => showGain(reward, p.querySelector('#rewardBox')));
}
// Chapter finale: the twelve pictures fly together into one wall, with confetti.
export function openChapterDone(ch, nx){
  const p = openPopup({
    title:`Глава «${CHAPTERS[ch].name}» пройдена!`, closable:false,
    html:`<div class="mosaic">${Array.from({length:LEVELS}, (_, k) => `<div class="mt" style="animation-delay:${(.15 + k * .09).toFixed(2)}s"><canvas></canvas></div>`).join('')}</div>
`,
    primary:{label:'Дальше', onClick:() => nx ? goNext(nx) : (closePopup(true), showMap())}
  });
  const tw = Math.floor((Math.min(380, window.innerWidth - 28) - 76) / 4) - 6, th = Math.round(tw * 1.22);
  p.querySelectorAll('.mt canvas').forEach((c, k) => paintThumb(c, levelArt(ch, k + 1), tw, th));
  sWin(); musicDuck(3); setTimeout(() => confetti(160), reduceMotion ? 0 : 1100);
}
export function openLose(){
  const pct = Math.round(openedCount() / (G.N - G.M) * 100), can = save.coins >= PRICES.heart, burns = G.streakBefore > 0;
  openPopup({
    title:'Жизни закончились', tier:G.cfg.tier, closable:false,
    html:`
      <div class="hero">${I.heartOff}</div>
      <p>Картина проявлена на ${pct}%</p>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${burns ? `<div class="warn">${I.flame}<span>${can ? 'Продолжите, чтобы сохранить серию побед' : 'Серия побед сгорит'}: ${G.streakBefore}</span></div>` : ''}
      <p>${can ? 'Продолжите с того же места с одной жизнью.' : `Чтобы продолжить, нужно ${PRICES.heart} монет. Можно начать уровень заново.`}</p>`,
    primary: can ? {label:`${I.heart.replace('<svg', '<svg class="i"')} +1 за ${coinIc} ${PRICES.heart}`, onClick:continueGame} : {label:'Начать заново', onClick:restartCurrent},
    icons:[...(can ? [iconBtn(I.replay, 'Начать заново', restartCurrent)] : []), iconBtn(I.map, 'На карту', () => { closePopup(true); showMap(); })]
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
  const tabs = CHAPTERS.map((c, i) => `<button class="gtab${tab === i ? ' on' : ''}${albumInfo(i).ready.length ? ' dot' : ''}" data-t="${i}">${c.name}</button>`).join('')
    + `<button class="gtab${isDays ? ' on' : ''}" data-t="days">Дни</button>`;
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
  const p = openPopup({title:'Галерея', html:`<div class="gtabs">${tabs}</div>${body}`});
  const tw = Math.floor((Math.min(380, window.innerWidth - 28) - 76) / 4) - 8, th = Math.round(tw * 1.22);
  p.querySelectorAll('.gpic[data-l]').forEach(b => { paintThumb(b.querySelector('canvas'), levelArt(tab, +b.dataset.l), tw, th); b.addEventListener('click', () => { sClick(); openPicture({ch:tab, lvl:+b.dataset.l}); }); });
  p.querySelectorAll('.gpic[data-d]').forEach(b => { paintThumb(b.querySelector('canvas'), dailyArt(b.dataset.d), tw, th); b.addEventListener('click', () => { sClick(); openPicture({dk:b.dataset.d}); }); });
  p.querySelectorAll('.gtab').forEach(b => b.addEventListener('click', () => { sClick(); openGallery(b.dataset.t === 'days' ? 'days' : +b.dataset.t); }));
  p.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => {
    const r = ALBUM_REWARDS.find(x => x.id === b.dataset.claim); save.albums[`${tab}-${r.id}`] = 1; save.hints += r.hints; persist();
    b.disabled = true; addCoins(r.coins, b); sWin(); confettiAt(b, 80); renderSide();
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
  const p = openPopup({
    title:'Подсказки',
    html:`
      <p>Подсказки закончились. Подсказка покажет клетку, которую можно безопасно открыть.</p>
      <div class="shop">${SHOP.map(it => `<div class="item">${it.tag ? `<span class="tag">${it.tag}</span>` : ''}${I.bulb}<b>${it.name}</b><button class="btn primary sm" data-buy="${it.id}">${coinIc} ${it.price}</button></div>`).join('')}</div>
      <div class="wells"><span class="well">${I.coin}${save.coins}</span></div>`
  });
  p.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => { sClick(); openConfirm(SHOP.find(x => x.id === b.dataset.buy)); }));
}
function openConfirm(it){
  const can = save.coins >= it.price;
  openPopup({
    title:'Покупка', back:openShop,
    html:`
      <div class="hero">${I.bulb}</div>
      <p class="pname">${it.name}</p>
      ${can ? '' : `<p>Не хватает ${it.price - save.coins} ${plural(it.price - save.coins, 'монеты', 'монет', 'монет')}. Проходите уровни и открывайте сундуки.</p>`}`,
    primary:{label:`Купить за ${coinIc} ${it.price}`, disabled:!can, onClick:() => {
      save.coins -= it.price; save.hints += it.n; persist(); syncCoins(); if (G) updateHUD();
      tone(880, 0, .1, 'square', .03); tone(1320, .08, .25, 'sine', .05);
      openPopup({title:'Готово!', html:`<div class="hero">${I.bulb}</div><p class="pname">+${it.n} ${plural(it.n, 'подсказка', 'подсказки', 'подсказок')}</p>`, primary:{label:'Отлично', onClick:() => { closePopup(true); act(); }}});
    }}
  });
}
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
      save.chests++; save.hints += CHEST_REWARD.hints; addCoins(CHEST_REWARD.coins, $('#chestCoins'), reduceMotion ? 0 : 700);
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
      <button data-dev="tut">Обучение заново</button>
      <button data-dev="reset">Сбросить прогресс</button>
    </div>` : ''}${PROTO ? protoHTML() : ''}
    <p class="credits">3D-модели: KayKit от Kay Lousberg и Stylized Nature MegaKit от Quaternius (CC0). Интерфейс: CrispKit от anipixels.</p>`
  });
  p.querySelectorAll('[data-sw]').forEach(sw => sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(on)); sClick();
    if (sw.dataset.sw === 'sound') setSound(on); else setMusic(on);
  }));
  if (!DEV) return;
  if (PROTO) protoBind(p, protoActions);
  p.querySelector('[data-dev="unlock"]').addEventListener('click', e => { save.unlockAll = !save.unlockAll; persist(); e.currentTarget.textContent = save.unlockAll ? 'Закрыть уровни' : 'Открыть все уровни'; renderMap(); });
  p.querySelector('[data-dev="coins"]').addEventListener('click', e => addCoins(100, e.currentTarget));
  p.querySelector('[data-dev="tut"]').addEventListener('click', () => { resetTutorial(); closePopup(true); openLevel(0, 1); });
  const r = p.querySelector('[data-dev="reset"]');
  r.addEventListener('click', () => {
    if (r.dataset.armed){ resetSave(); resetTutorial(); syncCoins(); closePopup(true); showMap(); return; }
    r.dataset.armed = '1'; r.textContent = 'Точно? Нажмите ещё раз';
  });
}
// Prototype of the big board (?dev&scroll): options in settings and pause, and a quick way to the big levels.
const protoActions = {onChange:protoRefit, go:v => v === 'daily' ? startDaily(todayKey()) : startLevel(Math.floor((v - 1) / LEVELS), (v - 1) % LEVELS + 1)};
export function openPause(){
  const risk = streakAtStake() && !G.over;
  const p = openPopup({
    title:'Пауза', tier:G.cfg.tier, html:(risk ? `<div class="warn">${I.flame}<span>Если выйти или начать заново, серия побед сгорит: ${save.streak}</span></div>` : '') + (PROTO ? protoHTML() : ''),
    primary:{label:'Продолжить', onClick:() => { closePopup(true); act(); }},
    icons:[
      iconBtn(I.replay, 'Начать заново', () => { burnStreak(); restartCurrent(); }),
      iconBtn(I.map, 'На карту', () => { burnStreak(); closePopup(true); showMap(); }),
      iconBtn(soundOn ? I.soundOn : I.soundOff, 'Звуки', b => { setSound(!soundOn); b.innerHTML = soundOn ? I.soundOn : I.soundOff; }),
      iconBtn(musicOn ? I.music : I.musicOff, 'Музыка', b => { setMusic(!musicOn); b.innerHTML = musicOn ? I.music : I.musicOff; })
    ],
    onClose:() => act()
  });
  if (PROTO) protoBind(p, protoActions);
}
