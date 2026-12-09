// ===== Everything you will usually edit lives here =====
const seq = (dir, n) => Array.from({ length: n }, (_, i) => `assets/mascot/${dir}/${String(i).padStart(2, '0')}.png`);

const DEFAULTS = {
  stage: { w: 1440, h: 960, bg: 'assets/bg.png' },          // 3:2
  facing: 'right',                                          // direction the sprite frames face
  // ---- mascot animations: add a new entry + frames folder, then play it by name ----
  animations: {
    idle: { frames: [seq('walk', 8)[0]], fps: 1,  loop: true },
    walk: { frames: seq('walk', 8),      fps: 10, loop: true },
    // run:      { frames: seq('run', 8),      fps: 14, loop: true },   // used automatically when companions run
    // highfive: { frames: seq('highfive', 8), fps: 10, loop: false },  // played by the 'meet' interaction
    // wave:     { frames: seq('wave', 4),     fps: 8,  loop: false },
  },
  mascot: { heightRatio: 0.58, maxHeight: 0.45, followOffset: 0.45, side: 'ahead',     // side: 'ahead' = the side the person faces, 'behind' = the other side
    lerp: 6, walkSpeed: 30, runSpeed: 520, floorMinY: 0.50, floorMaxY: 1.0 },   // heightRatio = mascot height / person height
  // ---- interactions (see js/interactions/) ----
  meet:    { trigger: 380, gap: 170, clip: 'highfive', clipMs: 1600, cooldownMs: 6000 },
  mystery: { img: 'assets/accessory/mystery.png', hoverY: 110, showMs: 4000, timeoutMs: 30000 },
  wave:    { windowMs: 1400, minSwings: 3, minAmp: 0.35 },   // amplitude in shoulder-widths
  // ---- camera / tracking ----
  tracking: {
    maxPeople: 4, faceThreshold: 0.35, matchDist: 260, dropMs: 1200, smooth: 0.35, version: '0.10.14',
    wasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    pose: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    selfie: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',   // backup cutout model
  },
  camera: { w: 960, h: 640 },                               // requested camera size (3:2 keeps the mask cheap)
  cutout: { enabled: false,   // false = background + mascots only (real people stand in front of the screen). true = also show the camera cutout of each person.
     style: 'video', glow: 22, glowColor: '#7dd3fc', lo: 0.35, hi: 0.65, invert: false },
  //  style: 'video' = real camera pixels, 'silhouette' = flat colour shape. glow = coloured rim (0 = off).
  people: { colors: ['#38bdf8', '#f472b6', '#fbbf24', '#4ade80', '#a78bfa', '#fb923c'] },   // one colour per person on screen
     // invert: true only if the mask is the wrong way round and auto-detect misses it
              // show the real person on the office background; lo/hi soften the mask edge
  debug: false,                                             // press G to toggle
};

// settings.js (next to index.html) can override any value above without rebuilding: window.MASCOT_SETTINGS = { mascot: { heightRatio: 0.7 } }
const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) merge(a[k], b[k]); else a[k] = b[k]; } return a; };
export const CONFIG = merge(DEFAULTS, (typeof window !== 'undefined' && window.MASCOT_SETTINGS) || {});
