# amber-mascot-app
## Meet-and-wave (both users in frame)
When both registered users are recognised at the same time, their mascots run to the middle and keep waving, staying in place until the two users have walked past each other. Then they go back to following their user.
It plays once per visit and re-arms after either user has been out of frame for 2.5 s. Settings: `meet` in `js/config.js` (`passMargin`, `maxMs`, `gap`). Wave frames: `assets/mascot/cat_wave/`, `assets/mascot/robot_wave/`.
The mystery accessory is switched off for now (`mystery.enabled: false`). Set `meet.bothUsers: false` to go back to "any two people standing close together".
