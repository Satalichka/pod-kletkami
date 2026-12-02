/* «Под клетками» — entry point: boot and, with ?dev in the address, the debug handle window.__pk. */
import {$, DEV} from './util.js';
import {COMPS, PAL, paintArt} from './art.js';
import {confetti} from './fx.js';
import {frontier, persist, save, starsEarned} from './save.js';
import {G, begin, checkBoard, hinting, hitMine, mode, showOpened, startDaily, startLevel, useHint, win} from './game.js';
import {genWorker} from './gen.js';
import {loadAllSprites} from './sprites.js';
import {mus, setMusic} from './audio.js';
import {openCalendar, openChapterDone, openChest, openGallery, openLevel, openPause, openSettings, openShop} from './screens.js';
import {SCENE, rebuildMap, renderMap, scrollToNode, showMap} from './map.js';

/* boot */
renderMap();
loadAllSprites().then(ok => {
  if (!ok) return;
  const sc = $('#mapScroll'), keep = sc.scrollTop; rebuildMap(); sc.scrollTop = keep;
});
const start = frontier();
requestAnimationFrame(() => scrollToNode(start.ch, start.lvl, false));
if (!starsEarned()) setTimeout(() => openLevel(0, 1), 500);
if (DEV) window.__pk = { checkBoard, win, hitMine, showOpened, get hinting(){ return hinting; }, get genMode(){ return genWorker ? 'worker' : 'page'; }, begin:i => begin(i), get G(){ return G; }, get mode(){ return mode; }, confetti, openChapterDone, setMusic, get mus(){ return mus; }, get SCENE(){ return SCENE; }, paintArt, PAL, COMPS, startLevel, startDaily, openCalendar, openGallery, setStreak:n => { save.streak = n; persist(); }, openLevel, openShop, openPause, openSettings, openChest, useHint, showMap };
