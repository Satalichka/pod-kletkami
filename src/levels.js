/* «Под клетками» — level design: board size, blot density, logical depth, helpers, difficulty tier.
   Pure data and functions, no DOM: used by the page (src/app/*) and by Node tests. */

export const CHAPTER_COUNT = 18, LEVELS = 12;
// Six seasons make a year: chapters 1–6 are the first year of the village, 7–12 the second, 13–18 the third.
// A chapter takes its land, trees, music and picture palettes from its season.
export const SEASONS = 6;
export const seasonOf = ch => ch % SEASONS, yearOf = ch => Math.floor(ch / SEASONS);
export const SIZES = [
  [[7,7],[8,8],[8,8],[9,9],[9,9],[9,10],[10,11],[10,11],[10,12],[11,12],[11,13],[12,13]],
  [[12,13],[12,14],[12,14],[12,14],[12,15],[12,15],[13,15],[13,15],[13,16],[13,16],[13,16],[13,17]],
  [[13,17],[14,17],[14,17],[14,17],[14,17],[15,17],[15,18],[15,18],[15,18],[16,18],[16,19],[16,20]],
  // Night, Winter, Spring: the board stays 16×20 (the most a phone takes comfortably); difficulty grows inside it
  ...Array.from({length:3}, () => Array.from({length:12}, () => [16, 20]))
];
// Hard (1) and very hard (2) levels, the way match-3 games pace them: a spike every few levels, the chapter finale is the hardest.
export const TIERS = [{6:1, 10:1, 12:2}, {4:1, 8:1, 12:2}, {3:1, 6:1, 9:1, 12:2}, {3:1, 6:1, 9:1, 12:2}, {3:1, 6:1, 9:1, 12:2}, {3:1, 6:1, 9:1, 12:2}];
// Level number across the whole map: chapter 2 starts at 13, chapter 3 at 25, … chapter 18 at 205.
export const gnum = (ch, lvl) => ch * LEVELS + lvl;

/* Year one, levels 1–72: one difficulty curve. A new chapter continues where the last one ended, it never resets.
   Base density and the number of required deductions only grow; hard levels add a spike on top.
   Levels 1–36 grow the board; from 37 on the board is 16×20 and density (21.5 → 22%) and logic (10 → 14) grow,
   finales up to 24.4% and 18. That is the ceiling: from about 25% blots or 20 deductions the generator misses its
   time budget on some boards (measured 3 Dec 2026: 2–6 of 30 boards at level 72).
   Fields: cols, rows, mines, dens, tier, minAdv/maxAdv (logical depth), rings/fade (tutorial helpers),
   free (free hints), hearts (lives), reward (coins for the first win).
   Lives: two in chapter 1, one from level 13 on and on the daily picture. Every board is solved without guessing, so a
   blot is always the player's own mistake; going on after it is paid for (config.js, PRICES.revive). */
export function levelCfg(ch, lvl){
  if (yearOf(ch) > 0) return waveCfg(ch, lvl);
  const g = gnum(ch, lvl), [cols, rows] = SIZES[ch][lvl - 1], tier = TIERS[ch][lvl] || 0;
  const late = g > LEVELS * 3, k = late ? (g - LEVELS * 3 - 1) / (LEVELS * 3 - 1) : 0;   // 0 → 1 over levels 37–72
  const dens = (g <= LEVELS ? .12 + .045 * (g - 1) / (LEVELS - 1) : late ? .215 + .005 * k : .165 + .05 * (g - LEVELS) / (LEVELS * 2)) + tier * .012;
  const c = {cols, rows, tier, dens, mines:Math.round(cols * rows * dens), maxAdv:99, rings:false, fade:false};
  if (g <= LEVELS){
    c.minAdv = g <= 5 ? 0 : g <= 9 ? 1 : 2; c.maxAdv = g <= 3 ? 0 : 99;
    c.rings = g <= 3; c.fade = g <= 7; c.free = g <= 3 ? 3 : g <= 7 ? 2 : 1; c.hearts = 2;
  } else if (late){ c.minAdv = 10 + Math.round(k * 4); c.free = 0; c.hearts = 1; }
  else { c.minAdv = 3 + Math.round((g - LEVELS - 1) / (LEVELS * 2 - 1) * 7); c.free = g <= LEVELS + 6 ? 1 : 0; c.hearts = 1; }
  c.minAdv += tier * 2;
  c.reward = 20 + [0, 10, 25][tier];
  return c;
}

/* Years two and three, levels 73–216: difficulty comes in waves (author, 27 Dec 2026). The player already knows
   everything by now, so a chapter mixes quick boards with long ones instead of growing further: a hard level is
   always followed by an easier one, and the chapter still ends with its hardest board.
   Kinds: e easy, m medium, h hard (red), v very hard (dark red), f the finale (very hard).
   A kind's shapes take turns, so two levels of one kind in a row never look the same: small and tight, tall, square, big.
   Shape: [cols, rows, density, minAdv]; `grow` is what density and depth gain from chapter 7 to chapter 18.
   The kinds never overlap in depth: easy 3–5, medium 7–10, hard 12–14, very hard 15–17, just
   under level 72 (18), where the generator already runs close to its time budget: with «Широкий старт» the same blots
   sit on 16 cells fewer, so the finales need this room. Small boards get there on density, big ones on size. */
const WAVES = ['emmhemhemhmf', 'emhemmvemhmf', 'emhemhmevemf', 'emhmehmehemf'];
export const KINDS = {
  e:{tier:0, grow:[.02, 2], shapes:[[9,11,.145,3], [10,12,.145,3], [9,14,.145,3], [12,12,.145,3], [11,14,.145,3]]},
  m:{tier:0, grow:[.02, 3], shapes:[[12,15,.18,7], [11,14,.18,7], [13,17,.18,7], [14,14,.18,7], [10,17,.18,7], [14,18,.18,7]]},
  h:{tier:1, grow:[.004, 1], shapes:[[14,18,.228,13], [10,14,.232,12], [16,18,.226,13], [12,16,.23,13], [16,20,.222,13], [11,15,.232,12], [13,17,.23,13]]},
  v:{tier:2, grow:[0, 0], shapes:[[13,17,.24,15], [14,18,.24,16], [13,19,.24,15], [13,18,.24,15]]},
  f:{tier:2, grow:[0, 0], shapes:[[16,20,.238,17], [15,18,.24,16], [16,19,.238,17], [14,19,.24,16]]}
};
// One entry per level from 73 on: its kind and shape.
const WAVE_LEVELS = (() => {
  const used = {}, out = [];
  for (let ch = SEASONS; ch < CHAPTER_COUNT; ch++) for (const kind of WAVES[(ch - SEASONS) % WAVES.length]){
    const n = used[kind] = (used[kind] ?? -1) + 1, S = KINDS[kind].shapes; out.push({kind, shape:S[n % S.length]});
  }
  return out;
})();
const waveOf = (ch, lvl) => WAVE_LEVELS[gnum(ch, lvl) - SEASONS * LEVELS - 1];
export const kindOf = (ch, lvl) => yearOf(ch) > 0 ? waveOf(ch, lvl).kind : null;
function waveCfg(ch, lvl){
  const {kind, shape:[cols, rows, d0, a0]} = waveOf(ch, lvl), {tier, grow} = KINDS[kind];
  const t = (ch - SEASONS) / (CHAPTER_COUNT - SEASONS - 1), dens = d0 + grow[0] * t;   // t: 0 → 1 over chapters 7–18
  return {cols, rows, tier, dens, mines:Math.round(cols * rows * dens), minAdv:a0 + Math.round(grow[1] * t), maxAdv:99,
          rings:false, fade:false, free:0, hearts:1, reward:20 + [0, 10, 25][tier]};
}

/* Daily picture: one board per calendar day, the same for every player. Easy on Monday, harder towards Sunday.
   dow: 0 = Monday … 6 = Sunday. */
export function dailyCfg(dow){
  const cols = 9 + (dow >> 1), rows = cols + 3, dens = .14 + dow * .007;
  return {cols, rows, tier:dow >= 5 ? 1 : 0, dens, mines:Math.round(cols * rows * dens), minAdv:1 + Math.round(dow * .8), maxAdv:99,
          rings:false, fade:false, free:1, hearts:1, reward:40};
}
// The daily board is built from the date alone and always starts from the centre cell, so everyone gets the same one.
// It must stop on a try count, not on time, to come out identical on slow and fast devices.
export const DAILY_TRIES = 6000;
export const dailyStart = cfg => Math.floor(cfg.rows / 2) * cfg.cols + Math.floor(cfg.cols / 2);

