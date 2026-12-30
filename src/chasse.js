import { base, calme } from './etat.js';
import { titrer } from './entaille.js';

// Mini-jeu : les monstres sautent, la lame du curseur (ou le doigt) les coupe le long du geste.
const NOMS = ['cerf', 'loup', 'ibis', 'scorpion', 'sanglier', 'crabe', 'crapaud', 'lapin', 'mante', 'corbeau', 'chauve-souris', 'araignee', 'epineux', 'panda'];
const BUT = 30, DUREE = 10; // monstres à trancher, en secondes
export function creerChasse(section) {
  const cv = section.querySelector('canvas'), c = cv.getContext('2d'), score = section.querySelector('.score'), titre = section.querySelector('h2'), texte = section.querySelector('.chasse-texte p'), bouton = section.querySelector('[data-chasse]'), chrono = section.querySelector('.chrono'), chiffres = chrono.firstElementChild;
  const S = []; let W = 0, H = 0, D = 1, joue = false, pts = 0, prochain = 0, vues = false, msg = 0, reste = DUREE, attente = 0, patience = 0, court = false, fin = 0;
  const doigts = new Map(); // un geste par doigt : on peut jouer à deux pouces
  const V = [], B = [], E = [];
  function charger() { if (S.length) return; NOMS.forEach((n) => { const i = new Image(); i.src = `${base}img/monstres/${n}.webp`; i.n = n; S.push(i); }); }
  new IntersectionObserver(([e]) => { vues = e.isIntersecting; if (vues) charger(); }, { rootMargin: '20%' }).observe(section);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { charger(); o.disconnect(); } }, { rootMargin: '250%' }).observe(section); // les monstres se chargent bien avant qu'on arrive
  const charges = () => S.filter((i) => i.complete && i.naturalWidth).length;
  // place : position dans la volée, de 0 à 1 (en partie seulement)
  function lancer(place) {
    let pret = S.filter((i) => i.complete && i.naturalWidth && !V.some((v) => v.im === i)); if (joue) pret = pret.filter((i) => i.n !== 'panda' || Math.random() < .8); if (!pret.length) return;
    const im = pret[Math.floor(Math.random() * pret.length)], portrait = W < H;
    const h = (joue ? Math.min(H * .25, W * .33) : Math.min(H * .33, W * .42)) * (.8 + Math.random() * .35), x = joue ? W * (.12 + place * .76) : portrait ? W * (.15 + Math.random() * .7) : W * (.56 + Math.random() * .36), g = H * (joue ? 1.75 : 1.05), haut = H * (joue ? .56 + Math.random() * .22 : .62 + Math.random() * .24);
    V.push({ im, x, y: H + h * .5, vx: (W / 2 - x) * .22 + (Math.random() - .5) * 60, vy: -Math.sqrt(2 * g * haut), g, a: 0, va: (Math.random() - .5) * 1.1, h, w: h * im.naturalWidth / im.naturalHeight });
  }
  // une volée traverse l'écran : de quoi en trancher plusieurs d'un seul geste
  function volee() { const n = 4 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) lancer((i + .2 + Math.random() * .6) / n); }
  const afficher = () => { const s = reste.toFixed(1).replace('.', ','); if (chiffres.textContent !== s) chiffres.textContent = s; chrono.style.setProperty('--r', (reste / DUREE).toFixed(3)); chrono.classList.toggle('urgent', reste < 3); };
  function arreter() { joue = court = false; fin = 0; section.classList.remove('joue'); score.textContent = ''; doigts.clear(); }
  function finir() {
    const gagne = pts >= BUT, temps = (DUREE - reste).toFixed(1).replace('.', ','); arreter();
    titrer(titre, gagne ? '30 sur 30.<br>La lame est chaude.' : `${pts} sur ${BUT}.<br>La nuit gagne.`);
    texte.textContent = gagne ? `En ${temps} secondes. Le panda vous remercie, il a un canapé à retrouver.` : pts > 19 ? 'Il ne manquait presque rien. Visez les groupes : un seul geste peut en trancher plusieurs.' : 'Dix secondes, c’est court. Faites de grands gestes, d’un bord à l’autre de l’écran.';
    bouton.firstElementChild.textContent = 'Rejouer';
  }
  bouton.addEventListener('click', () => { joue = true; court = false; fin = 0; pts = 0; prochain = 0; msg = 0; reste = DUREE; attente = 1.6; patience = 20; V.length = 0; charger(); for (const i of S) if (i.complete && !i.naturalWidth) i.src = i.src; afficher(); score.textContent = `0/${BUT}`; section.classList.add('joue'); section.scrollIntoView({ block: 'start', behavior: calme ? 'auto' : 'smooth' }); });
  function trancher(v, a) {
    const n = [-Math.sin(a), Math.cos(a)];
    if (fin) { /* la partie est jouée, on tranche pour le plaisir */ } else if (v.im.n === 'panda' && joue) { pts = Math.max(0, pts - 1); score.textContent = 'Pas le panda !'; msg = performance.now() + 900; } else if (joue) { court = true; pts++; if (!msg) score.textContent = `${pts}/${BUT}`; if (pts >= BUT) { fin = .8; msg = 0; score.textContent = `${pts}/${BUT}`; } }
    for (const s of [-1, 1]) B.push({ ...v, s, ca: a - v.a, vx: v.vx + n[0] * s * 190, vy: v.vy * .35 + n[1] * s * 190 - 60, va: v.va + s * 1.7, t: 0 });
    E.push({ x: v.x, y: v.y, a, l: v.h * 1.5, t: 0 });
    for (let i = 0; i < (joue ? 14 : 22); i++) { const b = a + (Math.random() < .5 ? 0 : Math.PI) + (Math.random() - .5) * .9, f = 200 + Math.random() * 700; E.push({ p: 1, x: v.x, y: v.y, vx: Math.cos(b) * f, vy: Math.sin(b) * f, t: 0 }); }
  }
  section.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }, q = doigts.get(e.pointerId); if (!q || p.t - q.t > 120) { doigts.set(e.pointerId, p); return; }
    const dx = p.x - q.x, dy = p.y - q.y, L = Math.hypot(dx, dy); if (L < 9) return; doigts.set(e.pointerId, p); // les petits pas s'additionnent : un écran rapide en envoie beaucoup
    for (let i = V.length - 1; i >= 0; i--) { const v = V[i], k = Math.max(0, Math.min(1, ((v.x - q.x) * dx + (v.y - q.y) * dy) / (L * L))); if (Math.hypot(q.x + dx * k - v.x, q.y + dy * k - v.y) < v.h * .36) { V.splice(i, 1); trancher(v, Math.atan2(dy, dx)); } }
  }, { passive: true });
  for (const n of ['pointerleave', 'pointerup', 'pointercancel']) section.addEventListener(n, (e) => { if (n !== 'pointerup' || e.pointerType !== 'mouse') doigts.delete(e.pointerId); });
  function dessiner(t, dt) {
    if (!vues) return; const w = cv.clientWidth, h = cv.clientHeight; D = Math.min(devicePixelRatio || 1, 1.5); if (w !== W || h !== H) { W = w; H = h; cv.width = w * D; cv.height = h * D; }
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H);
    if (msg && performance.now() > msg) { msg = 0; if (joue) score.textContent = `${pts}/${BUT}`; }
    // le chrono part au premier monstre tranché, ou tout seul après un court répit ; sur une connexion lente, il attend les monstres
    const attend = joue && !court && charges() < 8; section.classList.toggle('patiente', attend);
    if (attend) {
      if (!msg) score.textContent = 'Ils arrivent…';
      if ((patience -= dt) < 0) { arreter(); titrer(titre, 'Les monstres<br>sont en retard.'); texte.textContent = 'Ils n’ont pas fini de se charger. Vérifiez votre connexion, puis relancez la chasse.'; }
    } else if (joue && !pts && !msg && score.textContent === 'Ils arrivent…') score.textContent = `0/${BUT}`;
    if (joue && !fin) { if (!court && charges() > 7 && (attente -= dt) < 0) court = true; if (court) { reste = Math.max(0, reste - dt); if (!reste) { fin = .8; msg = 0; score.textContent = `${pts}/${BUT}`; } } afficher(); }
    if (fin && (fin -= dt) <= 0) finir();
    prochain -= dt; if (prochain < 0 && joue && !fin && charges() > 7) { volee(); prochain = .5 + Math.random() * .25; } else if (prochain < 0 && !joue && !calme && V.length < 4) { lancer(0); prochain = .55 + Math.random() * .6; }
    const img = (v) => { c.drawImage(v.im, -v.w / 2, -v.h / 2, v.w, v.h); };
    for (let i = V.length - 1; i >= 0; i--) { const v = V[i]; v.vy += v.g * dt; v.x += v.vx * dt; v.y += v.vy * dt; v.a += v.va * dt; if (v.y > H + v.h && v.vy > 0) { V.splice(i, 1); continue; } c.save(); c.translate(v.x, v.y); c.rotate(v.a); img(v); c.restore(); }
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i]; b.t += dt; b.vy += b.g * 1.25 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; if (b.y > H + b.h) { B.splice(i, 1); continue; }
      c.save(); c.translate(b.x, b.y); c.rotate(b.a + b.ca); const r = b.h * 1.2; c.beginPath(); c.rect(-r, b.s < 0 ? -r : 0, r * 2, r); c.clip(); c.rotate(-b.ca); img(b); c.rotate(b.ca);
      const ch = Math.max(0, 1 - b.t * 1.3); c.globalCompositeOperation = 'lighter'; c.globalAlpha = ch; const g = c.createLinearGradient(0, 0, 0, b.s * b.h * .13); g.addColorStop(0, 'rgba(255,170,60,.9)'); g.addColorStop(1, 'rgba(255,90,10,0)'); c.fillStyle = g; c.scale(1, 1); c.beginPath(); c.ellipse(0, 0, b.w * .42, b.h * .12, 0, 0, 7); c.fill(); c.restore();
    }
    c.globalCompositeOperation = 'lighter';
    for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; e.t += dt; const d = e.p ? .5 : .32; if (e.t > d) { E.splice(i, 1); continue; } const k = 1 - e.t / d; c.globalAlpha = k;
      if (e.p) { e.vy += 900 * dt; e.x += e.vx * dt; e.y += e.vy * dt; c.strokeStyle = '#ffa23c'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x - e.vx * .02, e.y - e.vy * .02); c.stroke(); }
      else { c.save(); c.translate(e.x, e.y); c.rotate(e.a); for (const [col, ep] of [['rgba(255,110,20,.5)', 16], ['#fff3d4', 4]]) { c.fillStyle = col; c.beginPath(); c.moveTo(-e.l, 0); c.quadraticCurveTo(0, ep * k, e.l, 0); c.quadraticCurveTo(0, -ep * k, -e.l, 0); c.fill(); } c.restore(); } }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && joue) arreter(); });
  // hors de l'écran, la partie s'arrête
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && joue) arreter(); }).observe(section);
  return { dessiner };
}
