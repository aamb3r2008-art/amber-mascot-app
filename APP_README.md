# Mascot Companion (3:2 web app)
Open `index.html` in Chrome or Edge (double-click works) and allow the camera. Needs internet on first load.
Source is in `js/`; it is bundled into `app.js` with `npx esbuild js/main.js --bundle --format=iife --target=es2020 --outfile=app.js`. Small tweaks: edit `settings.js` (no rebuild).
Press G for debug boxes. Stand far enough back that your whole body, feet included, is in the camera view.

- `js/config.js` – animations, sizes, interaction & wave settings (edit most things here)
- New mascot animation: drop PNG frames in `assets/mascot/<name>/`, add an entry under `animations`
- New interaction: add `js/interactions/<name>.js` calling `register({...})` (see meet.js), import it in `interactions/index.js`
- `js/gestures.js` gestures · `js/face.js` facial-recognition hook (to be filled in) · `js/tracker.js` camera→stage mapping
- `js/cutout.js` – shows the real person (full body, background removed) using the pose model's segmentation mask; turn off with `cutout.enabled:false` in config

## Who gets which mascot (face recognition)
- `js/config.js` -> `users` lists the recognised people and the mascot each one owns (`mascots`). Only these people get a mascot.
- `assets/faces/faces.json` holds face descriptors (numbers, no photos). Add more entries per user to improve matching from other angles.
- **Calibrate with the real camera (recommended):** stand in view ALONE, press **E**, then **1** (or **2**). Follow the on-screen prompts (look at the camera, turn a little left/right). It saves 14 face samples for that user in this browser. Do this once per user, on the machine that runs the app. **Shift+C** clears the samples, **X** downloads them as a file.
- Matching is strict on purpose: a person must match the same user several times in a row, be clearly closer to that user than the other, and be close enough to count (strangers get no mascot).
- Face recognition needs the hosted (https) page or localhost. Opened as a plain file it falls back to giving mascots out in order of arrival.
