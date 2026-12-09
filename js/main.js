import { CONFIG as C } from './config.js';
import { load } from './assets.js';
import { PeopleTracker, measure } from './tracker.js';
import * as cutout from './cutout.js';
import * as face from './face.js';
import * as hands from './hands.js';
import * as engine from './engine.js';
import './interactions/index.js';

const canvas = document.getElementById('stage'), ctx = canvas.getContext('2d'), video = document.getElementById('cam');
const ui = document.getElementById('ui'), msg = document.getElementById('msg'), btn = document.getElementById('start');
canvas.width = C.stage.w; canvas.height = C.stage.h;
let debug = C.debug, landmarker = null, lastVT = -1, last = 0, imgs = {}, startedAt = 0;
let lib = null, fileset = null, seg = null, segTried = false, segActive = false;     // seg = backup person-cutout model
let enrolling = false, toast = '', toastAt = 0;
const say = t => { toast = t; toastAt = performance.now(); };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'g') debug = !debug;
  else if (k === 'e') { enrolling = !enrolling; say(enrolling ? 'Enrol: stand in view ALONE, then press 1 or 2 for that user' : 'Enrol off'); }
  else if (enrolling && /^[1-9]$/.test(k) && C.users[+k - 1]) { enrolling = false; face.guidedEnrol(video, () => [...tracker.people].sort((a, b) => b.height - a.height)[0], C.users[+k - 1], say); }
  else if (k === 'c' && e.shiftKey) { face.clearEnrol(); say('Camera face samples cleared'); }
  else if (k === 'x') { const u = URL.createObjectURL(new Blob([face.exportEnrol()], { type: 'application/json' })); Object.assign(document.createElement('a'), { href: u, download: 'faces-camera.json' }).click(); }
});
window.__appReady = true;                         // lets index.html detect a failed script load
const tracker = new PeopleTracker(), world = { t: 0, dt: 0, people: [], mystery: null };
face.bindPeople(() => tracker.people);

async function step(label, fn) {                  // shows progress and names the step that failed
  msg.textContent = label + '…';
  try { return await fn(); } catch (e) { throw new Error(`${label} failed: ${e.message || e}`); }
}
async function startCamera() {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
    throw new Error('the camera is blocked on this address. Open the app from its web address (https) or from the downloaded folder in Chrome or Edge.');
  const stream = await step('Opening camera', () => navigator.mediaDevices.getUserMedia({ video: { width: { ideal: C.camera.w }, height: { ideal: C.camera.h }, facingMode: 'user' } }));
  lib = await step('Loading tracking library', () => import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${C.tracking.version}/+esm`));
  fileset = await step('Loading tracking runtime', () => lib.FilesetResolver.forVisionTasks(C.tracking.wasm));
  const make = delegate => lib.PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: C.tracking.pose, delegate },
    runningMode: 'VIDEO', numPoses: C.tracking.maxPeople, outputSegmentationMasks: C.cutout.enabled });
  landmarker = await step('Loading pose model', async () => { try { return await make('GPU'); } catch (e) { console.warn('GPU delegate failed, using CPU', e); return await make('CPU'); } });
  video.srcObject = stream; await video.play(); ui.classList.add('hidden'); startedAt = performance.now();
  hands.init(lib, fileset);                       // MediaPipe gesture recogniser (wave detection), loads in the background
  face.init();                                    // loads in the background: mascots appear as soon as it is ready
}
async function initBackup() {                     // second cutout model, loaded only if the pose masks are not working
  const make = delegate => lib.ImageSegmenter.createFromOptions(fileset, { baseOptions: { modelAssetPath: C.tracking.selfie, delegate },
    runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
  try { seg = await make('GPU').catch(() => make('CPU')); segActive = true; }
  catch (e) { console.warn('backup model failed', e); cutout.fail('backup model failed: ' + (e.message || e)); }
}
btn.onclick = () => startCamera().catch(e => {
  console.error(e); msg.textContent = e.message + (window.top !== window ? ' (embedded views often block the camera. Open the page in its own tab.)' : '');
  btn.textContent = 'Try again'; ui.classList.remove('hidden');
});

function hint(text) {
  ctx.save(); ctx.font = '600 26px system-ui, sans-serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 48; ctx.fillStyle = 'rgba(13,7,34,.8)';
  ctx.beginPath(); ctx.roundRect(C.stage.w / 2 - w / 2, C.stage.h - 110, w, 56, 28); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(text, C.stage.w / 2, C.stage.h - 74); ctx.restore();
}
function frame(now) {
  const dt = Math.min((now - last) / 1000 || .016, .1); last = now;
  if (landmarker && video.readyState >= 2 && video.currentTime !== lastVT) {
    lastVT = video.currentTime;
    const v = { w: video.videoWidth, h: video.videoHeight };
    landmarker.detectForVideo(video, now, res => {      // callback form: the masks are only valid inside it
      tracker.update(res.landmarks.map((l, i) => ({ ...measure(l, v), idx: i })), now);
      const colors = []; for (const p of tracker.people) if (p.lastSeen === now && p.det != null) colors[p.det] = p.color;   // detection -> person colour
      try {
        if (segActive) seg.segmentForVideo(video, now, r => cutout.update(video, r.confidenceMasks, res.landmarks, colors, 'seg'));
        else cutout.update(video, res.segmentationMasks, res.landmarks, colors, 'pose');
      } catch (e) { console.warn('cutout error', e); cutout.fail('error: ' + (e.message || e)); }
    });
  }
  Object.assign(world, { t: now, dt, people: tracker.people });
  if (C.cutout.enabled && !segTried && startedAt && world.people.length && cutout.failing() && now - startedAt > 2500) { segTried = true; initBackup(); }
  if (world.wantHands || C.debug) hands.update(video, world.people, now);   // hands -> extends person.waveUntil while someone waves (only while the star waits)
  world.wantHands = false;
  for (const p of world.people) p.waving = now < (p.waveUntil || 0);
  face.update(video, world.people, now, (p, user, d) => {          // set: a face was matched to a user (after voting)
    const h = tracker.holder(user);
    if (h && h !== p && now - h.lastSeen < 500) return;           // that user's mascot is already following someone else
    p.setUser(user, d); p.viaBody = false; p.faceAt = now;
  }, p => p.clearUser());
  face.bodyUpdate(video, world.people, now, (p, user, s) => { p.setUser(user, s); p.viaBody = true; }, p => p.clearUser(), user => { const h = tracker.holder(user); return h && now - h.lastSeen < 500; });                                          // clear: this person turned out not to be that user
  if (face.state.status === 'failed' && C.face.fallback === 'order')   // no face recognition available: hand out users in order of arrival
    for (const p of world.people) if (!p.user) { const u = C.users.find(u => !tracker.holder(u)); if (u) p.setUser(u, 0); }
  if (C.face.holdMs) for (const p of world.people) if (p.user && now - p.confirmedAt > C.face.holdMs) p.clearUser();   // not confirmed by a face for too long: mascot disappears
  const owners = world.people.filter(p => p.mascot);                // only recognised people get a mascot
  owners.forEach(p => p.mascot.update(dt));
  engine.update(world);

  ctx.drawImage(imgs[C.stage.bg], 0, 0, C.stage.w, C.stage.h);
  cutout.draw(ctx);                                      // the real people (background removed), one colour each
  if (C.cutout.enabled && world.people.length && cutout.failing()) {
    cutout.drawFigures(ctx, world.people);
    hint(`Background removal off (${cutout.stats.reason || 'no mask data'}). Showing outlines.`);
  }
  [...owners].sort((a, b) => a.mascot.y - b.mascot.y).forEach(p => p.mascot.draw(ctx, imgs));
  engine.draw(ctx, world, imgs);
  if (face.state.status === 'failed') hint(C.face.fallback === 'order' ? 'Face recognition unavailable (open the hosted page). Giving mascots out in order.' : 'Face recognition unavailable.');
  if (now - toastAt < 3500) hint(toast);
  if (startedAt && !world.people.length && now - startedAt > 3500) hint('No person detected. Step back so your whole body is in view.');
  if (debug) {
    ctx.fillStyle = '#fff'; ctx.font = '20px monospace'; ctx.textAlign = 'left';
    ctx.fillText(`people ${world.people.length}  face ${face.state.status} (${face.quality.why} ${face.quality.px}px yaw ${face.quality.yaw}) hands ${hands.state.status}(${hands.state.hands}) cutout ${cutout.stats.mode} ${(cutout.stats.coverage * 100).toFixed(0)}%${cutout.stats.flipped ? ' (flipped)' : ''}  ${cutout.stats.reason}`, 16, 30);
    world.people.forEach(p => {
      ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.strokeRect(p.x - 20, p.feetY - p.height, 40, p.height);
      ctx.fillStyle = '#fff'; ctx.fillText(`#${p.id} ${p.user ? p.user.name + ' sim=' + p.dist.toFixed(2) : 'unknown'} [${p.rank || '-'}]${p.user && p.viaBody ? ' (by clothes)' : ''}${p.brank ? ' clothes: ' + p.brank : ''} ${p.moving ? 'walking' : 'idle'}${p.handInfo && p.handInfo.length ? ' hands:' + p.handInfo.join('|') : (p.waveInfo ? ' arms:' + p.waveInfo.join('|') : '')}${p.waving ? ' WAVE' : ''}`, p.x - 20, p.feetY - p.height - 6);
    });
  }
  requestAnimationFrame(frame);
}
load(C).then(i => { imgs = i; requestAnimationFrame(frame); });
