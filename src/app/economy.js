/* «Под клетками» — coins on screen: flying coins and the counter that catches up with the saved amount. */
import {$, $$, reduceMotion, rnd} from './util.js';
import {I} from './icons.js';
import {later, onSessionEnd, session} from './session.js';
import {persist, save} from './save.js';
import {sCoin} from './audio.js';

function flyCoins(fromEl, n, onEach){
  const pills = $$('.coins').filter(p => p.closest('.screen.active'));
  const to = (pills[0] || $('#gCoins')).getBoundingClientRect(), app = $('#app').getBoundingClientRect(), fr = fromEl.getBoundingClientRect();
  for (let k = 0; k < n; k++){
    const el = document.createElement('div'); el.className = 'fly'; el.innerHTML = I.coin; $('#flyLayer').appendChild(el);
    const x0 = fr.left + fr.width / 2 - app.left + rnd(-8, 8), y0 = fr.top + fr.height / 2 - app.top + rnd(-8, 8);
    const x1 = to.left + 22 - app.left, y1 = to.top + to.height / 2 - app.top;
    const mx = (x0 + x1) / 2 + rnd(-60, 60), my = Math.min(y0, y1) - rnd(40, 110);
    const done = () => { el.remove(); onEach && onEach(); $$('.coins').forEach(p => { p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }); sCoin(); };
    if (reduceMotion || !el.animate){ done(); continue; }
    el.animate([{transform:`translate(${x0}px,${y0}px) scale(.4)`, opacity:0}, {transform:`translate(${x0}px,${y0 - 20}px) scale(1.2)`, opacity:1, offset:.15}, {transform:`translate(${mx}px,${my}px) scale(1)`, offset:.55}, {transform:`translate(${x1}px,${y1}px) scale(.8)`, opacity:1}],
      {duration:850, delay:k * 90, easing:'cubic-bezier(.45,0,.4,1)', fill:'both'}).onfinish = done;
  }
}
let shownCoins = save.coins, found = 0;
export function renderCoins(v = shownCoins){ $$('.coins').forEach(p => p.innerHTML = `${I.coin}<span>${v}</span>${found ? `<i>+${found}</i>` : ''}`); }
// Show the saved amount right away (after a purchase, or when the screen changes and coin flights are cancelled).
export function syncCoins(){ shownCoins = save.coins; renderCoins(); }
onSessionEnd(() => { found = 0; syncCoins(); });
// Coins from under the cells belong to the player only after the win: until then they wait beside the counter as «+4».
export function showFound(n, fromEl, delay){
  later(delay, () => { const s = session; flyCoins(fromEl, n, () => { if (s !== session) return; found++; renderCoins(); }); });
}
// Coins are saved the moment they are earned; the counter catches up when the flying coins land.
export function addCoins(n, fromEl, delay = 0){
  save.coins += n; persist();
  if (!fromEl){ syncCoins(); return; }
  later(delay, () => showGain(n, fromEl));
}
export function showGain(n, fromEl){
  found = 0;   // the found ones are part of the reward
  const s = session, steps = Math.max(1, Math.min(n, 8)), per = n / steps, base = shownCoins; let got = 0;
  flyCoins(fromEl, steps, () => { if (s !== session) return; got++; shownCoins = got === steps ? save.coins : Math.min(save.coins, Math.round(base + per * got)); renderCoins(); });
}
