/* «Под клетками» — game settings on top of src/levels.js: screen fit, dates, boosters, cups, tips, prices, chest. */
import * as L from '../levels.js';
import {PROTO} from './util.js';

export const LEVELS = L.LEVELS;
// What a cell of the board (G.st) is: closed, open, flagged by the player or a booster, a blot the player hit.
export const HIDDEN = 0, OPEN = 1, FLAG = 2, BLOT = 3;
/* =========================================================
   Levels: size, density, logic difficulty, helpers, difficulty tier
   ========================================================= */
export const TIER_NAMES = ['', 'Сложный уровень', 'Очень сложный уровень'];
export const gnum = L.gnum;
// The level as designed (src/levels.js), fitted to the screen.
// In the big-board prototype (?dev&scroll) the level keeps its designed size: the board scrolls instead.
export const levelCfg = (ch, lvl) => PROTO ? withCoins(L.levelCfg(ch, lvl)) : fitToScreen(L.levelCfg(ch, lvl));
// On small screens shrink the board so every cell stays at least ~30px for a finger
function fitToScreen(c){
  const dens = c.dens;
  const aw = Math.min(window.innerWidth || 800, 900) - 48, ah = (window.innerHeight || 800) - 300;
  const maxCols = Math.max(7, Math.floor(aw / 30)), maxRows = Math.max(8, Math.floor(ah / 30));
  if (c.cols > maxCols || c.rows > maxRows){
    c.cols = Math.min(c.cols, maxCols); c.rows = Math.min(c.rows, maxRows);
    c.mines = Math.round(c.cols * c.rows * dens);   // the logic target stays: a smaller board must not make a later level easier
  }
  return withCoins(c);
}
const withCoins = c => (c.coins = Math.max(2, Math.min(6, Math.round(c.cols * c.rows / 45))), c);
/* Daily picture: one board per calendar day, the same for every player (seeded by the date, fixed start). */
const MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
export const MONTHS_NOM = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const dkOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayKey = () => dkOf(new Date());
export const dateOf = dk => { const [y, m, d] = dk.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const dayTitle = dk => { const d = dateOf(dk); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
// Not fitted to the screen: the board must be identical on every device.
export const dailyCfg = dk => withCoins(L.dailyCfg((dateOf(dk).getDay() + 6) % 7));
/* Boosters before a level. Winning new levels in a row makes them free, one by one. */
export const BOOSTERS = [
  {id:'wide', name:'Широкий старт', desc:'Первый ход откроет большую область', price:30},
  {id:'life', name:'+1 жизнь', desc:'Одна запасная жизнь на этот уровень', price:40},
  {id:'flags', name:'3 флажка', desc:'Три кляксы рядом со стартом будут отмечены', price:35}
];
export const STREAK_STEPS = [1, 2, 3];
export const BOOST_FROM = 4;
   // boosters appear after the tutorial levels of chapter 1
export const CUPS = [{n:7, coins:50, name:'Бронзовый кубок'}, {n:15, coins:100, name:'Серебряный кубок'}, {n:0, coins:200, name:'Золотой кубок'}];
export const RULES = {
  '0-1':'Цифра показывает, сколько клякс прячется в восьми соседних клетках. Первый ход всегда безопасный.',
  '0-2':'Уверены, что под клеткой клякса? Отметьте её флажком: долгое нажатие, правая кнопка мыши или режим «Отметить» внизу.',
  '0-3':'Когда вокруг цифры отмечены все кляксы, появляется кольцо. Нажмите на такую цифру, и остальные соседи откроются сами.',
  '0-4':'Колец больше нет: когда вокруг цифры отмечены все кляксы, замечайте сами.',
  '0-6':'Одной цифры здесь мало. Сравнивайте соседние цифры: у них общие клетки.',
  '0-8':'Цифры больше не гаснут.',
  '2-1':'Бесплатных подсказок больше нет.'
};
export const PRICES = {hint1:25, hint3:60, heart:40};
export const CHEST_SIZE = 10, CHEST_REWARD = {coins:50, hints:1};
