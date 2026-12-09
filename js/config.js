// ===== Everything you will usually edit lives here =====
const seq = (dir, n) => Array.from({ length: n }, (_, i) => `assets/mascot/${dir}/${String(i).padStart(2, '0')}.png`);

const files = (dir, n, ext = 'webp') => Array.from({ length: n }, (_, i) => `assets/${dir}/${String(i).padStart(2, '0')}.${ext}`);
const pick = (dir, idx) => idx.map(i => `assets/mascot/${dir}/${String(i).padStart(2, '0')}.png`);   // choose frames in any order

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
  // ---- who is who: each recognised user gets their own mascot (frames from assets/mascot/<folder>) ----
  mascots: {
    cat:   { idle: { frames: [seq('walk', 8)[0]],  fps: 1,  loop: true }, walk: { frames: seq('walk', 8),  fps: 10, loop: true },
             wave: { frames: pick('cat_wave', [0, 1, 2, 1, 0, 1]),   fps: 7.5, loop: true, noFlip: true } },   // wave frames face the camera, so they are never mirrored
    robot: { idle: { frames: [seq('robot', 7)[0]], fps: 1,  loop: true }, walk: { frames: seq('robot', 7), fps: 10, loop: true },
             wave: { frames: pick('robot_wave', [0, 1, 2, 3, 2, 1]), fps: 7.5, loop: true, noFlip: true } },
  },
  users: [                                                  // only these people get a mascot. 'scale' sizes a mascot up or down.
    { id: 'user1', name: 'User 1', mascot: 'cat',   color: '#f472b6', scale: 1.0 },
    { id: 'user2', name: 'User 2', mascot: 'robot', color: '#38bdf8', scale: 1.0 },
  ],
  face: {
    enabled: true,
    opencv: 'assets/vendor/opencv.js',                              // OpenCV.js (runs YuNet + SFace in the browser)
    yunet: 'assets/models/face_detection_yunet_2023mar.onnx',        // YuNet: finds the face and 5 landmarks
    sface: 'assets/models/face_recognition_sface_2021dec.onnx',      // SFace: turns an aligned face into 128 numbers
    descriptors: 'assets/faces/faces-sface.json',                    // saved faces (numbers only, no photos)
    // similarity is cosine similarity: 1.0 = identical, ~0 = different people. OpenCV's own cut-off is 0.363.
    minSimilarity: 0.50,        // needed to count as a match once a user has camera samples
    minSimilarityPhoto: 0.40,   // needed while a user only has the saved photo
    photoPenalty: 0.03,         // photo samples count as slightly less similar than camera samples
    margin: 0.12,               // best user must beat the other user by this much, otherwise nobody is chosen
    holdMs: 8000,               // a mascot disappears if the face has not matched its user for this long (face turned away, or a stranger). 0 = keep until the person is lost
    votes: 2,                   // a person must match the same user in this many of their last 3 checks (or one strong match)
    instant: 0.55,              // similarity above this = confident at once (strangers score about 0.1-0.2)
    minDetect: 0.60,            // YuNet face confidence needed
    minFacePx: 36,              // ignore faces smaller than this many camera pixels wide (lower = recognised earlier, further away)
    yaw: [-1.0, 2.0],          // ignore faces turned too far sideways (nose position between the eyes: 0.5 = straight on)
    enrolCount: 14,             // samples taken per user by the guided camera enrolment (press E, then 1 or 2)
    intervalMs: 150, unknownMaxMs: 1500,            // how often one person's face is checked
    recheckMs: 4000,            // re-verify an already-recognised person this often
    fallback: 'order',          // if face recognition cannot load: 'order' = first person gets user 1, next gets user 2; 'none' = no mascots
  },
  body: {                                                   // clothing-colour fallback: keeps/gives a mascot while the face is turned away
    enabled: true, hours: 12,                               // fingerprints expire after this many hours (clothes change daily)
    minSimilarity: 0.55, margin: 0.15, votes: 3,            // colour overlap 0..1; best user must lead the other by margin; 3 of the last 4 checks agree
  },
  mascot: { fixed: { enabled: true, height: 0.52, y: 0.97 },   // ALWAYS the same size and floor line for every mascot (fractions of the stage height); only x follows the person. enabled:false = size/depth follow each person
    heightRatio: 0.58, maxHeight: 0.45, followOffset: 0.45, side: 'ahead',     // side: 'ahead' = the side the person faces, 'behind' = the other side
    lerp: 6, walkSpeed: 30, runSpeed: 520, floorMinY: 0.50, floorMaxY: 1.0 },   // heightRatio = mascot height / person height
  // ---- interactions (see js/interactions/) ----
  // bothUsers: true = as soon as BOTH registered users are in frame (any distance) their mascots run to the middle and wave.
  //   It plays once per visit: it re-arms when either user leaves the frame. false = old behaviour (any two people closer than 'trigger' px).
  meet:    { bothUsers: true, trigger: 380, gap: 370, clip: 'wave', cooldownMs: 0, settleMs: 800,
           passMargin: 60,   // mascots wave until the users have crossed by this many px; they then return to following their user
           maxMs: 0 },       // optional safety limit in ms (0 = wait as long as it takes)
  // The star: 3 s after the mascots start waving, an idle star appears above them. When a person waves at it (gesture detection, either user),
  // it shakes, bursts into confetti and reveals the accessory. Pieces: star idle/shake frames, confetti frames, accessory image.
  mystery: { enabled: true, afterMs: 2000, shakeMs: 1800, showMs: 5000, timeoutMs: 45000, hint: true, starSize: 210, burstSize: 620, accessorySize: 320, armMs: 600,
             idle:     { frames: files('star/idle', 48),  fps: 24 },
             shake:    { frames: files('star/shake', 36), fps: 30 },
             confetti: { frames: files('confetti', 48),   fps: 30 },
             img: 'assets/accessory/goggles.png' },
  hands:   { enabled: true, numHands: 4, intervalMs: 60, minAmp: 0.16, minSwings: 3, windowMs: 3000 },   // MediaPipe GestureRecognizer: hand swing is measured in hand-lengths (lower minAmp = more sensitive)
  wave:    { windowMs: 2000, minSwings: 3, minAmp: 0.12, holdMs: 700, holdUpMs: 900 },   // minAmp = side-to-side swing of the hand in shoulder-widths; lower = more sensitive
  // ---- camera / tracking ----
  tracking: {
    maxPeople: 3, faceThreshold: 0.35, matchDist: 260, dropMs: 1200, smooth: 0.35, version: '0.10.14',
    wasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
    pose: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    gesture: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
    selfie: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',   // backup cutout model
  },
  camera: { w: 1280, h: 720 },                              // requested camera size (more pixels = better face recognition at a distance)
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
