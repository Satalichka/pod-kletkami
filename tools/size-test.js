let G, NB=[];
function buildNeighbors(rows, cols){
  NB = [];
  for (let i = 0; i < rows * cols; i++){
    const r = Math.floor(i / cols), c = i % cols, a = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++){
      if (!dr && !dc) continue; const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) a.push(rr * cols + cc);
    }
    NB.push(a);
  }
}
function computeAdj(){ for (let i = 0; i < G.N; i++){ let n = 0; for (const y of NB[i]) n += G.mine[y]; G.adj[i] = n; } }

// Solves the board the way a careful player would. Returns -1 if guessing is needed,
// otherwise the number of "advanced" steps (comparing two numbers, or counting remaining mines)
// that were required because single-number logic got stuck.
function solve(first){
  const {N, M, cols, rows, adj} = G, k = new Int8Array(N);
  let safeLeft = N - M, known = 0, adv = 0;
  const open = i => { const st = [i]; while (st.length){ const x = st.pop(); if (k[x]) continue; k[x] = 1; safeLeft--; if (adj[x] === 0) for (const y of NB[x]) if (!k[y]) st.push(y); } };
  const mark = i => { if (!k[i]){ k[i] = 2; known++; } };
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
function generate(first, cfg){
  const safe = new Set([first, ...NB[first]]), pool = [];
  for (let i = 0; i < G.N; i++) if (!safe.has(i)) pool.push(i);
  const until = performance.now() + 1500; let best = null, bestAdv = -1, tries = 0;
  do {
    tries++;
    for (let k = 0; k < G.M; k++){ const j = k + Math.floor(Math.random() * (pool.length - k)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    G.mine.fill(0); for (let k = 0; k < G.M; k++) G.mine[pool[k]] = 1;
    computeAdj();
    const adv = solve(first);
    if (adv >= 0 && adv <= cfg.maxAdv){
      if (adv >= cfg.minAdv){ G.adv = adv; G.tries = tries; return true; }
      if (adv > bestAdv){ bestAdv = adv; best = G.mine.slice(); }
    }
  } while (performance.now() < until);
  G.tries = tries;
  if (best){ G.mine.set(best); computeAdj(); G.adv = bestAdv; return true; }
  G.adv = -1; return false;
}
const SIZES = [
 [[7,7],[8,8],[8,8],[9,9],[9,9],[9,10],[10,11],[10,11],[10,12],[11,12],[11,13],[12,13]],
 [[11,13],[11,13],[11,14],[12,14],[12,14],[12,15],[12,15],[13,15],[13,16],[13,16],[13,16],[13,17]],
 [[13,16],[14,16],[14,16],[14,17],[14,17],[15,17],[15,18],[15,18],[15,18],[16,18],[16,19],[16,20]]];
function cfg(ch,lvl){ const [c,r]=SIZES[ch][lvl-1], t=(lvl-1)/11;
  const dens = ch===0 ? .12+.06*t : ch===1 ? .155+.035*t : .175+.035*t;
  const minAdv = ch===0 ? (lvl<=5?0:lvl<=9?1:2) : ch===1 ? 2+Math.round(t*4) : 5+Math.round(t*5);
  return {c,r,mines:Math.round(c*r*dens),minAdv,maxAdv: ch===0&&lvl<=3?0:99}; }
for (let ch=0;ch<3;ch++) for (let lvl of [1,4,8,12]){ const k=cfg(ch,lvl); const ms=[],adv=[]; let hit=0;
  for(let t=0;t<10;t++){ const N=k.c*k.r; G={rows:k.r,cols:k.c,M:k.mines,N,mine:new Uint8Array(N),adj:new Int8Array(N)}; buildNeighbors(k.r,k.c);
    const first=Math.floor(Math.random()*N), t0=Date.now(); generate(first,k); ms.push(Date.now()-t0); adv.push(G.adv); if(G.adv>=k.minAdv) hit++; }
  console.log(`ch${ch+1} L${lvl} ${k.c}x${k.r} m${k.mines} need>=${k.minAdv} hit ${hit}/10 adv ${adv.join(',')} avg ${(ms.reduce((a,b)=>a+b)/10).toFixed(0)}ms max ${Math.max(...ms)}ms`); }
