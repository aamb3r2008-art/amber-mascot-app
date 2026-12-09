import { CONFIG as C } from './config.js';
const { w: W, h: H } = C.stage, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Mascot {
  constructor(person, user) {
    this.A = { ...C.animations, ...(C.mascots[user.mascot] || {}) }; this.scale = user.scale || 1;   // this user's own animation set
    this.p = person; this.x = person.x; this.y = this.floorY(person.feetY); this.h = this.size();
    this.dir = 1; this.anim = 'idle'; this.t = 0; this.vx = 0; this.busy = false; this.hold = false; this.script = null; this.waveFlip = false;
  }
  play(name, { restart = false, onEnd = null } = {}) {       // interactions call this
    if (!this.A[name]) return;
    if (this.anim !== name || restart) { this.anim = name; this.t = 0; } this.onEnd = onEnd;
  }
  floorY(y) { const F = C.mascot.fixed; return F && F.enabled ? F.y * H : y; }              // one shared floor line (depth) for every mascot
  size() { const F = C.mascot.fixed, p = this.p; return (F && F.enabled ? F.height * H : Math.min(p.height * C.mascot.heightRatio, H * C.mascot.maxHeight)) * this.scale; }
  followX() {                                                  // beside the legs, on the side the person faces
    const p = this.p, S = C.mascot, d = (S.side === 'behind' ? -1 : 1) * p.dir * S.followOffset * p.height;
    let x = p.x + d; if (x < 60 || x > W - 60) x = p.x - d;      // no room: use the other side
    return x;
  }
  goTo(x, y, h) { this.script = { x, y, h }; this.busy = true; }   // h (optional): size to ease to while running, so both mascots share one plane    // scripted move (running to a friend)
  release() { this.script = null; this.busy = false; this.hold = false; this.waveFlip = false; }
  get arrived() { return !!this.script && Math.hypot(this.script.x - this.x, this.script.y - this.y) < 6; }

  update(dt) {
    const p = this.p, S = C.mascot, A = this.A, ox = this.x;
    let tx = this.script ? this.script.x : this.followX();
    let ty = this.script ? this.script.y : this.floorY(p.feetY);
    tx = clamp(tx, 0, W); if (!(S.fixed && S.fixed.enabled)) ty = clamp(ty, H * S.floorMinY, H * S.floorMaxY);
    if (this.script) {
      const d = Math.hypot(tx - this.x, ty - this.y), step = Math.min(d, S.runSpeed * dt);
      if (d > 0) { this.x += (tx - this.x) / d * step; this.y += (ty - this.y) / d * step; }
      if (this.script.h) this.h += (this.script.h - this.h) * (1 - Math.exp(-S.lerp * dt));
    } else { const k = 1 - Math.exp(-S.lerp * dt); this.x += (tx - this.x) * k; this.y += (ty - this.y) * k; this.h += (this.size() - this.h) * k; }
    this.vx = (this.x - ox) / dt;
    const moving = Math.abs(this.vx) > S.walkSpeed;
    if (moving) this.dir = Math.sign(this.vx); else if (!this.script && !this.hold) this.dir = p.dir;
    if (!this.hold) this.play(moving ? (this.script && A.run ? 'run' : 'walk') : 'idle');
    this.t += dt * (this.script && !A.run ? 1.8 : 1);         // fake "run" by speeding up walk until a run clip exists
    const a = A[this.anim];
    if (!a.loop && this.onEnd && this.t * a.fps >= a.frames.length) { const cb = this.onEnd; this.onEnd = null; cb(); }
  }
  draw(ctx, imgs) {
    const a = this.A[this.anim], n = a.frames.length, f = Math.floor(this.t * a.fps);
    const im = imgs[a.frames[a.loop ? f % n : Math.min(f, n - 1)]]; if (!im) return;
    const h = this.h, w = im.width / im.height * h;
    ctx.fillStyle = 'rgba(20,0,50,.35)'; ctx.beginPath(); ctx.ellipse(this.x, this.y, w * .38, h * .045, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = this.p.color; ctx.lineWidth = 4; ctx.stroke();   // ring = which person this mascot belongs to
    ctx.save(); ctx.translate(this.x, this.y); ctx.scale(a.noFlip ? (this.waveFlip ? -1 : 1) : this.dir * (C.facing === 'right' ? 1 : -1), 1);   // noFlip clips (waving) always face the camera
    ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
  }
}
