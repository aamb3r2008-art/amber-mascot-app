# amber-mascot-app
## Meet-and-wave (both users in frame)
When both registered users are recognised at the same time, their mascots run to the middle and wave (`meet` in `js/config.js`).
It plays once per visit and re-arms after either user has been out of frame for 2.5 s. Wave frames: `assets/mascot/cat_wave/`, `assets/mascot/robot_wave/`.
Set `meet.bothUsers: false` to go back to "any two people standing close together".
