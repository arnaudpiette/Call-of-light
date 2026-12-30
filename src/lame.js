import { calme, tactile } from './etat.js';

// Le curseur est une lame : un geste vif laisse une entaille lumineuse.
export function creerLame(canvas, sons) {
  if (calme || tactile) { canvas.remove(); return { dessiner() {} }; }
  const c = canvas.getContext('2d'); const T = []; let dernier = 0, vide = true;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { const n = performance.now(), p = T[T.length - 1]; T.push({ x: e.clientX, y: e.clientY, t: n }); if (p) { const v = Math.hypot(e.clientX - p.x, e.clientY - p.y) / Math.max(4, n - p.t); if (v > 4.2 && n - dernier > 420) { dernier = n; sons.jouer('geste'); } } } }, { passive: true });
  function dessiner(maintenant) {
    while (T.length && maintenant - T[0].t > 190) T.shift();
    if (T.length < 3) { if (!vide) { c.clearRect(0, 0, canvas.width, canvas.height); vide = true; } return; }
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) { canvas.width = innerWidth; canvas.height = innerHeight; }
    c.clearRect(0, 0, canvas.width, canvas.height); vide = false;
    let L = 0; for (let i = 1; i < T.length; i++) L += Math.hypot(T[i].x - T[i - 1].x, T[i].y - T[i - 1].y);
    const f = Math.min(1, Math.max(0, (L - 90) / 380)); if (f <= 0) return;
    const forme = (ep) => {
      const g = [], d = [];
      for (let i = 0; i < T.length; i++) { const a = T[Math.max(0, i - 1)], b = T[Math.min(T.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = i / (T.length - 1), e = ep * f * Math.pow(Math.sin(Math.min(1, k * 1.08) * Math.PI * .5), 1.6) * (k > .93 ? (1 - k) / .07 : 1), nx = -(b.y - a.y) / l * e, ny = (b.x - a.x) / l * e; g.push([T[i].x + nx, T[i].y + ny]); d.unshift([T[i].x - nx, T[i].y - ny]); }
      c.beginPath(); [...g, ...d].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill();
    };
    c.fillStyle = '#ff6a14'; c.globalAlpha = .22; forme(11); c.globalAlpha = .8; forme(5); c.fillStyle = '#fff4d8'; c.globalAlpha = 1; forme(2.6);
  }
  return { dessiner };
}
