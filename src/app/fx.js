/* «Под клетками» — screen-wide confetti. */
import {$, pick, reduceMotion, rnd} from './util.js';

/* Confetti over the whole screen, for wins worth celebrating */
let confParts = [], confRun = false;
export function confetti(n = 120, from = 'top', at = null){
  if (reduceMotion) return;
  const c = $('#confetti'), app = $('#app').getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (c.width !== Math.round(app.width * dpr)){ c.width = Math.round(app.width * dpr); c.height = Math.round(app.height * dpr); }
  const W = app.width, H = app.height, cols = ['#FF5C7A', '#FFC93C', '#38B886', '#5B8CF0', '#B57BFF', '#FF9A3C', '#FFFFFF'];
  for (let i = 0; i < n; i++){
    const burst = from === 'point', a = burst ? rnd(-Math.PI * .95, -Math.PI * .05) : 0, v = burst ? rnd(6, 15) : 0;
    confParts.push({x:burst ? at.x : rnd(0, W), y:burst ? at.y : rnd(-H * .3, -10), vx:burst ? Math.cos(a) * v : rnd(-1.5, 1.5), vy:burst ? Math.sin(a) * v : rnd(1, 4),
      w:rnd(6, 11), h:rnd(9, 16), rot:rnd(0, 6.28), vr:rnd(-.25, .25), sway:rnd(0, 6.28), col:pick(Math.random, cols), life:rnd(140, 220)});
  }
  if (!confRun){ confRun = true; requestAnimationFrame(confTick); }
}
function confTick(){
  const c = $('#confetti'), x = c.getContext('2d'), dpr = c.width / Math.max(1, $('#app').getBoundingClientRect().width);
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, c.width, c.height);
  confParts = confParts.filter(p => p.life > 0 && p.y < c.height / dpr + 30);
  for (const p of confParts){
    p.life--; p.vx *= .985; p.vy = Math.min(p.vy * .985 + .18, 5.5); p.sway += .08; p.x += p.vx + Math.sin(p.sway) * .8; p.y += p.vy; p.rot += p.vr;
    x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.scale(1, Math.cos(p.sway * 1.3));
    x.globalAlpha = Math.min(1, p.life / 40); x.fillStyle = p.col; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore();
  }
  if (confParts.length) requestAnimationFrame(confTick); else { confRun = false; x.clearRect(0, 0, c.width, c.height); }
}
export function confettiAt(el, n = 70){ const a = $('#app').getBoundingClientRect(), r = el.getBoundingClientRect(); confetti(n, 'point', {x:r.left + r.width / 2 - a.left, y:r.top + r.height / 2 - a.top}); }
