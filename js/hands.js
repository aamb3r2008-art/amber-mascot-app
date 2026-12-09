import { CONFIG as C } from './config.js';
import { toStage } from './tracker.js';
// MediaPipe GestureRecognizer: finds hands and classifies them (Open_Palm, Closed_Fist ...). A wave = an open, raised hand swinging side to side.
// Each hand goes to the nearest person; that person's `waveUntil` is extended while the wave lasts (main.js turns it into person.waving).
export const state = { status: 'off', hands: 0, err: '', delegate: '' };
let gr = null, lib = null, fileset = null, lastT = 0, lastRun = 0, errors = 0;
async function create(delegate) {
  gr = await lib.GestureRecognizer.createFromOptions(fileset, { baseOptions: { modelAssetPath: C.tracking.gesture, delegate }, runningMode: 'VIDEO', numHands: C.hands.numHands,
    minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35 });
  state.delegate = delegate; state.status = 'ready';
}
export async function init(l, f) {
  lib = l; fileset = f; if (!C.hands.enabled || !lib.GestureRecognizer) { state.status = 'unavailable'; return; }
  state.status = 'loading';
  try { await create('GPU'); } catch (e1) { try { await create('CPU'); } catch (e2) { console.warn('gesture recogniser failed', e2); state.status = 'failed'; state.err = String(e2.message || e2).slice(0, 80); } }
}
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const palm = L => [0, 5, 9, 13, 17].reduce((s, i) => ({ x: s.x + L[i].x / 5, y: s.y + L[i].y / 5 }), { x: 0, y: 0 });
const fingersUp = L => [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([t, p]) => d(L[t], L[0]) > d(L[p], L[0]) * 1.05).length;    // finger tip farther from the wrist than its middle joint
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
  let res;
  try { res = gr.recognizeForVideo(video, t); }
  catch (e) {                                                       // e.g. the GPU delegate cannot share the camera with the pose model: switch to CPU once
    state.err = String(e.message || e).slice(0, 80); console.warn('gesture recogniser error', e);
    if (++errors === 3 && state.delegate === 'GPU') { state.status = 'loading'; gr = null; create('CPU').catch(e2 => { state.status = 'failed'; state.err = String(e2.message || e2).slice(0, 80); }); }
    return;
  }
  const v = { w: video.videoWidth, h: video.videoHeight }, H = C.hands; state.hands = res.landmarks.length;
  for (const p of people) { p.handInfo = []; p.handCand = null; }
  res.landmarks.forEach((raw, hi) => {
    const L = raw.map(l => toStage(l, v)), c = palm(L), span = Math.max(d(L[0], L[12]), 1), cat = res.gestures?.[hi]?.[0];
    let owner = null, best = 1e9;                                   // nearest person sideways
    for (const p of people) { const dx = Math.abs(c.x - p.x); if (dx < best) { best = dx; owner = p; } }
    if (!owner || !owner.pts) return;
    const shY = (owner.pts[11].y + owner.pts[12].y) / 2, sw = Math.abs(owner.pts[11].x - owner.pts[12].x), tl = Math.max(owner.pts[23].y - owner.pts[11].y, sw * 1.3, 1);   // torso length; when the hips are out of view fall back on shoulder width
    const open = (cat && cat.categoryName === 'Open_Palm' && cat.score > 0.3) || fingersUp(L) >= 2, raised = L[0].y < shY + 0.8 * tl;
    owner.handInfo.push(!raised ? 'low' : open ? 'open' : 'closed');
    if (raised && !(cat && cat.categoryName === 'Closed_Fist' && cat.score > 0.8) && (!owner.handCand || L[0].y < owner.handCand.y)) owner.handCand = { y: L[0].y, x: c.x / span };   // the highest open hand is the one that may be waving
  });
  for (const p of people) {
    const buf = p.hb ||= [];
    if (!p.handCand) { if (now - (p.handLast || 0) > 500) buf.length = 0; continue; }       // a few missed frames must not erase a wave in progress
    p.handLast = now; buf.push({ t: now, x: p.handCand.x }); while (buf.length && now - buf[0].t > H.windowMs) buf.shift();
    const n = swings(buf, H.minAmp); p.handInfo.push(`${n}/${H.minSwings}`); p.handSwings = n;
    if (n >= H.minSwings) p.waveUntil = now + C.wave.holdMs;
  }
}
