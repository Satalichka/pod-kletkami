/* «Под клетками» — what the player keeps between visits (save object) and progress questions (stars, open levels, chest). */
import * as L from '../levels.js';
import {BOOSTERS, CHEST_SIZE, LEVELS, STREAK_STEPS} from './config.js';
import {store} from './util.js';

/* =========================================================
   State
   ========================================================= */
/* Everything the player keeps between visits. Read once at start, written back by saveEco() / saveProgress().
   Storage keys come from different versions (pk3…pk8); unifying them under one versioned key is a later step. */
const obj = v => v && typeof v === 'object' ? v : {};
export const save = {
  progress:obj(store.get('pk3-progress', {})),        // stars per level, key "ch-lvl"
  coins:+store.get('pk3-coins', 60) || 0,
  hints:+store.get('pk3-scan', 1) || 0,               // bought or won hints
  chests:+store.get('pk5-chests', 0) || 0,            // chests opened
  unlockAll:store.get('pk3-unlock', false) === true,  // dev: every level open
  streak:+store.get('pk6-streak', 0) || 0,            // new levels won in a row
  daily:obj(store.get('pk6-daily', {})),              // stars per daily picture, key "yyyy-mm-dd"
  cups:obj(store.get('pk6-cups', {})),                // monthly cup tier, key "yyyy-mm"
  albums:obj(store.get('pk7-albums', {}))             // album rewards claimed, key "ch-id"
};
export const saveEco = () => { store.set('pk3-coins', save.coins); store.set('pk3-scan', save.hints); store.set('pk5-chests', save.chests); store.set('pk6-streak', save.streak); store.set('pk6-daily', save.daily); store.set('pk6-cups', save.cups); store.set('pk7-albums', save.albums); };
export const saveProgress = () => store.set('pk3-progress', save.progress);
// Dev: start over. Settings (sound, music) stay.
export function resetSave(){
  Object.assign(save, {progress:{}, coins:60, hints:1, chests:0, unlockAll:false, streak:0, daily:{}, cups:{}, albums:{}});
  saveProgress(); store.set('pk3-unlock', false); saveEco(); store.set('pk8-tut', false);
}
export const freeBoosts = () => BOOSTERS.filter((b, k) => save.streak >= STREAK_STEPS[k]).map(b => b.id);
export const dailyOpen = () => save.unlockAll || isDone(0, 3);
export const key = (ch, lvl) => `${ch}-${lvl}`;
export const starsOf = (ch, lvl) => +save.progress[key(ch, lvl)] || 0;
export const isDone = (ch, lvl) => starsOf(ch, lvl) > 0;
const chapterOpen = ch => ch === 0 || save.unlockAll || isDone(ch - 1, LEVELS);
export const levelOpen = (ch, lvl) => chapterOpen(ch) && (lvl === 1 || save.unlockAll || isDone(ch, lvl - 1));
export function frontier(){
  for (let ch = 0; ch < L.CHAPTER_COUNT; ch++) for (let l = 1; l <= LEVELS; l++) if (levelOpen(ch, l) && !isDone(ch, l)) return {ch, lvl:l};
  return {ch:L.CHAPTER_COUNT - 1, lvl:LEVELS};
}
// One star per completed level; every CHEST_SIZE stars fill a chest.
export const starsEarned = () => Object.values(save.progress).reduce((a, v) => a + Math.min(3, +v || 0), 0);
export const chestFill = () => Math.min(CHEST_SIZE, starsEarned() - save.chests * CHEST_SIZE);
export const chestReady = () => chestFill() >= CHEST_SIZE;
