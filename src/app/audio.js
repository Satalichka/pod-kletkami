/* «Под клетками» — sound effects and the generated background music. */
import {seasonOf} from '../levels.js';
import {onPause} from './platform.js';
import {persist, save} from './save.js';

/* =========================================================
   Sound
   ========================================================= */
export let soundOn = save.sound;
export function setSound(on){ soundOn = save.sound = on; persist(); }
let AC = null, noiseBuf = null, held = false;
// While an ad is on the screen the game is silent. why: who holds the sound; it comes back when nobody does.
const holders = new Set();
export function holdSound(on, why = 'ad'){
  on ? holders.add(why) : holders.delete(why); held = holders.size > 0;
  if (held) musicStop(); else if (AC) musicStart();   // no AC: not a tap yet, the first one starts the music
}
function ac(){
  if (!soundOn || held) return null;
  if (!AC){ try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ return null; } }
  if (AC.state !== 'running') AC.resume();
  return AC;
}
export function tone(f, when, dur, type = 'sine', vol = .08, f2 = null){
  const a = ac(); if (!a) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .03);
}
function noise(when, dur, vol = .1, freq = 800, attack = .002){
  const a = ac(); if (!a) return;
  if (!noiseBuf){ noiseBuf = a.createBuffer(1, a.sampleRate * .6, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = a.currentTime + when, src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
  src.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = .8;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  src.connect(bp).connect(g).connect(a.destination); src.start(t); src.stop(t + dur + .02);
}
const SC = [0,2,4,7,9,12,14,16,19,21,24,26,28,31];
export function sCascade(levels, stepMs){ const n = Math.min(levels, SC.length); for (let k = 0; k < n; k++) tone(392 * 2 ** (SC[k] / 12), k * stepMs / 1000, .22, 'triangle', n > 1 ? .06 : .075); }
export const sFlag = on => tone(on ? 740 : 440, 0, .12, 'triangle', .07);
export const sBoom = () => { tone(170, 0, .45, 'sine', .18, 50); noise(0, .3, .14, 700); };
export const sWin = () => [0,4,7,12,16,19,24].forEach((st, k) => tone(392 * 2 ** (st / 12), k * .09, .5, 'triangle', .06));
export const sNudge = () => tone(196, 0, .09, 'square', .022);
export const sHint = () => { tone(523, 0, .5, 'sine', .05, 1046); tone(1568, .55, .25, 'sine', .05); };
export const sBrush = () => noise(0, .32, .045, 1800 + Math.random() * 900, .06);
export const sCoin = () => { tone(1568, 0, .08, 'square', .025); tone(2093, .06, .22, 'sine', .05); };
export const sClick = () => tone(520, 0, .06, 'triangle', .04);
export const sPop = () => tone(330, 0, .18, 'sine', .05, 660);
/* Background music: a soft generated loop. Pad chords, a low bass and a plucked pentatonic melody with an echo.
   Each season has its own key, tempo and tone. */
export let musicOn = save.music;
const MUSIC = [
  {root:60, bpm:78, wave:'triangle', cut:2400, scale:[0, 2, 4, 7, 9], prog:[[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]]},   // Утро: C major, I vi IV V
  {root:57, bpm:70, wave:'triangle', cut:1700, scale:[0, 2, 4, 7, 9], prog:[[0, 4, 7], [-7, -3, 0], [-3, 0, 4], [-5, -1, 2]]},   // Закат: A major, I IV vi V
  {root:62, bpm:62, wave:'sine', cut:1300, scale:[0, 3, 5, 7, 10], prog:[[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-2, 2, 5]]},        // Сумерки: D minor, i VII VI VII
  {root:59, bpm:58, wave:'sine', cut:1100, scale:[0, 3, 5, 7, 10], prog:[[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]]},       // Ночь: B minor, i VI III VII
  {root:64, bpm:66, wave:'sine', cut:2300, scale:[0, 2, 4, 7, 9], prog:[[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]]},      // Зима: E major, I vi IV V, bell-like
  {root:65, bpm:84, wave:'triangle', cut:2600, scale:[0, 2, 4, 7, 9], prog:[[0, 4, 7], [5, 9, 12], [-3, 0, 4], [-5, -1, 2]]}    // Весна: F major, I IV vi V
];
export const mus = {timer:0, next:0, step:0, ch:0, out:null, bus:null, last:0};
function acRaw(){
  if (!AC){ try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ return null; } }
  if (AC.state !== 'running') AC.resume();
  return AC;
}
const mtof = m => 440 * 2 ** ((m - 69) / 12);
function musicStart(){
  if (!musicOn || mus.timer || held || document.hidden) return;
  const a = acRaw(); if (!a) return;
  if (!mus.out){
    mus.out = a.createGain(); mus.out.gain.value = 0;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = MUSIC[mus.ch].cut; mus.lp = lp;
    const d = a.createDelay(1); d.delayTime.value = .36; const fb = a.createGain(); fb.gain.value = .3; const wet = a.createGain(); wet.gain.value = .35;
    mus.bus = a.createGain(); mus.mel = a.createGain();
    mus.bus.connect(lp); mus.mel.connect(lp); mus.mel.connect(d); d.connect(fb).connect(d); d.connect(wet).connect(lp);
    lp.connect(mus.out).connect(a.destination);
  }
  mus.out.gain.cancelScheduledValues(a.currentTime); mus.out.gain.setTargetAtTime(1, a.currentTime, .8);
  mus.next = a.currentTime + .15; mus.step = 0;
  mus.timer = setInterval(musicTick, 90);
}
function musicStop(){
  if (!mus.timer) return; clearInterval(mus.timer); mus.timer = 0;
  if (AC && mus.out){ mus.out.gain.cancelScheduledValues(AC.currentTime); mus.out.gain.setTargetAtTime(0, AC.currentTime, .3); }
}
export function musicChapter(ch){
  ch = seasonOf(ch); if (ch === mus.ch) return;   // the later years sound like their season
  mus.ch = ch; if (mus.lp && AC) mus.lp.frequency.setTargetAtTime(MUSIC[ch].cut, AC.currentTime, 1);
}
// Lower the music for a moment, under a fanfare.
export function musicDuck(sec = 2.5){ if (!AC || !mus.out || !mus.timer) return; const t = AC.currentTime; mus.out.gain.cancelScheduledValues(t); mus.out.gain.setTargetAtTime(.25, t, .08); mus.out.gain.setTargetAtTime(1, t + sec, .6); }
function musicTick(){
  const a = AC; if (!a) return;
  while (mus.next < a.currentTime + .5){ musicNote(mus.step, mus.next); mus.next += 60 / MUSIC[mus.ch].bpm / 2; mus.step++; }
}
function voice(freq, t, dur, type, vol, atk, bus){
  const a = AC, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.setTargetAtTime(0, t + Math.max(atk, dur - atk), atk * .6 + .05);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 1.2);
}
function musicNote(step, t){
  const S = MUSIC[mus.ch], e = step % 8, bar = Math.floor(step / 8) % S.prog.length, chord = S.prog[bar], barDur = 60 / S.bpm * 4;
  if (e === 0){
    chord.forEach((n, k) => voice(mtof(S.root + n), t, barDur * 1.05, S.wave, .016, .9, mus.bus));
    voice(mtof(S.root + chord[0] - 12), t, barDur * .9, 'sine', .03, .08, mus.bus);
  }
  if (e === 4) voice(mtof(S.root + chord[0] - 12), t, barDur * .4, 'sine', .022, .06, mus.bus);
  // melody: mostly on beats, now and then in between, and a rest at the end of every second bar
  const rest = bar % 2 === 1 && e >= 6, p = e % 2 === 0 ? .55 : .2;
  if (!rest && Math.random() < p){
    const pool = S.scale.flatMap(d => [d, d + 12]).filter(d => d >= chord[0] + 12 - 12 && d <= 24);
    let n = pool[Math.floor(Math.random() * pool.length)];
    if (Math.abs(n - mus.last) > 7) n = pool.reduce((b, x) => Math.abs(x - mus.last) < Math.abs(b - mus.last) ? x : b, n);
    mus.last = n;
    voice(mtof(S.root + 12 + n), t, .55, 'sine', .035, .012, mus.mel);
    voice(mtof(S.root + 24 + n), t, .3, 'triangle', .006, .01, mus.mel);
  }
}
export function setMusic(on){ musicOn = save.music = on; persist(); on ? musicStart() : musicStop(); }
// Browsers only allow sound after a tap: start the music on the first one.
addEventListener('pointerdown', () => musicStart(), {passive:true});
document.addEventListener('visibilitychange', () => { document.hidden ? musicStop() : musicStart(); });
// Yandex Games stops the game for its own ads too, the first one while the game is still loading.
onPause(on => holdSound(on, 'platform'));
