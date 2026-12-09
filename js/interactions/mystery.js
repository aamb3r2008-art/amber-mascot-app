import { CONFIG as C } from '../config.js';
import { register } from '../engine.js';
import { state as handState } from '../hands.js';
// The star. Starts C.mystery.afterMs after the two mascots begin waving (w.meet, set by meet.js). After that it only needs ONE of the two users in frame:
//   idle   - an idle star floats above the mascots until either user waves at it (gesture detection: person.waving)
//   shake  - it shakes and swells ...
//   burst  - ... explodes into confetti and reveals the accessory, which floats there for showMs.
// If the users walk past each other (the meet ends) before anyone waves, the star simply leaves.
const M = C.mystery, ease = x => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3, back = x => (x = Math.min(1, Math.max(0, x)), 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);
const frame = (set, t, imgs, loop = true) => { const n = set.frames.length, f = Math.floor(t * set.fps / 1000); return imgs[set.frames[loop ? f % n : Math.min(f, n - 1)]]; };
const present = w => C.users.map(u => w.people.find(p => p.user === u && p.mascot)).filter(Boolean);   // the registered users currently in frame (either one is enough)
function anchor(ps) {                                   // above the mascots of whoever is here, kept on screen
  const ms = ps.map(p => p.mascot); if (!ms.length) return null;
  const top = Math.min(...ms.map(k => k.y - k.h));
  const W = C.stage.w, edge = Math.min(M.burstSize * 0.4, W / 2);
  return { x: Math.min(W - edge, Math.max(edge, ms.reduce((a, k) => a + k.x, 0) / ms.length)), y: Math.max(M.starSize * 0.62, top - M.starSize * 0.5) };
}
register({
  id: 'star', cooldownMs: 0,
  canStart(w) { const m = w.meet; if (M.enabled && m && !m.starUsed && w.t - m.t0 >= M.afterMs) return m; },
  start(w, m) { m.starUsed = true; return { m, phase: 'idle', t0: w.t, at: anchor(present(w)) || { x: 720, y: 140 }, goneAt: 0 }; },
  update(w, s) {
    const t = w.t - s.t0, ps = present(w);
    if (s.phase === 'idle') {
      w.wantHands = true;                                                                                         // the hand model only runs while the star is waiting for a wave (saves CPU)
      const a = anchor(ps); if (a) { const k = 1 - Math.exp(-6 * w.dt); s.at.x += (a.x - s.at.x) * k; s.at.y += (a.y - s.at.y) * k; s.goneAt = 0; } else s.goneAt ||= w.t;   // follows whoever is still here
      if (t > M.armMs && ps.some(p => p.waving)) { s.phase = 'shake'; s.t0 = w.t; }                              // one wave from one user is enough
      else if ((s.goneAt && w.t - s.goneAt > 2500) || t > M.timeoutMs) { s.phase = 'leave'; s.t0 = w.t; }      // nobody left, or nobody waved for too long
    } else if (s.phase === 'leave') { if (t > 400) return true; }
    else if (s.phase === 'shake') { if (t > M.shakeMs) { s.phase = 'burst'; s.t0 = w.t; } }
    else if (t > M.showMs + 500) return true;
  },
  draw(ctx, w, s, imgs) {
    const t = w.t - s.t0, { x, y } = s.at, S = M.starSize; ctx.save(); ctx.translate(x, y);
    const star = (im, k, a = 1, jx = 0, jy = 0, bright = 0) => { if (!im) return; ctx.globalAlpha = a; if (bright && 'filter' in ctx) ctx.filter = `brightness(${1 + bright})`; ctx.drawImage(im, -S * k / 2 + jx, -S * k / 2 + jy, S * k, S * k); ctx.filter = 'none'; ctx.globalAlpha = 1; };
    if (s.phase === 'idle') {
      const born = ease(t / 400), bob = Math.sin(w.t / 380) * 6; star(frame(M.idle, w.t, imgs), 0.3 + 0.7 * born, born, 0, bob);
      if (M.hint) {                                                                                                  // small label so people know what to do
        const txt = handState.status === 'failed' ? 'Hand model failed to load (press G)' : 'Wave to unlock!'; ctx.font = '600 22px system-ui, sans-serif'; ctx.textAlign = 'center';
        const tw = ctx.measureText(txt).width + 32, yy = S * 0.62; ctx.globalAlpha = born * 0.9; ctx.fillStyle = 'rgba(13,7,34,.75)'; ctx.beginPath(); ctx.roundRect(-tw / 2, yy, tw, 38, 19); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(txt, 0, yy + 26);
        const who = present(w)[0], dbg = `hands ${handState.status}(${handState.hands}) | ${who && who.handInfo && who.handInfo.length ? who.handInfo.join(',') : '-'} | arm ${who && who.waveInfo ? who.waveInfo.join('/') : '-'}`;   // live detection status, so it is clear what the camera sees
        ctx.font = '500 15px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText(dbg, 0, yy + 62); ctx.globalAlpha = 1;
      }
    }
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
