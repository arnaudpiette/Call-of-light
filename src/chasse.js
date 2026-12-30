import { base, calme, tactile } from './etat.js';
import { titrer } from './entaille.js';
import { compter, facteur, rang, lettres, COUPS_GEANT, PARFAIT } from './points.js';

// Mini-jeu : chaque monstre porte un trait de lumière, il faut le trancher dans ce sens.
const NOMS = ['cerf', 'loup', 'ibis', 'scorpion', 'sanglier', 'crabe', 'crapaud', 'lapin', 'mante', 'corbeau', 'chauve-souris', 'araignee', 'epineux', 'panda'];
const GEANTS = ['sanglier', 'araignee', 'cerf', 'scorpion'], D45 = Math.PI / 4, SENS = [0, Math.PI / 2, D45, -D45];
const TOLERANCE = .54; // écart d'angle accepté, en radians (31°)
const COLERE = 2.3; // secondes laissées pour chaque coup sur le géant
// déroulé : une annonce, puis des vagues. t = temps de vol en secondes, n = monstres, p = le panda s'en mêle
const PLAN = [
  { dit: 'L’éveil' }, { t: 3.4, n: 1, doux: 1, sens: 0 }, { t: 3.2, n: 1, doux: 1, sens: 1 }, { t: 3, n: 1, doux: 1, sens: 2 }, { t: 2.8, n: 1, doux: 1, sens: 3 },
  { dit: 'La meute' }, { t: 2.7, n: 2 }, { t: 2.5, n: 2, p: 1 }, { t: 2.3, n: 2 }, { t: 2.15, n: 2, p: 1 },
  { dit: 'Le géant' }, { t: 1.8, n: 1 }, { t: 1.65, n: 1 }, { geant: 1 },
];
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const memoire = (v) => { try { if (v) localStorage.setItem('col-meilleur', v); return +localStorage.getItem('col-meilleur') || 0; } catch { return 0; } };
const ecart = (a, b) => { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d); }; // un trait se tranche dans les deux sens

export function creerChasse(section) {
  const $ = (s) => section.querySelector(s), cv = $('canvas'), c = cv.getContext('2d'), titre = $('h2'), texte = $('.chasse-texte p'), bouton = $('[data-chasse]'), vies = [...section.querySelectorAll('.vies i')], score = $('.score b'), serie = $('.score span'), annonce = $('.annonce'), consigne = $('.consigne'), zoneRecord = $('.record'), forme = $('.signature'), champ = $('.signature input');
  const S = [], V = [], B = [], E = [], A = [], F = []; // images, monstres, moitiés, étincelles, attaques, mots
  let W = 0, H = 0, D = 1, vues = false, prochain = 0, joue = false, partie = '', etape = 0, delai = 0, duree = 0, patience = 0, fin = 0, ralenti = 0, choc = 0, dernier = -1, appris = false, rappel = 0, record = null, finie = null;
  const doigts = new Map();

  // ───── monstres
  function charger() { if (S.length) return; NOMS.forEach((n) => { const i = new Image(); i.src = `${base}img/monstres/${n}.webp`; i.n = n; S.push(i); }); }
  new IntersectionObserver(([e]) => { vues = e.isIntersecting; if (vues) charger(); }, { rootMargin: '20%' }).observe(section);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { charger(); lireRecord(); o.disconnect(); } }, { rootMargin: '250%' }).observe(section); // tout se charge bien avant qu'on arrive
  const pretes = () => S.filter((i) => i.complete && i.naturalWidth), pretAJouer = () => { const p = pretes(); return p.length > 8 && p.some((i) => i.n === 'panda'); };
  const parmi = (l) => l[Math.floor(Math.random() * l.length)];
  function choisir(noms) { const p = pretes().filter((i) => i.n !== 'panda' && !V.some((v) => v.im === i)), q = noms && p.filter((i) => noms.includes(i.n)); return parmi(q?.length ? q : p); }
  const sensSuivant = () => { let s; do s = Math.floor(Math.random() * 4); while (s === dernier); return (dernier = s); };
  function lancer(im, x, h, haut, t, plus) {
    const y = H + h * .5, g = 8 * (y - haut) / (t * t);
    V.push({ im, x, y, vx: (W / 2 - x) * .1 / t, vy: -g * t / 2, g, a: (Math.random() - .5) * .16, va: (Math.random() - .5) * .12, h, w: h * im.naturalWidth / im.naturalHeight, ...plus });
  }
  function flaner() { // hors partie, quelques monstres sautent pour donner envie
    const l = pretes(); if (!l.length) return; const im = parmi(l), h = Math.min(H * .33, W * .42) * (.8 + Math.random() * .35);
    if (!V.some((v) => v.im === im)) lancer(im, W < H ? W * (.15 + Math.random() * .7) : W * (.56 + Math.random() * .36), h, H * (W < H ? .6 + Math.random() * .1 : .18 + Math.random() * .24), 1.9, { va: (Math.random() - .5) * 1.1 });
  }
  function vague(e) {
    const h = Math.min(H * .3, W * (e.n > 1 ? .36 : .46)), haut = H * .5;
    if (e.geant) { const im = choisir(GEANTS), k = Math.min(H * .56, W * .86 * im.naturalHeight / im.naturalWidth); V.push({ im, x: W / 2, y: H + k * .6, vx: 0, vy: 0, g: 0, a: 0, va: 0, h: k, w: k * im.naturalWidth / im.naturalHeight, geant: true, coups: 0, colere: 0, sonne: .7, sens: SENS[sensSuivant()], plaies: [] }); return; }
    for (let i = 0; i < e.n; i++) lancer(choisir(), e.n > 1 ? W * (i ? .74 : .26) : W * (.38 + Math.random() * .24), h, haut + (e.n > 1 ? (i ? -1 : 1) * H * .06 : 0), e.t * (i ? 1.06 : 1), { sens: SENS[e.sens ?? sensSuivant()], doux: e.doux });
    if (e.p) lancer(S.find((i) => i.n === 'panda'), W / 2, h * .8, H * .36, e.t * 1.1, { panda: true });
  }

  // ───── partie
  const noter = (l) => { partie += l; const r = compter(partie); score.textContent = nombre(r.points); const f = facteur(r.serie); serie.textContent = f > 1 ? `Série ×${f}` : ''; vies.forEach((v, i) => v.classList.toggle('perdue', i >= r.vies)); if (!r.vies && !fin) fin = 1.1; return r; };
  function annoncer(t) { annonce.textContent = t; annonce.classList.remove('vue-un-instant'); void annonce.offsetWidth; annonce.classList.add('vue-un-instant'); }
  const conseiller = (t) => { if (t) consigne.textContent = t; consigne.classList.toggle('montre', !!t); };
  const mot = (v, t, col = '#fff3d4') => { for (let i = F.length - 1; i >= 0; i--) if (F[i].geant) F.splice(i, 1); F.push({ geant: v.geant, x: v.x, y: v.y - v.h * (v.geant ? .3 : .55), t: 0, mot: t, col }); };
  const GESTE = tactile ? 'Glissez le doigt dans le sens du trait' : 'Maintenez le clic et glissez dans le sens du trait';
  function arreter() { joue = false; fin = ralenti = 0; section.classList.remove('joue', 'patiente'); annonce.classList.remove('vue-un-instant'); conseiller(''); doigts.clear(); V.length = A.length = 0; }
  bouton.addEventListener('click', () => {
    arreter(); joue = true; partie = ''; etape = 0; delai = .7; duree = 0; patience = 20; appris = false; dernier = -1; finie = null; forme.hidden = true; charger(); for (const i of S) if (i.complete && !i.naturalWidth) i.src = i.src;
    noter(''); section.classList.add('joue'); section.scrollIntoView({ block: 'start', behavior: calme ? 'auto' : 'smooth' });
  });
  function finir() {
    const r = compter(partie), nom = rang(r), avant = memoire(), mieux = r.points > avant; finie = { partie, duree: Math.round(duree * 1000), points: r.points }; arreter(); if (mieux) memoire(r.points);
    titrer(titre, `${nom}.<br>${nombre(r.points)} points.`);
    const conseil = !r.gagne ? 'La nuit a eu le dernier mot. Regardez le trait avant de lever la lame.' : nom === 'Lame de lumière' ? 'Rien à redire. Le panda s’incline.' : nom === 'Samouraï' ? 'Belle lame. Visez le milieu du trait pour des coups parfaits.' : 'Le géant est tombé. Enchaînez sans erreur, chaque série vaut plus cher.';
    texte.textContent = `${conseil} ${mieux ? 'C’est votre meilleur score.' : `Votre meilleur score : ${nombre(avant)}.`}`; bouton.firstElementChild.textContent = 'Rejouer';
    const jouee = finie; lireRecord().then(() => { if (finie === jouee && !joue && record && jouee.points > record.points) { texte.textContent = 'Personne n’a fait mieux. Signez votre record, il restera affiché ici.'; forme.hidden = false; } });
  }

  // ───── record de tous les visiteurs
  function afficherRecord(neuf) {
    zoneRecord.hidden = !record; if (!record) return; zoneRecord.replaceChildren(record.points ? 'Record à battre' : 'Record à prendre'); const b = document.createElement('b'); b.textContent = record.points ? `${nombre(record.points)} ${record.nom}` : 'Personne encore'; zoneRecord.append(b);
    zoneRecord.classList.remove('neuf'); if (neuf) { void zoneRecord.offsetWidth; zoneRecord.classList.add('neuf'); }
  }
  const demander = async (o) => { const r = await fetch(`${base}api/record`, { ...o, signal: AbortSignal.timeout(8000) }); return { statut: r.status, corps: await r.json() }; };
  async function lireRecord() { try { const { statut, corps } = await demander(); if (statut === 200 && Number.isFinite(corps.points) && corps.points >= (record?.points || 0)) { record = corps; afficherRecord(); } } catch { /* sans réseau, on joue sans record */ } }
  champ.addEventListener('input', () => { champ.value = champ.value.normalize('NFD').replace(/[^a-zA-Z]/g, '').toUpperCase(); });
  forme.addEventListener('submit', async (e) => {
    e.preventDefault(); const nom = lettres(champ.value), signer = forme.querySelector('button'); if (!nom) { texte.textContent = champ.value.length < 3 ? 'Il faut trois lettres.' : 'Choisissez trois autres lettres.'; champ.focus(); return; }
    const jouee = finie; signer.disabled = true;
    try {
      const { statut, corps } = await demander({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nom, partie: jouee.partie, duree: jouee.duree }) }); if (finie !== jouee) return;
      if (statut !== 200 && statut !== 409) throw 0;
      record = corps; afficherRecord(true); forme.hidden = true; champ.blur(); texte.textContent = statut === 200 ? `C’est signé, ${nom}. À qui le tour ?` : 'Quelqu’un vient de faire mieux, à l’instant. Il faut y retourner.';
    } catch { if (finie === jouee) texte.textContent = 'Le record n’est pas passé. Vérifiez votre connexion et signez à nouveau.'; } finally { signer.disabled = false; }
  });

  // ───── lame
  function etinceler(v, a, n) { E.push({ x: v.x, y: v.y, a, l: v.h * (v.geant ? .85 : 1.5), t: 0 }); for (let i = 0; i < n; i++) { const b = a + (Math.random() < .5 ? 0 : Math.PI) + (Math.random() - .5) * .9, f = 200 + Math.random() * 700; E.push({ p: 1, x: v.x, y: v.y, vx: Math.cos(b) * f, vy: Math.sin(b) * f, t: 0 }); } }
  function fendre(v, a) { const n = [-Math.sin(a), Math.cos(a)]; for (const s of [-1, 1]) B.push({ ...v, s, ca: a - v.a, g: H * 1.3, vx: v.vx + n[0] * s * 190, vy: v.vy * .3 + n[1] * s * 190 - 60, va: v.va + s * 1.5, t: 0 }); etinceler(v, a, v.geant ? 46 : 20); }
  const oter = (v) => { const i = V.indexOf(v); if (i >= 0) V.splice(i, 1); };
  function attaquer(v, t) { choc = 1; A.push({ ...v, t: 0 }); mot(v, t, '#ff8a6b'); noter('x'); }
  function faute(v, t) { if (v.geant) { attaquer(v, t); v.colere = 0; v.sonne = .55; v.sens = SENS[sensSuivant()]; } else { oter(v); attaquer(v, t); } }
  function juger(v, a, centre) {
    if (fin) return; if (v.panda) return faute(v, 'Pas le panda !');
    const d = ecart(a, v.sens);
    if (d > TOLERANCE) {
      for (let i = 0; i < 12; i++) { const b = a + Math.PI + (Math.random() - .5) * 1.4, f = 200 + Math.random() * 400; E.push({ p: 1, x: v.x, y: v.y, vx: Math.cos(b) * f, vy: Math.sin(b) * f, t: 0 }); }
      if (!v.doux) return faute(v, 'Mauvais sens'); mot(v, 'Dans le sens du trait'); v.rebond = 1; if (partie && !partie.endsWith('o')) noter('o'); return;
    }
    // la précision mêle la direction du geste et son passage au milieu du trait
    const note = Math.round(99 * (1 - .65 * d / TOLERANCE - .35 * Math.min(1, centre / (v.h * .4)))), parfait = note >= PARFAIT, code = String(note).padStart(2, '0'), avant = compter(partie).points; appris = true; conseiller('');
    if (v.geant) {
      v.coups++; const r = noter(`b${code}`), dernierCoup = v.coups >= COUPS_GEANT; mot(v, `${parfait ? 'Parfait ' : ''}+${nombre(r.points - avant)}`);
      if (dernierCoup) { oter(v); fendre(v, v.sens); if (!calme) ralenti = 1.1; fin = 2; } else { v.plaies.push(v.sens - v.a); etinceler(v, v.sens, 26); v.colere = 0; v.sonne = .5; v.sens = SENS[sensSuivant()]; }
    } else { oter(v); fendre(v, a); const r = noter(`n${code}`); mot(v, `${parfait ? 'Parfait ' : ''}+${nombre(r.points - avant)}`); if (parfait && !calme) ralenti = .16; }
  }
  const lieu = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
  section.addEventListener('pointerdown', (e) => { if (e.target.closest('button,form') || (joue && e.button > 0)) return; if (joue) e.preventDefault(); doigts.set(e.pointerId, { p: lieu(e), trace: [], bas: true, entre: new Map(), juges: new Set() }); });
  section.addEventListener('pointermove', (e) => {
    const p = lieu(e); let d = doigts.get(e.pointerId); if (!d) { d = { p, trace: [], bas: e.pointerType !== 'mouse' && joue, entre: new Map(), juges: new Set() }; doigts.set(e.pointerId, d); return; }
    const q = d.p, dx = p.x - q.x, dy = p.y - q.y, L = Math.hypot(dx, dy); if (p.t - q.t > 160 && L < 9) { d.p = p; d.entre.clear(); return; } if (L < 9) return; d.p = p; // les petits pas s'additionnent : un écran rapide en envoie beaucoup
    if (d.bas && joue) d.trace.push(p);
    for (const v of [...V]) {
      const k = Math.max(0, Math.min(1, ((v.x - q.x) * dx + (v.y - q.y) * dy) / (L * L))), pres = Math.hypot(q.x + dx * k - v.x, q.y + dy * k - v.y);
      if (!joue) { if (pres < v.h * .36 && p.t - q.t < 120) { oter(v); fendre(v, Math.atan2(dy, dx)); } continue; }
      const R = v.h * (v.panda ? .22 : .4); let en = d.entre.get(v); if (d.juges.has(v) || v.sonne > 0) continue;
      if (!en) { if (pres > R) continue; const rec = Math.sqrt(R * R - pres * pres) / L, u = Math.max(0, k - rec); en = { x: q.x + dx * u, y: q.y + dy * u, t: q.t }; d.entre.set(v, en); }
      // le geste est jugé quand il a vraiment traversé le monstre : on regarde alors sa direction d'ensemble
      const ex = p.x - en.x, ey = p.y - en.y, l = Math.hypot(ex, ey), sorti = Math.hypot(p.x - v.x, p.y - v.y) > R;
      if (p.t - en.t > 420) { d.entre.set(v, q); continue; } if (l < Math.min(v.h * .55, 190) && !(sorti && l > v.h * .3)) { if (sorti) d.entre.delete(v); continue; }
      d.entre.delete(v); if (!d.bas) { if (rappel <= 0) { conseiller(GESTE); rappel = 2.2; } continue; }
      d.juges.add(v); juger(v, Math.atan2(ey, ex), Math.abs((v.x - en.x) * ey - (v.y - en.y) * ex) / l);
    }
  }, { passive: true });
  for (const n of ['pointerleave', 'pointerup', 'pointercancel']) section.addEventListener(n, (e) => doigts.delete(e.pointerId));

  // ───── déroulé
  function mener(dt, ds) {
    if (!duree && !pretAJouer()) { // connexion lente : la partie attend les monstres
      section.classList.add('patiente'); conseiller('Ils arrivent…'); if ((patience -= dt) < 0) { arreter(); titrer(titre, 'Les monstres<br>sont en retard.'); texte.textContent = 'Ils n’ont pas fini de se charger. Vérifiez votre connexion, puis relancez la chasse.'; } return;
    }
    if (!duree) { section.classList.remove('patiente'); conseiller(''); } duree += dt;
    if (rappel > 0 && (rappel -= dt) <= 0) conseiller('');
    if (fin) { if ((fin -= dt) <= 0) finir(); return; }
    for (const v of [...V]) {
      if (v.rebond > 0) v.rebond -= dt * 3;
      if (v.geant) { v.y += (H * .52 - v.y) * Math.min(1, ds * 4.5); v.a = Math.sin(duree * 1.3) * .05; if (v.sonne > 0) v.sonne -= dt; else if ((v.colere += dt / COLERE) >= 1) faute(v, 'Trop tard'); }
      else if (v.y > H + v.h * .55 && v.vy > 0) { oter(v); if (v.panda) continue; if (v.doux) { if (partie && !partie.endsWith('o')) noter('o'); } else { v.y = H - v.h * .3; attaquer(v, 'Manqué'); } }
      else if (v.doux && !appris && v.y < H * .8) conseiller(GESTE);
    }
    if (!fin && !V.length && etape < PLAN.length && (delai -= ds) <= 0) { const e = PLAN[etape++]; if (e.dit) { annoncer(e.dit); delai = 1.15; } else { vague(e); delai = .32; } }
  }

  // ───── dessin
  const lueur = (l, ep, cols) => { for (const [col, k] of cols) { c.fillStyle = col; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, ep * k, l, 0); c.quadraticCurveTo(0, -ep * k, -l, 0); c.fill(); } };
  function trait(v, t) {
    if (v.sens === undefined || v.sonne > 0) return; const l = v.h * (v.geant ? .62 : .74), bat = .85 + .15 * Math.sin(t * 7), ep = Math.max(8, v.h * (v.geant ? .035 : .07)) * bat;
    c.save(); c.translate(v.x, v.y); c.rotate(v.sens); lueur(l * 1.02, ep * 1.7, [['rgba(12,4,2,.62)', 1]]); c.globalCompositeOperation = 'lighter'; lueur(l, ep, [['rgba(255,96,14,.55)', 2.2], ['rgba(255,190,80,.9)', 1], ['#fffbea', .55]]);
    if (v.doux && !appris) { const k = (t * .9) % 1, x = -l * 1.15 + 2.3 * l * Math.min(1, k * 1.5), o = k < .67 ? 1 : 1 - (k - .67) * 3; c.globalAlpha = Math.max(0, o); const g = c.createRadialGradient(x, 0, 0, x, 0, v.h * .17); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,220,140,.9)'); g.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = g; c.fillRect(x - v.h * .2, -v.h * .2, v.h * .4, v.h * .4); }
    c.restore();
  }
  const img = (v) => c.drawImage(v.im, -v.w / 2, -v.h / 2, v.w, v.h);
  function dessiner(t, dt) {
    if (!vues) return; const w = cv.clientWidth, h = cv.clientHeight; D = Math.min(devicePixelRatio || 1, 1.5); if (w !== W || h !== H) { const kx = W ? w / W : 1, ky = H ? h / H : 1; for (const v of V) { v.x *= kx; v.y *= ky; v.g *= ky; v.vy *= ky; } W = w; H = h; cv.width = w * D; cv.height = h * D; }
    if (ralenti > 0) ralenti -= dt; const ds = dt * (ralenti > 0 ? .22 : 1);
    if (joue) mener(dt, ds); else if (!calme && (prochain -= dt) < 0 && V.length < 4 && forme.hidden) { flaner(); prochain = .55 + Math.random() * .6; }
    choc = Math.max(0, choc - dt * 2.4); const sec = calme ? 0 : choc * choc * 13;
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.translate(Math.sin(t * 71) * sec, Math.cos(t * 83) * sec);
    for (let i = V.length - 1; i >= 0; i--) {
      const v = V[i]; v.vy += v.g * ds; v.x += v.vx * ds; v.y += v.vy * ds; v.a += v.va * ds; if (!joue && v.y > H + v.h && v.vy > 0) { V.splice(i, 1); continue; }
      const tr = (v.geant ? v.colere * v.colere * 7 : 0) + Math.max(0, v.rebond || 0) * 9; c.save(); c.translate(v.x + (calme ? 0 : Math.sin(t * 60) * tr), v.y); c.rotate(v.a); if (v.geant) { const z = 1 + v.colere * .07; c.scale(z, z); } img(v);
      if (v.geant) { c.globalCompositeOperation = 'lighter'; for (const p of v.plaies) { c.save(); c.rotate(p); lueur(v.h * .3, 7, [['rgba(200,40,0,.4)', 2], ['rgba(255,110,40,.45)', .7]]); c.restore(); } } c.restore();
    }
    for (const v of V) if (joue) trait(v, t);
    for (const v of V) if (v.geant && !(v.sonne > 0)) { // l'anneau se referme : il faut trancher avant
      const r = v.h * (.62 - .1 * v.colere), a = -Math.PI / 2; c.lineWidth = 5; c.strokeStyle = 'rgba(255,211,107,.16)'; c.beginPath(); c.arc(v.x, v.y, r, 0, 7); c.stroke(); c.strokeStyle = v.colere > .6 ? '#ff5a36' : '#ffd36b'; c.beginPath(); c.arc(v.x, v.y, r, a, a + Math.PI * 2 * (1 - v.colere)); c.stroke();
    }
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i]; b.t += ds; b.vy += b.g * ds; b.x += b.vx * ds; b.y += b.vy * ds; b.a += b.va * ds; if (b.y > H + b.h) { B.splice(i, 1); continue; }
      c.save(); c.translate(b.x, b.y); c.rotate(b.a + b.ca); const r = b.h * 1.2; c.beginPath(); c.rect(-r, b.s < 0 ? -r : 0, r * 2, r); c.clip(); c.rotate(-b.ca); img(b); c.rotate(b.ca);
      const ch = Math.max(0, 1 - b.t * 1.3); c.globalCompositeOperation = 'lighter'; c.globalAlpha = ch; const g = c.createLinearGradient(0, 0, 0, b.s * b.h * .13); g.addColorStop(0, 'rgba(255,170,60,.9)'); g.addColorStop(1, 'rgba(255,90,10,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, b.w * .42, b.h * .12, 0, 0, 7); c.fill(); c.restore();
    }
    for (let i = A.length - 1; i >= 0; i--) { const v = A[i]; v.t += dt / .42; if (v.t >= 1) { A.splice(i, 1); continue; } const z = 1 + v.t * (v.geant ? .5 : 1.5); c.save(); c.globalAlpha = (1 - v.t) * .8; c.translate(v.x + (W / 2 - v.x) * v.t * .5, v.y + (H / 2 - v.y) * v.t * .5); c.rotate(v.a); c.scale(z, z); img(v); c.restore(); }
    c.globalCompositeOperation = 'lighter';
    for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; e.t += ds; const d = e.p ? .5 : .32; if (e.t > d) { E.splice(i, 1); continue; } const k = 1 - e.t / d; c.globalAlpha = k;
      if (e.p) { e.vy += 900 * ds; e.x += e.vx * ds; e.y += e.vy * ds; c.strokeStyle = '#ffa23c'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x - e.vx * .02, e.y - e.vy * .02); c.stroke(); }
      else { c.save(); c.translate(e.x, e.y); c.rotate(e.a); lueur(e.l, k, [['rgba(255,110,20,.5)', 16], ['#fff3d4', 4]]); c.restore(); } }
    c.globalAlpha = 1; const n = performance.now();
    for (const d of doigts.values()) { const T = d.trace; while (T.length && n - T[0].t > 170) T.shift(); for (let i = 1; i < T.length; i++) { const k = i / T.length; c.lineCap = 'round'; for (const [col, ep] of [['rgba(255,106,20,.45)', 13], ['#fff4d8', 4.5]]) { c.strokeStyle = col; c.lineWidth = ep * k; c.beginPath(); c.moveTo(T[i - 1].x, T[i - 1].y); c.lineTo(T[i].x, T[i].y); c.stroke(); } } }
    c.globalCompositeOperation = 'source-over';
    if (choc) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) * .55); g.addColorStop(0, 'rgba(200,20,0,0)'); g.addColorStop(1, `rgba(210,30,6,${.62 * choc})`); c.fillStyle = g; c.fillRect(-20, -20, W + 40, H + 40); }
    c.textAlign = 'center'; const corps = Math.max(22, Math.min(W * .034, 44)); c.font = `900 ${corps}px Cinzel, serif`; c.lineJoin = 'round';
    for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.t += dt; if (f.t > .95) { F.splice(i, 1); continue; } const l = c.measureText(f.mot).width / 2 + 14, x = Math.max(l, Math.min(W - l, f.x)), y = Math.min(H * .72, Math.max(H * .3, f.y)) - 34 * Math.min(1, f.t * 2.2); c.globalAlpha = Math.min(1, (.95 - f.t) * 3); c.lineWidth = 6; c.strokeStyle = 'rgba(10,5,8,.8)'; c.strokeText(f.mot, x, y); c.fillStyle = f.col; c.fillText(f.mot, x, y); }
    c.globalAlpha = 1;
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && joue) arreter(); });
  // hors de l'écran, la partie s'arrête
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && joue) arreter(); }).observe(section);
  if (import.meta.env.VITE_ESSAI) window.__chasse = { V, get partie() { return partie; }, get joue() { return joue; }, get duree() { return duree; } };
  return { dessiner };
}
