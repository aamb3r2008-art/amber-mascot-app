export async function load(C) {
  const srcs = new Set([C.stage.bg, C.mystery.img]);
  Object.values(C.animations).forEach(a => a.frames.forEach(f => srcs.add(f)));
  const out = {};
  await Promise.all([...srcs].map(s => new Promise(r => {
    const i = new Image(); i.onload = () => { out[s] = i; r(); }; i.onerror = () => { console.warn('missing asset', s); r(); }; i.src = s;
  })));
  return out;
}
