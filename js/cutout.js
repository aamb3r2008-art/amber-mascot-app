import { CONFIG as C } from './config.js';
// Shows the REAL people from the camera (background removed) on top of the office image, one coloured layer per person.
// Source 1: the pose model's own segmentation masks. Source 2 (automatic backup): the selfie segmentation model.
// If neither works, draw a coloured outline from the pose landmarks so the person is always visible.
const { w: W, h: H } = C.stage, K = C.cutout;
const layers = [];                                           // one canvas per person
let active = 0, lastGood = performance.now();
export const stats = { coverage: 0, flipped: false, mode: 'pose', reason: '' };   // shown in the debug overlay (press G)
const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clampI = (v, hi) => Math.min(hi, Math.max(0, Math.round(v)));
function layer(k, mw, mh) {
  let L = layers[k];
  if (!L) { const c = document.createElement('canvas'); L = layers[k] = { c, x: c.getContext('2d', { willReadFrequently: true }), img: null, cov: 0, color: K.glowColor }; }
  if (L.c.width !== mw || L.c.height !== mh || !L.img) { L.c.width = mw; L.c.height = mh; L.img = L.x.createImageData(mw, mh); }
  return L;
}
const stat = a => {                                          // masks may arrive as 0..255 or very faint: find a scale that maps them to 0..1
  let mx = 0; for (let i = 0; i < a.length; i += 5) if (a[i] > mx) mx = a[i];
  return { mx, sc: mx > 1.5 ? 1 / 255 : (mx > 0 && mx < 0.5 ? 1 / mx : 1) };
};
export function fail(reason) { active = 0; stats.coverage = 0; stats.reason = reason; }

export function update(video, masks, landmarks, colors, mode = 'pose') {   // call inside the detection callback (masks are freed afterwards)
  stats.mode = mode;
  if (!K.enabled) return fail('turned off in settings');
  if (!masks || !masks.length) return fail(mode === 'pose' ? 'pose model returned no masks' : 'backup model returned no masks');
  const nP = landmarks ? landmarks.length : 0; if (!nP) { active = 0; stats.coverage = 0; return; }
  const mw = masks[0].width, mh = masks[0].height, n = mw * mh;
  const hip = k => { const L = landmarks[k]; return L && L[23] && L[24] ? { x: (L[23].x + L[24].x) / 2, y: (L[23].y + L[24].y) / 2 } : null; };
  const at = h => clampI(h.y * mh, mh - 1) * mw + clampI(h.x * mw, mw - 1);
  const jobs = [];                                           // one job per person: which mask values belong to them
  if (mode === 'pose') {
    for (let k = 0; k < Math.min(masks.length, nP); k++) jobs.push({ k, a: masks[k].getAsFloat32Array(), owner: null });
  } else {                                                   // one mask for the whole frame: split it between people by nearest column
    let best = masks[masks.length - 1];
    if (masks.length > 1 && hip(0)) { let bv = -1; for (const m of masks) { const v = m.getAsFloat32Array()[at(hip(0))]; if (v > bv) { bv = v; best = m; } } }
    const a = best.getAsFloat32Array(), centers = landmarks.map((_, k) => (hip(k) ? hip(k).x : 0.5) * mw), owner = new Uint8Array(mw);
    for (let x = 0; x < mw; x++) { let bk = 0, bd = 1e9; centers.forEach((c, k) => { const dd = Math.abs(c - x); if (dd < bd) { bd = dd; bk = k; } }); owner[x] = bk; }
    for (let k = 0; k < nP; k++) jobs.push({ k, a, owner });
  }
  let total = 0, peak = 0; stats.flipped = false;
  for (const { k, a, owner } of jobs) {
    const { sc, mx } = stat(a); peak = Math.max(peak, mx);
    let sum = 0, cnt = 0; for (let i = 0; i < n; i += 7, cnt++) sum += a[i] * sc;
    // Auto-detect polarity: the person's own hips must be "foreground". If they are not (and most of the frame is), flip the mask.
    let flip = !!K.invert; const h = hip(k);
    if (h && a[at(h)] * sc < 0.3 && sum / cnt > 0.5) flip = !flip;
    if (flip) stats.flipped = true;
    const L = layer(k, mw, mh), d = L.img.data; d.fill(0); let on = 0;
    for (let y = 0, i = 0; y < mh; y++) for (let x = 0; x < mw; x++, i++) {
      if (owner && owner[x] !== k) continue;
      const q = flip ? 1 - a[i] * sc : a[i] * sc, v = smooth((q - K.lo) / (K.hi - K.lo)) * 255;
      if (v > 0) { d[4 * i + 3] = v; if (v > 128) on++; }
    }
    L.cov = on / n; total += L.cov; L.color = (colors && colors[k]) || K.glowColor;
    L.x.globalCompositeOperation = 'copy'; L.x.putImageData(L.img, 0, 0);
    L.x.globalCompositeOperation = 'source-in';              // keep colour only where the mask is
    if (K.style === 'silhouette') { L.x.fillStyle = L.color + 'cc'; L.x.fillRect(0, 0, mw, mh); } else L.x.drawImage(video, 0, 0, mw, mh);
    L.x.globalCompositeOperation = 'source-over';
  }
  active = jobs.length; stats.coverage = total;
  if (total > 0.004) { lastGood = performance.now(); stats.reason = ''; } else stats.reason = `masks are empty (peak value ${peak.toFixed(3)})`;
}
export const failing = () => !K.enabled || performance.now() - lastGood > 800;   // masks missing or empty while people are tracked

export function draw(ctx) {                                  // mirrored selfie view, same "cover" fit as the landmark mapping in tracker.js
  if (!active || failing()) return;
  const mw = layers[0].c.width, mh = layers[0].c.height, s = Math.max(W / mw, H / mh), ox = (W - mw * s) / 2, oy = (H - mh * s) / 2;
  for (let k = 0; k < active; k++) {
    const L = layers[k]; if (L.cov < 0.002) continue;
    ctx.save(); ctx.translate(ox + mw * s, oy); ctx.scale(-s, s);
    if (K.glow) { ctx.shadowColor = L.color; ctx.shadowBlur = K.glow; ctx.drawImage(L.c, 0, 0); ctx.shadowBlur = K.glow * 0.3; }   // soft glow, then a tighter rim
    ctx.drawImage(L.c, 0, 0); ctx.restore();
  }
}
export function drawFigures(ctx, people) {                   // fallback: figure from pose landmarks only, one colour per person
  for (const p of people) {
    const P = p.pts; if (!P) continue;
    const sw = Math.hypot(P[11].x - P[12].x, P[11].y - P[12].y) || 60;
    ctx.save(); ctx.fillStyle = ctx.strokeStyle = p.color + '99'; ctx.shadowColor = p.color; ctx.shadowBlur = 24;
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = sw * 0.32;
    ctx.beginPath(); [11, 12, 24, 23].forEach((i, k) => k ? ctx.lineTo(P[i].x, P[i].y) : ctx.moveTo(P[i].x, P[i].y)); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const [a, b] of [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]]) {
      if (P[a].vis < 0.3 || P[b].vis < 0.3) continue; ctx.beginPath(); ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(P[0].x, P[0].y - sw * 0.1, sw * 0.42, 0, 7); ctx.fill(); ctx.restore();
  }
}
