export async function load(C) {
  const srcs = new Set([C.stage.bg, C.mystery.img, ...C.mystery.idle.frames, ...C.mystery.shake.frames, ...C.mystery.confetti.frames]);
  [C.animations, ...Object.values(C.mascots)].forEach(set => Object.values(set).forEach(a => a.frames.forEach(f => srcs.add(f))));
  const out = {};
  await Promise.all([...srcs].map(s => new Promise(r => {
    const i = new Image();
    // decoded bitmaps stay in memory, so drawing them every frame is cheap
    i.onload = () => {
      if (!window.createImageBitmap) { out[s] = i; r(); return; }
      createImageBitmap(i).then(b => { out[s] = b; r(); }, () => { out[s] = i; r(); });
    };
    i.onerror = () => { console.warn('missing asset', s); r(); }; i.src = s;
  })));
  return out;
}
