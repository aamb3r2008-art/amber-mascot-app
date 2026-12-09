import { CONFIG as C } from '../config.js';
import { register } from '../engine.js';
// Both users in frame -> their mascots run to the middle and keep waving until the users have walked past each other, then go back to following them. (The mystery accessory is switched off for now: mystery.enabled.)
let armed = true, seenAt = 0, goneAt = 0;                                                   // 'bothUsers' bookkeeping
register({
  id: 'meet', cooldownMs: C.meet.cooldownMs,
  canStart(w) {
    if (C.meet.bothUsers) {                                                     // both registered users in frame -> go (once per visit)
      const a = w.people.find(p => p.user === C.users[0] && p.mascot), b = w.people.find(p => p.user === C.users[1] && p.mascot);
      if (!a || !b) { goneAt = goneAt || w.t; seenAt = 0; if (w.t - goneAt > 2500) armed = true; return; }   // someone left for 2.5 s+: arm again for their next visit
      goneAt = 0;
      if (!seenAt) seenAt = w.t;
      if (armed && !a.mascot.busy && !b.mascot.busy && w.t - seenAt > C.meet.settleMs) return [a, b];
      return;
    }
    const ps = w.people.filter(p => p.mascot && !p.mascot.busy && w.t - p.born > 1500);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++)
      if (Math.abs(ps[i].x - ps[j].x) < C.meet.trigger) return [ps[i], ps[j]];
  },
  start(w, [a, b]) {
    armed = false;
    const [L, R] = a.x < b.x ? [a, b] : [b, a], mid = (L.mascot.x + R.mascot.x) / 2, y = C.mascot.fixed && C.mascot.fixed.enabled ? L.mascot.floorY() : (L.mascot.y + R.mascot.y) / 2, g = C.meet.gap / 2;
    const base = (L.mascot.h / L.mascot.scale + R.mascot.h / R.mascot.scale) / 2;     // one shared plane: same floor line and same base size for both
    L.mascot.goTo(mid - g, y, base * L.mascot.scale); R.mascot.goTo(mid + g, y, base * R.mascot.scale);
    L.mascot.waveFlip = false; R.mascot.waveFlip = true;                           // opposite hands: wave frames show the raised hand on the viewer's right = the character's LEFT hand (left mascot); the right mascot is mirrored = its RIGHT hand
    return { L, R, phase: 'run' };                                              // L = the user on the left when they met
  },
  update(w, s) {
    if (!w.people.includes(s.L) || !w.people.includes(s.R)) return true;        // someone left: abort
    if (s.phase === 'run' && s.L.mascot.arrived && s.R.mascot.arrived) {
      s.phase = 'act'; s.t0 = w.t; s.L.mascot.dir = 1; s.R.mascot.dir = -1;
      for (const m of [s.L.mascot, s.R.mascot]) { m.hold = true; m.play(m.A[C.meet.clip] ? C.meet.clip : 'idle', { restart: true }); }
    }
    // they stay put and keep waving until the two users have walked past each other (left one is now to the right)
    if (s.L.x - s.R.x > C.meet.passMargin) return true;
    return !!C.meet.maxMs && s.phase === 'act' && w.t - s.t0 > C.meet.maxMs;
  },
  end(w, s) {
    [s.L, s.R].forEach(p => p.mascot.release());
    if (C.mystery.enabled && w.people.includes(s.L) && w.people.includes(s.R)) w.mystery = { a: s.L, b: s.R, born: w.t, revealed: false };
  },
});
