/* «Под клетками» — session of a board or a map visit: timers that die when the player leaves (later), hooks run on leaving. */


/* Session: a board or a map visit. Everything scheduled during it (hint, win, lose, coin flights) dies when the player
   leaves it, so a timer from the last board can never act on the next one. State is committed at once; timers only animate. */
export let session = 0;
const timers = new Set();
export function later(ms, fn){ const s = session, id = setTimeout(() => { timers.delete(id); if (s === session) fn(); }, ms); timers.add(id); return id; }
const sessionEndHooks = [];
// Code that keeps per-session state registers here to reset it when the player leaves a board or the map.
export const onSessionEnd = fn => sessionEndHooks.push(fn);
export function endSession(){
  session++; timers.forEach(clearTimeout); timers.clear();
  sessionEndHooks.forEach(fn => fn());
}
