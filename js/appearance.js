// "What are they wearing": a colour fingerprint of the torso. Learned automatically whenever a face is confirmed
// (or during camera enrolment) and used to keep/give a mascot while the face is turned away, e.g. walking sideways.
// Lasts C.body.hours (clothes change between days). Colours only: nothing here can identify a person on its own.
import { CONFIG as C } from './config.js';
const KEY = 'mascot.appearance', N = 29;
let canvas = null, learned = null, savedAt = 0;
const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o; } catch { return {}; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(learned)); } catch {} };

export function sample(video, torso) {             // torso = normalised box in the raw camera frame -> colour histogram (29 bins) or null
  const vw = video.videoWidth, vh = video.videoHeight; if (!torso || !vw) return null;
  const x = torso.x1 * vw, y = torso.y1 * vh, w = (torso.x2 - torso.x1) * vw, h = (torso.y2 - torso.y1) * vh; if (w < 8 || h < 8) return null;
  canvas ||= document.createElement('canvas'); canvas.width = 24; canvas.height = 32;
  const g = canvas.getContext('2d', { willReadFrequently: true }); g.drawImage(video, x, y, w, h, 0, 0, 24, 32);
  const d = g.getImageData(0, 0, 24, 32).data, hist = new Float32Array(N);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), v = mx, s = mx ? (mx - mn) / mx : 0;
    if (v < 0.2) { hist[0]++; continue; }                                     // dark
    if (s < 0.2) { hist[1 + Math.min(3, Math.floor(v * 4))]++; continue; }    // grey/white by brightness
    let hu = mx === r ? ((gg - b) / (mx - mn)) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4; if (hu < 0) hu += 6;
    hist[5 + Math.min(11, Math.floor(hu * 2)) * 2 + (v > 0.55 ? 1 : 0)]++;    // 12 hues x 2 brightness
  }
  let t = 0; for (const v of hist) t += v; for (let i = 0; i < N; i++) hist[i] /= t || 1; return hist;
}
const overlap = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.min(a[i], b[i]); return s; };   // 1 = identical colours
export function learn(userId, h, now, strong = false) {
  learned ||= load(); const e = learned[userId], k = strong ? 0.6 : 0.15, hrs = C.body.hours * 3600e3;
  if (!e || now0() - e.t > hrs) learned[userId] = { h: Array.from(h), t: now0() };
  else { e.h = e.h.map((v, i) => v + (h[i] - v) * k); e.t = now0(); }
  if (now - savedAt > 5000) { savedAt = now; save(); }
}
const now0 = () => Date.now();
export function rank(h) {                           // -> [{ id, s }] best first, using only recent fingerprints
  learned ||= load(); const hrs = C.body.hours * 3600e3;
  return Object.entries(learned).filter(([, e]) => now0() - e.t < hrs).map(([id, e]) => ({ id, s: overlap(h, e.h) })).sort((a, b) => b.s - a.s);
}
export const forget = () => { learned = {}; try { localStorage.removeItem(KEY); } catch {} };
