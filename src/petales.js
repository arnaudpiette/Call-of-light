import { allure } from './allure.js';
import { etat, souris, calme, tactile, borne } from './etat.js';

// Pétales de cerisier du premier écran : un calque derrière la manette, un devant.
// Chaque pétale est peint une seule fois, puis tourne et se retourne en tombant. La lame les souffle de part et d'autre de la coupe.
const COTE = 80, TEINTES = [['#ef6f9c', '#f9a3c0', '#ffdde8'], ['#e85f90', '#f58fb2', '#ffd0df'], ['#f58bae', '#fcb8ce', '#ffeaf1']];
const FORMES = [[.36, .07], [.31, .10], [.40, .05]]; // demi-largeur, profondeur de l'encoche

function trace(x, [l, n]) {
  x.beginPath(); x.moveTo(0, .46);
  x.bezierCurveTo(-l * .55, .30, -l * 1.25, -.06, -l * .72, -.36); x.quadraticCurveTo(-l * .42, -.50, 0, -.46 + n);
  x.quadraticCurveTo(l * .46, -.50, l * .76, -.34); x.bezierCurveTo(l * 1.2, -.04, l * .5, .32, 0, .46); x.closePath();
}
// envers : plus pâle, comme un pétale vu à contre-jour ; flou : pétale tout près de l'œil
function image(i, envers, flou) {
  const m = document.createElement('canvas'); m.width = m.height = COTE; const x = m.getContext('2d'), [fonce, moyen, clair] = TEINTES[i];
  if (flou) { // une ombre portée sans son objet : le seul flou que tous les navigateurs savent dessiner
    x.shadowColor = moyen; x.shadowBlur = COTE * .11; x.shadowOffsetX = COTE * 2; x.translate(-COTE * 1.5, COTE / 2); x.scale(COTE * .72, COTE * .72); trace(x, FORMES[i]); x.fill(); return m;
  }
  x.translate(COTE / 2, COTE / 2); x.scale(COTE * .96, COTE * .96); trace(x, FORMES[i]); x.clip();
  const g = x.createLinearGradient(0, .46, 0, -.46); g.addColorStop(0, envers ? moyen : fonce); g.addColorStop(.42, envers ? clair : moyen); g.addColorStop(1, envers ? '#fff0f5' : clair); x.fillStyle = g; x.fillRect(-.5, -.5, 1, 1);
  const o = x.createLinearGradient(-.34, 0, .34, 0); o.addColorStop(0, 'rgba(190,60,110,.26)'); o.addColorStop(.42, 'rgba(255,255,255,.22)'); o.addColorStop(1, 'rgba(190,60,110,.10)'); x.fillStyle = o; x.fillRect(-.5, -.5, 1, 1);
  x.strokeStyle = 'rgba(205,75,125,.16)'; x.lineWidth = .014; for (const k of [-.16, -.07, 0, .08, .17]) { x.beginPath(); x.moveTo(0, .44); x.quadraticCurveTo(k * 1.1, .05, k, -.26); x.stroke(); }
  return m;
}

export function creerPetales(papier, manette) {
  if (calme) return { dupliquer() {}, dessiner() {} };
  const calque = (nom) => { const c = document.createElement('canvas'); c.className = `petales petales-${nom}`; c.setAttribute('aria-hidden', 'true'); c.width = c.height = 1; return c; };
  const fond = calque('fond'), avant = calque('avant'); manette.before(fond); manette.after(avant);
  const couches = [[fond], [avant]], images = TEINTES.map((_, i) => [image(i, false), image(i, true), image(i, false, true)]);

  const h = Math.random, P = [];
  // vise : un pétale de devant sur deux naît au-dessus de la manette, pour qu'il en passe toujours sur elle
  const naitre = (p, y) => Object.assign(p, { x: p.vise ? .34 + h() * .5 : h() * 1.3 - .08, y, gx: 0, gy: 0, a: h() * 6.28, f: h() * 6.28, va: (h() - .5) * 1.5, vf: 1 + h() * 1.7, o: h() * 6.28, i: h() * 3 | 0 });
  const semer = (n, devant, z0, z1, flou) => { for (let i = 0; i < n; i++) P.push(naitre({ devant, flou, vise: devant && !flou && i % 2,  z: z0 + (z1 - z0) * h() }, (i + h()) / n * 1.15 - .1)); };
  if (allure.legere) { semer(9, 0, .2, .5); semer(8, 1, .55, .9); } else { semer(tactile ? 18 : 30, 0, .12, .5); semer(tactile ? 13 : 24, 1, .55, .9); semer(tactile ? 2 : 3, 1, 1.35, 1.8, true); }

  let prec = 0, manche = 0, naissance = 0, libre = true;
  function dessiner(t, lame) {
    const dt = borne(t - prec, 0, .05), s = etat; prec = t;
    if (s.page >= 1) { if (!libre) { libre = true; couches.flat().forEach((c) => { c.width = c.height = 1; }); } return; } // la page est passée : mémoire rendue
    if (allure.legere && s.page > .03) return; // téléphone modeste : la page s'envole avec ses pétales, sans les redessiner
    const W = fond.clientWidth, H = fond.clientHeight; if (!W || !H) return; libre = false; naissance = Math.min(1, naissance + dt * .9);
    const D = allure.legere ? 1 : Math.min(devicePixelRatio || 1, 1.5), w = Math.round(W * D), ht = Math.round(H * D), u = Math.max(.74, Math.min(W * 1.25, H) / 900);
    const visibles = couches.map((c) => (s.page > 0 ? c : c.slice(0, 1))); // la seconde moitié de page n'existe qu'une fois la page fendue
    const x = visibles.map((c) => c.map((k) => { if (k.width !== w || k.height !== ht) { k.width = w; k.height = ht; } const q = k.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, ht); q.imageSmoothingQuality = 'high'; return q; }));

    // souffle de la lame : chaque pétale est chassé de son côté de la coupe
    const dm = s.manche - manche; manche = s.manche; const lx = lame.x1 - lame.x0, ly = lame.y1 - lame.y0, L = Math.hypot(lx, ly) || 1, nx = ly / L, ny = -lx / L;
    const vent = 26 + 15 * Math.sin(t * .37) + 9 * Math.sin(t * .91 + 1);
    for (const p of P) {
      if (Math.abs(dm) > .0004) { const c = (p.x * W - lame.x0) * nx + (p.y * H - lame.y0) * ny, f = Math.sign(c || 1) * dm * 1500 * (.5 + p.z) * Math.exp(-Math.abs(c) / (W * .4)); p.gx += nx * f; p.gy += ny * f; }
      const frein = Math.exp(-dt * 1.7); p.gx *= frein; p.gy *= frein;
      const elan = Math.min(3, Math.hypot(p.gx, p.gy) / 160), balance = Math.sin(t * (.7 + p.vf * .3) + p.o);
      p.x += (-(vent + balance * 34) * (.45 + p.z) * u + p.gx) * dt / W; p.y += ((44 + 50 * p.z + 13 * Math.cos(t * 1.3 + p.o)) * u + p.gy) * dt / H;
      p.a += (p.va * (.55 + elan) + balance * .5) * dt; p.f += p.vf * (.8 + elan) * dt;
      const T = (15 + 31 * p.z) * u * (p.flou ? 1.5 : 1), m = T / H + .02, mx = T / W + .02;
      if (p.y > 1 + m) naitre(p, -m); else if (p.x < -mx - .02) p.x = 1 + mx; else if (p.x > 1.24 + mx) p.x = -mx;
      const c = Math.cos(p.f), plat = Math.max(.16, Math.abs(c)), im = images[p.i][p.flou ? 2 : c > 0 ? 0 : 1], co = Math.cos(p.a), si = Math.sin(p.a);
      const X = (p.x * W - souris.lx * 16 * p.z) * D, Y = (p.y * H - souris.ly * 10 * p.z) * D, k = T * D / COTE;
      for (const q of x[p.devant]) { q.globalAlpha = naissance * (p.flou ? .5 : p.devant ? 1 : .55 + p.z * .8); q.setTransform(co * k * plat, si * k * plat, -si * k, co * k, X, Y); q.drawImage(im, -COTE / 2, -COTE / 2); }
    }
  }
  return { dupliquer(copie) { couches[0].push(copie.querySelector('.petales-fond')); couches[1].push(copie.querySelector('.petales-avant')); }, dessiner };
}
