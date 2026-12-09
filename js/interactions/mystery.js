import { CONFIG as C } from '../config.js';
import { register } from '../engine.js';
// The star. Starts C.mystery.afterMs after the two mascots begin waving (w.meet, set by meet.js):
//   idle   - an idle star floats above the mascots until either user waves at it (gesture detection: person.waving)
//   shake  - it shakes and swells ...
//   burst  - ... explodes into confetti and reveals the accessory, which floats there for showMs.
// If the users walk past each other (the meet ends) before anyone waves, the star simply leaves.
const M = C.mystery, ease = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3, back = x => (x = Math.min(1, Math.max(0, x)), 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);
const frame = (set, t, imgs, loop = true) => { const n = set.frames.length, f = Math.floor(t * set.fps / 1000); return imgs[set.frames[loop ? f % n : Math.min(f, n - 1)]]; };
function anchor(m) {                                   // above the two mascots, kept on screen
  const ms = [m.L.mascot, m.R.mascot].filter(Boolean); if (!ms.length) return null;
  const top = Math.min(...ms.map(k => k.y - k.h));
  return { x: ms.reduce((a, k) => a + k.x, 0) / ms.length, y: Math.max(M.starSize * 0.62, top - M.starSize * 0.5) };
}
register({
  id: 'star', cooldownMs: 0,
  canStart(w) { const m = w.meet; if (M.enabled && m && !m.starUsed && w.t - m.t0 >= M.afterMs) return m; },
  start(w, m) { m.starUsed = true; return { m, phase: 'idle', t0: w.t, at: anchor(m), armed: false }; },
  update(w, s) {
    const t = w.t - s.t0;
    if (s.phase === 'idle') {
      const waving = [s.m.L, s.m.R].some(p => p.waving);
      if (!s.armed && t > M.armMs && !waving) s.armed = true;          // a wave counts only after the star has settled and the person has stopped waving once
      if (s.armed && waving) { s.phase = 'shake'; s.t0 = w.t; }
      else if (w.meet !== s.m) { s.phase = 'leave'; s.t0 = w.t; }       // users walked past each other first
    } else if (s.phase === 'leave') { if (t > 400) return true; }
    else if (s.phase === 'shake') { if (t > M.shakeMs) { s.phase = 'burst'; s.t0 = w.t; } }
    else if (t > M.showMs + 500) return true;
  },
  draw(ctx, w, s, imgs) {
    const t = w.t - s.t0, { x, y } = s.at, S = M.starSize; ctx.save(); ctx.translate(x, y);
    const star = (im, k, a = 1, jx = 0, jy = 0, bright = 0) => { if (!im) return; ctx.globalAlpha = a; if (bright && 'filter' in ctx) ctx.filter = `brightness(${1 + bright})`; ctx.drawImage(im, -S * k / 2 + jx, -S * k / 2 + jy, S * k, S * k); ctx.filter = 'none'; ctx.globalAlpha = 1; };
    if (s.phase === 'idle') { const born = ease(t / 400), bob = Math.sin(w.t / 380) * 6; star(frame(M.idle, w.t, imgs), 0.3 + 0.7 * born, born, 0, bob); }
    else if (s.phase === 'leave') star(frame(M.idle, w.t, imgs), 1 - ease(t / 400), 1 - ease(t / 400));
    else if (s.phase === 'shake') {
      const p = Math.min(1, t / M.shakeMs), amp = 7 * ease(p), tt = t / 1000 * 30;                                  // tremble builds, star swells and heats up
      star(frame(M.shake, t, imgs), 1 + 0.16 * ease(p), 1, amp * (Math.sin(tt * 2.3) + 0.5 * Math.sin(tt * 5.1)), amp * Math.cos(tt * 2.9), 0.7 * ease((p - 0.82) / 0.18));
    } else {                                                                                                     // burst
      if (t < 200) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, S * (0.5 + t / 200)); g.addColorStop(0, `rgba(255,246,220,${0.95 * (1 - t / 200)})`); g.addColorStop(1, 'rgba(255,246,220,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, S * 1.5, 0, 7); ctx.fill(); }
      const fade = 1 - ease((t - M.showMs) / 500), im = imgs[M.img], k = back((t - 100) / 520);
      if (im && t > 100 && fade > 0) {                                                                           // accessory pops in, then floats
        const hh = M.accessorySize * im.height / im.width * k, ww = M.accessorySize * k, bob = Math.sin(t / 380) * 5 * ease((t - 600) / 300);
        ctx.globalAlpha = Math.min(1, (t - 100) / 120) * fade; ctx.rotate(0.12 * (1 - ease((t - 100) / 520)) * Math.sin((t - 100) / 60)); ctx.drawImage(im, -ww / 2, -hh / 2 + bob, ww, hh); ctx.rotate(0); ctx.globalAlpha = 1;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (t * M.confetti.fps / 1000 < M.confetti.frames.length) { const c = frame(M.confetti, t, imgs, false), B = M.burstSize; if (c) ctx.drawImage(c, x - B / 2, y - B / 2, B, B); }   // confetti over the accessory
    }
    ctx.restore();
  },
});
