/* «Под клетками» — board generation off the main thread, so the first tap never freezes the screen.
   A module worker. Message in: generate() options plus an `id`. Message out: generate() result with the same `id`. */
import {generate} from './engine.js';
self.onmessage = e => {
  const r = generate(e.data);
  self.postMessage({id:e.data.id, ...r}, [r.mine.buffer, r.adj.buffer]);
};
