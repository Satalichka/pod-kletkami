/* «Под клетками» — entry point: boot and, with ?dev in the address, the debug handle window.__pk. */
import {DEV} from './util.js';
import {COMPS, PAL, paintArt} from './art.js';
import {confetti} from './fx.js';
import {frontier, persist, save, starsEarned} from './save.js';
import {G, begin, checkBoard, hinting, hitMine, mode, showOpened, startDaily, startLevel, useHint, win} from './game.js';
import {genWorker} from './gen.js';
import {mus, setMusic} from './audio.js';
import {openCalendar, openChapterDone, openChest, openGallery, openLevel, openLot, openPause, openSettings, openShop, openStats} from './screens.js';
import {statsText} from './stats.js';
import {SCENE, renderMap, scrollToNode, showMap, storySoon} from './map.js';

/* boot */
renderMap();
const start = frontier();
requestAnimationFrame(() => scrollToNode(start.ch, start.lvl, false));
if (!starsEarned()) setTimeout(() => openLevel(0, 1), 500); else storySoon();
if (DEV) window.__pk = { checkBoard, win, hitMine, showOpened, get hinting(){ return hinting; }, get genMode(){ return genWorker ? 'worker' : 'page'; }, begin:i => begin(i), get G(){ return G; }, get mode(){ return mode; }, confetti, openChapterDone, setMusic, get mus(){ return mus; }, get SCENE(){ return SCENE; }, paintArt, PAL, COMPS, startLevel, startDaily, openCalendar, openGallery, setStreak:n => { save.streak = n; persist(); }, openLevel, openShop, openPause, openSettings, openStats, statsText, openChest, openLot, useHint, showMap };
