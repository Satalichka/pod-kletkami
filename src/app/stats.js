/* «Под клетками» — counters for balancing the prices: tries, blots, lost boards, going on, hints and coins, level by level.
   They stay in this browser, in a key of their own: nothing is sent anywhere, and the game never plays by them.
   Counted for every player, seen only with ?dev: settings → «Статистика». */
import {LEVELS, gnum, todayKey} from './config.js';
import {readOnly, save} from './save.js';
import {store} from './util.js';

/* Raise STATS_V when the prices or the lives change: the counts start anew, old ones are about other rules. */
export const STATS_KEY = 'pk-stats', STATS_V = 1;
/* A row per new level, key "ch-lvl", counted until the level is won. Other rows: daily — pictures of the day until each is
   won, again — replays of what is won already, map — off the board. Zeros are not stored. */
const OTHER = {daily:'Картина дня', again:'Повторы', map:'Карта'};
const COUNTS = {
  tries:'попыток',            // boards started: the first cell is open
  wins:'побед', blots:'ошибок',
  out:'жизни кончились',      // each time the last life went, whatever the player did next
  adLife:'жизней за рекламу', coinLife:'жизней за монеты',
  hints:'подсказок',          // used, wherever they came from
  adHint:'подсказок за рекламу'
};
const IN = {got:'за уровень', chest:'сундуки', album:'альбомы', dev:'кнопка теста'}, OUT = {life:'жизни', hint:'подсказки', boost:'бонусы', lot:'деревня'};   // coins
const FIELDS = [...Object.keys(COUNTS), ...Object.keys(IN), ...Object.keys(OUT)];

const fresh = () => ({v:STATS_V, from:{day:todayKey(), coins:save.coins, done:Object.keys(save.progress).length}, rows:{}});
const whole = n => Number.isInteger(n) && n >= 0;
function load(){
  const s = store.get(STATS_KEY, null);
  if (!s || s.v !== STATS_V || !s.from || !whole(s.from.coins) || !whole(s.from.done) || !/^\d{4}-\d\d-\d\d$/.test(s.from.day) || !s.rows || typeof s.rows !== 'object') return fresh();
  const rows = {};
  for (const [k, r] of Object.entries(s.rows)) if ((k in OTHER || /^\d+-\d+$/.test(k)) && r && typeof r === 'object'){
    const q = {}; for (const f of FIELDS) if (whole(r[f]) && r[f]) q[f] = r[f];
    rows[k] = q;
  }
  return {v:STATS_V, from:{day:s.from.day, coins:s.from.coins, done:s.from.done}, rows};
}
export let stats = load();
// add: {field: how many}, one write for everything that happened at once.
export function tally(row, add){
  const r = stats.rows[row] || (stats.rows[row] = {});
  for (const f in add) if (add[f]) r[f] = (r[f] || 0) + add[f];
  if (!readOnly) store.set(STATS_KEY, stats);   // a save from a newer version of the game is only played in memory, so are its counts
}
export function resetStats(){ stats = fresh(); if (!readOnly) store.set(STATS_KEY, stats); }

const sum = (r, fields) => Object.keys(fields).reduce((a, f) => a + (r[f] || 0), 0);
// The last life went and the player did not go on: gave up, had nothing to pay with, or closed the game in the offer.
const lost = r => (r.out || 0) - (r.adLife || 0) - (r.coinLife || 0);
const line = (name, r) => ({name, ...Object.fromEntries(FIELDS.map(f => [f, r[f] || 0])), lost:lost(r), left:(r.tries || 0) - (r.wins || 0) - lost(r), on:(r.adLife || 0) + (r.coinLife || 0), came:sum(r, IN), spent:sum(r, OUT)});
// levels: the new levels in order; other: the rest of the rows; total: all new levels together.
export function statsTable(){
  const at = k => { const [ch, lvl] = k.split('-').map(Number); return ch * LEVELS + lvl; }, keys = Object.keys(stats.rows).filter(k => !(k in OTHER)).sort((a, b) => at(a) - at(b)), all = {};
  for (const k of keys) for (const f of FIELDS) all[f] = (all[f] || 0) + (stats.rows[k][f] || 0);
  return {levels:keys.map(k => line(String(gnum(...k.split('-').map(Number))), stats.rows[k])), other:Object.keys(OTHER).filter(k => stats.rows[k]).map(k => line(OTHER[k], stats.rows[k])), total:line('Все новые уровни', all)};
}
// Tab-separated, to paste into a spreadsheet or a message.
export function statsText(){
  const {levels, other, total} = statsTable(), {day, coins, done} = stats.from;
  const cols = [['name', 'уровень'], ...Object.entries(COUNTS), ['lost', 'проигрышей'], ['left', 'брошено'], ...Object.entries(IN).map(([f, t]) => [f, '+ ' + t]), ...Object.entries(OUT).map(([f, t]) => [f, '− ' + t])];
  return [`Под клетками, статистика с ${day}. Тогда: пройдено уровней ${done}, монет ${coins}. Сейчас: пройдено ${Object.keys(save.progress).length}, монет ${save.coins}`,
    cols.map(c => c[1]).join('\t'), ...[...levels, total, ...other].map(r => cols.map(c => r[c[0]]).join('\t'))].join('\n');
}
