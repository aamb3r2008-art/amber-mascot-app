import { CONFIG as C } from './config.js';
// Shows the REAL people from the camera (full body, background removed) on top of the office image.
// Uses the segmentation masks that MediaPipe's pose model already produces. If masks stop working,
// a blue outline built from the pose landmarks is drawn instead, so the person is always visible.
const { w: W, h: H } = C.stage, K = C.cutout;
const off = document.createElement('canvas'), octx = off.getContext('2d', { willReadFrequently: true });
let img = null, ready = false, lastGood = performance.now();
export const stats = { coverage: 0, flipped: false, scale: 1 };   // shown in the debug overlay (press G)
const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clampI = (v, hi) => Math.min(hi, Math.max(0, Math.round(v)));

export function update(video, masks, landmarks) {           // call inside the detection callback (masks are freed afterwards)
  if (!K.enabled || !masks || !masks.length) { ready = false; stats.coverage = 0; return; }
  const mw = masks[0].width, mh = masks[0].height, n = mw * mh;
  if (off.width !== mw || off.height !== mh || !img) { off.width = mw; off.height = mh; img = octx.createImageData(mw, mh); }
  const d = img.data; d.fill(0); let on = 0; stats.flipped = false;
  masks.forEach((m, k) => {                                  // one mask per detected person: union them
    const a = m.getAsFloat32Array();
    let mx = 0; for (let i = 0; i < n; i += 5) if (a[i] > mx) mx = a[i];
    const sc = mx > 1.5 ? 1 / 255 : (mx > 0 && mx < 0.5 ? 1 / mx : 1);   // masks may arrive as 0..255 or very faint: normalise to 0..1
    stats.scale = sc;
    let sum = 0, cnt = 0; for (let i = 0; i < n; i += 7, cnt++) sum += a[i] * sc;
    // Auto-detect polarity: the person's own hips must be "foreground". If they are not (and most of the frame is), flip the mask.
    let flip = !!K.invert; const L = landmarks && landmarks[k];
    if (L && L[23] && L[24]) {
      const x = clampI((L[23].x + L[24].x) / 2 * mw, mw - 1), y = clampI((L[23].y + L[24].y) / 2 * mh, mh - 1);
      if (a[y * mw + x] * sc < 0.3 && sum / cnt > 0.5) flip = !flip;
    }
    if (flip) stats.flipped = true;
    for (let i = 0, j = 3; i < n; i++, j += 4) {
      const q = flip ? 1 - a[i] * sc : a[i] * sc, v = smooth((q - K.lo) / (K.hi - K.lo)) * 255;
      if (v > d[j]) d[j] = v;
    }
  });
  for (let j = 3; j < d.length; j += 4) if (d[j] > 128) on++;
  stats.coverage = on / n; if (stats.coverage > 0.004) lastGood = performance.now();
  octx.globalCompositeOperation = 'copy'; octx.putImageData(img, 0, 0);
  octx.globalCompositeOperation = 'source-in';               // keep colour only where the mask is
  if (K.style === 'blue') { octx.fillStyle = K.blue; octx.fillRect(0, 0, mw, mh); } else octx.drawImage(video, 0, 0, mw, mh);
  octx.globalCompositeOperation = 'source-over'; ready = true;
}
export const failing = () => !K.enabled || performance.now() - lastGood > 800;   // masks missing or empty while people are tracked

export function draw(ctx) {                                  // mirrored selfie view, same "cover" fit as the landmark mapping in tracker.js
  if (!ready || failing()) return;
  const mw = off.width, mh = off.height, s = Math.max(W / mw, H / mh), ox = (W - mw * s) / 2, oy = (H - mh * s) / 2;
  ctx.save(); if (K.glow) { ctx.shadowColor = K.glowColor; ctx.shadowBlur = K.glow; }
  ctx.translate(ox + mw * s, oy); ctx.scale(-s, s); ctx.drawImage(off, 0, 0); ctx.restore();
}
export function drawFigures(ctx, people) {                   // fallback: blue figure from pose landmarks only
  for (const p of people) {
    const P = p.pts; if (!P) continue;
    const sw = Math.hypot(P[11].x - P[12].x, P[11].y - P[12].y) || 60;
    ctx.save(); ctx.fillStyle = ctx.strokeStyle = 'rgba(125,215,255,.6)'; ctx.shadowColor = '#7dd3fc'; ctx.shadowBlur = 24;
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = sw * 0.32;
    ctx.beginPath(); [11, 12, 24, 23].forEach((i, k) => k ? ctx.lineTo(P[i].x, P[i].y) : ctx.moveTo(P[i].x, P[i].y)); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const [a, b] of [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]]) {
      if (P[a].vis < 0.3 || P[b].vis < 0.3) continue; ctx.beginPath(); ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(P[0].x, P[0].y - sw * 0.1, sw * 0.42, 0, 7); ctx.fill(); ctx.restore();
  }
}
