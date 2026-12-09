// Face recognition: works out WHICH user each tracked person is, so each user gets their own mascot.
// How it works: the pose tracker finds each body -> we crop that person's head from the camera frame ->
// face-api computes a 128-number "face descriptor" -> compared with the saved descriptors in assets/faces/faces.json.
// Only face descriptors are stored (no photos). Add more entries per user (other angles) to make matching more robust.
import { CONFIG as C } from './config.js';
const F = C.face;
export const state = { status: 'off', note: '' };      // 'off' | 'loading' | 'ready' | 'failed'
let db = [], busy = false, lastRun = 0, canvas = null;
const KEY = 'mascot.faceExtra';

const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src)); document.head.appendChild(s); });
const extra = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };

export async function init() {
  if (!F.enabled) return;
  state.status = 'loading';
  try {
    if (!window.faceapi) await loadScript(F.lib);
    const fa = window.faceapi;
    await Promise.all([fa.nets.ssdMobilenetv1, fa.nets.faceLandmark68Net, fa.nets.faceRecognitionNet].map(n => n.loadFromUri(F.models)));
    const saved = await (await fetch(F.descriptors)).json(), add = extra();
    db = C.users.map(u => ({ user: u, sets: [...(saved.users[u.id] || []), ...(add[u.id] || [])].map(a => Float32Array.from(a)) }));
    if (!db.some(d => d.sets.length)) throw new Error('no saved faces in ' + F.descriptors);
    state.status = 'ready';
  } catch (e) {
    console.warn('face recognition unavailable', e); state.status = 'failed'; state.note = e.message || String(e);
  }
}
const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); };
export function match(desc) {                      // -> { user, d } or null.  Closest user wins, but must be close enough AND clearly closer than the other user.
  const r = db.map(e => ({ user: e.user, d: Math.min(...e.sets.map(s => dist(s, desc)), 9) })).sort((a, b) => a.d - b.d);
  if (!r.length || r[0].d > F.threshold) return null;
  if (r[1] && r[1].d - r[0].d < F.margin) return null;
  return r[0];
}
function crop(video, h) {                          // square around the head, in camera pixels, upscaled for the detector
  const vw = video.videoWidth, vh = video.videoHeight, side = Math.max(110, Math.min(h.s * vw * 1.35, vh));
  const cx = h.x * vw, cy = h.y * vh - side * 0.08, sx = Math.max(0, Math.min(vw - side, cx - side / 2)), sy = Math.max(0, Math.min(vh - side, cy - side / 2));
  canvas ||= document.createElement('canvas'); canvas.width = canvas.height = 320;
  const x = canvas.getContext('2d', { willReadFrequently: true }); x.drawImage(video, sx, sy, side, side, 0, 0, 320, 320); return canvas;
}
async function describe(source) {
  const fa = window.faceapi, r = await fa.detectSingleFace(source, new fa.SsdMobilenetv1Options({ minConfidence: 0.3 })).withFaceLandmarks().withFaceDescriptor();
  return r ? r.descriptor : null;
}
// Called every frame. Checks at most one person per interval; people not yet recognised go first.
export async function update(video, people, now, assign) {
  if (state.status !== 'ready' || busy || now - lastRun < F.intervalMs) return;
  const cand = people.filter(p => p.head && p.head.vis > 0.5 && p.head.s > 0.03 && (!p.user ? now - (p.faceTried || 0) > 400 : now - (p.faceTried || 0) > F.recheckMs));
  if (!cand.length) return;
  cand.sort((a, b) => (!!a.user - !!b.user) || (a.faceTried || 0) - (b.faceTried || 0));   // unrecognised first, then whoever was checked longest ago
  const p = cand[0];
  busy = true; lastRun = now; p.faceTried = now;
  try {
    const d = await describe(crop(video, p.head)), m = d && match(d);
    p.faceSeen = !!d; p.lastDist = m ? m.d : null;
    if (m) assign(p, m.user, m.d);
  } catch (e) { console.warn('face check failed', e); }
  busy = false;
}
// Add a descriptor taken from the live camera for a user (press E then 1 or 2). Saved in this browser only. Best way to improve accuracy.
export async function enrol(video, person, userId) {
  if (state.status !== 'ready' || !person || !person.head) return false;
  const d = await describe(crop(video, person.head)); if (!d) return false;
  const e = extra(); (e[userId] ||= []).push(Array.from(d, v => +v.toFixed(4)));
  try { localStorage.setItem(KEY, JSON.stringify(e)); } catch {}
  db.find(x => x.user.id === userId)?.sets.push(Float32Array.from(d)); return true;
}
export async function identify(person, video) { return person.user || null; }   // kept for interactions that need to know who someone is
