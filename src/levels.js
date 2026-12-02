/* «Под клетками» — level design: board size, blot density, logical depth, helpers, difficulty tier.
   Pure data and functions, no DOM: used by the page (window.PKLevels) and by Node tests (require). */
(function (root, factory){
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PKLevels = api;
})(typeof self !== 'undefined' ? self : this, function (){
'use strict';

const CHAPTER_COUNT = 3, LEVELS = 12;
const SIZES = [
  [[7,7],[8,8],[8,8],[9,9],[9,9],[9,10],[10,11],[10,11],[10,12],[11,12],[11,13],[12,13]],
  [[12,13],[12,14],[12,14],[12,14],[12,15],[12,15],[13,15],[13,15],[13,16],[13,16],[13,16],[13,17]],
  [[13,17],[14,17],[14,17],[14,17],[14,17],[15,17],[15,18],[15,18],[15,18],[16,18],[16,19],[16,20]]
];
// Hard (1) and very hard (2) levels, the way match-3 games pace them: a spike every few levels, the chapter finale is the hardest.
const TIERS = [{6:1, 10:1, 12:2}, {4:1, 8:1, 12:2}, {3:1, 6:1, 9:1, 12:2}];
// Level number across the whole map: chapter 2 starts at 13, chapter 3 at 25.
const gnum = (ch, lvl) => ch * LEVELS + lvl;

/* One difficulty curve over all 36 levels: a new chapter continues where the last one ended, it never resets.
   Base density and the number of required deductions only grow; hard levels add a spike on top.
   Fields: cols, rows, mines, dens, tier, minAdv/maxAdv (logical depth), rings/fade (tutorial helpers),
   free (free hints), hearts (lives), reward (coins for the first win). */
function levelCfg(ch, lvl){
  const g = gnum(ch, lvl), [cols, rows] = SIZES[ch][lvl - 1], tier = TIERS[ch][lvl] || 0;
  const dens = (g <= LEVELS ? .12 + .045 * (g - 1) / (LEVELS - 1) : .165 + .05 * (g - LEVELS) / (LEVELS * 2)) + tier * .012;
  const c = {cols, rows, tier, dens, mines:Math.round(cols * rows * dens), maxAdv:99, rings:false, fade:false};
  if (g <= LEVELS){
    c.minAdv = g <= 5 ? 0 : g <= 9 ? 1 : 2; c.maxAdv = g <= 3 ? 0 : 99;
    c.rings = g <= 3; c.fade = g <= 7; c.free = g <= 3 ? 3 : g <= 7 ? 2 : 1; c.hearts = 3;
  } else { c.minAdv = 3 + Math.round((g - LEVELS - 1) / (LEVELS * 2 - 1) * 7); c.free = g <= LEVELS + 6 ? 1 : 0; c.hearts = 2; }
  c.minAdv += tier * 2;
  c.reward = 20 + [0, 10, 25][tier];
  return c;
}

/* Daily picture: one board per calendar day, the same for every player. Easy on Monday, harder towards Sunday.
   dow: 0 = Monday … 6 = Sunday. */
function dailyCfg(dow){
  const cols = 9 + (dow >> 1), rows = cols + 3, dens = .14 + dow * .007;
  return {cols, rows, tier:dow >= 5 ? 1 : 0, dens, mines:Math.round(cols * rows * dens), minAdv:1 + Math.round(dow * .8), maxAdv:99,
          rings:false, fade:false, free:1, hearts:dow <= 1 ? 3 : 2, reward:40};
}
// The daily board is built from the date alone and always starts from the centre cell, so everyone gets the same one.
// It must stop on a try count, not on time, to come out identical on slow and fast devices.
const DAILY_TRIES = 6000;
const dailyStart = cfg => Math.floor(cfg.rows / 2) * cfg.cols + Math.floor(cfg.cols / 2);

return {CHAPTER_COUNT, LEVELS, SIZES, TIERS, gnum, levelCfg, dailyCfg, DAILY_TRIES, dailyStart};
});
