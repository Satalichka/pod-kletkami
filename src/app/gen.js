/* «Под клетками» — board generation in a Web Worker, with an in-page fallback. */
import * as E from '../engine.js';

/* =========================================================
   Engine
   ========================================================= */
/* Boards are generated in a worker (src/gen-worker.js), so a long search never freezes the screen.
   If the worker can't start (opened from a file, blocked by the host) or stops answering, the page generates itself. */
export let genWorker = null, genSeq = 0;
const genWait = new Map();
function genFallback(){
  if (genWorker) genWorker.terminate(); genWorker = false;
  for (const [id, w] of genWait){ genWait.delete(id); clearTimeout(w.t); w.res(E.generate(w.opts)); }
}
export function genWorkerGet(){
  if (genWorker !== null) return genWorker;
  try {
    genWorker = new Worker(new URL('../gen-worker.js', import.meta.url), {type:'module'});
    genWorker.onmessage = e => { const w = genWait.get(e.data.id); if (!w) return; genWait.delete(e.data.id); clearTimeout(w.t); w.res(e.data); };
    genWorker.onerror = e => { e.preventDefault(); genFallback(); };
  } catch (e){ genWorker = false; }
  return genWorker;
}
export function generateAsync(opts){
  const w = genWorkerGet();
  if (!w) return Promise.resolve(E.generate(opts));
  return new Promise(res => { const id = ++genSeq; genWait.set(id, {res, opts, t:setTimeout(genFallback, 6000)}); w.postMessage({...opts, id}); });
}
