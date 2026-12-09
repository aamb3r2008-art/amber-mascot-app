// Tiny interaction runner. An interaction = { id, cooldownMs, canStart(w), start(w,hit), update(w,s)->done?, end?(w,s), draw?(ctx,w,s,imgs) }
const reg = [], active = new Map(), cool = {};
export const register = d => reg.push(d);
export function update(w) {
  for (const d of reg) if (!active.has(d.id) && w.t >= (cool[d.id] || 0)) { const hit = d.canStart(w); if (hit) active.set(d.id, { d, s: d.start?.(w, hit) || {} }); }
  for (const [id, a] of active) if (a.d.update(w, a.s)) { a.d.end?.(w, a.s); active.delete(id); cool[id] = w.t + (a.d.cooldownMs || 0); }
}
export const draw = (ctx, w, imgs) => active.forEach(a => a.d.draw?.(ctx, w, a.s, imgs));
