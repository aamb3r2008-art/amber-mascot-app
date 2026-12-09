# Mascot Companion (3:2 web app)
Open `index.html` in Chrome or Edge (double-click works) and allow the camera. Needs internet on first load.
Source is in `js/`; it is bundled into `app.js` with `npx esbuild js/main.js --bundle --format=iife --target=es2020 --outfile=app.js`. Small tweaks: edit `settings.js` (no rebuild).
Press G for debug boxes. Stand far enough back that your whole body, feet included, is in the camera view.

- `js/config.js` – animations, sizes, interaction & wave settings (edit most things here)
- New mascot animation: drop PNG frames in `assets/mascot/<name>/`, add an entry under `animations`
- New interaction: add `js/interactions/<name>.js` calling `register({...})` (see meet.js), import it in `interactions/index.js`
- `js/gestures.js` gestures · `js/face.js` facial-recognition hook (to be filled in) · `js/tracker.js` camera→stage mapping
- `js/cutout.js` – shows the real person (full body, background removed) using the pose model's segmentation mask; turn off with `cutout.enabled:false` in config

## Who gets which mascot (face recognition: OpenCV.js + YuNet + SFace)
- `js/config.js` -> `users` lists the recognised people and the mascot each one owns (`mascots`). Only these people get a mascot.
- How it works: the pose tracker finds each body, the head is cropped from the camera, **YuNet** finds the face and 5 landmarks, the face is aligned, **SFace** turns it into 128 numbers, and that is compared (cosine similarity) with the saved faces in `assets/faces/faces-sface.json` (numbers only, no photos).
- **Calibrate with the real camera (recommended):** stand in view ALONE, press **E**, then **1** (or **2**). Follow the prompts (look at the camera, turn a little left/right). It saves 14 samples for that user in this browser. Do this once per user, on the machine that runs the app. **Shift+C** clears them, **X** downloads them.
- Matching is strict on purpose: the same user must match several times in a row, be clearly more similar than the other user, and pass the similarity limit (strangers get no mascot). Press **G** to see each person's similarity to both users and why a face was skipped.
- Face recognition needs the hosted (https) page or localhost. Opened as a plain file it falls back to giving mascots out in order of arrival. First load downloads about 52 MB of models (cached afterwards).
- **Clothing fallback:** when a face is turned away (walking sideways), the torso colours learned from each user's last face match (or from the E calibration) keep and give the right mascot. They expire after `body.hours` (12) because clothes change daily. Calibrate (E, then 1 or 2) each day in the clothes they are wearing. Someone wearing very similar colours could be mistaken for a user until a face contradicts it.
