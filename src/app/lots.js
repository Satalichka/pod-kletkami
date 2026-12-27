/* «Под клетками» — the lots of the village: what stands on each, what the next step costs, building and choosing. No DOM.
   save.lots[id] appears when the player has met the people of the lot: {on: the variant that stands there ('' = the
   camp, nothing built), own: {variant: 1} the variants paid for, tier: 1–3 the step}. The step belongs to the lot, not to the
   variant: another variant costs only its first building and comes at the same step; switching back is free. */
import {LOTS, LOT_STEPS} from './world.js';
import {PRICES} from './config.js';
import {isDone, persist, save} from './save.js';
import {tally} from './stats.js';

// blot: its level is not done; new: done, but the blot has not been washed off yet; camp: people, no building; built
export const lotState = id => save.lots[id] ? (save.lots[id].on ? 'built' : 'camp') : isDone(0, LOTS[id].after) ? 'new' : 'blot';
// the scene that stands on a lot now (its name without _wide), or null under a blot
export function lotScene(id){
  const s = save.lots[id]; if (!s) return null;
  return s.on ? variantScene(id, s.on, s.tier) : LOTS[id].camp;
}
export const variantScene = (id, v, tier) => `${LOTS[id].variants[v].scene}_${tier}`;
export const lotScenes = id => [LOTS[id].camp, ...Object.keys(LOTS[id].variants).flatMap(v => Array.from({length:LOT_STEPS}, (_, i) => variantScene(id, v, i + 1)))];
export const newLot = () => Object.keys(LOTS).find(id => lotState(id) === 'new') || null;
// What the next step costs, or 0 when there is none.
export const stepPrice = id => { const s = save.lots[id]; return !s || !s.on ? PRICES.lot[0] : s.tier < LOT_STEPS ? PRICES.lot[s.tier] : 0; };
export function meet(id){ save.lots[id] = {on:'', own:{}, tier:0}; persist(); }
// Each of these saves at once and says whether it happened; the map catches up (village.js, lotChanged).
function pay(n){ if (save.coins < n) return false; save.coins -= n; tally('map', {lot:n}); return true; }
export function putVariant(id, v){   // pays for a variant that is not the player's yet
  const s = save.lots[id]; if (!s || s.on === v || !s.own[v] && !pay(PRICES.lot[0])) return false;
  s.own[v] = 1; s.on = v; s.tier = s.tier || 1; persist(); return true;
}
export function improve(id){
  const s = save.lots[id]; if (!s || !s.on || s.tier >= LOT_STEPS || !pay(PRICES.lot[s.tier])) return false;
  s.tier++; persist(); return true;
}
