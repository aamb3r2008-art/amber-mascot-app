// Face recognition = OpenCV.js + YuNet (finds the face + 5 landmarks) + SFace (128-number face descriptor).
// Flow: pose tracker finds each body -> crop that person's head from the camera frame -> YuNet finds the face ->
// align it to the standard 112x112 pose -> SFace -> compare with saved descriptors (cosine similarity).
// Only descriptors are stored (numbers, no photos). Add entries per user to improve matching from other angles.
import { CONFIG as C } from './config.js';
import * as look from './appearance.js';
const F = C.face;
export const state = { status: 'off', note: '' };          // 'off' | 'loading' | 'ready' | 'failed'
export const quality = { why: '', px: 0, yaw: 0 };         // why the last face check was skipped (shown with G)
let cv = null, det = null, net = null, db = [], busy = false, enrolBusy = false, lastRun = 0, lastDur = 0, canvas = null, lastSide = 320, getAll = () => [];
const KEY = 'mascot.faceExtra.sface';
const TPL = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];   // standard 112x112 landmark layout

const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src)); document.head.appendChild(s); });
const extra = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const bytes = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`); return new Uint8Array(await r.arrayBuffer()); };

export async function init() {
  if (!F.enabled) return;
  state.status = 'loading';
  try {
    if (!window.cv) await loadScript(F.opencv);
    cv = window.cv; if (cv instanceof Promise) cv = await cv; else if (!cv.Mat) await new Promise(r => { cv.onRuntimeInitialized = r; });
    const [yn, sf, saved] = await Promise.all([bytes(F.yunet), bytes(F.sface), fetch(F.descriptors).then(r => r.json())]);
    cv.FS_createDataFile('/', 'yunet.onnx', yn, true, false, false); cv.FS_createDataFile('/', 'sface.onnx', sf, true, false, false);
    det = new cv.FaceDetectorYN('yunet.onnx', '', new cv.Size(320, 320), F.minDetect, 0.3, 50);
    net = cv.readNetFromONNX('sface.onnx');
    const add = extra();
    db = C.users.map(u => ({ user: u, photo: (saved.users[u.id] || []).map(a => Float32Array.from(a)), cam: (add[u.id] || []).map(a => Float32Array.from(a)) }));
    if (!db.some(d => d.photo.length || d.cam.length)) throw new Error('no saved faces in ' + F.descriptors);
    state.status = 'ready';
  } catch (e) { console.warn('face recognition unavailable', e); state.status = 'failed'; state.note = e.message || String(e); }
}
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const hasCam = e => e.cam.length >= 3;

// Closest user wins, but must be similar enough AND clearly more similar than the other user (otherwise: stranger / unsure).
export function match(desc) {
  const r = db.map(e => {
    const cs = e.cam.map(s => dot(s, desc)).sort((a, b) => b - a).slice(0, 3), sc = cs.length ? cs.reduce((a, b) => a + b) / cs.length : -1;   // average of the 3 best camera samples
    const sp = e.photo.length ? Math.max(...e.photo.map(s => dot(s, desc))) - F.photoPenalty : -1;
    return { user: e.user, s: Math.max(sc, sp), limit: hasCam(e) ? F.minSimilarity : F.minSimilarityPhoto };
  }).sort((a, b) => b.s - a.s);
  if (!r.length || r[0].s < r[0].limit) return null;
  if (r[1] && r[0].s - r[1].s < F.margin) return null;
  return r[0];
}
export const rank = desc => db.map(e => e.user.id + ' ' + Math.max(-1, ...e.cam.map(s => dot(s, desc)), ...e.photo.map(s => dot(s, desc) - F.photoPenalty)).toFixed(2));

function crop(video, h) {                          // square around the head, in camera pixels
  const vw = video.videoWidth, vh = video.videoHeight, side = Math.max(110, Math.min(Math.max(h.s * vw * 1.35, (h.t || 0) * vh * 1.15), vh));   // size from shoulders, or from torso length when they are turned sideways
  const cx = h.x * vw, cy = h.y * vh - side * 0.08, sx = Math.max(0, Math.min(vw - side, cx - side / 2)), sy = Math.max(0, Math.min(vh - side, cy - side / 2));
  canvas ||= document.createElement('canvas'); canvas.width = canvas.height = 320; lastSide = side;
  const x = canvas.getContext('2d', { willReadFrequently: true }); x.drawImage(video, sx, sy, side, side, 0, 0, 320, 320); return canvas;
}
function similarity(src, dst) {                    // 2x3 matrix: rotate + scale + move the 5 face landmarks onto the standard layout
  const n = src.length; let mx = 0, my = 0, tx = 0, ty = 0;
  src.forEach(p => { mx += p[0] / n; my += p[1] / n; }); dst.forEach(p => { tx += p[0] / n; ty += p[1] / n; });
  let a = 0, b = 0, v = 0;
  for (let i = 0; i < n; i++) { const sx = src[i][0] - mx, sy = src[i][1] - my, dx = dst[i][0] - tx, dy = dst[i][1] - ty; a += sx * dx + sy * dy; b += sx * dy - sy * dx; v += sx * sx + sy * sy; }
  const c = a / v, d = b / v; return [c, -d, tx - (c * mx - d * my), d, c, ty - (d * mx + c * my)];
}
function describe(source) {                        // -> Float32Array(128) normalised, or null (no face / too small / too sideways)
  const del = []; const mat = m => (del.push(m), m);
  try {
    const rgba = mat(cv.imread(source)), bgr = mat(new cv.Mat()); cv.cvtColor(rgba, bgr, cv.COLOR_RGBA2BGR);
    det.setInputSize(new cv.Size(bgr.cols, bgr.rows)); const faces = mat(new cv.Mat()); det.detect(bgr, faces);
    if (faces.rows < 1) { quality.why = 'no face'; return null; }
    let bi = 0; for (let i = 1; i < faces.rows; i++) if (faces.data32F[i * 15 + 14] > faces.data32F[bi * 15 + 14]) bi = i;
    const d = faces.data32F.slice(bi * 15, bi * 15 + 15), px = d[2] * lastSide / 320;        // d: x y w h, 5 x (x,y) landmarks, score
    const yaw = (d[8] - d[4]) / ((d[6] - d[4]) || 1);                                        // nose between the eyes: 0.5 = facing the camera
    quality.px = Math.round(px); quality.yaw = +yaw.toFixed(2);
    if (px < F.minFacePx) { quality.why = `face too small (${Math.round(px)}px)`; return null; }
    if (yaw < F.yaw[0] || yaw > F.yaw[1]) { quality.why = 'face turned sideways'; return null; }
    const pts = [0, 1, 2, 3, 4].map(i => [d[4 + 2 * i], d[5 + 2 * i]]), M = mat(cv.matFromArray(2, 3, cv.CV_64F, similarity(pts, TPL)));
    const al = mat(new cv.Mat()); cv.warpAffine(bgr, al, M, new cv.Size(112, 112), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());
    const blob = mat(cv.blobFromImage(al, 1.0, new cv.Size(112, 112), new cv.Scalar(0, 0, 0, 0), true, false)); net.setInput(blob);
    const out = mat(net.forward()), f = Float32Array.from(out.data32F); let n = 0; for (const v of f) n += v * v; n = Math.sqrt(n) || 1;
    for (let i = 0; i < f.length; i++) f[i] /= n; quality.why = 'ok'; return f;
  } finally { del.forEach(m => m.delete && m.delete()); }
}

// Called every frame. Checks at most one person per interval; people not yet recognised go first.
// Identity is decided by VOTING over several checks, so one odd frame cannot hand a mascot to the wrong person.
export async function update(video, people, now, set, clear) {
  if (state.status !== 'ready' || busy || enrolBusy || now - lastRun < Math.max(F.intervalMs, lastDur * 4)) return;   // never use more than ~1/5 of the time: slow computers check less often
  const cand = people.filter(p => p.head && p.head.vis > 0.5 && p.head.s > 0.03 && (!p.user ? now - (p.faceTried || 0) > (p.faceGap || F.intervalMs) : now - (p.faceTried || 0) > F.recheckMs / 2));
  if (!cand.length) return;
  cand.sort((a, b) => (!!a.user - !!b.user) || (a.faceTried || 0) - (b.faceTried || 0));   // unrecognised first, then whoever was checked longest ago
  const p = cand[0]; busy = true; lastRun = now; p.faceTried = now; const t0 = performance.now();
  try {
    const d = describe(crop(video, p.head)); p.faceSeen = !!d; p.faceGap = d ? F.intervalMs : Math.min(F.unknownMaxMs, (p.faceGap || F.intervalMs) * 1.4);   // no usable face: look again less and less often
    if (d) {
      const m = match(d), v = (p.votes ||= []); p.lastDist = m ? m.s : null; p.rank = rank(d).join('  ');
      v.push({ u: m ? m.user : null, s: m ? m.s : null }); if (v.length > 6) v.shift();
      if (m && p.user === m.user) { p.confirmedAt = now; p.dist = m.s; p.viaBody = false; p.faceAt = now; }            // face matches the current owner: identity re-confirmed
      if (m && p.user !== m.user) {
        const same = v.slice(-3).filter(x => x.u === m.user).length, sure = m.s > F.instant;
        if (same >= F.votes || sure) set(p, m.user, m.s);
      }
      if (p.user && v.length >= 3 && v.slice(-3).every(x => x.u !== p.user)) { clear(p); p.votes = []; }   // three checks in a row say it is not them: remove the mascot
    }
  } catch (e) { console.warn('face check failed', e); }
  lastDur = performance.now() - t0; state.ms = Math.round(lastDur); busy = false;
}
// Clothing fallback: when a face cannot be read (turned away), colours of the torso keep or give the right mascot.
// Fingerprints are learned from face-confirmed people, so the first face match of the day also teaches the app what each user is wearing.
export function bodyUpdate(video, people, now, set, clear, holder) {
  const B = C.body; if (!B.enabled || state.status !== 'ready') return;
  for (const p of people) {
    if (!p.torso || now - (p.bodyTried || 0) < 300) continue; p.bodyTried = now;
    const h = look.sample(video, p.torso); if (!h) continue;
    if (p.user && !p.viaBody && p.faceAt && now - p.faceAt < 2500) { look.learn(p.user.id, h, now); continue; }     // face-confirmed: teach
    if (p.user && !p.viaBody) continue;                                                                           // face-owned: leave to the face
    const r = look.rank(h), a = r[0], b = r[1], v = (p.bvotes ||= []);
    const pick = a && a.s >= B.minSimilarity && (!b || a.s - b.s >= B.margin) ? C.users.find(u => u.id === a.id) : null;
    p.brank = r.map(x => x.id + ' ' + x.s.toFixed(2)).join('  ');
    v.push(pick ? pick.id : null); if (v.length > 4) v.shift();
    if (p.user && p.viaBody) {                                                                                     // body-owned: keep while colours still agree
      if (pick === p.user) p.confirmedAt = now; else if (v.length >= 3 && v.slice(-3).every(x => x !== p.user.id)) { clear(p); p.bvotes = []; }
    } else if (pick && v.filter(x => x === pick.id).length >= B.votes && !holder(pick)) { set(p, pick, a.s); p.bvotes = []; }
  }
}
// ---- guided camera enrolment: press E, then 1 or 2. Takes several samples while the person looks at the camera and turns a little. ----
const PROMPTS = ['Look at the camera', 'Look at the camera', 'Turn a little LEFT', 'Turn a little LEFT', 'Look at the camera', 'Turn a little RIGHT', 'Turn a little RIGHT', 'Look at the camera', 'Chin up a little', 'Chin down a little', 'Look at the camera', 'Smile', 'Look at the camera', 'Look at the camera'];
export async function guidedEnrol(video, getPerson, user, say) {
  if (state.status !== 'ready') return say('Face recognition is not ready yet');
  if (enrolBusy) return; enrolBusy = true; const e = extra(), mine = (e[user.id] = []); let got = 0, miss = 0;
  while (got < F.enrolCount && miss < 12) {
    say(`${user.name}: ${PROMPTS[got % PROMPTS.length]}  (${got}/${F.enrolCount})`);
    await new Promise(r => setTimeout(r, 550));
    const p = getPerson(); let d = null; try { d = p && p.head && p.head.vis > .5 ? describe(crop(video, p.head)) : null; } catch {}
    if (d) { mine.push(Array.from(d, v => +v.toFixed(4))); got++; const h = look.sample(video, p.torso); if (h) look.learn(user.id, h, performance.now(), true); } else miss++;   // also learns what they are wearing
  }
  try { localStorage.setItem(KEY, JSON.stringify(e)); } catch {}
  const entry = db.find(x => x.user.id === user.id); if (entry) entry.cam = mine.map(a => Float32Array.from(a));
  for (const p of getAll()) p.votes = [];
  enrolBusy = false; say(got >= 3 ? `Saved ${got} face samples for ${user.name}` : 'Could not see a face. Stand alone, face the camera and try again');
}
export const bindPeople = f => { getAll = f; };
export function clearEnrol() { look.forget(); try { localStorage.removeItem(KEY); } catch {} db.forEach(e => { e.cam = []; }); }
export function exportEnrol() { return JSON.stringify({ users: extra() }); }
export async function identify(person, video) { return person.user || null; }   // kept for interactions that need to know who someone is
