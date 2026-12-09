// Face recognition: works out WHICH user each tracked person is, so each user gets their own mascot.
// How it works: the pose tracker finds each body -> we crop that person's head from the camera frame ->
// face-api computes a 128-number "face descriptor" -> compared with the saved descriptors in assets/faces/faces.json.
// Only face descriptors are stored (no photos). Add more entries per user (other angles) to make matching more robust.
import { CONFIG as C } from './config.js';
const F = C.face;
export const state = { status: 'off', note: '' };
export const quality = { why: '', px: 0, yaw: 0 };       // why the last face check was skipped (shown with G)      // 'off' | 'loading' | 'ready' | 'failed'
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
    db = C.users.map(u => ({ user: u, photo: (saved.users[u.id] || []).map(a => Float32Array.from(a)), cam: (add[u.id] || []).map(a => Float32Array.from(a)) }));
    if (!db.some(d => d.photo.length || d.cam.length)) throw new Error('no saved faces in ' + F.descriptors);
    state.status = 'ready';
  } catch (e) {
    console.warn('face recognition unavailable', e); state.status = 'failed'; state.note = e.message || String(e);
  }
}
const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); };
const hasCam = e => e.cam.length >= 3;
export function match(desc) {                      // -> { user, d } or null.  Closest user wins, but must be close enough AND clearly closer than the other user.
  const r = db.map(e => {
    const cs = e.cam.map(s => dist(s, desc)).sort((a, b) => a - b).slice(0, 3), dc = cs.length ? cs.reduce((a, b) => a + b) / cs.length : 9,   // average of the 3 closest camera samples: one odd sample cannot decide
          dp = e.photo.length ? Math.min(...e.photo.map(s => dist(s, desc))) + F.photoPenalty : 9;
    return { user: e.user, d: Math.min(dc, dp), limit: hasCam(e) ? F.threshold : F.thresholdPhoto };
  }).sort((a, b) => a.d - b.d);
  if (!r.length || r[0].d > r[0].limit) return null;                    // too far from everyone known: a stranger
  if (r[1] && r[1].d - r[0].d < F.margin) return null;                  // could be either user: do not guess
  return r[0];
}
export const rank = desc => db.map(e => e.user.id + ' ' + Math.min(9, ...e.cam.map(s => dist(s, desc)), ...e.photo.map(s => dist(s, desc) + F.photoPenalty)).toFixed(2));
function crop(video, h) {                          // square around the head, in camera pixels, upscaled for the detector
  const vw = video.videoWidth, vh = video.videoHeight, side = Math.max(110, Math.min(h.s * vw * 1.35, vh));
  const cx = h.x * vw, cy = h.y * vh - side * 0.08, sx = Math.max(0, Math.min(vw - side, cx - side / 2)), sy = Math.max(0, Math.min(vh - side, cy - side / 2));
  canvas ||= document.createElement('canvas'); canvas.width = canvas.height = 320; lastSide = side;
  const x = canvas.getContext('2d', { willReadFrequently: true }); x.drawImage(video, sx, sy, side, side, 0, 0, 320, 320); return canvas;
}
let lastSide = 320;
async function describe(source) {                  // -> descriptor, or null if there is no face OR the face is too small / too sideways to compare reliably
  const fa = window.faceapi, r = await fa.detectSingleFace(source, new fa.SsdMobilenetv1Options({ minConfidence: 0.3 })).withFaceLandmarks().withFaceDescriptor();
  if (!r) { quality.why = 'no face'; return null; }
  const px = r.detection.box.width * lastSide / 320, L = r.landmarks.positions, yaw = (L[30].x - L[0].x) / (L[16].x - L[0].x);
  quality.px = Math.round(px); quality.yaw = +yaw.toFixed(2);
  if (px < F.minFacePx) { quality.why = `face too small (${Math.round(px)}px)`; return null; }
  if (yaw < F.yaw[0] || yaw > F.yaw[1]) { quality.why = 'face turned sideways'; return null; }
  quality.why = 'ok'; return r.descriptor;
}
// Called every frame. Checks at most one person per interval; people not yet recognised go first.
// Identity is decided by VOTING over several checks, so one odd frame cannot hand a mascot to the wrong person.
export async function update(video, people, now, set, clear) {
  if (state.status !== 'ready' || busy || enrolBusy || now - lastRun < F.intervalMs) return;
  const cand = people.filter(p => p.head && p.head.vis > 0.5 && p.head.s > 0.03 && (!p.user ? now - (p.faceTried || 0) > 400 : now - (p.faceTried || 0) > F.recheckMs / 3));
  if (!cand.length) return;
  cand.sort((a, b) => (!!a.user - !!b.user) || (a.faceTried || 0) - (b.faceTried || 0));   // unrecognised first, then whoever was checked longest ago
  const p = cand[0]; busy = true; lastRun = now; p.faceTried = now;
  try {
    const d = await describe(crop(video, p.head)); p.faceSeen = !!d;
    if (d) {
      const m = match(d), v = (p.votes ||= []); p.lastDist = m ? m.d : null; p.rank = rank(d).join('  ');
      v.push({ u: m ? m.user : null, d: m ? m.d : null }); if (v.length > 6) v.shift();
      if (m && p.user !== m.user) {
        const same = v.slice(-4).filter(x => x.u === m.user).length, entry = db.find(e => e.user === m.user), sure = hasCam(entry) && m.d < F.instant;
        if (same >= F.votes || sure) set(p, m.user, m.d);
      }
      if (p.user && v.length >= 3 && v.slice(-3).every(x => x.u !== p.user)) { clear(p); p.votes = []; }   // three checks in a row say it is not them (a stranger): remove the mascot
    }
  } catch (e) { console.warn('face check failed', e); }
  busy = false;
}
// ---- guided camera enrolment: press E, then 1 or 2. Takes several samples while the person looks at the camera and turns a little. ----
let enrolBusy = false;
const PROMPTS = ['Look at the camera', 'Look at the camera', 'Turn a little LEFT', 'Turn a little LEFT', 'Look at the camera', 'Turn a little RIGHT', 'Turn a little RIGHT', 'Look at the camera', 'Chin up a little', 'Chin down a little', 'Look at the camera', 'Smile', 'Look at the camera', 'Look at the camera'];
export async function guidedEnrol(video, getPerson, user, say) {
  if (state.status !== 'ready') return say('Face recognition is not ready yet');
  if (enrolBusy) return; enrolBusy = true; const e = extra(), mine = (e[user.id] = []); let got = 0, miss = 0;
  while (got < F.enrolCount && miss < 12) {
    say(`${user.name}: ${PROMPTS[got % PROMPTS.length]}  (${got}/${F.enrolCount})`);
    await new Promise(r => setTimeout(r, 550));
    const p = getPerson(); const d = p && p.head && p.head.vis > .5 ? await describe(crop(video, p.head)).catch(() => null) : null;
    if (d) { mine.push(Array.from(d, v => +v.toFixed(4))); got++; } else miss++;
  }
  try { localStorage.setItem(KEY, JSON.stringify(e)); } catch {}
  const entry = db.find(x => x.user.id === user.id); if (entry) entry.cam = mine.map(a => Float32Array.from(a));
  for (const p of getAll()) { p.votes = []; }
  enrolBusy = false; say(got >= 3 ? `Saved ${got} face samples for ${user.name}` : 'Could not see a face. Stand alone, face the camera and try again');
}
let getAll = () => []; export const bindPeople = f => { getAll = f; };
export function clearEnrol() { try { localStorage.removeItem(KEY); } catch {} db.forEach(e => { e.cam = []; }); }
export function exportEnrol() { return JSON.stringify({ users: extra() }); }
export async function identify(person, video) { return person.user || null; }   // kept for interactions that need to know who someone is
