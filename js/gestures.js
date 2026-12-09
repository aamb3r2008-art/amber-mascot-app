import { CONFIG as C } from './config.js';
// Wave = a raised hand whose forearm swings side to side. Add other gestures here the same way.
// A raised hand held above the shoulders for wave.holdUpMs also counts (backup for when the swing is hard to see from far away).
// Works per arm: the hand counts as raised when the wrist is up near/above the shoulder line or above the elbow. The side-to-side
// movement is measured against the elbow (so body sway doesn't matter) and scaled by shoulder width (or torso length if turned sideways).
export function detectWave(person, m, t) {
  const bufs = person.waveBuf ||= [[], []], { windowMs, minSwings, minAmp } = C.wave;
  const scale = Math.max(m.sw, 0.45 * (m.torsoLen || 0), 1); let any = false; person.waveInfo = [];
  (m.arms || []).forEach((a, i) => {
    const buf = bufs[i], w = a.w, e = a.e, wv = (w.vis ?? 1) > 0.3, ev = (e.vis ?? 1) > 0.3;
    const tl = m.torsoLen || scale, raised = wv && (w.y < m.shoulderY + 0.55 * tl || (ev && w.y < e.y - 0.1 * scale));     // hand above waist level, or forearm pointing up
    const high = wv && w.y < m.shoulderY - 0.05 * scale;                                                               // hand above the shoulder line
    const up = person.upSince ||= [0, 0]; if (high) { up[i] ||= t; if (C.wave.holdUpMs && t - up[i] > C.wave.holdUpMs) any = true; } else up[i] = 0;
    if (!raised) { buf.length = 0; person.waveInfo[i] = wv ? 'down' : 'unseen'; return; }
    buf.push({ t, x: (w.x - (ev ? e.x : m.cx)) / scale });
    while (buf.length && t - buf[0].t > windowMs) buf.shift();
    let dir = 0, ext = buf[0].x, swings = 0;
    for (const b of buf) {
      const d = b.x - ext;
      if (dir <= 0 && d > minAmp) { dir = 1; swings++; ext = b.x; }
      else if (dir >= 0 && d < -minAmp) { dir = -1; swings++; ext = b.x; }
      else if ((dir > 0 && b.x > ext) || (dir < 0 && b.x < ext)) ext = b.x;
    }
    person.waveInfo[i] = `${high ? 'high' : 'up'} ${swings}/${minSwings}`; if (swings >= minSwings) any = true;
  });
  return any;
}
