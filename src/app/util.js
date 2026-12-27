/* «Под клетками» — small helpers: DOM lookup, storage wrapper, colour and canvas helpers, plurals, time format. */
import * as E from '../engine.js';

   // engine and level design live in src/, shared with the worker and the tests
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
// Debug tools (the block in settings, window.__pk, «all levels open») only with ?dev in the address: index.html?dev
const params = new URLSearchParams(location.search);
export const DEV = params.has('dev');
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
// A browser may refuse localStorage (a private window, a game inside another site): then values live until the page is closed.
const mem = {};
export const store = {
  get(k, d){ try{ const v = k in mem ? mem[k] : localStorage.getItem(k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ const s = JSON.stringify(v); try{ localStorage.setItem(k, s); delete mem[k]; }catch(e){ mem[k] = s; } },
  drop(k){ delete mem[k]; try{ localStorage.removeItem(k); }catch{ /* refused */ } }
};
export const mulberry32 = E.mulberry32;
export const pick = (r, a) => a[Math.floor(r() * a.length)];
export const rnd = (a, b) => a + Math.random() * (b - a);
export function hexA(h, a){ const n = parseInt(h.slice(1), 16); return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`; }
export function shade(h, amt){ const n = parseInt(h.slice(1), 16); const t = Math.abs(amt), f = amt < 0 ? 0 : 255;
  const c = [n>>16&255, n>>8&255, n&255].map(v => Math.round(v + (f - v) * t)); return `rgb(${c[0]},${c[1]},${c[2]})`; }
export function circ(ctx, x, y, r){ ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); }
export function rrect(ctx, x, y, w, h, r){ ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
export function plural(n, one, few, many){ const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one; if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few; return many; }
export const fmtTime = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
