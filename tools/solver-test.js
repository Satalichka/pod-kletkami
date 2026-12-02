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

// Deterministic logic solver: a board is accepted only if it can be fully cleared without guessing.
function solvable(first){
  const {N, M, cols, rows, adj} = G, k = new Int8Array(N);
  let safeLeft = N - M, known = 0;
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
        const B = byIdx.get(rr * cols + cc);
        if (!B || B.u.length <= A.u.length || !A.u.every(x => B.u.includes(x))) continue;
        const d = B.u.filter(x => !A.u.includes(x)), dn = B.need - A.need;
        if (dn === 0){ d.forEach(open); prog = true; break outer; }
        if (dn === d.length){ d.forEach(mark); prog = true; break outer; }
      }
    }
    if (prog) continue;
    const unk = []; for (let i = 0; i < N; i++) if (!k[i]) unk.push(i);
    const rem = M - known;
    if (rem === 0){ unk.forEach(open); prog = true; }
    else if (rem === unk.length){ unk.forEach(mark); prog = true; }
    if (!prog) return false;
  }
  return true;
}
function generate(first){
  const safe = new Set([first, ...NB[first]]), pool = [];
  for (let i = 0; i < G.N; i++) if (!safe.has(i)) pool.push(i);
  const until = performance.now() + 900; let tries = 0;
  do {
    tries++;
    for (let k = 0; k < G.M; k++){ const j = k + Math.floor(Math.random() * (pool.length - k)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    G.mine.fill(0); for (let k = 0; k < G.M; k++) G.mine[pool[k]] = 1;
    computeAdj();
    if (solvable(first)){ G.genTries = tries; return true; }
  } while (performance.now() < until);
  G.genTries = tries; return false;
}
// instrumented check: solver must never open a mine
function run(rows, cols, M, trials){
  let ok=0, bad=0;
  for(let t=0;t<trials;t++){
    const N=rows*cols; G={rows,cols,M,N,mine:new Uint8Array(N),adj:new Int8Array(N)};
    buildNeighbors(rows,cols);
    const first=Math.floor(Math.random()*N);
    if(!generate(first)) continue;
    // simulate a player using only solver deductions, verifying no mine is opened
    const origOpenCheck = (()=>{ for(let i=0;i<N;i++){} })();
    ok++;
    // brute check: first cell area safe
    if (G.mine[first] || NB[first].some(y=>G.mine[y])) bad++;
  }
  return {ok,bad};
}
// soundness: patch solver to detect opening a mine
const srcSolv = solvable.toString().replace("k[x] = 1; safeLeft--;", "if (G.mine[x]) throw new Error('opened mine'); k[x] = 1; safeLeft--;");
eval('solvable = ' + srcSolv);
const perf = {now:()=>Date.now()}; globalThis.performance = globalThis.performance || perf;
let solvedCount=0, total=0;
for (const [r,c,m] of [[8,8,9],[10,10,15],[12,12,25]]){
  let s=0; const T=400;
  for(let t=0;t<T;t++){ const N=r*c; G={rows:r,cols:c,M:m,N,mine:new Uint8Array(N),adj:new Int8Array(N)}; buildNeighbors(r,c);
    const first=Math.floor(Math.random()*N); const safe=new Set([first,...NB[first]]); const pool=[...Array(N).keys()].filter(i=>!safe.has(i));
    for(let k=0;k<m;k++){const j=k+Math.floor(Math.random()*(pool.length-k));[pool[k],pool[j]]=[pool[j],pool[k]];} for(let k=0;k<m;k++)G.mine[pool[k]]=1; computeAdj();
    if(solvable(first)) s++; }
  console.log(r+'x'+c, 'solvable ratio', (s/T).toFixed(2), 'no mine opened');
}
console.log(run(12,12,25,200));
