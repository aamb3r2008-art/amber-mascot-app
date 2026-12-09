import { CONFIG as C } from './config.js';
// Wave = a raised wrist swinging side to side. Add other gestures here the same way.
export function detectWave(person, m, t) {
  const buf = person.waveBuf ||= [], { windowMs, minSwings, minAmp } = C.wave;
  const w = m.wrists.filter(p => p.y < m.shoulderY).sort((a, b) => a.y - b.y)[0];
  if (!w) { buf.length = 0; return false; }
  buf.push({ t, x: (w.x - m.cx) / m.sw });
  while (buf.length && t - buf[0].t > windowMs) buf.shift();
  let dir = 0, ext = buf[0].x, swings = 0;
  for (const b of buf) {
    const d = b.x - ext;
    if (dir <= 0 && d > minAmp) { dir = 1; swings++; ext = b.x; }
    else if (dir >= 0 && d < -minAmp) { dir = -1; swings++; ext = b.x; }
    else if ((dir > 0 && b.x > ext) || (dir < 0 && b.x < ext)) ext = b.x;
  }
  return swings >= minSwings;
}
