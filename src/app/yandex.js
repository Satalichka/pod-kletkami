/* «Под клетками» — entry point of the archive for Yandex Games (tools/build_yandex.py): first the SDK and the save from its
   cloud, then the game, the same as on a plain page (main.js). */
import {gameReady, start} from './platform.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
start().then(async () => {
  await import('./main.js');
  // Ready means drawn: the sprites near the start of the map are here too (or are too slow to wait for).
  const {IMG, need} = await import('./sprites.js');
  await sleep(150); await Promise.race([need(Object.keys(IMG)), sleep(5000)]);
  gameReady();
});
