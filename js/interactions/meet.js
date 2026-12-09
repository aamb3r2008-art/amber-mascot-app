import { CONFIG as C } from '../config.js';
import { register } from '../engine.js';
// Two people close together -> their companions run to the middle, face each other, play a clip, then unlock a mystery accessory.
register({
  id: 'meet', cooldownMs: C.meet.cooldownMs,
  canStart(w) {
    const ps = w.people.filter(p => p.mascot && !p.mascot.busy && w.t - p.born > 1500);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++)
      if (Math.abs(ps[i].x - ps[j].x) < C.meet.trigger) return [ps[i], ps[j]];
  },
  start(w, [a, b]) {
    const [L, R] = a.x < b.x ? [a, b] : [b, a], mid = (L.mascot.x + R.mascot.x) / 2, y = (L.mascot.y + R.mascot.y) / 2, g = C.meet.gap / 2;
    L.mascot.goTo(mid - g, y); R.mascot.goTo(mid + g, y);
    return { L, R, phase: 'run' };
  },
  update(w, s) {
    if (!w.people.includes(s.L) || !w.people.includes(s.R)) return true;        // someone left: abort
    if (s.phase === 'run' && s.L.mascot.arrived && s.R.mascot.arrived) {
      s.phase = 'act'; s.t0 = w.t; s.L.mascot.dir = 1; s.R.mascot.dir = -1;
      for (const m of [s.L.mascot, s.R.mascot]) { m.hold = true; m.play(C.animations[C.meet.clip] ? C.meet.clip : 'idle', { restart: true }); }
    }
    return s.phase === 'act' && w.t - s.t0 > C.meet.clipMs;
  },
  end(w, s) {
    [s.L, s.R].forEach(p => p.mascot.release());
    if (w.people.includes(s.L) && w.people.includes(s.R)) w.mystery = { a: s.L, b: s.R, born: w.t, revealed: false };
  },
});
