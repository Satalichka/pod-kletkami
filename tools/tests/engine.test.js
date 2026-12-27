/* Engine and level tests. Run: npm test  (or node --test tools/tests/engine.test.js)
   No dependencies: Node 18+ built-in test runner. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../src/engine.js';
import * as L from '../../src/levels.js';

const allLevels = () => { const out = []; for (let ch = 0; ch < L.CHAPTER_COUNT; ch++) for (let l = 1; l <= L.LEVELS; l++) out.push({ch, l, g:L.gnum(ch, l), cfg:L.levelCfg(ch, l)}); return out; };
const center = c => Math.floor(c.rows / 2) * c.cols + Math.floor(c.cols / 2);

test('neighbours: 3 in a corner, 5 on an edge, 8 inside, symmetric', () => {
  const g = E.makeGrid(5, 7);
  assert.equal(g.NB[0].length, 3); assert.equal(g.NB[3].length, 5); assert.equal(g.NB[7 + 3].length, 8);
  for (let i = 0; i < g.N; i++) for (const y of g.NB[i]) assert.ok(g.NB[y].includes(i), `${i}-${y}`);
});

test('numbers count the blots in the 8 neighbours', () => {
  const g = E.makeGrid(6, 6), rng = E.mulberry32(7), mine = new Uint8Array(g.N);
  for (let i = 0; i < g.N; i++) mine[i] = rng() < .25 ? 1 : 0;
  const adj = E.computeAdj(g, mine);
  for (let i = 0; i < g.N; i++){
    const r = Math.floor(i / 6), c = i % 6; let n = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++){ const rr = r + dr, cc = c + dc; if ((dr || dc) && rr >= 0 && rr < 6 && cc >= 0 && cc < 6) n += mine[rr * 6 + cc]; }
    assert.equal(adj[i], n);
  }
});

test('solver: a board that needs a guess is rejected', () => {
  // 1×3: open the left cell, it is empty, the middle shows 1 with one hidden neighbour → solved without a guess.
  const g = E.makeGrid(1, 3), mine = Uint8Array.from([0, 0, 1]);
  assert.equal(E.solve(g, mine, E.computeAdj(g, mine), 0), 0);
  // 2×2 with one blot, opened in a corner: the corner shows 1 and its three hidden neighbours are equally likely.
  const g2 = E.makeGrid(2, 2), m2 = Uint8Array.from([0, 0, 0, 1]);
  assert.equal(E.solve(g2, m2, E.computeAdj(g2, m2), 0), -1);
  // opening on a blot is never solvable
  assert.equal(E.solve(g2, m2, E.computeAdj(g2, m2), 3), -1);
});

for (const {ch, l, g, cfg} of allLevels()){
  test(`level ${g}: ${cfg.cols}×${cfg.rows}, ${cfg.mines} blots, depth ≥ ${cfg.minAdv}`, () => {
    for (const wide of [false, true]){
      const first = center(cfg), r = E.generate({...cfg, first, wide, seed:1000 + g, budgetMs:Infinity, maxTries:12000});   // by tries, not time: the same result on a busy computer
      const grid = E.makeGrid(cfg.rows, cfg.cols);
      assert.deepEqual(E.checkBoard(grid, r.mine, r.adj, first), [], 'classic rule and no guessing');
      assert.equal(r.relaxed, false, 'found a board without relaxing');
      assert.equal(r.short, false, `depth ${r.adv} reaches ${cfg.minAdv}`);
      assert.ok(r.adv <= cfg.maxAdv);
      assert.equal(r.mines, cfg.mines, 'blot count as designed');
      for (const s of wide ? E.around(grid, first, 2) : [first, ...grid.NB[first]]) assert.equal(r.mine[s], 0, 'safe start area');
    }
  });
}

test('generation is reproducible from its seed', () => {
  const cfg = L.levelCfg(2, 6), first = center(cfg);
  const a = E.generate({...cfg, first, seed:42, budgetMs:Infinity, maxTries:5000});
  const b = E.generate({...cfg, first, seed:42, budgetMs:Infinity, maxTries:5000});
  assert.deepEqual(a.mine, b.mine); assert.equal(a.adv, b.adv);
  const c = E.generate({...cfg, first, seed:43, budgetMs:Infinity, maxTries:5000});
  assert.notDeepEqual(a.mine, c.mine);
});

test('lives: two in chapter 1, one from level 13 on and on every daily picture', () => {
  for (const {ch, g, cfg} of allLevels()) assert.equal(cfg.hearts, ch ? 1 : 2, `level ${g}`);
  for (let dow = 0; dow < 7; dow++) assert.equal(L.dailyCfg(dow).hearts, 1, `daily, weekday ${dow}`);
});

test('an impossible requirement still gives a guess-free board, never a guessing one', () => {
  const cfg = L.levelCfg(1, 5), first = center(cfg);
  const r = E.generate({...cfg, first, maxAdv:-1, seed:5});
  assert.equal(r.relaxed, true);
  assert.deepEqual(E.checkBoard(E.makeGrid(cfg.rows, cfg.cols), r.mine, r.adj, first), []);
  // crowded small boards with almost no time: whatever comes out must be guess-free
  for (let seed = 1; seed <= 30; seed++){
    const t = E.generate({rows:5, cols:5, mines:12, first:0, seed, budgetMs:1, minAdv:3});
    assert.deepEqual(E.checkBoard(E.makeGrid(5, 5), t.mine, t.adj, 0), [], `seed ${seed}`);
  }
});

test('daily boards: same date → same board, every weekday reaches its depth within the try limit', () => {
  for (let dow = 0; dow < 7; dow++){
    const cfg = L.dailyCfg(dow), first = L.dailyStart(cfg), seed = E.hashStr('daily-2026-12-0' + (dow + 1));
    const opts = {...cfg, first, seed, maxTries:L.DAILY_TRIES, budgetMs:Infinity};
    const a = E.generate(opts), b = E.generate(opts);
    assert.deepEqual(a.mine, b.mine, `weekday ${dow}: identical`);
    assert.equal(a.short, false, `weekday ${dow}: depth ${a.adv} < ${cfg.minAdv}`);
    assert.deepEqual(E.checkBoard(E.makeGrid(cfg.rows, cfg.cols), a.mine, a.adj, first), []);
  }
});

test('hints only ever point at safe cells, and the proof numbers are open', () => {
  let checked = 0;
  for (let s = 1; s <= 40; s++){
    const cfg = L.levelCfg(1 + (s % 2), 1 + (s % 12)), first = center(cfg), grid = E.makeGrid(cfg.rows, cfg.cols);
    const r = E.generate({...cfg, first, seed:s, budgetMs:2000});
    // play a random number of safe deductions from the start, then ask for a hint
    const known = new Int8Array(grid.N), open = i => { const st = [i]; while (st.length){ const x = st.pop(); if (known[x] === 1) continue; known[x] = 1; if (!r.adj[x]) for (const y of grid.NB[x]) if (!r.mine[y]) st.push(y); } };
    open(first);
    const steps = s % 9;
    for (let k = 0; k <= steps; k++){
      const h = E.deducibleSafe(grid, r.adj, known); if (!h) break;
      assert.equal(r.mine[h.cell], 0, 'hint cell is safe');
      assert.equal(known[h.cell], 0, 'hint cell is still hidden');
      for (const p of h.proof) assert.equal(known[p], 1, 'proof numbers are visible');
      checked++; open(h.cell);
    }
  }
  assert.ok(checked > 100, `checked ${checked} hints`);
});

test('a wrong player flag does not mislead the hint', () => {
  // The player's flags are not passed as known blots, so a wrongly flagged safe cell can still be proven safe.
  const cfg = L.levelCfg(0, 8), first = center(cfg), grid = E.makeGrid(cfg.rows, cfg.cols);
  const r = E.generate({...cfg, first, seed:77, budgetMs:2000});
  const known = new Int8Array(grid.N); const st = [first];
  while (st.length){ const x = st.pop(); if (known[x]) continue; known[x] = 1; if (!r.adj[x]) for (const y of grid.NB[x]) if (!r.mine[y]) st.push(y); }
  const h = E.deducibleSafe(grid, r.adj, known);
  assert.ok(h && !r.mine[h.cell]);
});

test('year one, levels 1–72: sizes and base density never go down; finales are the peaks', () => {
  const lv = allLevels().filter(x => L.yearOf(x.ch) === 0); assert.equal(lv.length, 72);
  for (let k = 1; k < lv.length; k++){
    const a = lv[k - 1].cfg, b = lv[k].cfg;
    assert.ok(b.cols * b.rows >= a.cols * a.rows, `size ${lv[k].g}`);
    assert.ok(b.dens - b.tier * .012 >= a.dens - a.tier * .012 - 1e-9, `base density ${lv[k].g}`);
  }
  for (let ch = 0; ch < L.CHAPTER_COUNT; ch++) assert.equal(L.levelCfg(ch, 12).tier, 2);
});

test('years two and three, levels 73–216: every chapter is a wave with all kinds of levels', () => {
  const lv = allLevels().filter(x => L.yearOf(x.ch) > 0).map(x => ({...x, kind:L.kindOf(x.ch, x.l)})); assert.equal(lv.length, 144);
  for (let ch = L.SEASONS; ch < L.CHAPTER_COUNT; ch++){
    const c = lv.filter(x => x.ch === ch), kinds = c.map(x => x.kind).join('');
    assert.match(kinds, /^e.{10}f$/, `chapter ${ch + 1} starts easy and ends with the finale: ${kinds}`);
    for (const k of 'emhf') assert.ok(kinds.includes(k), `chapter ${ch + 1} has ${k}: ${kinds}`);
    assert.doesNotMatch(kinds, /[hvf]{2}/, `chapter ${ch + 1}: two hard levels in a row: ${kinds}`);
    assert.ok(c.every(x => x.cfg.minAdv <= c[11].cfg.minAdv), `chapter ${ch + 1}: the finale is the deepest`);
    assert.ok(new Set(c.map(x => x.cfg.cols + 'x' + x.cfg.rows)).size >= 9, `chapter ${ch + 1}: boards of many shapes`);
  }
  // the kinds never overlap: any easy level is shallower and thinner than any medium one, and so on
  const of = k => lv.filter(x => k.includes(x.kind)).map(x => x.cfg), min = (a, f) => Math.min(...a.map(f)), max = (a, f) => Math.max(...a.map(f));
  for (const [a, b] of [['e', 'm'], ['m', 'h'], ['h', 'vf']]) for (const f of ['minAdv', 'dens'])
    assert.ok(max(of(a), c => c[f]) < min(of(b), c => c[f]), `${f}: ${a} ${max(of(a), c => c[f])} < ${b} ${min(of(b), c => c[f])}`);
  // colours on the map follow the kind; nothing is harder than level 72, the generator's ceiling
  const top = L.levelCfg(5, 12);
  for (const {kind, cfg, g} of lv){
    assert.equal(cfg.tier, {e:0, m:0, h:1, v:2, f:2}[kind], `tier ${g}`);
    assert.ok(cfg.minAdv <= top.minAdv && cfg.dens <= top.dens + 1e-9 && cfg.cols <= 16 && cfg.rows <= 20, `level ${g} within the ceiling`);
  }
});

test('generation time stays well inside the budget on every level', () => {
  for (const {g, cfg} of allLevels()){
    const t0 = Date.now(); E.generate({...cfg, first:center(cfg), seed:g, budgetMs:1500});
    assert.ok(Date.now() - t0 < 1000, `level ${g}: ${Date.now() - t0} ms`);
  }
});
