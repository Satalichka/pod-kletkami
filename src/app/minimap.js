/* «Под клетками» — the small map of a zoomed board: the whole board in a corner of the stage with the part on screen
   framed; tap it to jump there. Shown only while the board is bigger than the screen. Lies over the stage, does not
   scroll with it. */
import {$, reduceMotion} from './util.js';
import {BLOT, FLAG, HIDDEN} from './config.js';

const MINI_W = 74;
let ov = null, mini = null;
function make(stage){
  ov = document.createElement('div'); ov.id = 'minimap';
  ov.innerHTML = '<canvas aria-hidden="true"></canvas>';
  $('#gameScreen').appendChild(ov); mini = ov.firstChild;
  mini.addEventListener('pointerdown', e => {
    const r = mini.getBoundingClientRect(), br = $('#board').getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * br.width, py = (e.clientY - r.top) / r.height * br.height;
    stage.scrollTo({left:stage.scrollLeft + (br.left + px) - (sr.left + stage.clientWidth / 2), top:stage.scrollTop + (br.top + py) - (sr.top + stage.clientHeight / 2), behavior:reduceMotion ? 'auto' : 'smooth'});
  });
}
export function drawMinimap(stage, board, G){
  if (!G) return;
  const more = stage.scrollWidth - stage.clientWidth > 1 || stage.scrollHeight - stage.clientHeight > 1;
  if (!ov){ if (!more) return; make(stage); }
  ov.hidden = !more;
  if (!more) return;
  const gs = $('#gameScreen').getBoundingClientRect(), r = stage.getBoundingClientRect();
  Object.assign(ov.style, {left:(r.left - gs.left) + 'px', top:(r.top - gs.top) + 'px', width:r.width + 'px', height:r.height + 'px'});
  const w = MINI_W, h = Math.round(w * G.rows / G.cols), dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (mini.width !== w * dpr || mini.height !== h * dpr){ mini.width = w * dpr; mini.height = h * dpr; mini.style.width = w + 'px'; mini.style.height = h + 'px'; }
  const c = mini.getContext('2d'), cw = w / G.cols, ch = h / G.rows;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(46,36,72,.55)'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < G.N; i++){
    const s = G.st[i]; c.fillStyle = s === HIDDEN ? '#F4EBDD' : s === FLAG ? '#E8475C' : s === BLOT ? '#2B2F6E' : 'rgba(255,255,255,.18)';
    c.fillRect((i % G.cols) * cw, Math.floor(i / G.cols) * ch, cw - .4, ch - .4);
  }
  const b = board.getBoundingClientRect(), x0 = Math.max(0, r.left - b.left) / b.width, x1 = Math.min(b.width, r.right - b.left) / b.width;
  const y0 = Math.max(0, r.top - b.top) / b.height, y1 = Math.min(b.height, r.bottom - b.top) / b.height;
  c.strokeStyle = '#38B886'; c.lineWidth = 2; c.strokeRect(x0 * w + 1, y0 * h + 1, (x1 - x0) * w - 2, (y1 - y0) * h - 2);
}
