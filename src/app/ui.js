/* «Под клетками» — popup frame and shared popup pieces (stars row, picture preview, streak meter), tinted hard-level frames. */
import {$, rrect} from './util.js';
import {BOOSTERS, STREAK_STEPS, TIER_NAMES} from './config.js';
import {gameActive, mode, setMode} from './game.js';
import {I} from './icons.js';
import {paintArt} from './art.js';
import {save} from './save.js';
import {sClick, sPop} from './audio.js';

/* =========================================================
   Popups: coloured frame with the title, cream inner plate, one green action, round icon actions
   ========================================================= */
let popupOnClose = null;
export const iconBtn = (icon, label, onClick) => ({icon, label, onClick});
/* `row`: two equal buttons side by side under the main one, [{label, onClick, primary}]; a primary one is coloured. */
export function openPopup({title, tier = 0, sub = '', html, primary, row = [], icons = [], closable = true, back = null, onClose = null}){
  const m = $('#modal'), p = $('#panel');
  popupOnClose = onClose;
  p.className = 'panel' + (tier === 1 ? ' hard' : tier === 2 ? ' vhard' : '');
  p.innerHTML = `${closable ? `<button class="btn round sm px" data-close aria-label="Закрыть">${I.close}</button>` : ''}${back ? `<button class="btn round sm pb" data-back aria-label="Назад">${I.back}</button>` : ''}
    <div class="ptitle"><b>${title}</b></div>
    <div class="pinner">${sub ? `<span class="tier">${sub}</span>` : ''}${html ? `<div class="pbody">${html}</div>` : ''}<div class="pactions"></div></div>`;
  p.setAttribute('aria-label', title);
  const box = p.querySelector('.pactions');
  if (!html) box.style.marginTop = '0';
  if (primary){ const b = document.createElement('button'); b.className = 'btn primary wide'; b.innerHTML = primary.label; b.disabled = !!primary.disabled; b.addEventListener('click', () => { sClick(); primary.onClick(); }); box.appendChild(b); }
  if (row.length){
    const r = document.createElement('div'); r.className = 'btn-row';
    row.forEach(a => { const b = document.createElement('button'); b.className = 'btn' + (a.primary ? ' primary' : ''); b.innerHTML = a.label; b.addEventListener('click', () => { sClick(); a.onClick(b); }); r.appendChild(b); });
    box.appendChild(r);
  }
  if (icons.length){
    const row = document.createElement('div'); row.className = 'icon-row';
    icons.forEach(a => { const b = document.createElement('button'); b.className = 'btn round'; b.innerHTML = a.icon; b.setAttribute('aria-label', a.label); b.title = a.label; b.addEventListener('click', () => { sClick(); a.onClick(b); }); row.appendChild(b); });
    box.appendChild(row);
  }
  if (!box.children.length) box.remove();
  m.dataset.closable = closable ? '1' : '';
  m.hidden = false;
  // Too long for the band at 25 px: a smaller font, down to 16 px; past that it may wrap.
  const t = p.querySelector('.ptitle b'), tp = t.parentElement, room = tp.clientWidth - parseFloat(getComputedStyle(tp).paddingLeft) * 2;
  if (t.scrollWidth > room){ t.style.fontSize = Math.max(16, Math.floor(25 * room / t.scrollWidth)) + 'px'; if (t.scrollWidth > room) t.style.whiteSpace = 'normal'; }
  const c = p.querySelector('[data-close]'); if (c) c.addEventListener('click', () => { sClick(); closePopup(); });
  const bk = p.querySelector('[data-back]'); if (bk) bk.addEventListener('click', () => { sClick(); back(); });
  const f = p.querySelector('.pactions button:not(:disabled)'); if (f) f.focus({preventScroll:true});
  sPop();
  return p;
}
export function closePopup(silent){ const m = $('#modal'); if (m.hidden) return; m.hidden = true; const cb = popupOnClose; popupOnClose = null; if (cb && !silent) cb(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && $('#modal').dataset.closable) closePopup(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').hidden && $('#modal').dataset.closable) closePopup();
  if ((e.key === 'f' || e.key === 'а') && !e.metaKey && !e.ctrlKey && $('#modal').hidden && gameActive()) setMode(mode === 'dig' ? 'flag' : 'dig');
});
export const coinIc = I.coin.replace('<svg', '<svg class="i"');
export const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>';
export const tierSub = t => t ? `${I.flame}${TIER_NAMES[t]}` : '';
export const starsRow = (n, cls = '') => `<div class="stars3 ${cls}">${[0, 1, 2].map(k => (k < n ? I.star : I.starOff).replace('<svg', `<svg class="${k < n ? 'got' : ''}" style="animation-delay:${.2 + k * .2}s"`)).join('')}</div>`;
// Every picture preview has the same frame size, whatever the board's proportions.
export function previewCanvas(p, art, covered){
  const c = p.querySelector('.preview canvas'); if (!c) return;
  const w = Math.min(c.parentElement.classList.contains('short') ? 176 : 232, window.innerWidth - 150), h = Math.round(w * .78), dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(w * dpr), H = Math.round(h * dpr);
  c.width = W; c.height = H; c.style.width = w + 'px'; c.style.height = h + 'px';
  const ctx = c.getContext('2d');
  if (!covered){ paintArt(ctx, W, H, art); return; }
  const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; paintArt(tmp.getContext('2d'), W, H, art);
  ctx.filter = `blur(${Math.round(4 * dpr)}px) saturate(.75) brightness(.85)`; ctx.drawImage(tmp, 0, 0); ctx.filter = 'none';
  ctx.fillStyle = 'rgba(46,36,72,.15)'; ctx.fillRect(0, 0, W, H);
  const cols = 8, cs = W / cols, rows = Math.ceil(H / cs);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++){
    if ((x * 7 + y * 13) % 5 === 0) continue;
    ctx.fillStyle = 'rgba(255,250,240,.88)'; rrect(ctx, x * cs + cs * .07, y * cs + cs * .07, cs * .86, cs * .86, cs * .22); ctx.fill();
  }
}
export const boostIcon = id => id === 'wide' ? I.wide : id === 'life' ? I.heart : I.flag;
// Streak meter: a flame and three booster icons; each win in a row lights the next one, a lit booster is free.
export function streakHTML(fresh = -1){
  const steps = STREAK_STEPS.map((n, k) => `<span class="sstep${save.streak >= n ? ' on' : ''}${k === fresh ? ' new' : ''}">${boostIcon(BOOSTERS[k].id)}</span>`).join('<i></i>');
  return `<div class="streak${save.streak ? ' hot' : ''}" aria-label="Победы подряд: ${save.streak}">${I.flame}${save.streak ? `<b>${save.streak}</b>` : ''}<span class="ssteps">${steps}</span></div>`;
}
/* Red and dark-red windows and buttons for popups of hard levels: the kit images with the mint pixels recoloured,
   made once on a canvas. Near-white pixels (the light plate of the window, highlights) keep their colour. */
const TIERS_KIT = ['window', 'button_flat_normal', 'button_medium_normal', 'button_medium_hover', 'button_medium_pressed', 'button_round_normal', 'button_round_pressed'];
export function tintKit(){
  for (const [tier, hue, satMul, lightMul] of [['hard', 354, 1.35, .98], ['vhard', 346, 1.4, .72]]) for (const name of TIERS_KIT) tintImage(name, hue, satMul, lightMul, `--${name}-${tier}`);
}
function tintImage(name, hue, satMul, lightMul, cssVar){
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4){
      if (!a[i + 3]) continue;
      const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
      const s = mx === mn ? 0 : (l > .5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn));
      if (s < .12 || l > .9) continue;
      const S = Math.min(1, s * satMul), L = Math.min(1, l * lightMul), q = L < .5 ? L * (1 + S) : L + S - L * S, p = 2 * L - q, h = hue / 360;
      const f = t => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1/6 ? p + (q - p) * 6 * t : t < 1/2 ? q : t < 2/3 ? p + (q - p) * (2/3 - t) * 6 : p; };
      a[i] = f(h + 1/3) * 255; a[i + 1] = f(h) * 255; a[i + 2] = f(h - 1/3) * 255;
    }
    x.putImageData(d, 0, 0);
    document.documentElement.style.setProperty(cssVar, `url(${c.toDataURL()})`);
  };
  im.src = `ui/${name}.png`;
}
