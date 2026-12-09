import { CONFIG as C } from './config.js';
import { toStage } from './tracker.js';
// MediaPipe GestureRecognizer: finds hands + classifies them (Open_Palm, Closed_Fist, Victory ...). A wave = an open, raised hand that swings side to side.
// Each hand is given to the nearest person, and that person's `waveUntil` is extended while the wave lasts (see main.js).
export const state = { status: 'off', hands: 0, info: '' };
let gr = null, lastT = 0, lastRun = 0;
export async function init(lib, fileset) {
  if (!C.hands.enabled || !lib.GestureRecognizer) return;
  state.status = 'loading';
  const make = delegate => lib.GestureRecognizer.createFromOptions(fileset, { baseOptions: { modelAssetPath: C.tracking.gesture, delegate }, runningMode: 'VIDEO', numHands: C.hands.numHands,
    minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
  try { gr = await make('GPU').catch(() => make('CPU')); state.status = 'ready'; } catch (e) { console.warn('gesture recogniser failed', e); state.status = 'failed'; }
}
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const palm = L => [0, 5, 9, 13, 17].reduce((s, i) => ({ x: s.x + L[i].x / 5, y: s.y + L[i].y / 5 }), { x: 0, y: 0 });
const fingersUp = L => [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([t, p]) => d(L[t], L[0]) > d(L[p], L[0]) * 1.08).length;    // finger tip farther from the wrist than its middle joint
function swings(buf, minAmp) {
  let dir = 0, ext = buf[0].x, n = 0;
  for (const b of buf) { const dx = b.x - ext;
    if (dir <= 0 && dx > minAmp) { dir = 1; n++; ext = b.x; } else if (dir >= 0 && dx < -minAmp) { dir = -1; n++; ext = b.x; }
    else if ((dir > 0 && b.x > ext) || (dir < 0 && b.x < ext)) ext = b.x; }
  return n;
}
export function update(video, people, now) {
  if (!gr || video.readyState < 2 || now - lastRun < C.hands.intervalMs) return;
  lastRun = now; const t = Math.max(now, lastT + 1); lastT = t;
  let res; try { res = gr.recognizeForVideo(video, t); } catch (e) { return; }
  const v = { w: video.videoWidth, h: video.videoHeight }, H = C.hands; state.hands = res.landmarks.length; state.info = '';
  for (const p of people) p.handInfo = [];
  res.landmarks.forEach((raw, hi) => {
    const L = raw.map(l => toStage(l, v)), c = palm(L), span = Math.max(d(L[0], L[12]), 1), cat = res.gestures?.[hi]?.[0], side = res.handedness?.[hi]?.[0]?.categoryName || hi;
    let owner = null, best = 1e9;                                                  // nearest person (sideways), hand must be above their hips
    for (const p of people) {
      if (!p.pts) continue; const sh = Math.abs(p.pts[11].x - p.pts[12].x) || 60, hipY = (p.pts[23].y + p.pts[24].y) / 2, dx = Math.abs(c.x - p.x);
      if (dx < Math.max(2.2 * sh, 0.3 * p.height) && L[0].y < hipY && dx < best) { best = dx; owner = p; }
    }
    if (!owner) { state.info += ` hand${hi}:nobody`; return; }
    const shY = (owner.pts[11].y + owner.pts[12].y) / 2, tl = Math.max(owner.pts[23].y - owner.pts[11].y, 1);
    const open = (cat && cat.categoryName === 'Open_Palm' && cat.score > 0.3) || fingersUp(L) >= 3, raised = L[0].y < shY + 0.5 * tl;
    const key = 'hb' + side, buf = owner[key] ||= [];
    if (!(open && raised)) { buf.length = 0; owner.handInfo.push(`${side}:${raised ? 'closed' : 'low'}`); return; }
    buf.push({ t: now, x: c.x / span }); while (buf.length && now - buf[0].t > H.windowMs) buf.shift();
    const n = swings(buf, H.minAmp); owner.handInfo.push(`${side}:open ${n}/${H.minSwings}`);
    if (n >= H.minSwings) owner.waveUntil = now + C.wave.holdMs;
  });
}
