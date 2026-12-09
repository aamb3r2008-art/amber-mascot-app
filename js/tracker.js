import { CONFIG as C } from './config.js';
import { Mascot } from './mascot.js';
import { detectWave } from './gestures.js';
const { w: W, h: H } = C.stage;

// camera (normalised, mirrored selfie view) -> stage pixels, "cover" fit
export function toStage(l, v) {
  const s = Math.max(W / v.w, H / v.h);
  return { x: (1 - l.x) * v.w * s + (W - v.w * s) / 2, y: l.y * v.h * s + (H - v.h * s) / 2, vis: l.visibility ?? 1 };
}
// MediaPipe pose landmarks -> a simple "measurement" the rest of the app uses
export function measure(pose, v) {
  const P = pose.map(l => toStage(l, v));
  const hipY = (P[23].y + P[24].y) / 2, shY = (P[11].y + P[12].y) / 2, torso = Math.max(hipY - shY, 1);
  const legs = [27, 28].filter(i => pose[i].visibility > .5 && pose[i].y > 0 && pose[i].y < 1.02).map(i => P[i]);   // ignore ankles the model guessed outside the frame
  let feetY = legs.length ? Math.max(...legs.map(p => p.y)) : hipY + torso * 1.9;   // estimate if legs are out of frame
  feetY = Math.min(feetY, H * 0.98);
  const headY = Math.max(P[0].y - torso * .25, 0);
  return { cx: (P[23].x + P[24].x) / 2, feetY, headY, height: Math.max(feetY - headY, torso), pts: P, shoulderY: shY,
           sw: Math.abs(P[11].x - P[12].x) || 1, torsoLen: torso, wrists: [P[15], P[16]].filter(p => p.vis > .4), arms: [{ w: P[15], e: P[13] }, { w: P[16], e: P[14] }],
           torso: ([11, 12, 23, 24].every(i => (pose[i].visibility ?? 1) > .5) ? (() => { const xs = [pose[11].x, pose[12].x], x0 = Math.min(...xs), x1 = Math.max(...xs), sy = (pose[11].y + pose[12].y) / 2, hy = (pose[23].y + pose[24].y) / 2, tl = hy - sy, w = Math.max(x1 - x0, 0.02), cx = (x0 + x1) / 2; return tl > 0.05 ? { x1: cx - w * 0.3, x2: cx + w * 0.3, y1: sy + tl * 0.2, y2: hy - tl * 0.1 } : null; })() : null),
           head: { x: pose[0].x, y: pose[0].y, t: Math.max(((pose[23].y + pose[24].y) - (pose[11].y + pose[12].y)) / 2, 0), s: Math.abs(pose[11].x - pose[12].x), vis: pose[0].visibility ?? 1, ears: Math.min(pose[7].visibility ?? 0, pose[8].visibility ?? 0) },   // normalised camera coords, used to crop the face
           face: P[0].vis > .5 ? (P[0].x - (P[11].x + P[12].x) / 2) / (Math.abs(P[11].x - P[12].x) || 1) : 0 };   // nose offset from shoulders: which way the head points
}

class Person {
  clearUser() { this.user = null; this.mascot = null; this.votes = []; }
  setUser(user, dist) {                       // recognised: this person now owns that user's mascot (appears straight away)
    if (this.user === user) { this.dist = dist; return; }
    this.user = user; this.color = user.color; this.dist = dist; this.votes = []; this.confirmedAt = performance.now();
    this.mascot = new Mascot(this, user);
  }
  constructor(id, color) { this.id = id; this.color = color; this.vx = 0; this.dir = 1; this.face = 0; this.waving = false; }
  observe(m, t) {
    const k = C.tracking.smooth, dt = Math.max((t - (this.lastSeen || t - 33)) / 1000, .001);
    if (this.x === undefined) Object.assign(this, { x: m.cx, feetY: m.feetY, height: m.height });
    else {
      const nx = this.x + (m.cx - this.x) * k;
      this.vx += ((nx - this.x) / dt - this.vx) * .3; this.x = nx;
      this.feetY += (m.feetY - this.feetY) * k; this.height += (m.height - this.height) * k;
    }
    this.moving = Math.abs(this.vx) > C.mascot.walkSpeed;
    if (this.moving) this.dir = Math.sign(this.vx);                       // walking: the direction of travel
    this.face += (m.face - this.face) * .2;
    if (!this.moving && Math.abs(this.face) > C.tracking.faceThreshold) this.dir = Math.sign(this.face);   // standing: the way the head points
    this.pts = m.pts; this.head = m.head; this.torso = m.torso; this.det = m.idx; if (!this.born) this.born = t;
    this.lastSeen = t; if (detectWave(this, m, t) || (typeof window !== 'undefined' && window.__forceWave)) this.waveUntil = t + C.wave.holdMs;   // __forceWave: test hook
    this.waving = t < (this.waveUntil || 0);                                                                         // stays true briefly so a flickering detection still counts
  }
}

export class PeopleTracker {
  people = []; nextId = 1; recent = [];       // recent = users whose person just left (so they get their mascot back instantly)
  update(meas, t) {                       // nearest-neighbour ID matching on x
    meas = meas.filter(m => m.height > H * 0.15).sort((a, b) => b.height - a.height);          // drop tiny false detections
    meas = meas.filter((m, i) => !meas.slice(0, i).some(k => Math.abs(k.cx - m.cx) < W * 0.10)); // two detections of one body count once
    const used = new Set();
    for (const m of meas) {
      let best = null, bd = C.tracking.matchDist;
      for (const p of this.people) { const d = Math.abs(p.x - m.cx); if (!used.has(p) && d < bd) { bd = d; best = p; } }
      if (!best) {                                         // new person: take the first palette colour nobody else is using
        const pal = C.people.colors, used = new Set(this.people.map(p => p.color));
        best = new Person(this.nextId++, pal.find(c => !used.has(c)) || pal[0]); this.people.push(best);
      }
      const fresh = best.x === undefined;
      used.add(best); best.observe(m, t);
      if (fresh) this.inherit(best, m.cx, t);
    }
    for (const p of this.people) if (t - p.lastSeen >= C.tracking.dropMs && p.user) this.recent.push({ user: p.user, x: p.x, t });
    this.people = this.people.filter(p => t - p.lastSeen < C.tracking.dropMs);
    this.recent = this.recent.filter(r => t - r.t < 2500);
  }
  holder(user) { return this.people.find(p => p.user === user); }
  inherit(p, x, t) {                           // a new track appearing where a recognised person just disappeared is that person
    const r = this.recent.find(r => Math.abs(r.x - x) < 260 && !this.holder(r.user));
    if (r) { p.setUser(r.user, 0.5); p.confirmedAt = t - C.face.holdMs + 2500;   // provisional: must be confirmed by a face match within 2.5 s
      this.recent = this.recent.filter(k => k !== r); }
  }
}
