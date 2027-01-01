import { allure } from './allure.js';
import { ENTAILLE, etat, borne, cadre, calme } from './etat.js';
import { PLANCHES, pointImpact } from './planches.js';

// Images de lumière calculées une seule fois : aucun bord net, aucun coût par image.
const memoire = {};
function image(cle, w, h, f) {
  if (memoire[cle]) return memoire[cle]; const m = document.createElement('canvas'); m.width = w; m.height = h; const x = m.getContext('2d'), I = x.createImageData(w, h), d = I.data;
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const [r, v, b, a] = f((i + .5) / w, (j + .5) / h * 2 - 1); d[k] = r; d[k + 1] = v; d[k + 2] = b; d[k + 3] = borne(a) * 255; }
  x.putImageData(I, 0, 0); return memoire[cle] = m;
}
const rvb = (t) => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)), versBlanc = (t, k) => t.map((v, i) => v + ([255, 248, 232][i] - v) * k);
const imageLame = (t) => image('l' + t, 1024, 128, (x, y) => {
  const T = rvb(t), pointe = 1 - borne((x - .965) / .035) ** 2, s = Math.pow(x, .6) * pointe + 1e-4, d = Math.abs(y);
  const coeur = Math.exp(-((d / (.052 * s)) ** 2)), metal = Math.exp(-((d / (.115 * s)) ** 1.6)), halo = Math.exp(-((d / (.36 * s)) ** 1.5)) * borne((1 - d) * 4), f = Math.pow(x, 1.3) * borne(pointe * 3);
  return [...versBlanc(T, borne(coeur * 1.1 + metal * .25)), Math.max(coeur, metal * .8, halo * .34) * f];
});
const imageLueur = (t) => image('g' + t, 128, 128, (x, y) => { const r = Math.hypot(x * 2 - 1, y); return [...versBlanc(rvb(t), Math.exp(-r * 9)), (Math.exp(-r * 13) + Math.exp(-r * 4.2) * .5) * borne((1 - r) * 3)]; });
const imageBande = (t) => image('b' + t, 128, 128, (x, y) => { const d = Math.abs(y), b = borne(x * 6) * borne((1 - x) * 6); return [...versBlanc(rvb(t), .55 + .45 * Math.exp(-d * 7)), (Math.exp(-d * 16) * .9 + Math.exp(-d * 4) * .42) * borne((1 - d) * 3) * b]; });
const imageEtincelle = (t) => image('e' + t, 64, 12, (x, y) => { const s = Math.pow(x, .8) + .02, d = Math.abs(y) / s; return [...versBlanc(rvb(t), Math.exp(-d * d * 9) * x), Math.exp(-d * d * 3.2) * Math.pow(x, 1.2) * borne((1 - x) * 9)]; });

// Couche 2D au-dessus de la scène : traits de lame, étincelles, braises, pétales.
export function creerFx(canvas, monde) {
  const c = canvas.getContext('2d'); let W = 0, H = 0, D = 1;
  const P = []; const tetes = {}; let tImpact = 0;
  const taille = () => { const w = canvas.clientWidth, h = canvas.clientHeight; D = allure.legere ? 1 : Math.min(devicePixelRatio || 1, 1.5); if (w !== W || h !== H || canvas.width !== Math.round(w * D)) { W = w; H = h; canvas.width = Math.round(w * D); canvas.height = Math.round(h * D); } };

  function gerbe(x, y, n, dx, dy, teinte, force = 1, fin = 1) {
    for (let i = 0; i < n && P.length < (allure.legere ? 90 : 420); i++) {
      const a = Math.atan2(dy, dx) + (Math.random() - .5) * 2.4, v = (120 + Math.random() * 620) * force;
      P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 900, vie: .35 + Math.random() * .6, t: 0, r: (.6 + Math.random() * 1.7) * fin, c: teinte, k: 0 });
    }
  }
  // un trait de lame : cœur blanc, métal chaud, halo doux ; il s'affine puis s'éteint
  function trait(x0, y0, x1, y1, t, a, ep, teinte) {
    if (a <= .002 || t <= 0) return;
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), q = borne(t * 1.02), p = Math.max(borne(t - .7) * .5, (1 - a) * .55);
    const co = dx / L, si = dy / L, l = L * (q - p), h = Math.min(ep * 34 * (.3 + .7 * a), l * .22); if (l < 2) return;
    c.globalAlpha = Math.min(1, a * 1.3); c.setTransform(D * co, D * si, -D * si, D * co, D * (x0 + dx * p), D * (y0 + dy * p));
    c.drawImage(imageLame(teinte), 0, -h / 2, l, h);
    if (t < 1) { const r = ep * 26, g = imageLueur(teinte); c.globalAlpha = a; c.drawImage(g, l - r, -r, r * 2, r * 2); c.drawImage(g, l - r * 2.6, -r * .09, r * 3.4, r * .18); }
    c.setTransform(D, 0, 0, D, 0, 0);
  }
  // la lame de la manette : un trait effilé, pointe vive, traîne qui s'amincit
  function traitVif(x0, y0, x1, y1, t, a, ep, halo, coeur) {
    if (a <= 0 || t <= 0) return;
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const q = borne(t * 1.02), p = borne(t - .62) * .7;
    const hx = x0 + dx * q, hy = y0 + dy * q, qx = x0 + dx * p, qy = y0 + dy * p, mx = qx + (hx - qx) * .72, my = qy + (hy - qy) * .72;
    const court = borne((q - p) * 2.6), lame = (e0) => { const e = e0 * court; c.beginPath(); c.moveTo(qx, qy); c.quadraticCurveTo(mx + nx * e, my + ny * e, hx, hy); c.quadraticCurveTo(mx - nx * e, my - ny * e, qx, qy); c.fill(); };
    c.globalAlpha = a * .16; c.fillStyle = halo; lame(ep * 9); lame(ep * 5);
    c.globalAlpha = a * .75; lame(ep * 1.9); c.globalAlpha = a; c.fillStyle = coeur; lame(ep * .95);
  }
  // la lumière de la coupe irradie de part et d'autre de la lame, au lieu de voiler tout l'écran
  function irradier(x0, y0, x1, y1, f, teinte) {
    if (f < .004 || calme) return; const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), h = Math.min(W, H) * (.5 + 1.1 * (1 - f));
    c.setTransform(D * dx / L, D * dy / L, -D * dy / L, D * dx / L, D * x0, D * y0); c.globalAlpha = f * .95; c.drawImage(imageBande(teinte), -L * .1, -h / 2, L * 1.2, h); c.setTransform(D, 0, 0, D, 0, 0);
  }

  // tête de lame : étincelles proportionnelles au chemin parcouru, donc à la vitesse du scroll
  function suivre(id, x, y, actif, teinte, max = 20, taux = .16) {
    const p = tetes[id]; tetes[id] = actif ? { x, y } : null; if (!actif || !p || calme) return;
    const d = Math.hypot(x - p.x, y - p.y); if (d > 1) gerbe(x, y, Math.min(max, d * taux), x - p.x, y - p.y, teinte);
  }

  let vide = false;
  function dessiner(t, dt) {
    taille(); if (!W) return;
    if (allure.legere) { const rien = !P.length && etat.foret <= 0 && !(etat.lames.manette?.a > 0) && etat.eclair <= .003; if (rien !== vide) { vide = rien; canvas.style.visibility = rien ? 'hidden' : ''; } if (rien) return; }
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H);
    const s = etat, L = s.lames, u = Math.min(W, H) / 900;
    if (L.manette?.a > 0) { const l = L.manette; traitVif(l.x0, l.y0, l.x1, l.y1, l.t, l.a, 5 * u + 2, '#ff5a14', '#fff6e0'); suivre('m', l.x0 + (l.x1 - l.x0) * l.t, l.y0 + (l.y1 - l.y0) * l.t, l.t > 0 && l.t < 1, '#ff6a1c', 26, .22); }
    if (L.page?.a > 0) { const l = L.page; trait(l.x0, l.y0, l.x1, l.y1, l.t, l.a, 5 * u + 2, '#ff7a18'); suivre('p', l.x0 + (l.x1 - l.x0) * l.t, l.y0 + (l.y1 - l.y0) * l.t, l.t > 0 && l.t < 1, '#ff8a2c'); }

    if (s.flash > .004) { const l = L.page; irradier(l.x0, l.y0, l.x1, l.y1, s.flash, '#ffa24a'); }

    c.globalCompositeOperation = 'lighter';
    if (s.coupe > 0 && s.coupe < .98) {
      const l = monde.lame(), x = l.x * W, y = l.y * H, x0 = -W * .1, y0 = y + (x - x0) * l.pente, x1 = W * 1.12, y1 = y - (x1 - x) * l.pente;
      trait(x0, y0, x1, y1, borne((x - x0) / (x1 - x0)), 1 - borne((s.coupe - .56) * 5), 6 * u + 2, '#ff7a18'); suivre('h', x, y, s.coupe < .6, '#ffb046');
    } else tetes.h = null;

    // la lame qui allume le mot PITCH, puis les lucioles du torii
    if (s.foret > 0 && !s.seuil && s.planche < .5) {
      const p = PLANCHES.pitch, k = cadre(p.ratio, W / H, s.zoomP, p.fx, p.fy, p.mini), X = (v) => ((v - k.x) / k.w) * W, Y = (v) => ((v - k.y) / k.h) * H, E = ENTAILLE;
      const x0 = X(E.x0 - .03), y0 = Y(E.y0 + .009), x1 = X(E.x1 + .06), y1 = Y(E.y1 - .016), a = s.allume, actif = a > 0 && a < 1;
      if (actif) trait(x0, y0, x1, y1, a, 1 - borne((a - .8) * 5), 4 * u + 1.5, '#6dff2c');
      suivre('t', x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, actif, '#b4ff4a');
      if (!calme && s.pousse < .5 && P.length < 90 && Math.random() < .16) P.push({ x: W * (.5 + (Math.random() - .5) * .8), y: H * (.45 + Math.random() * .5), vx: (Math.random() - .5) * 26, vy: -8 - Math.random() * 26, g: -2, vie: 3 + Math.random() * 3, t: 0, r: .7 + Math.random() * 1.5, c: '#b9ff57', k: 1 });
    } else tetes.t = null;

    // point d'impact du duel : la lumière est dans le shader (energie, monde.js), ici seulement les étincelles
    if (s.eclairs > .01 || s.contact > .01) {
      const i = pointImpact(W / H), x = i.x * W, y = i.y * H;
      if (!calme && t - tImpact > .09) { tImpact = t; const sg = Math.random() < .5 ? -1 : 1; if (Math.random() < .7) gerbe(x, y, 5 * i.e, sg, -.35, i.croix && sg < 0 ? '#ffb46a' : '#cfa8ff', .75, .62); }
      if (!monde.vivant()) { // sans WebGL : une simple lueur
        const r = Math.min(W, H) * .4, gr = c.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,240,255,.8)'); gr.addColorStop(.05, 'rgba(214,170,255,.45)'); gr.addColorStop(.25, 'rgba(140,70,255,.14)'); gr.addColorStop(1, 'rgba(90,40,200,0)');
        c.globalAlpha = i.e; c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }

    // braises et pétales : la scène respire même sans scroll
    if (!calme) {
      const sombre = s.foret > 0 && s.page > .4;
      if (sombre && s.seuil && s.ouvre < .3 && Math.random() < .5) P.push({ x: Math.random() * W, y: H + 8, vx: (Math.random() - .3) * 40, vy: -40 - Math.random() * 90, g: -8, vie: 3 + Math.random() * 3, t: 0, r: .7 + Math.random() * 1.6, c: '#ff8a2c', k: 1 });
      if (s.planche > .5 && s.planche < 1.5 && s.chute > .3 && P.length < 160 && Math.random() < .22) P.push({ x: Math.random() * W * 1.2, y: -10, vx: -50 - Math.random() * 60, vy: 34 + Math.random() * 50, g: 0, vie: 9, t: 0, r: 2.5 + Math.random() * 4.5, c: '#e58aa8', k: 2, a: Math.random() * 6 });
    }
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t += dt; if (p.t > p.vie || (p.c === '#b9ff57' && s.planche > .5) || p.y > H + 30 && p.k !== 1) { P.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const v = 1 - p.t / p.vie;
      if (p.k === 0) { c.globalCompositeOperation = s.page > .3 ? 'lighter' : 'source-over'; const n = Math.hypot(p.vx, p.vy) || 1, co = p.vx / n, si = p.vy / n, lg = 5 + n * .036, e = p.r * 3.4; c.globalAlpha = Math.sqrt(v); c.setTransform(D * co, D * si, -D * si, D * co, D * p.x, D * p.y); c.drawImage(imageEtincelle(p.c), -lg, -e / 2, lg, e); c.setTransform(D, 0, 0, D, 0, 0); }
      else if (p.k === 1) { p.x += Math.sin(t * 2 + p.r * 9) * .4; c.globalCompositeOperation = 'lighter'; c.fillStyle = p.c; const v2 = v * borne(p.t * 1.6); c.globalAlpha = v2 * .25; c.beginPath(); c.arc(p.x, p.y, p.r * 3.4, 0, 7); c.fill(); c.globalAlpha = v2; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
      else { c.globalCompositeOperation = 'source-over'; c.globalAlpha = .8 * borne(p.t * 2); c.fillStyle = p.c; const w = Math.abs(Math.cos(p.a + t * 1.7)); c.beginPath(); c.ellipse(p.x + Math.sin(t + p.a) * 14, p.y, p.r, p.r * .3 + p.r * .4 * w, p.a + t, 0, 7); c.fill(); }
    }
    c.globalCompositeOperation = 'source-over';
    if (s.eclair > .003 && !calme) { c.globalAlpha = s.eclair; c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W, H); }
    c.globalAlpha = 1;
  }
  return { dessiner, gerbe };
}
