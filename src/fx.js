import { ENTAILLE, poseDuel, etat, borne, cadre, calme } from './etat.js';
import { PLANCHES } from './monde.js';

// Couche 2D au-dessus de la scène : traits de lame, étincelles, éclairs, braises, pétales.
export function creerFx(canvas, monde) {
  const c = canvas.getContext('2d'); let W = 0, H = 0, D = 1;
  const P = []; const tetes = {}; let bolts = [], tBolt = 0;
  const taille = () => { const w = canvas.clientWidth, h = canvas.clientHeight; D = Math.min(devicePixelRatio || 1, 1.5); if (w !== W || h !== H || canvas.width !== Math.round(w * D)) { W = w; H = h; canvas.width = Math.round(w * D); canvas.height = Math.round(h * D); } };

  function gerbe(x, y, n, dx, dy, teinte, force = 1) {
    for (let i = 0; i < n && P.length < 420; i++) {
      const a = Math.atan2(dy, dx) + (Math.random() - .5) * 2.4, v = (120 + Math.random() * 620) * force;
      P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 900, vie: .35 + Math.random() * .6, t: 0, r: .6 + Math.random() * 1.7, c: teinte, k: 0 });
    }
  }
  // un trait effilé : pointe vive, traîne qui s'amincit
  function trait(x0, y0, x1, y1, t, a, ep, halo, coeur) {
    if (a <= 0 || t <= 0) return;
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const q = borne(t * 1.02), p = borne(t - .62) * .7;
    const hx = x0 + dx * q, hy = y0 + dy * q, qx = x0 + dx * p, qy = y0 + dy * p, mx = qx + (hx - qx) * .72, my = qy + (hy - qy) * .72;
    const court = borne((q - p) * 2.6); const lame = (e0) => { const e = e0 * court; c.beginPath(); c.moveTo(qx, qy); c.quadraticCurveTo(mx + nx * e, my + ny * e, hx, hy); c.quadraticCurveTo(mx - nx * e, my - ny * e, qx, qy); c.fill(); };
    c.globalAlpha = a * .16; c.fillStyle = halo; lame(ep * 9); lame(ep * 5);
    c.globalAlpha = a * .75; lame(ep * 1.9); c.globalAlpha = a; c.fillStyle = coeur; lame(ep * .95);
  }
  function eclair(x, y, a, L, ep, prof = 0) {
    const pts = [[x, y]]; let ang = a; const n = 9;
    for (let i = 1; i <= n; i++) { ang = a + (Math.random() - .5) * 1.5; const s = L / n * (.6 + Math.random() * .8); x += Math.cos(ang) * s; y += Math.sin(ang) * s; pts.push([x, y]); if (prof < 2 && Math.random() < .22) eclair(x, y, ang + (Math.random() - .5) * 1.7, L * .42, ep * .55, prof + 1); }
    bolts.push({ pts, ep });
  }
  const chemin = (pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };

  // tête de lame : étincelles proportionnelles au chemin parcouru, donc à la vitesse du scroll
  function suivre(id, x, y, actif, teinte) {
    const p = tetes[id]; tetes[id] = actif ? { x, y } : null; if (!actif || !p || calme) return;
    const d = Math.hypot(x - p.x, y - p.y); if (d > 1) gerbe(x, y, Math.min(26, d * .22), x - p.x, y - p.y, teinte);
  }

  function dessiner(t, dt) {
    taille(); if (!W) return; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H);
    const s = etat, L = s.lames, u = Math.min(W, H) / 900;
    if (L.manette?.a > 0) { const l = L.manette; trait(l.x0, l.y0, l.x1, l.y1, l.t, l.a, 5 * u + 2, '#ff5a14', '#fff6e0'); suivre('m', l.x0 + (l.x1 - l.x0) * l.t, l.y0 + (l.y1 - l.y0) * l.t, l.t > 0 && l.t < 1, '#ff6a1c'); }
    if (L.page?.a > 0) { const l = L.page; trait(l.x0, l.y0, l.x1, l.y1, l.t, l.a, 5 * u + 2, '#ff7a18', '#fff6e0'); suivre('p', l.x0 + (l.x1 - l.x0) * l.t, l.y0 + (l.y1 - l.y0) * l.t, l.t > 0 && l.t < 1, '#ff8a2c'); }

    c.globalCompositeOperation = 'lighter';
    if (s.coupe > 0 && s.coupe < .98) {
      const l = monde.lame(), x = l.x * W, y = l.y * H, x0 = -W * .1, y0 = y + (x - x0) * l.pente, x1 = W * 1.12, y1 = y - (x1 - x) * l.pente;
      trait(x0, y0, x1, y1, borne((x - x0) / (x1 - x0)), 1 - borne((s.coupe - .58) * 4), 6 * u + 2, '#ff7a18', '#fff3d0'); suivre('h', x, y, s.coupe < .6, '#ffb046');
    } else tetes.h = null;

    // la lame qui allume le mot PITCH, puis les lucioles du torii
    if (s.portail > 0 && s.planche < .5) {
      const p = PLANCHES.pitch, k = cadre(p.ratio, W / H, s.zoomP, p.fx, p.fy, p.mini), X = (v) => ((v - k.x) / k.w) * W, Y = (v) => ((v - k.y) / k.h) * H, E = ENTAILLE;
      const x0 = X(E.x0 - .03), y0 = Y(E.y0 + .009), x1 = X(E.x1 + .06), y1 = Y(E.y1 - .016), a = s.allume, actif = a > 0 && a < 1;
      if (actif) trait(x0, y0, x1, y1, a, 1 - borne((a - .8) * 5), 4 * u + 1.5, '#6dff2c', '#f6ffe0');
      suivre('t', x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, actif, '#b4ff4a');
      if (!calme && s.pousse < .5 && P.length < 90 && Math.random() < .16) P.push({ x: W * (.5 + (Math.random() - .5) * .8), y: H * (.45 + Math.random() * .5), vx: (Math.random() - .5) * 26, vy: -8 - Math.random() * 26, g: -2, vie: 3 + Math.random() * 3, t: 0, r: .7 + Math.random() * 1.5, c: '#b9ff57', k: 1 });
    } else tetes.t = null;

    // point d'impact du duel
    if (s.eclairs > .01 || s.contact > .01) {
      const p = PLANCHES.choc, k = cadre(p.ratio, W / H, 1.04, p.fx, p.fy, p.mini), croix = s.eclairs < .01, x = croix ? W / 2 : ((.5175 - k.x) / k.w) * W, y = croix ? H * (.5 + poseDuel(W / H, 1).yc) : ((.487 - k.y) / k.h) * H, e = croix ? s.contact * .85 : s.eclairs;
      if (t - tBolt > .07) { tBolt = t; bolts = []; const n = calme ? 0 : 2 + Math.floor(Math.random() * 4 * e); for (let i = 0; i < n; i++) eclair(x, y, Math.random() * 6.28, (.22 + Math.random() * .42) * Math.min(W, H * 1.3) * e, 1.6 * u + .8); if (!calme && Math.random() < .6) gerbe(x, y, 9 * e, Math.random() - .5, -.6, Math.random() < .5 ? '#c79bff' : '#ffb046', .9); }
      const r = Math.min(W, H) * (.34 + .05 * Math.sin(t * 31)) * e, gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,246,255,.95)'); gr.addColorStop(.06, 'rgba(226,190,255,.75)'); gr.addColorStop(.22, 'rgba(140,70,255,.13)'); gr.addColorStop(1, 'rgba(90,40,200,0)');
      c.globalAlpha = e; c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
      c.lineJoin = 'round'; c.lineCap = 'round';
      for (const b of bolts) { c.globalAlpha = .22 * e; c.strokeStyle = '#9a55ff'; c.lineWidth = b.ep * 7; chemin(b.pts); c.globalAlpha = .95 * e; c.strokeStyle = '#f3e6ff'; c.lineWidth = b.ep; chemin(b.pts); }
    }

    // braises et pétales : la scène respire même sans scroll
    if (!calme) {
      const sombre = s.foret > 0 && s.page > .4;
      if (sombre && s.planche > 1.5 && s.ouvre > .3 && Math.random() < .5) P.push({ x: Math.random() * W, y: H + 8, vx: (Math.random() - .3) * 40, vy: -40 - Math.random() * 90, g: -8, vie: 3 + Math.random() * 3, t: 0, r: .7 + Math.random() * 1.6, c: '#ff8a2c', k: 1 });
      if (s.planche > .5 && s.planche < 1.5 && s.chute > .3 && P.length < 160 && Math.random() < .22) P.push({ x: Math.random() * W * 1.2, y: -10, vx: -50 - Math.random() * 60, vy: 34 + Math.random() * 50, g: 0, vie: 9, t: 0, r: 2.5 + Math.random() * 4.5, c: '#e58aa8', k: 2, a: Math.random() * 6 });
    }
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt; if (p.t > p.vie || (p.c === '#b9ff57' && s.planche > .5) || p.y > H + 30 && p.k !== 1) { P.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const v = 1 - p.t / p.vie;
      if (p.k === 0) { c.globalCompositeOperation = s.page > .3 ? 'lighter' : 'source-over'; c.globalAlpha = v; c.strokeStyle = p.c; c.lineWidth = p.r; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .022, p.y - p.vy * .022); c.stroke(); }
      else if (p.k === 1) { p.x += Math.sin(t * 2 + p.r * 9) * .4; c.globalCompositeOperation = 'lighter'; c.fillStyle = p.c; const v2 = v * borne(p.t * 1.6); c.globalAlpha = v2 * .25; c.beginPath(); c.arc(p.x, p.y, p.r * 3.4, 0, 7); c.fill(); c.globalAlpha = v2; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
      else { c.globalCompositeOperation = 'source-over'; c.globalAlpha = .8 * borne(p.t * 2); c.fillStyle = p.c; const w = Math.abs(Math.cos(p.a + t * 1.7)); c.beginPath(); c.ellipse(p.x + Math.sin(t + p.a) * 14, p.y, p.r, p.r * .3 + p.r * .4 * w, p.a + t, 0, 7); c.fill(); }
    }
    c.globalCompositeOperation = 'source-over';
    if (s.flash > .003 && !calme) { c.globalAlpha = s.flash; c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W, H); }
    c.globalAlpha = 1;
  }
  return { dessiner, gerbe };
}
