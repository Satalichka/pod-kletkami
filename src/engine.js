/* «Под клетками» — engine. Pure minesweeper logic, no DOM, no globals.
   The same ES module runs in three places:
   - the page (src/app/*): hints, self-check, fallback generation;
   - the generation worker (src/gen-worker.js, a module worker): boards are built off the main thread;
   - Node: tools/tests/engine.test.js.

   Cell index i = row * cols + col. A board is described by:
   grid  {rows, cols, N, NB}  — NB[i] is the list of the 8 (or fewer at the edges) neighbours of i;
   mine  Uint8Array(N)        — 1 where a blot is;
   adj   Int8Array(N)         — the number shown on a cell: blots among its 8 neighbours.
   The rule never changes: a number is always the count of blots in its 8 neighbours. */

// Small fast seeded RNG: the same seed always gives the same sequence.
export function mulberry32(a){
  return function (){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// FNV-1a hash of a string to a 32-bit seed.
export function hashStr(s){ let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
export const randomSeed = () => (Math.random() * 4294967296) >>> 0;

export function makeGrid(rows, cols){
  const N = rows * cols, NB = new Array(N);
  for (let i = 0; i < N; i++){
    const r = Math.floor(i / cols), c = i % cols, a = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++){
      if (!dr && !dc) continue; const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) a.push(rr * cols + cc);
    }
    NB[i] = a;
  }
  return {rows, cols, N, NB};
}
// Cells within `rad` steps of i (a square around it, i included).
export function around(grid, i, rad){
  const {rows, cols} = grid, r0 = Math.floor(i / cols), c0 = i % cols, out = [];
  for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++){
    const rr = r0 + dr, cc = c0 + dc; if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) out.push(rr * cols + cc);
  }
  return out;
}
export function computeAdj(grid, mine, adj = new Int8Array(grid.N)){
  for (let i = 0; i < grid.N; i++){ let n = 0; for (const y of grid.NB[i]) n += mine[y]; adj[i] = n; }
  return adj;
}

/* Plays the board the way a careful player would, starting from `first`.
   Returns -1 if some step needs a guess, otherwise `adv`: how many times single numbers were not enough
   and two numbers (or the count of remaining blots) had to be compared. adv is the board's logical depth. */
export function solve(grid, mine, adj, first){
  const {N, rows, cols, NB} = grid; let M = 0; for (let i = 0; i < N; i++) M += mine[i];
  const k = new Int8Array(N);   // 0 unknown, 1 opened, 2 known blot
  let safeLeft = N - M, known = 0, adv = 0;
  const open = i => { const st = [i]; while (st.length){ const x = st.pop(); if (k[x]) continue; k[x] = 1; safeLeft--; if (adj[x] === 0) for (const y of NB[x]) if (!k[y]) st.push(y); } };
  const mark = i => { if (!k[i]){ k[i] = 2; known++; } };
  if (mine[first]) return -1;
  open(first);
  while (safeLeft > 0){
    let prog = false; const cons = [], byIdx = new Map();
    for (let i = 0; i < N; i++){
      if (k[i] !== 1 || !adj[i]) continue;
      let need = adj[i]; const u = [];
      for (const y of NB[i]){ if (k[y] === 2) need--; else if (!k[y]) u.push(y); }
      if (!u.length) continue;
      if (need === 0){ u.forEach(open); prog = true; }
      else if (need === u.length){ u.forEach(mark); prog = true; }
      else { const c = {i, u, need}; cons.push(c); byIdx.set(i, c); }
    }
    if (prog) continue;
    outer: for (const A of cons){
      const ar = Math.floor(A.i / cols), acn = A.i % cols;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++){
        if (!dr && !dc) continue; const rr = ar + dr, cc = acn + dc;
        if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
        const B = byIdx.get(rr * cols + cc); if (!B) continue;
        const onlyA = A.u.filter(x => !B.u.includes(x)), onlyB = B.u.filter(x => !A.u.includes(x));
        if (onlyA.length === A.u.length || !(onlyA.length + onlyB.length)) continue;
        if (A.need - B.need === onlyA.length){ onlyA.forEach(mark); onlyB.forEach(open); prog = true; adv++; break outer; }
      }
    }
    if (prog) continue;
    const unk = []; for (let i = 0; i < N; i++) if (!k[i]) unk.push(i);
    const rem = M - known;
    if (rem === 0){ unk.forEach(open); prog = true; adv++; }
    else if (rem === unk.length){ unk.forEach(mark); prog = true; adv++; }
    if (!prog) return -1;
  }
  return adv;
}

/* Builds a board with `mines` blots that can be cleared from `first` without guessing,
   with logical depth adv in [minAdv, maxAdv].
   opts: {rows, cols, mines, first, wide, minAdv, maxAdv, seed, maxTries, budgetMs}
   - the cells around `first` are always blot-free (radius 1, or 2 with `wide`), so the first tap opens an area;
   - the search is driven by `seed`: same opts and seed give the same board, as long as it stops on maxTries
     (use a finite maxTries and budgetMs = Infinity where the board must be identical for everyone);
   - if no board reaches minAdv, the deepest solvable one found is returned (short: true);
   - if no solvable board is found at all, the depth requirement is dropped and blots are thinned until one is.
     A board that needs a guess is never returned.
   Returns {mine, adj, adv, mines, seed, tries, short, relaxed}. */
export function generate(opts){
  const {rows, cols, first, wide = false, minAdv = 0, maxAdv = 99, seed = randomSeed(), maxTries = Infinity, budgetMs = 1500} = opts;
  const grid = makeGrid(rows, cols), rng = mulberry32(seed);
  const safe = new Set(wide ? around(grid, first, 2) : [first, ...grid.NB[first]]), pool = [];
  for (let i = 0; i < grid.N; i++) if (!safe.has(i)) pool.push(i);
  let M = Math.min(opts.mines, pool.length), tries = 0, relaxed = false;
  const mine = new Uint8Array(grid.N), adj = new Int8Array(grid.N), until = Date.now() + budgetMs;
  // One random layout of M blots outside the safe zone; returns its depth (-1 = needs a guess).
  const roll = () => {
    tries++;
    for (let k = 0; k < M; k++){ const j = k + Math.floor(rng() * (pool.length - k)); const t = pool[k]; pool[k] = pool[j]; pool[j] = t; }
    mine.fill(0); for (let k = 0; k < M; k++) mine[pool[k]] = 1;
    computeAdj(grid, mine, adj);
    return solve(grid, mine, adj, first);
  };
  let res = null, best = null;
  while (tries < maxTries && Date.now() < until){
    const adv = roll();
    if (adv < 0 || adv > maxAdv) continue;
    if (adv >= minAdv){ res = {mine:mine.slice(), adv}; break; }
    if (!best || adv > best.adv) best = {mine:mine.slice(), adv};
  }
  res = res || best;
  if (!res){
    // Nothing solvable within the budget: never hand out a guessing board.
    // Drop the depth requirement and thin the blots by 10% until a layout solves (a bounded search per count).
    relaxed = true;
    while (!res){
      for (let n = 0; n < 400 && !res; n++){ const adv = roll(); if (adv >= 0) res = {mine:mine.slice(), adv}; }
      if (!res){ if (M <= 1){ res = {mine:new Uint8Array(grid.N), adv:0}; break; } M = Math.max(1, Math.round(M * .9)); }
    }
  }
  const out = res.mine; let n = 0; for (let i = 0; i < grid.N; i++) n += out[i];
  return {mine:out, adj:computeAdj(grid, out), adv:res.adv, mines:n, seed, tries, short:res.adv < minAdv, relaxed};
}

/* A hidden cell that is provably safe from what the player can see, and the numbers that prove it.
   known: Int8Array(N) — 0 hidden, 1 opened, 2 a blot the player is sure of (a blot hit by mistake, a bonus flag).
   The player's own flags are not trusted: they may be wrong, so they count as hidden.
   proof lists every number the reasoning used, including those behind blots deduced on the way
   (the player sees no flag there, so a proof of the last step alone would not convince).
   Returns {cell, proof:[number cells], kind:'done'|'pair'} or null. */
export function deducibleSafe(grid, adj, known){
  const {N, rows, cols, NB} = grid, k = Int8Array.from(known);
  // why.get(blot) = the numbers that proved a deduced blot; blots the player already knows have none
  const why = new Map();
  const deps = cells => { const out = new Set(); for (const c of cells){ out.add(c); for (const y of NB[c]) if (k[y] === 2 && why.has(y)) why.get(y).forEach(p => out.add(p)); } return [...out]; };
  for (let pass = 0; pass < 40; pass++){
    let prog = false; const cons = [], byIdx = new Map();
    for (let i = 0; i < N; i++){
      if (k[i] !== 1 || !adj[i]) continue;
      let need = adj[i]; const u = [];
      for (const y of NB[i]){ if (k[y] === 2) need--; else if (!k[y]) u.push(y); }
      if (!u.length) continue;
      if (need === 0) return {cell:u[0], proof:deps([i]), kind:'done'};
      if (need === u.length){ const p = deps([i]); u.forEach(y => { k[y] = 2; why.set(y, p); }); prog = true; }
      else { const c = {i, u, need}; cons.push(c); byIdx.set(i, c); }
    }
    if (prog) continue;
    for (const A of cons){
      const ar = Math.floor(A.i / cols), acn = A.i % cols;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++){
        const rr = ar + dr, cc = acn + dc; if ((!dr && !dc) || rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
        const B = byIdx.get(rr * cols + cc); if (!B) continue;
        const onlyA = A.u.filter(x => !B.u.includes(x)), onlyB = B.u.filter(x => !A.u.includes(x));
        if (onlyA.length === A.u.length || !(onlyA.length + onlyB.length)) continue;
        if (A.need - B.need === onlyA.length){ const p = deps([A.i, B.i]); if (onlyB.length) return {cell:onlyB[0], proof:p, kind:'pair'}; onlyA.forEach(y => { k[y] = 2; why.set(y, p); }); prog = true; }
      }
    }
    if (!prog) return null;
  }
  return null;
}

/* Self-check of a board against the classic rule. Returns a list of problems, empty if fine. */
export function checkBoard(grid, mine, adj, first, given = []){
  const bad = [];
  for (let i = 0; i < grid.N; i++){
    let n = 0; for (const y of grid.NB[i]) n += mine[y];
    if (!mine[i] && adj[i] !== n) bad.push(`number at ${i} shows ${adj[i]}, real ${n}`);
  }
  for (const g of given) if (!mine[g]) bad.push(`bonus flag ${g} is not on a blot`);
  if (first >= 0 && solve(grid, mine, adj, first) < 0) bad.push('board needs a guess');
  return bad;
}

