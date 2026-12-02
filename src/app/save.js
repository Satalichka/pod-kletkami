/* «Под клетками» — what the player keeps between visits (save object) and progress questions (stars, open levels, chest). */
import * as L from '../levels.js';
import {BOOSTERS, CHEST_SIZE, LEVELS, STREAK_STEPS} from './config.js';
import {DEV, store} from './util.js';

/* =========================================================
   State
   ========================================================= */
/* Everything the player keeps between visits, in one localStorage key with a format version.
   Read once at start; every change is written back with persist(), the whole object in one write.
   Format 1: {v, progress, coins, hints, chests, streak, daily, cups, albums, tut, sound, music, unlockAll}. */
export const SAVE_KEY = 'pk-save', SAVE_V = 1;
const fresh = () => ({
  progress:{},      // stars per level, key "ch-lvl"
  coins:60,
  hints:1,          // bought or won hints
  chests:0,         // chests opened
  streak:0,         // new levels won in a row
  daily:{},         // stars per daily picture, key "yyyy-mm-dd"
  cups:{},          // monthly cup tier, key "yyyy-mm"
  albums:{},        // album rewards claimed, key "ch-id"
  tut:false,        // the first-level tutorial is done
  sound:true, music:true,
  unlockAll:false   // dev: every level open
});
/* Before format 1 every field had its own key, named after the version that added it (pk3…pk8).
   They are read once to build pk-save and never written again; they stay in storage, so going back to an older
   version of the game keeps the progress it had. pk3-assist, pk7-event, pk7-evforce are left behind. */
export const LEGACY_KEYS = {progress:'pk3-progress', coins:'pk3-coins', hints:'pk3-scan', chests:'pk5-chests', streak:'pk6-streak',
  daily:'pk6-daily', cups:'pk6-cups', albums:'pk7-albums', tut:'pk8-tut', sound:'pk3-sound', music:'pk8-music', unlockAll:'pk3-unlock'};

// Whatever was stored, the game gets well-formed values: a count is a whole number ≥ 0, a table is a plain object
// of such counts; anything else falls back to the default.
const count = (v, d) => (typeof v === 'number' || typeof v === 'string' && v.trim() !== '') && Number.isFinite(+v) ? Math.max(0, Math.floor(+v)) : d;
const table = v => {
  const out = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, x] of Object.entries(v)){ const n = count(x, -1); if (n > 0) out[k] = n; }
  return out;
};
function clean(src){
  const d = fresh();
  return {
    progress:table(src.progress), coins:count(src.coins, d.coins), hints:count(src.hints, d.hints), chests:count(src.chests, d.chests),
    streak:count(src.streak, d.streak), daily:table(src.daily), cups:table(src.cups), albums:table(src.albums),
    tut:src.tut === true, sound:src.sound !== false, music:src.music !== false, unlockAll:src.unlockAll === true
  };
}
/* pk-save of this format or older → use it, cleaned (older formats are upgraded here as they appear).
   pk-save of a newer format (the player went back to an older version of the game) → play from it in memory, never overwrite it.
   No pk-save, or it is unreadable → build it from the old keys and write it. */
let readOnly = false;
function load(){
  const raw = store.get(SAVE_KEY, null);
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && Number.isFinite(raw.v)){
    readOnly = raw.v > SAVE_V;
    const data = clean(raw);   // written back if cleaning or an upgrade changed anything
    return {data, write:JSON.stringify({v:SAVE_V, ...data}) !== JSON.stringify(raw)};
  }
  const old = {};
  for (const [f, k] of Object.entries(LEGACY_KEYS)){ const v = store.get(k, undefined); if (v !== undefined) old[f] = v; }
  return {data:clean(old), write:true};
}
const loaded = load();
export const save = loaded.data;
export function persist(){ if (!readOnly) store.set(SAVE_KEY, {v:SAVE_V, ...save}); }
if (loaded.write) persist();
// Dev: start over. Settings (sound, music) stay.
export function resetSave(){
  const {sound, music} = save;
  Object.assign(save, fresh(), {sound, music});
  persist();
}
export const freeBoosts = () => BOOSTERS.filter((b, k) => save.streak >= STREAK_STEPS[k]).map(b => b.id);
const unlocked = () => DEV && save.unlockAll;   // the dev switch is kept in the save but works only in dev mode
export const dailyOpen = () => unlocked() || isDone(0, 3);
export const key = (ch, lvl) => `${ch}-${lvl}`;
export const starsOf = (ch, lvl) => +save.progress[key(ch, lvl)] || 0;
export const isDone = (ch, lvl) => starsOf(ch, lvl) > 0;
const chapterOpen = ch => ch === 0 || unlocked() || isDone(ch - 1, LEVELS);
export const levelOpen = (ch, lvl) => chapterOpen(ch) && (lvl === 1 || unlocked() || isDone(ch, lvl - 1));
export function frontier(){
  for (let ch = 0; ch < L.CHAPTER_COUNT; ch++) for (let l = 1; l <= LEVELS; l++) if (levelOpen(ch, l) && !isDone(ch, l)) return {ch, lvl:l};
  return {ch:L.CHAPTER_COUNT - 1, lvl:LEVELS};
}
// One star per completed level; every CHEST_SIZE stars fill a chest.
export const starsEarned = () => Object.values(save.progress).reduce((a, v) => a + Math.min(3, +v || 0), 0);
export const chestFill = () => Math.min(CHEST_SIZE, starsEarned() - save.chests * CHEST_SIZE);
export const chestReady = () => chestFill() >= CHEST_SIZE;
