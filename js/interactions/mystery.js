import { CONFIG as C } from '../config.js';
import { register } from '../engine.js';
// A "?" box floats above the pair; when either person waves it is revealed.
const anchor = w => {
  const ps = [w.mystery.a, w.mystery.b].filter(p => w.people.includes(p)); if (!ps.length) return null;
  return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: Math.max(130, Math.min(...ps.map(p => p.feetY - p.height)) - C.mystery.hoverY) };   // keep it on screen
};
register({
  id: 'mystery',
  canStart: w => w.mystery && !w.mystery.revealed,
  update(w) {
    const m = w.mystery;
    if (!m || !anchor(w) || (!m.revealed && w.t - m.born > C.mystery.timeoutMs)) { w.mystery = null; return true; }
    if (!m.revealed && w.people.some(p => p.waving)) { m.revealed = true; m.at = w.t; }
    if (m.revealed && w.t - m.at > C.mystery.showMs) { w.mystery = null; return true; }
  },
  draw(ctx, w, s, imgs) {
    const m = w.mystery, a = m && anchor(w); if (!a) return;
    const y = a.y + Math.sin(w.t / 300) * 6; ctx.save(); ctx.translate(a.x, y);
    if (!m.revealed) {
      ctx.shadowColor = '#c4b5fd'; ctx.shadowBlur = 30; ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.roundRect(-45, -45, 90, 90, 18); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.font = 'bold 60px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 4);
    } else {
      const k = Math.min(1, (w.t - m.at) / 400), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, im = imgs[C.mystery.img];  // ease-out-back pop
      if (im) { const h = 210 * e; ctx.drawImage(im, -h * im.width / im.height / 2, -h / 2, h * im.width / im.height, h); }
    }
    ctx.restore();
  },
});
