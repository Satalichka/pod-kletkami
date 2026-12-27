/* «Под клетками» — ads. In the archive for Yandex Games (platform.js) they are the ads of Yandex; on a plain page there is no ad
   network, and an ad for a reward is a placeholder. The rest of the game knows only adReady, showAd, sinceAd and adBreak. */
import {$} from './util.js';
import {I} from './icons.js';
import {holdSound} from './audio.js';
import {YANDEX, sdk} from './platform.js';

const SECONDS = 3;          // the placeholder
const NO_ANSWER = 20000;    // an ad for a reward neither came nor failed: let the player go on
/* Ads between levels: after a win, from this level on, not within a minute of any other ad. Yandex itself decides how often
   they really come. 0 turns them off. */
const BREAK_FROM = 8, BREAK_GAP = 60000, BREAK_LATE = 2000;
const last = {};   // place → when its ad was last watched to the end
let playing = false;
// Is there an ad to offer? Without one the windows leave its button out.
export const adReady = () => !YANDEX || !!sdk;
export const sinceAd = place => performance.now() - (last[place] ?? -Infinity);
// place: 'life' or 'hint'. Resolves true only when the ad was watched to the end; the caller gives the reward.
export function showAd(place){
  if (playing || !adReady()) return Promise.resolve(false);
  playing = true;
  return (YANDEX ? video() : placeholder()).then(seen => { playing = false; if (seen) last[place] = performance.now(); return seen; });
}
// Covers the game, so that nothing under it can be pressed or closed with a key.
function cover(cls, label, html){
  const el = document.createElement('div');
  el.className = cls; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', label); el.innerHTML = html;
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Tab') e.preventDefault(); });
  $('#app').appendChild(el); (el.querySelector('button') || el).focus({preventScroll:true});
  return el;
}
function video(){
  return new Promise(done => {
    const from = document.activeElement, el = cover('ad-wait', 'Загружаем рекламу', '<span></span>'); let seen = false, came = false, over = false;
    const end = failed => {
      if (over) return; over = true; clearTimeout(timer); holdSound(false); el.remove();
      if (from && from.isConnected) from.focus({preventScroll:true});
      if (failed && !seen) note('Реклама не загрузилась. Попробуйте чуть позже.');
      done(seen);
    };
    const timer = setTimeout(() => end(true), NO_ANSWER);
    sdk.adv.showRewardedVideo({callbacks:{
      onOpen:() => { came = true; clearTimeout(timer); if (!over) holdSound(true); },
      onRewarded:() => { seen = true; }, onClose:() => end(!came), onError:() => end(true)   // closed without opening: there was nothing to show
    }});
  });
}
// Leaving a won level, n — its number: maybe an ad, then next().
export function adBreak(n, next){
  if (playing) return;
  if (!YANDEX || !sdk || !BREAK_FROM || n < BREAK_FROM || Object.keys(last).some(p => sinceAd(p) < BREAK_GAP)){ next(); return; }
  playing = true;
  let over = false;
  const end = () => { if (over) return; over = true; clearTimeout(timer); playing = false; next(); };
  const timer = setTimeout(end, BREAK_LATE);
  sdk.adv.showFullscreenAdv({callbacks:{
    onOpen:() => { clearTimeout(timer); holdSound(true); },
    onClose:shown => { holdSound(false); if (shown) last.break = performance.now(); end(); }, onError:() => { holdSound(false); end(); }
  }});
}
function note(text){
  const el = document.createElement('div'); el.className = 'ad-note plate'; el.setAttribute('role', 'status'); el.textContent = text;
  $('#app').appendChild(el); setTimeout(() => el.remove(), 3000);
}
function placeholder(){
  holdSound(true);
  return new Promise(done => {
    let left = SECONDS;
    const el = cover('ad-stub', 'Реклама', `<b>Здесь будет реклама</b><span>${left}</span><button class="btn round sm" aria-label="Закрыть без награды">${I.close}</button>`);
    const end = seen => { clearInterval(timer); el.remove(); holdSound(false); done(seen); };
    const timer = setInterval(() => { left--; if (left > 0) el.querySelector('span').textContent = left; else end(true); }, 1000);
    el.querySelector('button').addEventListener('click', () => end(false));
  });
}
