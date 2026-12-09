# amber-mascot-app
## Fixed mascot size and floor line
Every mascot is always the same size and stands on the same floor line (`mascot.fixed` in `js/config.js`: `height` and `y` as fractions of the stage). Only left/right follows the person. Set `mascot.fixed.enabled: false` to size and depth them by each person again.

## Meet-and-wave (both users in frame)
When both registered users are recognised at the same time, their mascots run to the middle and keep waving, staying in place until the two users have walked past each other. Then they go back to following their user.
It plays once per visit and re-arms after either user has been out of frame for 2.5 s. Settings: `meet` in `js/config.js` (`passMargin`, `maxMs`, `gap`). Wave frames: `assets/mascot/cat_wave/`, `assets/mascot/robot_wave/`.
 `meet.bothUsers: false` to go back to "any two people standing close together".

## The star and the accessory unlock
2 s after the two mascots start waving, an idle star floats above them. When either user waves at it (the same gesture detection as everywhere else, `person.waving`), the star shakes for ~1.8 s, bursts into confetti and reveals the accessory, which floats there for 5 s and then fades. It plays once per meeting. After it appears it only needs ONE of the two users in frame: if the other leaves, the star follows whoever is left and either user's wave unlocks it. It leaves if both users go (2.5 s) or nobody waves for 45 s (`mystery.timeoutMs`).
Settings: `mystery` in `js/config.js` (`afterMs`, `shakeMs`, `showMs`, sizes, `enabled`). Art: `assets/star/idle`, `assets/star/shake`, `assets/confetti`, `assets/accessory/goggles.png` (swap the image for another accessory).
Testing without a camera: set `window.__forceWave = true` in the browser console to make every tracked person count as waving.

## Wave detection (MediaPipe GestureRecognizer)
`js/hands.js` runs MediaPipe's GestureRecognizer (model loaded from `tracking.gesture` in `js/config.js`). A wave = an open, raised hand (Open_Palm, or 3+ fingers extended) swinging side to side, 3 swings within 2 s (`hands` in the config; lower `minAmp` = more sensitive). Each hand is given to the nearest person. The older pose-wrist check (`js/gestures.js`) still runs as a backup, either one counts.
Press G to see `hands ready(n)` in the top line and, per person, e.g. `hands:Right:open 2/3` while waving.
