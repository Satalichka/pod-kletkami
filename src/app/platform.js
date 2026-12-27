/* «Под клетками» — Yandex Games: the start of its SDK, the pause it asks for, the save in its cloud. Only the archive made by
   tools/build_yandex.py has the SDK; on a plain page `sdk` stays null and nothing here does anything. Ads are in ads.js. */
import {store} from './util.js';

export const YANDEX = document.documentElement.dataset.platform === 'yandex';
export let sdk = null;
export let lang = 'ru';      // the player's language by the SDK; the game speaks only Russian so far
export let paused = false;   // the platform has stopped the game: an ad, another tab
const sleep = ms => new Promise(r => setTimeout(r, ms));
// This module is loaded before the save is read, so it imports nothing of the game; what must stop on a pause asks to be told.
const pauseHooks = [];
export const onPause = fn => { pauseHooks.push(fn); if (paused) fn(true); };
const pause = on => { paused = on; pauseHooks.forEach(fn => fn(on)); };

/* =========================================================
   Start (yandex.js): the SDK and the cloud come first, then the game is loaded and reads its save as on any page
   ========================================================= */
const WAIT = 8000;     // no answer for so long: the game starts without them
let started = false, init = null;
export async function start(){
  addEventListener('contextmenu', e => e.preventDefault());   // a long press on the map must not open the browser's menu
  init = connect().catch(e => console.warn('Yandex Games SDK:', e));
  await Promise.race([init, sleep(WAIT)]);
  started = true;
}
async function connect(){
  sdk = await window.YaGames.init();
  lang = sdk.environment.i18n.lang;
  sdk.on('game_api_pause', () => pause(true)); sdk.on('game_api_resume', () => pause(false));
  await pull().catch(e => console.warn('Yandex Games cloud:', e));
  // The player has signed in and picks one of two saves, the account's or the one played without it: start anew from that one.
  sdk.on(sdk.EVENTS.ACCOUNT_SELECTION_DIALOG_OPENED, () => { away = true; });
  sdk.on(sdk.EVENTS.ACCOUNT_SELECTION_DIALOG_CLOSED, () => location.reload());
}
// The map is there and can be tapped: the platform takes its loading screen off.
export async function gameReady(){ await init; if (sdk) sdk.features.LoadingAPI?.ready(); }

/* =========================================================
   The save in the cloud
   ========================================================= */
/* The game keeps saving to localStorage at once, as everywhere; the same keys are copied to the cloud a moment later.
   Next to them lies pk-cloud, what this browser knows of the cloud: id — whose save it is, rev — the last cloud version read
   or written here, sent — a version sent, maybe without an answer, dirty — saved here since. */
const KEYS = ['pk-save', 'pk-stats'], MARK = 'pk-cloud';
const GAP = 4000, SOON = 300, RETRY = 30000;   // the platform takes 100 writes in 5 minutes
let mark = store.get(MARK, null) || {}, player = null, away = false;
let open = false;   // the cloud was read, so it may be written: a cloud nobody has seen is never written over
let busy = false, changed = false, timer = 0, last = -GAP;

const stars = s => Object.values(s.progress || {}).reduce((a, v) => a + (+v || 0), 0);
/* Which save to play, the one here or the one in the cloud. here, there: pk-save of both, rev: the version of the cloud. */
export function chooseSave({here, there, rev, id, mark}){
  if (!there) return 'here';
  if (!here || there.v > here.v) return 'cloud';
  if (mark.id && mark.id !== id) return 'cloud';                             // another player used this browser
  if (mark.id && (rev === mark.rev || rev === mark.sent)) return 'here';     // nobody has written since this browser did
  if (mark.id && !mark.dirty) return 'cloud';                                // played on another device
  const more = stars(here) - stars(there);                                   // both went on, or the cloud was out of reach before
  return more > 0 || more === 0 && mark.id ? 'here' : 'cloud';
}
async function pull(){
  player = await sdk.getPlayer();
  const cloud = await player.getData() || {}, id = player.getUniqueID(), here = store.get(KEYS[0], null), there = cloud[KEYS[0]];
  if (chooseSave({here, there, rev:cloud.rev, id, mark}) === 'cloud'){
    if (started) return;   // too late, the game already plays from the save here: the next start decides
    for (const k of KEYS) cloud[k] ? store.set(k, cloud[k]) : store.drop(k);
    mark = {id, rev:cloud.rev, dirty:false};
  } else mark = {...mark, id, rev:cloud.rev, dirty:!!here && (!there || mark.dirty || mark.id !== id)};
  store.set(MARK, mark); open = true;
  if (mark.dirty) saveSoon();
}
// Called after every write of the save (save.js).
export function saveSoon(){
  if (!YANDEX) return;
  changed = true;
  if (!mark.dirty){ mark.dirty = true; store.set(MARK, mark); }
  if (open && !busy && !timer) timer = setTimeout(push, Math.max(SOON, last + GAP - performance.now()));
}
async function push(){
  clearTimeout(timer); timer = 0;
  if (!open || busy || away || !changed) return;
  const rev = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), data = {rev};
  for (const k of KEYS){ const v = store.get(k, null); if (v) data[k] = v; }
  busy = true; changed = false; last = performance.now(); mark.sent = rev; store.set(MARK, mark);
  try{ await player.setData(data, true); mark.rev = rev; mark.dirty = changed; store.set(MARK, mark); }
  catch(e){ changed = true; last += RETRY; console.warn('Yandex Games cloud:', e); }
  busy = false;
  if (changed) saveSoon();
}
// Leaving: send what is still waiting.
document.addEventListener('visibilitychange', () => { if (document.hidden && timer) push(); });
addEventListener('pagehide', () => { if (timer) push(); });
