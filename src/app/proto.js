/* «Под клетками» — prototype of a big board on a phone (NEXT-STEPS, step 5), only with ?dev&scroll in the address.
   Levels keep their designed size on every screen, a cell stays big enough for a finger and the board scrolls.
   The author compares the options live (pause or settings): cell size, how the edge shows there is more board,
   pinch zoom. The choice is kept in localStorage 'pk-proto', apart from the player's save. */
import {$, PROTO, reduceMotion, store} from './util.js';
import {BLOT, FLAG, HIDDEN} from './config.js';

export {PROTO};
export const proto = {cell:34, edge:'shadow', pinch:true, ...store.get('pk-proto', {})};
const OPTS = {
  cell:{label:'Клетка, px', list:[[30, '30'], [34, '34'], [38, '38'], [42, '42']]},
  edge:{label:'Край поля', list:[['none', 'ничего'], ['shadow', 'тень'], ['map', 'мини-карта']]},
  pinch:{label:'Щипок', list:[[false, 'выкл'], [true, 'вкл']]}
};
export function protoHTML(){
  return `<div class="dev proto"><small>Прототип: большое поле</small>${Object.entries(OPTS).map(([k, o]) =>
    `<div class="prow"><span>${o.label}</span>${o.list.map(([v, t]) => `<button data-pk="${k}" data-pv='${JSON.stringify(v)}' aria-pressed="${proto[k] === v}">${t}</button>`).join('')}</div>`).join('')}
    <div class="prow"><span>Открыть</span><button data-pgo="24">ур. 24</button><button data-pgo="30">ур. 30</button><button data-pgo="36">ур. 36</button><button data-pgo="daily">картина дня</button></div></div>`;
}
// onChange: an option changed (re-lay the board); go(what): open a level number or 'daily'.
export function protoBind(root, {onChange, go}){
  root.querySelectorAll('[data-pk]').forEach(b => b.addEventListener('click', () => {
    proto[b.dataset.pk] = JSON.parse(b.dataset.pv); store.set('pk-proto', proto);
    root.querySelectorAll(`[data-pk="${b.dataset.pk}"]`).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    onChange();
  }));
  root.querySelectorAll('[data-pgo]').forEach(b => b.addEventListener('click', () => go(b.dataset.pgo)));
}

/* What shows that the board goes on past the screen: a shadow on that edge, or a small map of the whole board
   with the visible part framed (tap it to jump there). Lies over the stage, does not scroll with it. */
let ov = null, mini = null;
const MINI_W = 74;
function make(stage){
  ov = document.createElement('div'); ov.id = 'edges';
  ov.innerHTML = '<i class="e-l"></i><i class="e-r"></i><i class="e-t"></i><i class="e-b"></i><canvas class="mini" aria-hidden="true"></canvas>';
  $('#gameScreen').appendChild(ov); mini = ov.querySelector('.mini');
  mini.addEventListener('pointerdown', e => {
    const r = mini.getBoundingClientRect(), b = $('#board'), br = b.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * br.width, py = (e.clientY - r.top) / r.height * br.height;
    stage.scrollTo({left:stage.scrollLeft + (br.left + px) - (sr.left + stage.clientWidth / 2), top:stage.scrollTop + (br.top + py) - (sr.top + stage.clientHeight / 2), behavior:reduceMotion ? 'auto' : 'smooth'});
  });
}
export function protoEdges(stage, board, G){
  if (!PROTO || !G) return;
  if (!ov) make(stage);
  const gs = $('#gameScreen').getBoundingClientRect(), r = stage.getBoundingClientRect();
  Object.assign(ov.style, {left:(r.left - gs.left) + 'px', top:(r.top - gs.top) + 'px', width:r.width + 'px', height:r.height + 'px'});
  const mx = stage.scrollWidth - stage.clientWidth, my = stage.scrollHeight - stage.clientHeight, more = mx > 1 || my > 1, sh = proto.edge === 'shadow';
  ov.classList.toggle('l', sh && stage.scrollLeft > 1); ov.classList.toggle('r', sh && stage.scrollLeft < mx - 1);
  ov.classList.toggle('t', sh && stage.scrollTop > 1); ov.classList.toggle('b', sh && stage.scrollTop < my - 1);
  ov.classList.toggle('map', proto.edge === 'map' && more);
  if (proto.edge !== 'map' || !more) return;
  const w = MINI_W, h = Math.round(w * G.rows / G.cols), dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (mini.width !== w * dpr){ mini.width = w * dpr; mini.height = h * dpr; mini.style.width = w + 'px'; mini.style.height = h + 'px'; }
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
