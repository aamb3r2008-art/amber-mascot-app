(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // js/config.js
  var seq = (dir, n) => Array.from({ length: n }, (_, i) => `assets/mascot/${dir}/${String(i).padStart(2, "0")}.png`);
  var DEFAULTS = {
    stage: { w: 1440, h: 960, bg: "assets/bg.png" },
    // 3:2
    facing: "right",
    // direction the sprite frames face
    // ---- mascot animations: add a new entry + frames folder, then play it by name ----
    animations: {
      idle: { frames: [seq("walk", 8)[0]], fps: 1, loop: true },
      walk: { frames: seq("walk", 8), fps: 10, loop: true }
      // run:      { frames: seq('run', 8),      fps: 14, loop: true },   // used automatically when companions run
      // highfive: { frames: seq('highfive', 8), fps: 10, loop: false },  // played by the 'meet' interaction
      // wave:     { frames: seq('wave', 4),     fps: 8,  loop: false },
    },
    // ---- who is who: each recognised user gets their own mascot (frames from assets/mascot/<folder>) ----
    mascots: {
      cat: { idle: { frames: [seq("walk", 8)[0]], fps: 1, loop: true }, walk: { frames: seq("walk", 8), fps: 10, loop: true } },
      robot: { idle: { frames: [seq("robot", 7)[0]], fps: 1, loop: true }, walk: { frames: seq("robot", 7), fps: 10, loop: true } }
    },
    users: [
      // only these people get a mascot. 'scale' sizes a mascot up or down.
      { id: "user1", name: "User 1", mascot: "cat", color: "#f472b6", scale: 1 },
      { id: "user2", name: "User 2", mascot: "robot", color: "#38bdf8", scale: 0.95 }
    ],
    face: {
      enabled: true,
      descriptors: "assets/faces/faces.json",
      models: "assets/models",
      lib: "assets/vendor/face-api.js",
      threshold: 0.42,
      // max face distance to count as a match once a user has camera samples (lower = stricter)
      thresholdPhoto: 0.36,
      // stricter limit while a user only has the saved photo (photo vs webcam differ a lot)
      photoPenalty: 0.06,
      // photo samples count as slightly farther than camera samples
      margin: 0.07,
      // best match must beat the other user by this much, otherwise nobody is chosen
      votes: 3,
      // a person must match the same user in this many of their last 4 checks (or one very close match)
      instant: 0.28,
      // distance under this = confident at once (needs camera samples)
      minFacePx: 60,
      // ignore faces smaller than this many camera pixels wide (too blurry to compare)
      yaw: [0.33, 0.67],
      // ignore faces turned too far sideways (nose position across the face: 0.5 = straight on)
      enrolCount: 14,
      // samples taken per user by the guided camera enrolment (press E, then 1 or 2)
      intervalMs: 150,
      // how often one person's face is checked
      recheckMs: 4e3,
      // re-verify an already-recognised person this often
      fallback: "order"
      // if face recognition cannot load: 'order' = first person gets user 1, next gets user 2; 'none' = no mascots
    },
    mascot: {
      heightRatio: 0.58,
      maxHeight: 0.45,
      followOffset: 0.45,
      side: "ahead",
      // side: 'ahead' = the side the person faces, 'behind' = the other side
      lerp: 6,
      walkSpeed: 30,
      runSpeed: 520,
      floorMinY: 0.5,
      floorMaxY: 1
    },
    // heightRatio = mascot height / person height
    // ---- interactions (see js/interactions/) ----
    meet: { trigger: 380, gap: 170, clip: "highfive", clipMs: 1600, cooldownMs: 6e3 },
    mystery: { img: "assets/accessory/mystery.png", hoverY: 110, showMs: 4e3, timeoutMs: 3e4 },
    wave: { windowMs: 1400, minSwings: 3, minAmp: 0.35 },
    // amplitude in shoulder-widths
    // ---- camera / tracking ----
    tracking: {
      maxPeople: 4,
      faceThreshold: 0.35,
      matchDist: 260,
      dropMs: 1200,
      smooth: 0.35,
      version: "0.10.14",
      wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
      pose: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
      selfie: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite"
      // backup cutout model
    },
    camera: { w: 1280, h: 720 },
    // requested camera size (more pixels = better face recognition at a distance)
    cutout: {
      enabled: false,
      // false = background + mascots only (real people stand in front of the screen). true = also show the camera cutout of each person.
      style: "video",
      glow: 22,
      glowColor: "#7dd3fc",
      lo: 0.35,
      hi: 0.65,
      invert: false
    },
    //  style: 'video' = real camera pixels, 'silhouette' = flat colour shape. glow = coloured rim (0 = off).
    people: { colors: ["#38bdf8", "#f472b6", "#fbbf24", "#4ade80", "#a78bfa", "#fb923c"] },
    // one colour per person on screen
    // invert: true only if the mask is the wrong way round and auto-detect misses it
    // show the real person on the office background; lo/hi soften the mask edge
    debug: false
    // press G to toggle
  };
  var merge = (a, b) => {
    for (const k in b) {
      if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k]) merge(a[k], b[k]);
      else a[k] = b[k];
    }
    return a;
  };
  var CONFIG = merge(DEFAULTS, typeof window !== "undefined" && window.MASCOT_SETTINGS || {});

  // js/assets.js
  async function load(C) {
    const srcs = /* @__PURE__ */ new Set([C.stage.bg, C.mystery.img]);
    [C.animations, ...Object.values(C.mascots)].forEach((set) => Object.values(set).forEach((a) => a.frames.forEach((f) => srcs.add(f))));
    const out = {};
    await Promise.all([...srcs].map((s) => new Promise((r) => {
      const i = new Image();
      i.onload = () => {
        out[s] = i;
        r();
      };
      i.onerror = () => {
        console.warn("missing asset", s);
        r();
      };
      i.src = s;
    })));
    return out;
  }

  // js/mascot.js
  var { w: W, h: H } = CONFIG.stage;
  var clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  var Mascot = class {
    constructor(person, user) {
      this.A = { ...CONFIG.animations, ...CONFIG.mascots[user.mascot] || {} };
      this.scale = user.scale || 1;
      this.p = person;
      this.x = person.x;
      this.y = person.feetY;
      this.h = Math.min(person.height * CONFIG.mascot.heightRatio, H * CONFIG.mascot.maxHeight) * this.scale;
      this.dir = 1;
      this.anim = "idle";
      this.t = 0;
      this.vx = 0;
      this.busy = false;
      this.hold = false;
      this.script = null;
    }
    play(name, { restart = false, onEnd = null } = {}) {
      if (!this.A[name]) return;
      if (this.anim !== name || restart) {
        this.anim = name;
        this.t = 0;
      }
      this.onEnd = onEnd;
    }
    followX() {
      const p = this.p, S = CONFIG.mascot, d = (S.side === "behind" ? -1 : 1) * p.dir * S.followOffset * p.height;
      let x = p.x + d;
      if (x < 60 || x > W - 60) x = p.x - d;
      return x;
    }
    goTo(x, y) {
      this.script = { x, y };
      this.busy = true;
    }
    // scripted move (running to a friend)
    release() {
      this.script = null;
      this.busy = false;
      this.hold = false;
    }
    get arrived() {
      return !!this.script && Math.hypot(this.script.x - this.x, this.script.y - this.y) < 6;
    }
    update(dt) {
      const p = this.p, S = CONFIG.mascot, A = this.A, ox = this.x;
      let tx = this.script ? this.script.x : this.followX();
      let ty = this.script ? this.script.y : p.feetY;
      tx = clamp(tx, 0, W);
      ty = clamp(ty, H * S.floorMinY, H * S.floorMaxY);
      if (this.script) {
        const d = Math.hypot(tx - this.x, ty - this.y), step2 = Math.min(d, S.runSpeed * dt);
        if (d > 0) {
          this.x += (tx - this.x) / d * step2;
          this.y += (ty - this.y) / d * step2;
        }
      } else {
        const k = 1 - Math.exp(-S.lerp * dt);
        this.x += (tx - this.x) * k;
        this.y += (ty - this.y) * k;
        this.h = Math.min(p.height * S.heightRatio, H * S.maxHeight) * this.scale;
      }
      this.vx = (this.x - ox) / dt;
      const moving = Math.abs(this.vx) > S.walkSpeed;
      if (moving) this.dir = Math.sign(this.vx);
      else if (!this.script && !this.hold) this.dir = p.dir;
      if (!this.hold) this.play(moving ? this.script && A.run ? "run" : "walk" : "idle");
      this.t += dt * (this.script && !A.run ? 1.8 : 1);
      const a = A[this.anim];
      if (!a.loop && this.onEnd && this.t * a.fps >= a.frames.length) {
        const cb = this.onEnd;
        this.onEnd = null;
        cb();
      }
    }
    draw(ctx2, imgs2) {
      const a = this.A[this.anim], n = a.frames.length, f = Math.floor(this.t * a.fps);
      const im = imgs2[a.frames[a.loop ? f % n : Math.min(f, n - 1)]];
      if (!im) return;
      const h = this.h, w = im.width / im.height * h;
      ctx2.fillStyle = "rgba(20,0,50,.35)";
      ctx2.beginPath();
      ctx2.ellipse(this.x, this.y, w * 0.38, h * 0.045, 0, 0, 7);
      ctx2.fill();
      ctx2.strokeStyle = this.p.color;
      ctx2.lineWidth = 4;
      ctx2.stroke();
      ctx2.save();
      ctx2.translate(this.x, this.y);
      ctx2.scale(this.dir * (CONFIG.facing === "right" ? 1 : -1), 1);
      ctx2.drawImage(im, -w / 2, -h, w, h);
      ctx2.restore();
    }
  };

  // js/gestures.js
  function detectWave(person, m, t) {
    const buf = person.waveBuf || (person.waveBuf = []), { windowMs, minSwings, minAmp } = CONFIG.wave;
    const w = m.wrists.filter((p) => p.y < m.shoulderY).sort((a, b) => a.y - b.y)[0];
    if (!w) {
      buf.length = 0;
      return false;
    }
    buf.push({ t, x: (w.x - m.cx) / m.sw });
    while (buf.length && t - buf[0].t > windowMs) buf.shift();
    let dir = 0, ext = buf[0].x, swings = 0;
    for (const b of buf) {
      const d = b.x - ext;
      if (dir <= 0 && d > minAmp) {
        dir = 1;
        swings++;
        ext = b.x;
      } else if (dir >= 0 && d < -minAmp) {
        dir = -1;
        swings++;
        ext = b.x;
      } else if (dir > 0 && b.x > ext || dir < 0 && b.x < ext) ext = b.x;
    }
    return swings >= minSwings;
  }

  // js/tracker.js
  var { w: W2, h: H2 } = CONFIG.stage;
  function toStage(l, v) {
    const s = Math.max(W2 / v.w, H2 / v.h);
    return { x: (1 - l.x) * v.w * s + (W2 - v.w * s) / 2, y: l.y * v.h * s + (H2 - v.h * s) / 2, vis: l.visibility ?? 1 };
  }
  function measure(pose, v) {
    const P = pose.map((l) => toStage(l, v));
    const hipY = (P[23].y + P[24].y) / 2, shY = (P[11].y + P[12].y) / 2, torso = Math.max(hipY - shY, 1);
    const legs = [27, 28].filter((i) => pose[i].visibility > 0.5 && pose[i].y > 0 && pose[i].y < 1.02).map((i) => P[i]);
    let feetY = legs.length ? Math.max(...legs.map((p) => p.y)) : hipY + torso * 1.9;
    feetY = Math.min(feetY, H2 * 0.98);
    const headY = Math.max(P[0].y - torso * 0.25, 0);
    return {
      cx: (P[23].x + P[24].x) / 2,
      feetY,
      headY,
      height: Math.max(feetY - headY, torso),
      pts: P,
      shoulderY: shY,
      sw: Math.abs(P[11].x - P[12].x) || 1,
      wrists: [P[15], P[16]].filter((p) => p.vis > 0.4),
      head: { x: pose[0].x, y: pose[0].y, s: Math.abs(pose[11].x - pose[12].x), vis: pose[0].visibility ?? 1, ears: Math.min(pose[7].visibility ?? 0, pose[8].visibility ?? 0) },
      // normalised camera coords, used to crop the face
      face: P[0].vis > 0.5 ? (P[0].x - (P[11].x + P[12].x) / 2) / (Math.abs(P[11].x - P[12].x) || 1) : 0
    };
  }
  var Person = class {
    clearUser() {
      this.user = null;
      this.mascot = null;
      this.votes = [];
    }
    setUser(user, dist2) {
      if (this.user === user) {
        this.dist = dist2;
        return;
      }
      this.user = user;
      this.color = user.color;
      this.dist = dist2;
      this.votes = [];
      this.mascot = new Mascot(this, user);
    }
    constructor(id, color) {
      this.id = id;
      this.color = color;
      this.vx = 0;
      this.dir = 1;
      this.face = 0;
      this.waving = false;
    }
    observe(m, t) {
      const k = CONFIG.tracking.smooth, dt = Math.max((t - (this.lastSeen || t - 33)) / 1e3, 1e-3);
      if (this.x === void 0) Object.assign(this, { x: m.cx, feetY: m.feetY, height: m.height });
      else {
        const nx = this.x + (m.cx - this.x) * k;
        this.vx += ((nx - this.x) / dt - this.vx) * 0.3;
        this.x = nx;
        this.feetY += (m.feetY - this.feetY) * k;
        this.height += (m.height - this.height) * k;
      }
      this.moving = Math.abs(this.vx) > CONFIG.mascot.walkSpeed;
      if (this.moving) this.dir = Math.sign(this.vx);
      this.face += (m.face - this.face) * 0.2;
      if (!this.moving && Math.abs(this.face) > CONFIG.tracking.faceThreshold) this.dir = Math.sign(this.face);
      this.pts = m.pts;
      this.head = m.head;
      this.det = m.idx;
      if (!this.born) this.born = t;
      this.lastSeen = t;
      this.waving = detectWave(this, m, t);
    }
  };
  var PeopleTracker = class {
    constructor() {
      __publicField(this, "people", []);
      __publicField(this, "nextId", 1);
      __publicField(this, "recent", []);
    }
    // recent = users whose person just left (so they get their mascot back instantly)
    update(meas, t) {
      meas = meas.filter((m) => m.height > H2 * 0.15).sort((a, b) => b.height - a.height);
      meas = meas.filter((m, i) => !meas.slice(0, i).some((k) => Math.abs(k.cx - m.cx) < W2 * 0.1));
      const used = /* @__PURE__ */ new Set();
      for (const m of meas) {
        let best = null, bd = CONFIG.tracking.matchDist;
        for (const p of this.people) {
          const d = Math.abs(p.x - m.cx);
          if (!used.has(p) && d < bd) {
            bd = d;
            best = p;
          }
        }
        if (!best) {
          const pal = CONFIG.people.colors, used2 = new Set(this.people.map((p) => p.color));
          best = new Person(this.nextId++, pal.find((c) => !used2.has(c)) || pal[0]);
          this.people.push(best);
        }
        const fresh = best.x === void 0;
        used.add(best);
        best.observe(m, t);
        if (fresh) this.inherit(best, m.cx, t);
      }
      for (const p of this.people) if (t - p.lastSeen >= CONFIG.tracking.dropMs && p.user) this.recent.push({ user: p.user, x: p.x, t });
      this.people = this.people.filter((p) => t - p.lastSeen < CONFIG.tracking.dropMs);
      this.recent = this.recent.filter((r) => t - r.t < 2500);
    }
    holder(user) {
      return this.people.find((p) => p.user === user);
    }
    inherit(p, x, t) {
      const r = this.recent.find((r2) => Math.abs(r2.x - x) < 260 && !this.holder(r2.user));
      if (r) {
        p.setUser(r.user, 0.5);
        this.recent = this.recent.filter((k) => k !== r);
      }
    }
  };

  // js/cutout.js
  var { w: W3, h: H3 } = CONFIG.stage;
  var K = CONFIG.cutout;
  var layers = [];
  var active = 0;
  var lastGood = performance.now();
  var stats = { coverage: 0, flipped: false, mode: "pose", reason: "" };
  var smooth = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  var clampI = (v, hi) => Math.min(hi, Math.max(0, Math.round(v)));
  function layer(k, mw, mh) {
    let L = layers[k];
    if (!L) {
      const c = document.createElement("canvas");
      L = layers[k] = { c, x: c.getContext("2d", { willReadFrequently: true }), img: null, cov: 0, color: K.glowColor };
    }
    if (L.c.width !== mw || L.c.height !== mh || !L.img) {
      L.c.width = mw;
      L.c.height = mh;
      L.img = L.x.createImageData(mw, mh);
    }
    return L;
  }
  var stat = (a) => {
    let mx = 0;
    for (let i = 0; i < a.length; i += 5) if (a[i] > mx) mx = a[i];
    return { mx, sc: mx > 1.5 ? 1 / 255 : mx > 0 && mx < 0.5 ? 1 / mx : 1 };
  };
  function fail(reason) {
    active = 0;
    stats.coverage = 0;
    stats.reason = reason;
  }
  function update(video2, masks, landmarks, colors, mode = "pose") {
    stats.mode = mode;
    if (!K.enabled) return fail("turned off in settings");
    if (!masks || !masks.length) return fail(mode === "pose" ? "pose model returned no masks" : "backup model returned no masks");
    const nP = landmarks ? landmarks.length : 0;
    if (!nP) {
      active = 0;
      stats.coverage = 0;
      return;
    }
    const mw = masks[0].width, mh = masks[0].height, n = mw * mh;
    const hip = (k) => {
      const L = landmarks[k];
      return L && L[23] && L[24] ? { x: (L[23].x + L[24].x) / 2, y: (L[23].y + L[24].y) / 2 } : null;
    };
    const at = (h) => clampI(h.y * mh, mh - 1) * mw + clampI(h.x * mw, mw - 1);
    const jobs = [];
    if (mode === "pose") {
      for (let k = 0; k < Math.min(masks.length, nP); k++) jobs.push({ k, a: masks[k].getAsFloat32Array(), owner: null });
    } else {
      let best = masks[masks.length - 1];
      if (masks.length > 1 && hip(0)) {
        let bv = -1;
        for (const m of masks) {
          const v = m.getAsFloat32Array()[at(hip(0))];
          if (v > bv) {
            bv = v;
            best = m;
          }
        }
      }
      const a = best.getAsFloat32Array(), centers = landmarks.map((_, k) => (hip(k) ? hip(k).x : 0.5) * mw), owner = new Uint8Array(mw);
      for (let x = 0; x < mw; x++) {
        let bk = 0, bd = 1e9;
        centers.forEach((c, k) => {
          const dd = Math.abs(c - x);
          if (dd < bd) {
            bd = dd;
            bk = k;
          }
        });
        owner[x] = bk;
      }
      for (let k = 0; k < nP; k++) jobs.push({ k, a, owner });
    }
    let total = 0, peak = 0;
    stats.flipped = false;
    for (const { k, a, owner } of jobs) {
      const { sc, mx } = stat(a);
      peak = Math.max(peak, mx);
      let sum = 0, cnt = 0;
      for (let i = 0; i < n; i += 7, cnt++) sum += a[i] * sc;
      let flip = !!K.invert;
      const h = hip(k);
      if (h && a[at(h)] * sc < 0.3 && sum / cnt > 0.5) flip = !flip;
      if (flip) stats.flipped = true;
      const L = layer(k, mw, mh), d = L.img.data;
      d.fill(0);
      let on = 0;
      for (let y = 0, i = 0; y < mh; y++) for (let x = 0; x < mw; x++, i++) {
        if (owner && owner[x] !== k) continue;
        const q = flip ? 1 - a[i] * sc : a[i] * sc, v = smooth((q - K.lo) / (K.hi - K.lo)) * 255;
        if (v > 0) {
          d[4 * i + 3] = v;
          if (v > 128) on++;
        }
      }
      L.cov = on / n;
      total += L.cov;
      L.color = colors && colors[k] || K.glowColor;
      L.x.globalCompositeOperation = "copy";
      L.x.putImageData(L.img, 0, 0);
      L.x.globalCompositeOperation = "source-in";
      if (K.style === "silhouette") {
        L.x.fillStyle = L.color + "cc";
        L.x.fillRect(0, 0, mw, mh);
      } else L.x.drawImage(video2, 0, 0, mw, mh);
      L.x.globalCompositeOperation = "source-over";
    }
    active = jobs.length;
    stats.coverage = total;
    if (total > 4e-3) {
      lastGood = performance.now();
      stats.reason = "";
    } else stats.reason = `masks are empty (peak value ${peak.toFixed(3)})`;
  }
  var failing = () => !K.enabled || performance.now() - lastGood > 800;
  function draw(ctx2) {
    if (!active || failing()) return;
    const mw = layers[0].c.width, mh = layers[0].c.height, s = Math.max(W3 / mw, H3 / mh), ox = (W3 - mw * s) / 2, oy = (H3 - mh * s) / 2;
    for (let k = 0; k < active; k++) {
      const L = layers[k];
      if (L.cov < 2e-3) continue;
      ctx2.save();
      ctx2.translate(ox + mw * s, oy);
      ctx2.scale(-s, s);
      if (K.glow) {
        ctx2.shadowColor = L.color;
        ctx2.shadowBlur = K.glow;
        ctx2.drawImage(L.c, 0, 0);
        ctx2.shadowBlur = K.glow * 0.3;
      }
      ctx2.drawImage(L.c, 0, 0);
      ctx2.restore();
    }
  }
  function drawFigures(ctx2, people) {
    for (const p of people) {
      const P = p.pts;
      if (!P) continue;
      const sw = Math.hypot(P[11].x - P[12].x, P[11].y - P[12].y) || 60;
      ctx2.save();
      ctx2.fillStyle = ctx2.strokeStyle = p.color + "99";
      ctx2.shadowColor = p.color;
      ctx2.shadowBlur = 24;
      ctx2.lineCap = ctx2.lineJoin = "round";
      ctx2.lineWidth = sw * 0.32;
      ctx2.beginPath();
      [11, 12, 24, 23].forEach((i, k) => k ? ctx2.lineTo(P[i].x, P[i].y) : ctx2.moveTo(P[i].x, P[i].y));
      ctx2.closePath();
      ctx2.fill();
      ctx2.stroke();
      for (const [a, b] of [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]]) {
        if (P[a].vis < 0.3 || P[b].vis < 0.3) continue;
        ctx2.beginPath();
        ctx2.moveTo(P[a].x, P[a].y);
        ctx2.lineTo(P[b].x, P[b].y);
        ctx2.stroke();
      }
      ctx2.beginPath();
      ctx2.arc(P[0].x, P[0].y - sw * 0.1, sw * 0.42, 0, 7);
      ctx2.fill();
      ctx2.restore();
    }
  }

  // js/face.js
  var F = CONFIG.face;
  var state = { status: "off", note: "" };
  var quality = { why: "", px: 0, yaw: 0 };
  var db = [];
  var busy = false;
  var lastRun = 0;
  var canvas = null;
  var KEY = "mascot.faceExtra";
  var loadScript = (src) => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = () => no(new Error("could not load " + src));
    document.head.appendChild(s);
  });
  var extra = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "{}");
    } catch {
      return {};
    }
  };
  async function init() {
    if (!F.enabled) return;
    state.status = "loading";
    try {
      if (!window.faceapi) await loadScript(F.lib);
      const fa = window.faceapi;
      await Promise.all([fa.nets.ssdMobilenetv1, fa.nets.faceLandmark68Net, fa.nets.faceRecognitionNet].map((n) => n.loadFromUri(F.models)));
      const saved = await (await fetch(F.descriptors)).json(), add = extra();
      db = CONFIG.users.map((u) => ({ user: u, photo: (saved.users[u.id] || []).map((a) => Float32Array.from(a)), cam: (add[u.id] || []).map((a) => Float32Array.from(a)) }));
      if (!db.some((d) => d.photo.length || d.cam.length)) throw new Error("no saved faces in " + F.descriptors);
      state.status = "ready";
    } catch (e) {
      console.warn("face recognition unavailable", e);
      state.status = "failed";
      state.note = e.message || String(e);
    }
  }
  var dist = (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      s += d * d;
    }
    return Math.sqrt(s);
  };
  var hasCam = (e) => e.cam.length >= 3;
  function match(desc) {
    const r = db.map((e) => {
      const cs = e.cam.map((s) => dist(s, desc)).sort((a, b) => a - b).slice(0, 3), dc = cs.length ? cs.reduce((a, b) => a + b) / cs.length : 9, dp = e.photo.length ? Math.min(...e.photo.map((s) => dist(s, desc))) + F.photoPenalty : 9;
      return { user: e.user, d: Math.min(dc, dp), limit: hasCam(e) ? F.threshold : F.thresholdPhoto };
    }).sort((a, b) => a.d - b.d);
    if (!r.length || r[0].d > r[0].limit) return null;
    if (r[1] && r[1].d - r[0].d < F.margin) return null;
    return r[0];
  }
  var rank = (desc) => db.map((e) => e.user.id + " " + Math.min(9, ...e.cam.map((s) => dist(s, desc)), ...e.photo.map((s) => dist(s, desc) + F.photoPenalty)).toFixed(2));
  function crop(video2, h) {
    const vw = video2.videoWidth, vh = video2.videoHeight, side = Math.max(110, Math.min(h.s * vw * 1.35, vh));
    const cx = h.x * vw, cy = h.y * vh - side * 0.08, sx = Math.max(0, Math.min(vw - side, cx - side / 2)), sy = Math.max(0, Math.min(vh - side, cy - side / 2));
    canvas || (canvas = document.createElement("canvas"));
    canvas.width = canvas.height = 320;
    lastSide = side;
    const x = canvas.getContext("2d", { willReadFrequently: true });
    x.drawImage(video2, sx, sy, side, side, 0, 0, 320, 320);
    return canvas;
  }
  var lastSide = 320;
  async function describe(source) {
    const fa = window.faceapi, r = await fa.detectSingleFace(source, new fa.SsdMobilenetv1Options({ minConfidence: 0.3 })).withFaceLandmarks().withFaceDescriptor();
    if (!r) {
      quality.why = "no face";
      return null;
    }
    const px = r.detection.box.width * lastSide / 320, L = r.landmarks.positions, yaw = (L[30].x - L[0].x) / (L[16].x - L[0].x);
    quality.px = Math.round(px);
    quality.yaw = +yaw.toFixed(2);
    if (px < F.minFacePx) {
      quality.why = `face too small (${Math.round(px)}px)`;
      return null;
    }
    if (yaw < F.yaw[0] || yaw > F.yaw[1]) {
      quality.why = "face turned sideways";
      return null;
    }
    quality.why = "ok";
    return r.descriptor;
  }
  async function update2(video2, people, now, set, clear) {
    if (state.status !== "ready" || busy || enrolBusy || now - lastRun < F.intervalMs) return;
    const cand = people.filter((p2) => p2.head && p2.head.vis > 0.5 && p2.head.s > 0.03 && (!p2.user ? now - (p2.faceTried || 0) > 400 : now - (p2.faceTried || 0) > F.recheckMs / 3));
    if (!cand.length) return;
    cand.sort((a, b) => !!a.user - !!b.user || (a.faceTried || 0) - (b.faceTried || 0));
    const p = cand[0];
    busy = true;
    lastRun = now;
    p.faceTried = now;
    try {
      const d = await describe(crop(video2, p.head));
      p.faceSeen = !!d;
      if (d) {
        const m = match(d), v = p.votes || (p.votes = []);
        p.lastDist = m ? m.d : null;
        p.rank = rank(d).join("  ");
        v.push({ u: m ? m.user : null, d: m ? m.d : null });
        if (v.length > 6) v.shift();
        if (m && p.user !== m.user) {
          const same = v.slice(-4).filter((x) => x.u === m.user).length, entry = db.find((e) => e.user === m.user), sure = hasCam(entry) && m.d < F.instant;
          if (same >= F.votes || sure) set(p, m.user, m.d);
        }
        if (p.user && v.length >= 3 && v.slice(-3).every((x) => x.u !== p.user)) {
          clear(p);
          p.votes = [];
        }
      }
    } catch (e) {
      console.warn("face check failed", e);
    }
    busy = false;
  }
  var enrolBusy = false;
  var PROMPTS = ["Look at the camera", "Look at the camera", "Turn a little LEFT", "Turn a little LEFT", "Look at the camera", "Turn a little RIGHT", "Turn a little RIGHT", "Look at the camera", "Chin up a little", "Chin down a little", "Look at the camera", "Smile", "Look at the camera", "Look at the camera"];
  async function guidedEnrol(video2, getPerson, user, say2) {
    if (state.status !== "ready") return say2("Face recognition is not ready yet");
    if (enrolBusy) return;
    enrolBusy = true;
    const e = extra(), mine = e[user.id] = [];
    let got = 0, miss = 0;
    while (got < F.enrolCount && miss < 12) {
      say2(`${user.name}: ${PROMPTS[got % PROMPTS.length]}  (${got}/${F.enrolCount})`);
      await new Promise((r) => setTimeout(r, 550));
      const p = getPerson();
      const d = p && p.head && p.head.vis > 0.5 ? await describe(crop(video2, p.head)).catch(() => null) : null;
      if (d) {
        mine.push(Array.from(d, (v) => +v.toFixed(4)));
        got++;
      } else miss++;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(e));
    } catch {
    }
    const entry = db.find((x) => x.user.id === user.id);
    if (entry) entry.cam = mine.map((a) => Float32Array.from(a));
    for (const p of getAll()) {
      p.votes = [];
    }
    enrolBusy = false;
    say2(got >= 3 ? `Saved ${got} face samples for ${user.name}` : "Could not see a face. Stand alone, face the camera and try again");
  }
  var getAll = () => [];
  var bindPeople = (f) => {
    getAll = f;
  };
  function clearEnrol() {
    try {
      localStorage.removeItem(KEY);
    } catch {
    }
    db.forEach((e) => {
      e.cam = [];
    });
  }
  function exportEnrol() {
    return JSON.stringify({ users: extra() });
  }

  // js/engine.js
  var reg = [];
  var active2 = /* @__PURE__ */ new Map();
  var cool = {};
  var register = (d) => reg.push(d);
  function update3(w) {
    for (const d of reg) if (!active2.has(d.id) && w.t >= (cool[d.id] || 0)) {
      const hit = d.canStart(w);
      if (hit) active2.set(d.id, { d, s: d.start?.(w, hit) || {} });
    }
    for (const [id, a] of active2) if (a.d.update(w, a.s)) {
      a.d.end?.(w, a.s);
      active2.delete(id);
      cool[id] = w.t + (a.d.cooldownMs || 0);
    }
  }
  var draw2 = (ctx2, w, imgs2) => active2.forEach((a) => a.d.draw?.(ctx2, w, a.s, imgs2));

  // js/interactions/meet.js
  register({
    id: "meet",
    cooldownMs: CONFIG.meet.cooldownMs,
    canStart(w) {
      const ps = w.people.filter((p) => p.mascot && !p.mascot.busy && w.t - p.born > 1500);
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++)
        if (Math.abs(ps[i].x - ps[j].x) < CONFIG.meet.trigger) return [ps[i], ps[j]];
    },
    start(w, [a, b]) {
      const [L, R] = a.x < b.x ? [a, b] : [b, a], mid = (L.mascot.x + R.mascot.x) / 2, y = (L.mascot.y + R.mascot.y) / 2, g = CONFIG.meet.gap / 2;
      L.mascot.goTo(mid - g, y);
      R.mascot.goTo(mid + g, y);
      return { L, R, phase: "run" };
    },
    update(w, s) {
      if (!w.people.includes(s.L) || !w.people.includes(s.R)) return true;
      if (s.phase === "run" && s.L.mascot.arrived && s.R.mascot.arrived) {
        s.phase = "act";
        s.t0 = w.t;
        s.L.mascot.dir = 1;
        s.R.mascot.dir = -1;
        for (const m of [s.L.mascot, s.R.mascot]) {
          m.hold = true;
          m.play(m.A[CONFIG.meet.clip] ? CONFIG.meet.clip : "idle", { restart: true });
        }
      }
      return s.phase === "act" && w.t - s.t0 > CONFIG.meet.clipMs;
    },
    end(w, s) {
      [s.L, s.R].forEach((p) => p.mascot.release());
      if (w.people.includes(s.L) && w.people.includes(s.R)) w.mystery = { a: s.L, b: s.R, born: w.t, revealed: false };
    }
  });

  // js/interactions/mystery.js
  var anchor = (w) => {
    const ps = [w.mystery.a, w.mystery.b].filter((p) => w.people.includes(p));
    if (!ps.length) return null;
    return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: Math.max(130, Math.min(...ps.map((p) => p.feetY - p.height)) - CONFIG.mystery.hoverY) };
  };
  register({
    id: "mystery",
    canStart: (w) => w.mystery && !w.mystery.revealed,
    update(w) {
      const m = w.mystery;
      if (!m || !anchor(w) || !m.revealed && w.t - m.born > CONFIG.mystery.timeoutMs) {
        w.mystery = null;
        return true;
      }
      if (!m.revealed && w.people.some((p) => p.waving)) {
        m.revealed = true;
        m.at = w.t;
      }
      if (m.revealed && w.t - m.at > CONFIG.mystery.showMs) {
        w.mystery = null;
        return true;
      }
    },
    draw(ctx2, w, s, imgs2) {
      const m = w.mystery, a = m && anchor(w);
      if (!a) return;
      const y = a.y + Math.sin(w.t / 300) * 6;
      ctx2.save();
      ctx2.translate(a.x, y);
      if (!m.revealed) {
        ctx2.shadowColor = "#c4b5fd";
        ctx2.shadowBlur = 30;
        ctx2.fillStyle = "#7c3aed";
        ctx2.beginPath();
        ctx2.roundRect(-45, -45, 90, 90, 18);
        ctx2.fill();
        ctx2.shadowBlur = 0;
        ctx2.fillStyle = "#fff";
        ctx2.font = "bold 60px system-ui";
        ctx2.textAlign = "center";
        ctx2.textBaseline = "middle";
        ctx2.fillText("?", 0, 4);
      } else {
        const k = Math.min(1, (w.t - m.at) / 400), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, im = imgs2[CONFIG.mystery.img];
        if (im) {
          const h = 210 * e;
          ctx2.drawImage(im, -h * im.width / im.height / 2, -h / 2, h * im.width / im.height, h);
        }
      }
      ctx2.restore();
    }
  });

  // js/main.js
  var canvas2 = document.getElementById("stage");
  var ctx = canvas2.getContext("2d");
  var video = document.getElementById("cam");
  var ui = document.getElementById("ui");
  var msg = document.getElementById("msg");
  var btn = document.getElementById("start");
  canvas2.width = CONFIG.stage.w;
  canvas2.height = CONFIG.stage.h;
  var debug = CONFIG.debug;
  var landmarker = null;
  var lastVT = -1;
  var last = 0;
  var imgs = {};
  var startedAt = 0;
  var lib = null;
  var fileset = null;
  var seg = null;
  var segTried = false;
  var segActive = false;
  var enrolling = false;
  var toast = "";
  var toastAt = 0;
  var say = (t) => {
    toast = t;
    toastAt = performance.now();
  };
  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === "g") debug = !debug;
    else if (k === "e") {
      enrolling = !enrolling;
      say(enrolling ? "Enrol: stand in view ALONE, then press 1 or 2 for that user" : "Enrol off");
    } else if (enrolling && /^[1-9]$/.test(k) && CONFIG.users[+k - 1]) {
      enrolling = false;
      guidedEnrol(video, () => [...tracker.people].sort((a, b) => b.height - a.height)[0], CONFIG.users[+k - 1], say);
    } else if (k === "c" && e.shiftKey) {
      clearEnrol();
      say("Camera face samples cleared");
    } else if (k === "x") {
      const u = URL.createObjectURL(new Blob([exportEnrol()], { type: "application/json" }));
      Object.assign(document.createElement("a"), { href: u, download: "faces-camera.json" }).click();
    }
  });
  window.__appReady = true;
  var tracker = new PeopleTracker();
  var world = { t: 0, dt: 0, people: [], mystery: null };
  bindPeople(() => tracker.people);
  async function step(label, fn) {
    msg.textContent = label + "\u2026";
    try {
      return await fn();
    } catch (e) {
      throw new Error(`${label} failed: ${e.message || e}`);
    }
  }
  async function startCamera() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
      throw new Error("the camera is blocked on this address. Open the app from its web address (https) or from the downloaded folder in Chrome or Edge.");
    const stream = await step("Opening camera", () => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: CONFIG.camera.w }, height: { ideal: CONFIG.camera.h }, facingMode: "user" } }));
    lib = await step("Loading tracking library", () => import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${CONFIG.tracking.version}/+esm`));
    fileset = await step("Loading tracking runtime", () => lib.FilesetResolver.forVisionTasks(CONFIG.tracking.wasm));
    const make = (delegate) => lib.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: CONFIG.tracking.pose, delegate },
      runningMode: "VIDEO",
      numPoses: CONFIG.tracking.maxPeople,
      outputSegmentationMasks: CONFIG.cutout.enabled
    });
    landmarker = await step("Loading pose model", async () => {
      try {
        return await make("GPU");
      } catch (e) {
        console.warn("GPU delegate failed, using CPU", e);
        return await make("CPU");
      }
    });
    video.srcObject = stream;
    await video.play();
    ui.classList.add("hidden");
    startedAt = performance.now();
    init();
  }
  async function initBackup() {
    const make = (delegate) => lib.ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: CONFIG.tracking.selfie, delegate },
      runningMode: "VIDEO",
      outputConfidenceMasks: true,
      outputCategoryMask: false
    });
    try {
      seg = await make("GPU").catch(() => make("CPU"));
      segActive = true;
    } catch (e) {
      console.warn("backup model failed", e);
      fail("backup model failed: " + (e.message || e));
    }
  }
  btn.onclick = () => startCamera().catch((e) => {
    console.error(e);
    msg.textContent = e.message + (window.top !== window ? " (embedded views often block the camera. Open the page in its own tab.)" : "");
    btn.textContent = "Try again";
    ui.classList.remove("hidden");
  });
  function hint(text) {
    ctx.save();
    ctx.font = "600 26px system-ui, sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(text).width + 48;
    ctx.fillStyle = "rgba(13,7,34,.8)";
    ctx.beginPath();
    ctx.roundRect(CONFIG.stage.w / 2 - w / 2, CONFIG.stage.h - 110, w, 56, 28);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(text, CONFIG.stage.w / 2, CONFIG.stage.h - 74);
    ctx.restore();
  }
  function frame(now) {
    const dt = Math.min((now - last) / 1e3 || 0.016, 0.1);
    last = now;
    if (landmarker && video.readyState >= 2 && video.currentTime !== lastVT) {
      lastVT = video.currentTime;
      const v = { w: video.videoWidth, h: video.videoHeight };
      landmarker.detectForVideo(video, now, (res) => {
        tracker.update(res.landmarks.map((l, i) => ({ ...measure(l, v), idx: i })), now);
        const colors = [];
        for (const p of tracker.people) if (p.lastSeen === now && p.det != null) colors[p.det] = p.color;
        try {
          if (segActive) seg.segmentForVideo(video, now, (r) => update(video, r.confidenceMasks, res.landmarks, colors, "seg"));
          else update(video, res.segmentationMasks, res.landmarks, colors, "pose");
        } catch (e) {
          console.warn("cutout error", e);
          fail("error: " + (e.message || e));
        }
      });
    }
    Object.assign(world, { t: now, dt, people: tracker.people });
    if (CONFIG.cutout.enabled && !segTried && startedAt && world.people.length && failing() && now - startedAt > 2500) {
      segTried = true;
      initBackup();
    }
    update2(video, world.people, now, (p, user, d) => {
      const h = tracker.holder(user);
      if (h && h !== p && now - h.lastSeen < 500) return;
      p.setUser(user, d);
    }, (p) => p.clearUser());
    if (state.status === "failed" && CONFIG.face.fallback === "order") {
      for (const p of world.people) if (!p.user) {
        const u = CONFIG.users.find((u2) => !tracker.holder(u2));
        if (u) p.setUser(u, 0);
      }
    }
    const owners = world.people.filter((p) => p.mascot);
    owners.forEach((p) => p.mascot.update(dt));
    update3(world);
    ctx.drawImage(imgs[CONFIG.stage.bg], 0, 0, CONFIG.stage.w, CONFIG.stage.h);
    draw(ctx);
    if (CONFIG.cutout.enabled && world.people.length && failing()) {
      drawFigures(ctx, world.people);
      hint(`Background removal off (${stats.reason || "no mask data"}). Showing outlines.`);
    }
    [...owners].sort((a, b) => a.mascot.y - b.mascot.y).forEach((p) => p.mascot.draw(ctx, imgs));
    draw2(ctx, world, imgs);
    if (state.status === "failed") hint(CONFIG.face.fallback === "order" ? "Face recognition unavailable (open the hosted page). Giving mascots out in order." : "Face recognition unavailable.");
    if (now - toastAt < 3500) hint(toast);
    if (startedAt && !world.people.length && now - startedAt > 3500) hint("No person detected. Step back so your whole body is in view.");
    if (debug) {
      ctx.fillStyle = "#fff";
      ctx.font = "20px monospace";
      ctx.textAlign = "left";
      ctx.fillText(`people ${world.people.length}  face ${state.status} (${quality.why} ${quality.px}px yaw ${quality.yaw}) cutout ${stats.mode} ${(stats.coverage * 100).toFixed(0)}%${stats.flipped ? " (flipped)" : ""}  ${stats.reason}`, 16, 30);
      world.people.forEach((p) => {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.strokeRect(p.x - 20, p.feetY - p.height, 40, p.height);
        ctx.fillStyle = "#fff";
        ctx.fillText(`#${p.id} ${p.user ? p.user.name + " d=" + p.dist.toFixed(2) : "unknown"} [${p.rank || "-"}] ${p.moving ? "walking" : "idle"}${p.waving ? " WAVE" : ""}`, p.x - 20, p.feetY - p.height - 6);
      });
    }
    requestAnimationFrame(frame);
  }
  load(CONFIG).then((i) => {
    imgs = i;
    requestAnimationFrame(frame);
  });
})();
