(() => {
  // js/config.js
  var seq = (dir, n) => Array.from({ length: n }, (_, i) => `assets/mascot/${dir}/${String(i).padStart(2, "0")}.png`);
  var files = (dir, n, ext = "webp") => Array.from({ length: n }, (_, i) => `assets/${dir}/${String(i).padStart(2, "0")}.${ext}`);
  var pick = (dir, idx) => idx.map((i) => `assets/mascot/${dir}/${String(i).padStart(2, "0")}.png`);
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
      cat: {
        idle: { frames: [seq("walk", 8)[0]], fps: 1, loop: true },
        walk: { frames: seq("walk", 8), fps: 10, loop: true },
        wave: { frames: pick("cat_wave", [0, 1, 2, 1, 0, 1]), fps: 7.5, loop: true, noFlip: true }
      },
      // wave frames face the camera, so they are never mirrored
      robot: {
        idle: { frames: [seq("robot", 7)[0]], fps: 1, loop: true },
        walk: { frames: seq("robot", 7), fps: 10, loop: true },
        wave: { frames: pick("robot_wave", [0, 1, 2, 3, 2, 1]), fps: 7.5, loop: true, noFlip: true }
      }
    },
    users: [
      // only these people get a mascot. 'scale' sizes a mascot up or down.
      { id: "user1", name: "User 1", mascot: "cat", color: "#f472b6", scale: 1 },
      { id: "user2", name: "User 2", mascot: "robot", color: "#38bdf8", scale: 1 }
    ],
    face: {
      enabled: true,
      opencv: "assets/vendor/opencv.js",
      // OpenCV.js (runs YuNet + SFace in the browser)
      yunet: "assets/models/face_detection_yunet_2023mar.onnx",
      // YuNet: finds the face and 5 landmarks
      sface: "assets/models/face_recognition_sface_2021dec.onnx",
      // SFace: turns an aligned face into 128 numbers
      descriptors: "assets/faces/faces-sface.json",
      // saved faces (numbers only, no photos)
      // similarity is cosine similarity: 1.0 = identical, ~0 = different people. OpenCV's own cut-off is 0.363.
      minSimilarity: 0.5,
      // needed to count as a match once a user has camera samples
      minSimilarityPhoto: 0.4,
      // needed while a user only has the saved photo
      photoPenalty: 0.03,
      // photo samples count as slightly less similar than camera samples
      margin: 0.12,
      // best user must beat the other user by this much, otherwise nobody is chosen
      holdMs: 8e3,
      // a mascot disappears if the face has not matched its user for this long (face turned away, or a stranger). 0 = keep until the person is lost
      votes: 2,
      // a person must match the same user in this many of their last 3 checks (or one strong match)
      instant: 0.55,
      // similarity above this = confident at once (strangers score about 0.1-0.2)
      minDetect: 0.6,
      // YuNet face confidence needed
      minFacePx: 36,
      // ignore faces smaller than this many camera pixels wide (lower = recognised earlier, further away)
      yaw: [-1, 2],
      // ignore faces turned too far sideways (nose position between the eyes: 0.5 = straight on)
      enrolCount: 14,
      // samples taken per user by the guided camera enrolment (press E, then 1 or 2)
      intervalMs: 150,
      unknownMaxMs: 1500,
      // how often one person's face is checked
      recheckMs: 4e3,
      // re-verify an already-recognised person this often
      fallback: "order"
      // if face recognition cannot load: 'order' = first person gets user 1, next gets user 2; 'none' = no mascots
    },
    body: {
      // clothing-colour fallback: keeps/gives a mascot while the face is turned away
      enabled: true,
      hours: 12,
      // fingerprints expire after this many hours (clothes change daily)
      minSimilarity: 0.55,
      margin: 0.15,
      votes: 3
      // colour overlap 0..1; best user must lead the other by margin; 3 of the last 4 checks agree
    },
    mascot: {
      fixed: { enabled: true, height: 0.52, y: 0.97 },
      // ALWAYS the same size and floor line for every mascot (fractions of the stage height); only x follows the person. enabled:false = size/depth follow each person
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
    // bothUsers: true = as soon as BOTH registered users are in frame (any distance) their mascots run to the middle and wave.
    //   It plays once per visit: it re-arms when either user leaves the frame. false = old behaviour (any two people closer than 'trigger' px).
    meet: {
      bothUsers: true,
      trigger: 380,
      gap: 370,
      clip: "wave",
      cooldownMs: 0,
      settleMs: 800,
      passMargin: 60,
      // mascots wave until the users have crossed by this many px; they then return to following their user
      maxMs: 0
    },
    // optional safety limit in ms (0 = wait as long as it takes)
    // The star: 3 s after the mascots start waving, an idle star appears above them. When a person waves at it (gesture detection, either user),
    // it shakes, bursts into confetti and reveals the accessory. Pieces: star idle/shake frames, confetti frames, accessory image.
    mystery: {
      enabled: true,
      afterMs: 2e3,
      shakeMs: 1800,
      showMs: 5e3,
      timeoutMs: 45e3,
      hint: true,
      starSize: 210,
      burstSize: 620,
      accessorySize: 320,
      armMs: 600,
      idle: { frames: files("star/idle", 48), fps: 24 },
      shake: { frames: files("star/shake", 36), fps: 30 },
      confetti: { frames: files("confetti", 48), fps: 30 },
      img: "assets/accessory/goggles.png"
    },
    hands: { enabled: true, numHands: 4, intervalMs: 60, minAmp: 0.12, minSwings: 3, windowMs: 3e3 },
    // MediaPipe GestureRecognizer: hand swing is measured in hand-lengths (lower minAmp = more sensitive)
    wave: { windowMs: 2e3, minSwings: 3, minAmp: 0.12, holdMs: 700, holdUpMs: 900 },
    // minAmp = side-to-side swing of the hand in shoulder-widths; lower = more sensitive
    // ---- camera / tracking ----
    tracking: {
      maxPeople: 3,
      faceThreshold: 0.35,
      matchDist: 260,
      dropMs: 1200,
      smooth: 0.35,
      version: "0.10.14",
      wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
      pose: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
      gesture: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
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
    const srcs = /* @__PURE__ */ new Set([C.stage.bg, C.mystery.img, ...C.mystery.idle.frames, ...C.mystery.shake.frames, ...C.mystery.confetti.frames]);
    [C.animations, ...Object.values(C.mascots)].forEach((set) => Object.values(set).forEach((a) => a.frames.forEach((f) => srcs.add(f))));
    const out = {};
    await Promise.all([...srcs].map((s) => new Promise((r) => {
      const i = new Image();
      i.onload = () => {
        if (!window.createImageBitmap) {
          out[s] = i;
          r();
          return;
        }
        createImageBitmap(i).then((b) => {
          out[s] = b;
          r();
        }, () => {
          out[s] = i;
          r();
        });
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
      this.y = this.floorY(person.feetY);
      this.h = this.size();
      this.dir = 1;
      this.anim = "idle";
      this.t = 0;
      this.vx = 0;
      this.busy = false;
      this.hold = false;
      this.script = null;
      this.waveFlip = false;
    }
    play(name, { restart = false, onEnd = null } = {}) {
      if (!this.A[name]) return;
      if (this.anim !== name || restart) {
        this.anim = name;
        this.t = 0;
      }
      this.onEnd = onEnd;
    }
    floorY(y) {
      const F2 = CONFIG.mascot.fixed;
      return F2 && F2.enabled ? F2.y * H : y;
    }
    // one shared floor line (depth) for every mascot
    size() {
      const F2 = CONFIG.mascot.fixed, p = this.p;
      return (F2 && F2.enabled ? F2.height * H : Math.min(p.height * CONFIG.mascot.heightRatio, H * CONFIG.mascot.maxHeight)) * this.scale;
    }
    followX() {
      const p = this.p, S = CONFIG.mascot, d2 = (S.side === "behind" ? -1 : 1) * p.dir * S.followOffset * p.height;
      let x = p.x + d2;
      if (x < 60 || x > W - 60) x = p.x - d2;
      return x;
    }
    goTo(x, y, h) {
      this.script = { x, y, h };
      this.busy = true;
    }
    // h (optional): size to ease to while running, so both mascots share one plane    // scripted move (running to a friend)
    release() {
      this.script = null;
      this.busy = false;
      this.hold = false;
      this.waveFlip = false;
    }
    get arrived() {
      return !!this.script && Math.hypot(this.script.x - this.x, this.script.y - this.y) < 6;
    }
    update(dt) {
      const p = this.p, S = CONFIG.mascot, A = this.A, ox = this.x;
      let tx = this.script ? this.script.x : this.followX();
      let ty = this.script ? this.script.y : this.floorY(p.feetY);
      tx = clamp(tx, 0, W);
      if (!(S.fixed && S.fixed.enabled)) ty = clamp(ty, H * S.floorMinY, H * S.floorMaxY);
      if (this.script) {
        const d2 = Math.hypot(tx - this.x, ty - this.y), step2 = Math.min(d2, S.runSpeed * dt);
        if (d2 > 0) {
          this.x += (tx - this.x) / d2 * step2;
          this.y += (ty - this.y) / d2 * step2;
        }
        if (this.script.h) this.h += (this.script.h - this.h) * (1 - Math.exp(-S.lerp * dt));
      } else {
        const k = 1 - Math.exp(-S.lerp * dt);
        this.x += (tx - this.x) * k;
        this.y += (ty - this.y) * k;
        this.h += (this.size() - this.h) * k;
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
      ctx2.scale(a.noFlip ? this.waveFlip ? -1 : 1 : this.dir * (CONFIG.facing === "right" ? 1 : -1), 1);
      ctx2.drawImage(im, -w / 2, -h, w, h);
      ctx2.restore();
    }
  };

  // js/gestures.js
  function detectWave(person, m, t) {
    const bufs = person.waveBuf ||= [[], []], { windowMs, minSwings, minAmp } = CONFIG.wave;
    const scale = Math.max(m.sw, 0.45 * (m.torsoLen || 0), 1);
    let any = false;
    person.waveInfo = [];
    (m.arms || []).forEach((a, i) => {
      const buf = bufs[i], w = a.w, e = a.e, wv = (w.vis ?? 1) > 0.3, ev = (e.vis ?? 1) > 0.3;
      const tl = m.torsoLen || scale, raised = wv && (w.y < m.shoulderY + 0.55 * tl || ev && w.y < e.y - 0.1 * scale);
      const high = wv && w.y < m.shoulderY - 0.05 * scale;
      const up = person.upSince ||= [0, 0];
      if (high) {
        up[i] ||= t;
        if (CONFIG.wave.holdUpMs && t - up[i] > CONFIG.wave.holdUpMs) any = true;
      } else up[i] = 0;
      if (!raised) {
        buf.length = 0;
        person.waveInfo[i] = wv ? "down" : "unseen";
        return;
      }
      buf.push({ t, x: (w.x - (ev ? e.x : m.cx)) / scale });
      while (buf.length && t - buf[0].t > windowMs) buf.shift();
      let dir = 0, ext = buf[0].x, swings2 = 0;
      for (const b of buf) {
        const d2 = b.x - ext;
        if (dir <= 0 && d2 > minAmp) {
          dir = 1;
          swings2++;
          ext = b.x;
        } else if (dir >= 0 && d2 < -minAmp) {
          dir = -1;
          swings2++;
          ext = b.x;
        } else if (dir > 0 && b.x > ext || dir < 0 && b.x < ext) ext = b.x;
      }
      person.waveInfo[i] = `${high ? "high" : "up"} ${swings2}/${minSwings}`;
      if (swings2 >= minSwings) any = true;
    });
    return any;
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
      torsoLen: torso,
      wrists: [P[15], P[16]].filter((p) => p.vis > 0.4),
      arms: [{ w: P[15], e: P[13] }, { w: P[16], e: P[14] }],
      torso: [11, 12, 23, 24].every((i) => (pose[i].visibility ?? 1) > 0.5) ? (() => {
        const xs = [pose[11].x, pose[12].x], x0 = Math.min(...xs), x1 = Math.max(...xs), sy = (pose[11].y + pose[12].y) / 2, hy = (pose[23].y + pose[24].y) / 2, tl = hy - sy, w = Math.max(x1 - x0, 0.02), cx = (x0 + x1) / 2;
        return tl > 0.05 ? { x1: cx - w * 0.3, x2: cx + w * 0.3, y1: sy + tl * 0.2, y2: hy - tl * 0.1 } : null;
      })() : null,
      head: { x: pose[0].x, y: pose[0].y, t: Math.max((pose[23].y + pose[24].y - (pose[11].y + pose[12].y)) / 2, 0), s: Math.abs(pose[11].x - pose[12].x), vis: pose[0].visibility ?? 1, ears: Math.min(pose[7].visibility ?? 0, pose[8].visibility ?? 0) },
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
    setUser(user, dist) {
      if (this.user === user) {
        this.dist = dist;
        return;
      }
      this.user = user;
      this.color = user.color;
      this.dist = dist;
      this.votes = [];
      this.confirmedAt = performance.now();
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
      this.torso = m.torso;
      this.det = m.idx;
      if (!this.born) this.born = t;
      this.lastSeen = t;
      if (detectWave(this, m, t) || typeof window !== "undefined" && window.__forceWave) this.waveUntil = t + CONFIG.wave.holdMs;
      this.waving = t < (this.waveUntil || 0);
    }
  };
  var PeopleTracker = class {
    people = [];
    nextId = 1;
    recent = [];
    // recent = users whose person just left (so they get their mascot back instantly)
    update(meas, t) {
      meas = meas.filter((m) => m.height > H2 * 0.15).sort((a, b) => b.height - a.height);
      meas = meas.filter((m, i) => !meas.slice(0, i).some((k) => Math.abs(k.cx - m.cx) < W2 * 0.1));
      const used = /* @__PURE__ */ new Set();
      for (const m of meas) {
        let best = null, bd = CONFIG.tracking.matchDist;
        for (const p of this.people) {
          const d2 = Math.abs(p.x - m.cx);
          if (!used.has(p) && d2 < bd) {
            bd = d2;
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
        p.confirmedAt = t - CONFIG.face.holdMs + 2500;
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
      const L = layer(k, mw, mh), d2 = L.img.data;
      d2.fill(0);
      let on = 0;
      for (let y = 0, i = 0; y < mh; y++) for (let x = 0; x < mw; x++, i++) {
        if (owner && owner[x] !== k) continue;
        const q = flip ? 1 - a[i] * sc : a[i] * sc, v = smooth((q - K.lo) / (K.hi - K.lo)) * 255;
        if (v > 0) {
          d2[4 * i + 3] = v;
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

  // js/appearance.js
  var KEY = "mascot.appearance";
  var N = 29;
  var canvas = null;
  var learned = null;
  var savedAt = 0;
  var load2 = () => {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || "{}");
      return o;
    } catch {
      return {};
    }
  };
  var save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(learned));
    } catch {
    }
  };
  function sample(video2, torso) {
    const vw = video2.videoWidth, vh = video2.videoHeight;
    if (!torso || !vw) return null;
    const x = torso.x1 * vw, y = torso.y1 * vh, w = (torso.x2 - torso.x1) * vw, h = (torso.y2 - torso.y1) * vh;
    if (w < 8 || h < 8) return null;
    canvas ||= document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 32;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(video2, x, y, w, h, 0, 0, 24, 32);
    const d2 = g.getImageData(0, 0, 24, 32).data, hist = new Float32Array(N);
    for (let i = 0; i < d2.length; i += 4) {
      const r = d2[i] / 255, gg = d2[i + 1] / 255, b = d2[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), v = mx, s = mx ? (mx - mn) / mx : 0;
      if (v < 0.2) {
        hist[0]++;
        continue;
      }
      if (s < 0.2) {
        hist[1 + Math.min(3, Math.floor(v * 4))]++;
        continue;
      }
      let hu = mx === r ? (gg - b) / (mx - mn) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4;
      if (hu < 0) hu += 6;
      hist[5 + Math.min(11, Math.floor(hu * 2)) * 2 + (v > 0.55 ? 1 : 0)]++;
    }
    let t = 0;
    for (const v of hist) t += v;
    for (let i = 0; i < N; i++) hist[i] /= t || 1;
    return hist;
  }
  var overlap = (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += Math.min(a[i], b[i]);
    return s;
  };
  function learn(userId, h, now, strong = false) {
    learned ||= load2();
    const e = learned[userId], k = strong ? 0.6 : 0.15, hrs = CONFIG.body.hours * 36e5;
    if (!e || now0() - e.t > hrs) learned[userId] = { h: Array.from(h), t: now0() };
    else {
      e.h = e.h.map((v, i) => v + (h[i] - v) * k);
      e.t = now0();
    }
    if (now - savedAt > 5e3) {
      savedAt = now;
      save();
    }
  }
  var now0 = () => Date.now();
  function rank(h) {
    learned ||= load2();
    const hrs = CONFIG.body.hours * 36e5;
    return Object.entries(learned).filter(([, e]) => now0() - e.t < hrs).map(([id, e]) => ({ id, s: overlap(h, e.h) })).sort((a, b) => b.s - a.s);
  }
  var forget = () => {
    learned = {};
    try {
      localStorage.removeItem(KEY);
    } catch {
    }
  };

  // js/face.js
  var F = CONFIG.face;
  var state = { status: "off", note: "" };
  var quality = { why: "", px: 0, yaw: 0 };
  var cv = null;
  var det = null;
  var net = null;
  var db = [];
  var busy = false;
  var enrolBusy = false;
  var lastRun = 0;
  var lastDur = 0;
  var canvas2 = null;
  var lastSide = 320;
  var getAll = () => [];
  var KEY2 = "mascot.faceExtra.sface";
  var TPL = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];
  var loadScript = (src) => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = () => no(new Error("could not load " + src));
    document.head.appendChild(s);
  });
  var extra = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY2) || "{}");
    } catch {
      return {};
    }
  };
  var bytes = async (u) => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  };
  async function init() {
    if (!F.enabled) return;
    state.status = "loading";
    try {
      if (!window.cv) await loadScript(F.opencv);
      cv = window.cv;
      if (cv instanceof Promise) cv = await cv;
      else if (!cv.Mat) await new Promise((r) => {
        cv.onRuntimeInitialized = r;
      });
      const [yn, sf, saved] = await Promise.all([bytes(F.yunet), bytes(F.sface), fetch(F.descriptors).then((r) => r.json())]);
      cv.FS_createDataFile("/", "yunet.onnx", yn, true, false, false);
      cv.FS_createDataFile("/", "sface.onnx", sf, true, false, false);
      det = new cv.FaceDetectorYN("yunet.onnx", "", new cv.Size(320, 320), F.minDetect, 0.3, 50);
      net = cv.readNetFromONNX("sface.onnx");
      const add = extra();
      db = CONFIG.users.map((u) => ({ user: u, photo: (saved.users[u.id] || []).map((a) => Float32Array.from(a)), cam: (add[u.id] || []).map((a) => Float32Array.from(a)) }));
      if (!db.some((d2) => d2.photo.length || d2.cam.length)) throw new Error("no saved faces in " + F.descriptors);
      state.status = "ready";
    } catch (e) {
      console.warn("face recognition unavailable", e);
      state.status = "failed";
      state.note = e.message || String(e);
    }
  }
  var dot = (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  };
  var hasCam = (e) => e.cam.length >= 3;
  function match(desc) {
    const r = db.map((e) => {
      const cs = e.cam.map((s) => dot(s, desc)).sort((a, b) => b - a).slice(0, 3), sc = cs.length ? cs.reduce((a, b) => a + b) / cs.length : -1;
      const sp = e.photo.length ? Math.max(...e.photo.map((s) => dot(s, desc))) - F.photoPenalty : -1;
      return { user: e.user, s: Math.max(sc, sp), limit: hasCam(e) ? F.minSimilarity : F.minSimilarityPhoto };
    }).sort((a, b) => b.s - a.s);
    if (!r.length || r[0].s < r[0].limit) return null;
    if (r[1] && r[0].s - r[1].s < F.margin) return null;
    return r[0];
  }
  var rank2 = (desc) => db.map((e) => e.user.id + " " + Math.max(-1, ...e.cam.map((s) => dot(s, desc)), ...e.photo.map((s) => dot(s, desc) - F.photoPenalty)).toFixed(2));
  function crop(video2, h) {
    const vw = video2.videoWidth, vh = video2.videoHeight, side = Math.max(110, Math.min(Math.max(h.s * vw * 1.35, (h.t || 0) * vh * 1.15), vh));
    const cx = h.x * vw, cy = h.y * vh - side * 0.08, sx = Math.max(0, Math.min(vw - side, cx - side / 2)), sy = Math.max(0, Math.min(vh - side, cy - side / 2));
    canvas2 ||= document.createElement("canvas");
    canvas2.width = canvas2.height = 320;
    lastSide = side;
    const x = canvas2.getContext("2d", { willReadFrequently: true });
    x.drawImage(video2, sx, sy, side, side, 0, 0, 320, 320);
    return canvas2;
  }
  function similarity(src, dst) {
    const n = src.length;
    let mx = 0, my = 0, tx = 0, ty = 0;
    src.forEach((p) => {
      mx += p[0] / n;
      my += p[1] / n;
    });
    dst.forEach((p) => {
      tx += p[0] / n;
      ty += p[1] / n;
    });
    let a = 0, b = 0, v = 0;
    for (let i = 0; i < n; i++) {
      const sx = src[i][0] - mx, sy = src[i][1] - my, dx = dst[i][0] - tx, dy = dst[i][1] - ty;
      a += sx * dx + sy * dy;
      b += sx * dy - sy * dx;
      v += sx * sx + sy * sy;
    }
    const c = a / v, d2 = b / v;
    return [c, -d2, tx - (c * mx - d2 * my), d2, c, ty - (d2 * mx + c * my)];
  }
  function describe(source) {
    const del = [];
    const mat = (m) => (del.push(m), m);
    try {
      const rgba = mat(cv.imread(source)), bgr = mat(new cv.Mat());
      cv.cvtColor(rgba, bgr, cv.COLOR_RGBA2BGR);
      det.setInputSize(new cv.Size(bgr.cols, bgr.rows));
      const faces = mat(new cv.Mat());
      det.detect(bgr, faces);
      if (faces.rows < 1) {
        quality.why = "no face";
        return null;
      }
      let bi = 0;
      for (let i = 1; i < faces.rows; i++) if (faces.data32F[i * 15 + 14] > faces.data32F[bi * 15 + 14]) bi = i;
      const d2 = faces.data32F.slice(bi * 15, bi * 15 + 15), px = d2[2] * lastSide / 320;
      const yaw = (d2[8] - d2[4]) / (d2[6] - d2[4] || 1);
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
      const pts = [0, 1, 2, 3, 4].map((i) => [d2[4 + 2 * i], d2[5 + 2 * i]]), M2 = mat(cv.matFromArray(2, 3, cv.CV_64F, similarity(pts, TPL)));
      const al = mat(new cv.Mat());
      cv.warpAffine(bgr, al, M2, new cv.Size(112, 112), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());
      const blob = mat(cv.blobFromImage(al, 1, new cv.Size(112, 112), new cv.Scalar(0, 0, 0, 0), true, false));
      net.setInput(blob);
      const out = mat(net.forward()), f = Float32Array.from(out.data32F);
      let n = 0;
      for (const v of f) n += v * v;
      n = Math.sqrt(n) || 1;
      for (let i = 0; i < f.length; i++) f[i] /= n;
      quality.why = "ok";
      return f;
    } finally {
      del.forEach((m) => m.delete && m.delete());
    }
  }
  async function update2(video2, people, now, set, clear) {
    if (state.status !== "ready" || busy || enrolBusy || now - lastRun < Math.max(F.intervalMs, lastDur * 4)) return;
    const cand = people.filter((p2) => p2.head && p2.head.vis > 0.5 && p2.head.s > 0.03 && (!p2.user ? now - (p2.faceTried || 0) > (p2.faceGap || F.intervalMs) : now - (p2.faceTried || 0) > F.recheckMs / 2));
    if (!cand.length) return;
    cand.sort((a, b) => !!a.user - !!b.user || (a.faceTried || 0) - (b.faceTried || 0));
    const p = cand[0];
    busy = true;
    lastRun = now;
    p.faceTried = now;
    const t0 = performance.now();
    try {
      const d2 = describe(crop(video2, p.head));
      p.faceSeen = !!d2;
      p.faceGap = d2 ? F.intervalMs : Math.min(F.unknownMaxMs, (p.faceGap || F.intervalMs) * 1.4);
      if (d2) {
        const m = match(d2), v = p.votes ||= [];
        p.lastDist = m ? m.s : null;
        p.rank = rank2(d2).join("  ");
        v.push({ u: m ? m.user : null, s: m ? m.s : null });
        if (v.length > 6) v.shift();
        if (m && p.user === m.user) {
          p.confirmedAt = now;
          p.dist = m.s;
          p.viaBody = false;
          p.faceAt = now;
        }
        if (m && p.user !== m.user) {
          const same = v.slice(-3).filter((x) => x.u === m.user).length, sure = m.s > F.instant;
          if (same >= F.votes || sure) set(p, m.user, m.s);
        }
        if (p.user && v.length >= 3 && v.slice(-3).every((x) => x.u !== p.user)) {
          clear(p);
          p.votes = [];
        }
      }
    } catch (e) {
      console.warn("face check failed", e);
    }
    lastDur = performance.now() - t0;
    state.ms = Math.round(lastDur);
    busy = false;
  }
  function bodyUpdate(video2, people, now, set, clear, holder) {
    const B = CONFIG.body;
    if (!B.enabled || state.status !== "ready") return;
    for (const p of people) {
      if (!p.torso || now - (p.bodyTried || 0) < 300) continue;
      p.bodyTried = now;
      const h = sample(video2, p.torso);
      if (!h) continue;
      if (p.user && !p.viaBody && p.faceAt && now - p.faceAt < 2500) {
        learn(p.user.id, h, now);
        continue;
      }
      if (p.user && !p.viaBody) continue;
      const r = rank(h), a = r[0], b = r[1], v = p.bvotes ||= [];
      const pick2 = a && a.s >= B.minSimilarity && (!b || a.s - b.s >= B.margin) ? CONFIG.users.find((u) => u.id === a.id) : null;
      p.brank = r.map((x) => x.id + " " + x.s.toFixed(2)).join("  ");
      v.push(pick2 ? pick2.id : null);
      if (v.length > 4) v.shift();
      if (p.user && p.viaBody) {
        if (pick2 === p.user) p.confirmedAt = now;
        else if (v.length >= 3 && v.slice(-3).every((x) => x !== p.user.id)) {
          clear(p);
          p.bvotes = [];
        }
      } else if (pick2 && v.filter((x) => x === pick2.id).length >= B.votes && !holder(pick2)) {
        set(p, pick2, a.s);
        p.bvotes = [];
      }
    }
  }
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
      let d2 = null;
      try {
        d2 = p && p.head && p.head.vis > 0.5 ? describe(crop(video2, p.head)) : null;
      } catch {
      }
      if (d2) {
        mine.push(Array.from(d2, (v) => +v.toFixed(4)));
        got++;
        const h = sample(video2, p.torso);
        if (h) learn(user.id, h, performance.now(), true);
      } else miss++;
    }
    try {
      localStorage.setItem(KEY2, JSON.stringify(e));
    } catch {
    }
    const entry = db.find((x) => x.user.id === user.id);
    if (entry) entry.cam = mine.map((a) => Float32Array.from(a));
    for (const p of getAll()) p.votes = [];
    enrolBusy = false;
    say2(got >= 3 ? `Saved ${got} face samples for ${user.name}` : "Could not see a face. Stand alone, face the camera and try again");
  }
  var bindPeople = (f) => {
    getAll = f;
  };
  function clearEnrol() {
    forget();
    try {
      localStorage.removeItem(KEY2);
    } catch {
    }
    db.forEach((e) => {
      e.cam = [];
    });
  }
  function exportEnrol() {
    return JSON.stringify({ users: extra() });
  }

  // js/hands.js
  var state2 = { status: "off", hands: 0, err: "", delegate: "" };
  var gr = null;
  var lib = null;
  var fileset = null;
  var lastT = 0;
  var lastRun2 = 0;
  var errors = 0;
  async function create(delegate) {
    gr = await lib.GestureRecognizer.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: CONFIG.tracking.gesture, delegate },
      runningMode: "VIDEO",
      numHands: CONFIG.hands.numHands,
      minHandDetectionConfidence: 0.35,
      minHandPresenceConfidence: 0.35,
      minTrackingConfidence: 0.35
    });
    state2.delegate = delegate;
    state2.status = "ready";
  }
  async function init2(l, f) {
    lib = l;
    fileset = f;
    if (!CONFIG.hands.enabled || !lib.GestureRecognizer) {
      state2.status = "unavailable";
      return;
    }
    state2.status = "loading";
    try {
      await create("GPU");
    } catch (e1) {
      try {
        await create("CPU");
      } catch (e2) {
        console.warn("gesture recogniser failed", e2);
        state2.status = "failed";
        state2.err = String(e2.message || e2).slice(0, 80);
      }
    }
  }
  var d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  var palm = (L) => [0, 5, 9, 13, 17].reduce((s, i) => ({ x: s.x + L[i].x / 5, y: s.y + L[i].y / 5 }), { x: 0, y: 0 });
  var fingersUp = (L) => [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([t, p]) => d(L[t], L[0]) > d(L[p], L[0]) * 1.05).length;
  function swings(buf, minAmp) {
    let dir = 0, ext = buf[0].x, n = 0;
    for (const b of buf) {
      const dx = b.x - ext;
      if (dir <= 0 && dx > minAmp) {
        dir = 1;
        n++;
        ext = b.x;
      } else if (dir >= 0 && dx < -minAmp) {
        dir = -1;
        n++;
        ext = b.x;
      } else if (dir > 0 && b.x > ext || dir < 0 && b.x < ext) ext = b.x;
    }
    return n;
  }
  function update3(video2, people, now) {
    if (!gr || video2.readyState < 2 || now - lastRun2 < CONFIG.hands.intervalMs) return;
    lastRun2 = now;
    const t = Math.max(now, lastT + 1);
    lastT = t;
    let res;
    try {
      res = gr.recognizeForVideo(video2, t);
    } catch (e) {
      state2.err = String(e.message || e).slice(0, 80);
      console.warn("gesture recogniser error", e);
      if (++errors === 3 && state2.delegate === "GPU") {
        state2.status = "loading";
        gr = null;
        create("CPU").catch((e2) => {
          state2.status = "failed";
          state2.err = String(e2.message || e2).slice(0, 80);
        });
      }
      return;
    }
    const v = { w: video2.videoWidth, h: video2.videoHeight }, H4 = CONFIG.hands;
    state2.hands = res.landmarks.length;
    for (const p of people) {
      p.handInfo = [];
      p.handCand = null;
    }
    res.landmarks.forEach((raw, hi) => {
      const L = raw.map((l) => toStage(l, v)), c = palm(L), span = Math.max(d(L[0], L[12]), 1), cat = res.gestures?.[hi]?.[0];
      let owner = null, best = 1e9;
      for (const p of people) {
        const dx = Math.abs(c.x - p.x);
        if (dx < best) {
          best = dx;
          owner = p;
        }
      }
      if (!owner || !owner.pts) return;
      const shY = (owner.pts[11].y + owner.pts[12].y) / 2, sw = Math.abs(owner.pts[11].x - owner.pts[12].x), tl = Math.max(owner.pts[23].y - owner.pts[11].y, sw * 1.3, 1);
      const open = cat && cat.categoryName === "Open_Palm" && cat.score > 0.3 || fingersUp(L) >= 2, raised = L[0].y < shY + 0.8 * tl;
      owner.handInfo.push(!raised ? "low" : open ? "open" : "closed");
      if (raised && !(cat && cat.categoryName === "Closed_Fist" && cat.score > 0.8) && (!owner.handCand || L[0].y < owner.handCand.y)) owner.handCand = { y: L[0].y, x: c.x / span };
    });
    for (const p of people) {
      const buf = p.hb ||= [];
      if (!p.handCand) {
        if (now - (p.handLast || 0) > 500) buf.length = 0;
        continue;
      }
      p.handLast = now;
      buf.push({ t: now, x: p.handCand.x });
      while (buf.length && now - buf[0].t > H4.windowMs) buf.shift();
      const n = swings(buf, H4.minAmp);
      p.handInfo.push(`${n}/${H4.minSwings}`);
      p.handSwings = n;
      if (n >= H4.minSwings) p.waveUntil = now + CONFIG.wave.holdMs;
    }
  }

  // js/engine.js
  var reg = [];
  var active2 = /* @__PURE__ */ new Map();
  var cool = {};
  var register = (d2) => reg.push(d2);
  function update4(w) {
    for (const d2 of reg) if (!active2.has(d2.id) && w.t >= (cool[d2.id] || 0)) {
      const hit = d2.canStart(w);
      if (hit) active2.set(d2.id, { d: d2, s: d2.start?.(w, hit) || {} });
    }
    for (const [id, a] of active2) if (a.d.update(w, a.s)) {
      a.d.end?.(w, a.s);
      active2.delete(id);
      cool[id] = w.t + (a.d.cooldownMs || 0);
    }
  }
  var draw2 = (ctx2, w, imgs2) => active2.forEach((a) => a.d.draw?.(ctx2, w, a.s, imgs2));

  // js/interactions/meet.js
  var armed = true;
  var seenAt = 0;
  var goneAt = 0;
  register({
    id: "meet",
    cooldownMs: CONFIG.meet.cooldownMs,
    canStart(w) {
      if (CONFIG.meet.bothUsers) {
        const a = w.people.find((p) => p.user === CONFIG.users[0] && p.mascot), b = w.people.find((p) => p.user === CONFIG.users[1] && p.mascot);
        if (!a || !b) {
          goneAt = goneAt || w.t;
          seenAt = 0;
          if (w.t - goneAt > 2500) armed = true;
          return;
        }
        goneAt = 0;
        if (!seenAt) seenAt = w.t;
        if (armed && !a.mascot.busy && !b.mascot.busy && w.t - seenAt > CONFIG.meet.settleMs) return [a, b];
        return;
      }
      const ps = w.people.filter((p) => p.mascot && !p.mascot.busy && w.t - p.born > 1500);
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++)
        if (Math.abs(ps[i].x - ps[j].x) < CONFIG.meet.trigger) return [ps[i], ps[j]];
    },
    start(w, [a, b]) {
      armed = false;
      const [L, R] = a.x < b.x ? [a, b] : [b, a], mid = (L.mascot.x + R.mascot.x) / 2, y = CONFIG.mascot.fixed && CONFIG.mascot.fixed.enabled ? L.mascot.floorY() : (L.mascot.y + R.mascot.y) / 2, g = CONFIG.meet.gap / 2;
      const base = (L.mascot.h / L.mascot.scale + R.mascot.h / R.mascot.scale) / 2;
      L.mascot.goTo(mid - g, y, base * L.mascot.scale);
      R.mascot.goTo(mid + g, y, base * R.mascot.scale);
      L.mascot.waveFlip = false;
      R.mascot.waveFlip = true;
      return { L, R, phase: "run" };
    },
    update(w, s) {
      if (!w.people.includes(s.L) || !w.people.includes(s.R)) return true;
      if (s.phase === "run" && s.L.mascot.arrived && s.R.mascot.arrived) {
        s.phase = "act";
        s.t0 = w.t;
        w.meet = { L: s.L, R: s.R, t0: w.t };
        s.L.mascot.dir = 1;
        s.R.mascot.dir = -1;
        for (const m of [s.L.mascot, s.R.mascot]) {
          m.hold = true;
          m.play(m.A[CONFIG.meet.clip] ? CONFIG.meet.clip : "idle", { restart: true });
        }
      }
      if (s.L.x - s.R.x > CONFIG.meet.passMargin) return true;
      return !!CONFIG.meet.maxMs && s.phase === "act" && w.t - s.t0 > CONFIG.meet.maxMs;
    },
    end(w, s) {
      [s.L, s.R].forEach((p) => p.mascot.release());
      w.meet = null;
    }
  });

  // js/interactions/mystery.js
  var M = CONFIG.mystery;
  var ease = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
  var back = (x) => (x = Math.min(1, Math.max(0, x)), 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2);
  var frame = (set, t, imgs2, loop = true) => {
    const n = set.frames.length, f = Math.floor(t * set.fps / 1e3);
    return imgs2[set.frames[loop ? f % n : Math.min(f, n - 1)]];
  };
  var present = (w) => CONFIG.users.map((u) => w.people.find((p) => p.user === u && p.mascot)).filter(Boolean);
  function anchor(ps) {
    const ms = ps.map((p) => p.mascot);
    if (!ms.length) return null;
    const top = Math.min(...ms.map((k) => k.y - k.h));
    const W4 = CONFIG.stage.w, edge = Math.min(M.burstSize * 0.4, W4 / 2);
    return { x: Math.min(W4 - edge, Math.max(edge, ms.reduce((a, k) => a + k.x, 0) / ms.length)), y: Math.max(M.starSize * 0.62, top - M.starSize * 0.5) };
  }
  register({
    id: "star",
    cooldownMs: 0,
    canStart(w) {
      const m = w.meet;
      if (M.enabled && m && !m.starUsed && w.t - m.t0 >= M.afterMs) return m;
    },
    start(w, m) {
      m.starUsed = true;
      return { m, phase: "idle", t0: w.t, at: anchor(present(w)) || { x: 720, y: 140 }, goneAt: 0 };
    },
    update(w, s) {
      const t = w.t - s.t0, ps = present(w);
      if (s.phase === "idle") {
        w.wantHands = true;
        const a = anchor(ps);
        if (a) {
          const k = 1 - Math.exp(-6 * w.dt);
          s.at.x += (a.x - s.at.x) * k;
          s.at.y += (a.y - s.at.y) * k;
          s.goneAt = 0;
        } else s.goneAt ||= w.t;
        if (t > M.armMs && ps.some((p) => p.waving)) {
          s.phase = "shake";
          s.t0 = w.t;
        } else if (s.goneAt && w.t - s.goneAt > 2500 || t > M.timeoutMs) {
          s.phase = "leave";
          s.t0 = w.t;
        }
      } else if (s.phase === "leave") {
        if (t > 400) return true;
      } else if (s.phase === "shake") {
        if (t > M.shakeMs) {
          s.phase = "burst";
          s.t0 = w.t;
        }
      } else if (t > M.showMs + 500) return true;
    },
    draw(ctx2, w, s, imgs2) {
      const t = w.t - s.t0, { x, y } = s.at, S = M.starSize;
      ctx2.save();
      ctx2.translate(x, y);
      const star = (im, k, a = 1, jx = 0, jy = 0, bright = 0) => {
        if (!im) return;
        ctx2.globalAlpha = a;
        if (bright && "filter" in ctx2) ctx2.filter = `brightness(${1 + bright})`;
        ctx2.drawImage(im, -S * k / 2 + jx, -S * k / 2 + jy, S * k, S * k);
        ctx2.filter = "none";
        ctx2.globalAlpha = 1;
      };
      if (s.phase === "idle") {
        const born = ease(t / 400), bob = Math.sin(w.t / 380) * 6;
        star(frame(M.idle, w.t, imgs2), 0.3 + 0.7 * born, born, 0, bob);
        if (M.hint) {
          const txt = state2.status === "failed" ? "Hand model failed to load (press G)" : "Wave to unlock!";
          ctx2.font = "600 22px system-ui, sans-serif";
          ctx2.textAlign = "center";
          const tw = ctx2.measureText(txt).width + 32, yy = S * 0.62;
          ctx2.globalAlpha = born * 0.9;
          ctx2.fillStyle = "rgba(13,7,34,.75)";
          ctx2.beginPath();
          ctx2.roundRect(-tw / 2, yy, tw, 38, 19);
          ctx2.fill();
          ctx2.fillStyle = "#fff";
          ctx2.fillText(txt, 0, yy + 26);
          const who = present(w)[0], dbg = `hands ${state2.status}(${state2.hands}) | ${who && who.handInfo && who.handInfo.length ? who.handInfo.join(",") : "-"} | arm ${who && who.waveInfo ? who.waveInfo.join("/") : "-"}`;
          ctx2.font = "500 15px system-ui, sans-serif";
          ctx2.fillStyle = "rgba(255,255,255,.75)";
          ctx2.fillText(dbg, 0, yy + 62);
          ctx2.globalAlpha = 1;
        }
      } else if (s.phase === "leave") star(frame(M.idle, w.t, imgs2), 1 - ease(t / 400), 1 - ease(t / 400));
      else if (s.phase === "shake") {
        const p = Math.min(1, t / M.shakeMs), amp = 7 * ease(p), tt = t / 1e3 * 30;
        star(frame(M.shake, t, imgs2), 1 + 0.16 * ease(p), 1, amp * (Math.sin(tt * 2.3) + 0.5 * Math.sin(tt * 5.1)), amp * Math.cos(tt * 2.9), 0.7 * ease((p - 0.82) / 0.18));
      } else {
        if (t < 200) {
          const g = ctx2.createRadialGradient(0, 0, 0, 0, 0, S * (0.5 + t / 200));
          g.addColorStop(0, `rgba(255,246,220,${0.95 * (1 - t / 200)})`);
          g.addColorStop(1, "rgba(255,246,220,0)");
          ctx2.fillStyle = g;
          ctx2.beginPath();
          ctx2.arc(0, 0, S * 1.5, 0, 7);
          ctx2.fill();
        }
        const fade = 1 - ease((t - M.showMs) / 500), im = imgs2[M.img], k = back((t - 100) / 520);
        if (im && t > 100 && fade > 0) {
          const hh = M.accessorySize * im.height / im.width * k, ww = M.accessorySize * k, bob = Math.sin(t / 380) * 5 * ease((t - 600) / 300);
          ctx2.globalAlpha = Math.min(1, (t - 100) / 120) * fade;
          ctx2.rotate(0.12 * (1 - ease((t - 100) / 520)) * Math.sin((t - 100) / 60));
          ctx2.drawImage(im, -ww / 2, -hh / 2 + bob, ww, hh);
          ctx2.rotate(0);
          ctx2.globalAlpha = 1;
        }
        ctx2.setTransform(1, 0, 0, 1, 0, 0);
        if (t * M.confetti.fps / 1e3 < M.confetti.frames.length) {
          const c = frame(M.confetti, t, imgs2, false), B = M.burstSize;
          if (c) ctx2.drawImage(c, x - B / 2, y - B / 2, B, B);
        }
      }
      ctx2.restore();
    }
  });

  // js/main.js
  var canvas3 = document.getElementById("stage");
  var ctx = canvas3.getContext("2d");
  var video = document.getElementById("cam");
  var ui = document.getElementById("ui");
  var msg = document.getElementById("msg");
  var btn = document.getElementById("start");
  canvas3.width = CONFIG.stage.w;
  canvas3.height = CONFIG.stage.h;
  var debug = CONFIG.debug;
  var landmarker = null;
  var lastVT = -1;
  var last = 0;
  var imgs = {};
  var startedAt = 0;
  var lib2 = null;
  var fileset2 = null;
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
    lib2 = await step("Loading tracking library", () => import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${CONFIG.tracking.version}/+esm`));
    fileset2 = await step("Loading tracking runtime", () => lib2.FilesetResolver.forVisionTasks(CONFIG.tracking.wasm));
    const make = (delegate) => lib2.PoseLandmarker.createFromOptions(fileset2, {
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
    init2(lib2, fileset2);
    init();
  }
  async function initBackup() {
    const make = (delegate) => lib2.ImageSegmenter.createFromOptions(fileset2, {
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
  function frame2(now) {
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
    if (world.wantHands || CONFIG.debug) update3(video, world.people, now);
    world.wantHands = false;
    for (const p of world.people) p.waving = now < (p.waveUntil || 0);
    update2(video, world.people, now, (p, user, d2) => {
      const h = tracker.holder(user);
      if (h && h !== p && now - h.lastSeen < 500) return;
      p.setUser(user, d2);
      p.viaBody = false;
      p.faceAt = now;
    }, (p) => p.clearUser());
    bodyUpdate(video, world.people, now, (p, user, s) => {
      p.setUser(user, s);
      p.viaBody = true;
    }, (p) => p.clearUser(), (user) => {
      const h = tracker.holder(user);
      return h && now - h.lastSeen < 500;
    });
    if (state.status === "failed" && CONFIG.face.fallback === "order") {
      for (const p of world.people) if (!p.user) {
        const u = CONFIG.users.find((u2) => !tracker.holder(u2));
        if (u) p.setUser(u, 0);
      }
    }
    if (CONFIG.face.holdMs) {
      for (const p of world.people) if (p.user && now - p.confirmedAt > CONFIG.face.holdMs) p.clearUser();
    }
    const owners = world.people.filter((p) => p.mascot);
    owners.forEach((p) => p.mascot.update(dt));
    update4(world);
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
      ctx.fillText(`people ${world.people.length}  face ${state.status} (${quality.why} ${quality.px}px yaw ${quality.yaw}) hands ${state2.status}(${state2.hands}) cutout ${stats.mode} ${(stats.coverage * 100).toFixed(0)}%${stats.flipped ? " (flipped)" : ""}  ${stats.reason}`, 16, 30);
      world.people.forEach((p) => {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.strokeRect(p.x - 20, p.feetY - p.height, 40, p.height);
        ctx.fillStyle = "#fff";
        ctx.fillText(`#${p.id} ${p.user ? p.user.name + " sim=" + p.dist.toFixed(2) : "unknown"} [${p.rank || "-"}]${p.user && p.viaBody ? " (by clothes)" : ""}${p.brank ? " clothes: " + p.brank : ""} ${p.moving ? "walking" : "idle"}${p.handInfo && p.handInfo.length ? " hands:" + p.handInfo.join("|") : p.waveInfo ? " arms:" + p.waveInfo.join("|") : ""}${p.waving ? " WAVE" : ""}`, p.x - 20, p.feetY - p.height - 6);
      });
    }
    requestAnimationFrame(frame2);
  }
  load(CONFIG).then((i) => {
    imgs = i;
    requestAnimationFrame(frame2);
  });
})();
