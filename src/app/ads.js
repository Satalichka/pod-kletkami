/* «Под клетками» — ads the player chooses to watch for a reward. No ad network yet: showAd() puts up a placeholder. The
   rest of the game knows only adReady, showAd and sinceAd, so connecting a real network changes this file alone. */
import {$} from './util.js';
import {I} from './icons.js';
import {holdSound} from './audio.js';

const SECONDS = 3;
const last = {};   // place → when its ad was last watched to the end
let playing = false;
// Is there an ad to offer? Without one the windows leave its button out.
export const adReady = () => true;
export const sinceAd = place => performance.now() - (last[place] ?? -Infinity);
// place: 'life' or 'hint'. Resolves true only when the ad was watched to the end; the caller gives the reward.
export function showAd(place){
  if (playing) return Promise.resolve(false);
  playing = true; holdSound(true);
  return new Promise(done => {
    const el = document.createElement('div'); let left = SECONDS;
    el.className = 'ad-stub'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Реклама');
    el.innerHTML = `<b>Здесь будет реклама</b><span>${left}</span><button class="btn round sm" aria-label="Закрыть без награды">${I.close}</button>`;
    const end = seen => { clearInterval(timer); el.remove(); playing = false; holdSound(false); if (seen) last[place] = performance.now(); done(seen); };
    const timer = setInterval(() => { left--; if (left > 0) el.querySelector('span').textContent = left; else end(true); }, 1000);
    el.querySelector('button').addEventListener('click', () => end(false));
    el.addEventListener('keydown', e => e.stopPropagation());   // Esc must not close the window under the ad
    $('#app').appendChild(el); el.querySelector('button').focus({preventScroll:true});
  });
}
