/* «Под клетками» — board generation off the main thread, so the first tap never freezes the screen.
   Message in: generate() options plus an `id`. Message out: generate() result with the same `id`. */
importScripts('engine.js');
self.onmessage = e => {
  const r = self.PKEngine.generate(e.data);
  self.postMessage({id:e.data.id, ...r}, [r.mine.buffer, r.adj.buffer]);
};
