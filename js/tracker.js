import { CONFIG as C } from './config.js';
import { Mascot } from './mascot.js';
import { detectWave } from './gestures.js';
const { w: W, h: H } = C.stage;

// camera (normalised, mirrored selfie view) -> stage pixels, "cover" fit
function toStage(l, v) {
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
           sw: Math.abs(P[11].x - P[12].x) || 1, wrists: [P[15], P[16]].filter(p => p.vis > .4),
           face: P[0].vis > .5 ? (P[0].x - (P[11].x + P[12].x) / 2) / (Math.abs(P[11].x - P[12].x) || 1) : 0 };   // nose offset from shoulders: which way the head points
}

class Person {
  constructor(id, color) { this.id = id; this.color = color; this.vx = 0; this.dir = 1; this.face = 0; this.waving = false; }
  observe(m, t) {
    const k = C.tracking.smooth, dt = Math.max((t - (this.lastSeen || t - 33)) / 1000, .001);
    if (!this.mascot) { Object.assign(this, { x: m.cx, feetY: m.feetY, height: m.height }); this.mascot = new Mascot(this); }
    else {
      const nx = this.x + (m.cx - this.x) * k;
      this.vx += ((nx - this.x) / dt - this.vx) * .3; this.x = nx;
      this.feetY += (m.feetY - this.feetY) * k; this.height += (m.height - this.height) * k;
    }
    this.moving = Math.abs(this.vx) > C.mascot.walkSpeed;
    if (this.moving) this.dir = Math.sign(this.vx);                       // walking: the direction of travel
    this.face += (m.face - this.face) * .2;
    if (!this.moving && Math.abs(this.face) > C.tracking.faceThreshold) this.dir = Math.sign(this.face);   // standing: the way the head points
    this.pts = m.pts; this.det = m.idx; if (!this.born) this.born = t;
    this.lastSeen = t; this.waving = detectWave(this, m, t);
  }
}

export class PeopleTracker {
  people = []; nextId = 1;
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
      used.add(best); best.observe(m, t);
    }
    this.people = this.people.filter(p => t - p.lastSeen < C.tracking.dropMs);
  }
}
