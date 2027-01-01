import { allure } from './allure.js';
import { base, calme, tactile } from './etat.js';
import { titrer } from './entaille.js';
import { compter, facteur, rang, lettres, expert, nombre, COUPS_GEANT, PARFAIT } from './points.js';
import { DEFI, dessinerCarte, partager } from './partage.js';
import { noter as compterEtape } from './mesure.js';
import { jouer, auHasard } from './son.js';
import { t as dire } from './langue.js';

// Mini-jeu : chaque monstre porte un trait de lumière, il faut le trancher dans ce sens.
const NOMS = ['cerf', 'loup', 'ibis', 'scorpion', 'sanglier', 'crabe', 'crapaud', 'lapin', 'mante', 'corbeau', 'chauve-souris', 'araignee', 'epineux', 'panda'];
const GEANTS = ['sanglier', 'araignee', 'cerf', 'scorpion'], D45 = Math.PI / 4, SENS = [0, Math.PI / 2, D45, -D45];
const TOLERANCE = .54; // écart d'angle accepté, en radians (31°)
// les trois premiers niveaux : un nom, puis des vagues (mêmes lettres que dans points.js, qui écrit les niveaux expert)
const DEBUT = [
  [dire('L’éveil', 'The awakening'), { t: 3.4, n: 1, doux: 1, sens: 0 }, { t: 3.2, n: 1, doux: 1, sens: 1 }, { t: 3, n: 1, doux: 1, sens: 2 }, { t: 2.8, n: 1, doux: 1, sens: 3 }],
  [dire('La meute', 'The pack'), { t: 2.7, n: 2 }, { t: 2.5, n: 2, p: 1 }, { t: 2.3, n: 2 }, { t: 2.15, n: 2, p: 1 }],
  [dire('Le géant', 'The giant'), { t: 1.8, n: 1 }, { t: 1.65, n: 1 }, { g: 1, coups: COUPS_GEANT, colere: 2.3, n: 0 }],
];
const EXPERTS = dire(['La horde', 'Le grand panda', 'Les jumeaux', 'La toupie', 'L’essaim', 'La furie', 'La tempête', 'Les titans', 'Le chaos', 'Sans fin'], ['The horde', 'The great panda', 'The twins', 'The spinning top', 'The swarm', 'The fury', 'The storm', 'The titans', 'Chaos', 'No end']);
const RANGS = { Apprenti: 'Apprentice', Samouraï: 'Samurai', 'Lame de lumière': 'Blade of light', Légende: 'Legend' }, titreRang = (r) => dire(rang(r), RANGS[rang(r)]);
const REPIT = .9; // secondes de répit après une vie perdue : une seule vague n'emporte pas toute la partie
const memoire = (v) => { try { if (v) localStorage.setItem('col-meilleur', v); return +localStorage.getItem('col-meilleur') || 0; } catch { return 0; } };
const ecart = (a, b) => { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d); }; // un trait se tranche dans les deux sens

export function creerChasse(section) {
  const $ = (s) => section.querySelector(s), cv = $('canvas'), c = cv.getContext('2d'), titre = $('h2'), amorce = $('.amorce'), texte = $('[role=status]'), bouton = $('[data-chasse]'), vies = [...section.querySelectorAll('.vies i')], score = $('.score b'), serie = $('.score span'), annonce = $('.annonce'), etage = $('.niveau'), consigne = $('.consigne'), zoneRecord = $('.record'), forme = $('.signature'), champ = $('.signature input'), envoyer = $('.partage');
  if (DEFI) { amorce.textContent = dire(`Un défi vous attend : ${nombre(DEFI)} points à battre.`, `A challenge awaits you: ${nombre(DEFI)} points to beat.`); compterEtape('/action/defi-recu'); }
  const S = [], V = [], B = [], E = [], A = [], F = [], Q = []; // images, monstres, moitiés, étincelles, attaques, mots, monstres qui vont sauter
  let W = 0, H = 0, D = 1, vues = false, prochain = 0, joue = false, partie = '', niveau = 0, vagues = [], repit = 0, chauffe = 1, battu = false, delai = 0, duree = 0, patience = 0, fin = 0, ralenti = 0, choc = 0, dernier = -1, appris = false, rappel = 0, record = null, finie = null;
  const doigts = new Map();

  // ───── monstres
  function charger() { if (S.length) return; NOMS.forEach((n) => { const i = new Image(); i.src = `${base}img/monstres/${n}.webp`; i.n = n; S.push(i); }); }
  new IntersectionObserver(([e]) => { vues = e.isIntersecting; if (vues) charger(); }, { rootMargin: '20%' }).observe(section);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { charger(); lireRecord(); o.disconnect(); } }, { rootMargin: '250%' }).observe(section); // tout se charge bien avant qu'on arrive
  const pretes = () => S.filter((i) => i.complete && i.naturalWidth), pretAJouer = () => { const p = pretes(); return p.length > 8 && p.some((i) => i.n === 'panda'); };
  const parmi = (l) => l[Math.floor(Math.random() * l.length)];
  function choisir(noms) { const p = pretes().filter((i) => i.n !== 'panda' && !V.some((v) => v.im === i)), q = noms && p.filter((i) => noms.includes(i.n)); return parmi(q?.length ? q : p.length ? p : pretes().filter((i) => i.n !== 'panda')); }
  const sensSuivant = () => { let s; do s = Math.floor(Math.random() * 4); while (s === dernier); return (dernier = s); };
  function lancer(im, x, h, haut, t, plus) {
    const y = H + h * .5, g = 8 * (y - haut) / (t * t);
    V.push({ im, x, y, vx: (W / 2 - x) * .1 / t, vy: -g * t / 2, g, a: (Math.random() - .5) * .16, va: (Math.random() - .5) * .12, h, w: h * im.naturalWidth / im.naturalHeight, ...plus });
  }
  function flaner() { // hors partie, quelques monstres sautent pour donner envie
    const l = pretes(); if (!l.length) return; const im = parmi(l), h = Math.min(H * .33, W * .42) * (.8 + Math.random() * .35);
    if (!V.some((v) => v.im === im)) lancer(im, W < H ? W * (.15 + Math.random() * .7) : W * (.56 + Math.random() * .36), h, H * (W < H ? .6 + Math.random() * .1 : .18 + Math.random() * .24), 1.9, { va: (Math.random() - .5) * 1.1 });
  }
  const panda = () => S.find((i) => i.n === 'panda'), geants = () => V.filter((v) => v.geant), melanger = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const tournant = (e) => (Math.random() < (e.tourne || 0) ? (Math.random() < .5 ? -1 : 1) * (.7 + Math.random() * .5) : 0);
  // niveaux expert : chacun son couloir, sur plusieurs hauteurs quand l'écran est étroit
  function salve(e) {
    const debout = W < H, m = e.n + e.p, cols = debout ? Math.min(3, m) : m, h = Math.max(H * .13, Math.min(H * (debout ? .17 : .3), W / cols * .95, W * .36)), places = [];
    for (let i = 0; i < m; i++) { const col = i % cols, rang = Math.floor(i / cols); let x = (col + .5) / cols; if (e.mur && !debout) x = x < .5 ? x * .72 : 1 - (1 - x) * .72; places.push({ x: W * (.06 + .88 * x), haut: H * (debout ? .27 + rang * .15 + (col % 2) * .06 : .36 + (i % 2) * .2), d: rang * .22 + (col % 2) * .12 }); }
    if (e.mur) { const k = Math.min(H * .5, W * .6); lancer(panda(), W / 2, k, H * (debout ? .66 : .56), e.t * 1.35, { panda: true }); }
    melanger(places).forEach((l, i) => Q.push({ d: l.d, f: () => (i < e.n ? lancer(choisir(), l.x, h, l.haut, e.t, { sens: SENS[sensSuivant()], tourne: tournant(e) }) : lancer(panda(), l.x, h * .85, l.haut, e.t * 1.15, { panda: true })) }));
  }
  function dresser(e) { // un, deux ou trois géants, et les monstres qui sautent autour
    jouer('geant');
    const debout = W < H, g = e.g, seul = niveau <= DEBUT.length;
    for (let i = 0; i < g; i++) {
      const im = choisir(GEANTS), r = im.naturalHeight / im.naturalWidth, k = seul ? Math.min(H * .56, W * .86 * r) : debout ? Math.min(H * [.36, .22, .155][g - 1], W * .72 * r) : Math.min(H * [.54, .44, .37][g - 1], W * [.5, .36, .27][g - 1] * r);
      const x = debout ? .5 : (i + .5) / g * (g > 1 ? .84 : 1) + (g > 1 ? .08 : 0), y = seul ? .52 : debout ? [[.46], [.36, .64], [.31, .505, .7]][g - 1][i] : .56;
      V.push({ im, x: W * x, y: H + k * .6, but: y, vx: 0, vy: 0, g: 0, a: 0, va: 0, h: k, w: k / r, geant: true, coups: 0, max: e.coups, rage: e.colere, colere: 0, sonne: .7 + i * e.colere / g, sens: SENS[sensSuivant()], plaies: [] });
    }
    const h = Math.min(H * (debout ? .13 : .22), W * .3);
    for (let i = 0; i < e.n; i++) Q.push({ d: 1.6 + i * e.t * 1.1, f: () => lancer(choisir(), W * (debout ? (i % 2 ? .76 : .24) : g === 2 ? .5 : g === 3 ? (i % 2 ? .655 : .345) : i % 2 ? .88 : .12), h, H * (debout ? .84 : g > 1 ? .3 : .5), e.t, { sens: SENS[sensSuivant()] }) });
  }
  function vague(e) {
    if (e.g) return dresser(e); if (niveau > DEBUT.length) return salve(e);
    const h = Math.min(H * .3, W * (e.n > 1 ? .36 : .46)), haut = H * .5;
    if (e.geant) { const im = choisir(GEANTS), k = Math.min(H * .56, W * .86 * im.naturalHeight / im.naturalWidth); V.push({ im, x: W / 2, y: H + k * .6, vx: 0, vy: 0, g: 0, a: 0, va: 0, h: k, w: k * im.naturalWidth / im.naturalHeight, geant: true, coups: 0, colere: 0, sonne: .7, sens: SENS[sensSuivant()], plaies: [] }); return; }
    for (let i = 0; i < e.n; i++) lancer(choisir(), e.n > 1 ? W * (i ? .74 : .26) : W * (.38 + Math.random() * .24), h, haut + (e.n > 1 ? (i ? -1 : 1) * H * .06 : 0), e.t * (i ? 1.06 : 1), { sens: SENS[e.sens ?? sensSuivant()], doux: e.doux });
    if (e.p) lancer(panda(), W / 2, h * .8, H * .36, e.t * 1.1, { panda: true });
  }

  // ───── partie
  const briller = () => { zoneRecord.classList.remove('neuf'); void zoneRecord.offsetWidth; zoneRecord.classList.add('neuf'); };
  const noter = (l) => { partie += l; const r = compter(partie); score.textContent = nombre(r.points); chauffe = facteur(r.serie); serie.textContent = chauffe > 1 ? `${dire('Série', 'Streak')} ×${chauffe}` : ''; vies.forEach((v, i) => v.classList.toggle('perdue', i >= r.vies)); if (record?.points && r.points > record.points && !battu) { battu = true; jouer('record'); zoneRecord.firstChild.data = dire('Record battu !', 'Record beaten!'); briller(); }
    if (!r.vies && !fin) fin = 1.1; return r; };
  function annoncer(rangee, t) { const p = document.createElement('small'); p.textContent = rangee; annonce.replaceChildren(p, t); annonce.classList.remove('vue-un-instant'); void annonce.offsetWidth; annonce.classList.add('vue-un-instant'); }
  const conseiller = (t) => { if (t) consigne.textContent = t; consigne.classList.toggle('montre', !!t); };
  const mot = (v, t, col = '#fff3d4') => { for (let i = F.length - 1; i >= 0; i--) if (F[i].geant) F.splice(i, 1); F.push({ geant: v.geant, x: v.x, y: v.y - v.h * (v.geant ? .3 : .55), t: 0, mot: t, col }); };
  const gain = (parfait, n) => `${parfait && niveau <= DEBUT.length ? dire('Parfait ', 'Perfect ') : ''}+${nombre(n)}`; // dans la foule, le chiffre suffit
  const GESTE = tactile ? dire('Glissez le doigt dans le sens du trait', 'Swipe along the line') : dire('Maintenez le clic et glissez dans le sens du trait', 'Hold the click and drag along the line');
  function arreter() { joue = false; fin = ralenti = 0; section.classList.remove('joue', 'patiente'); annonce.classList.remove('vue-un-instant'); conseiller(''); doigts.clear(); V.length = A.length = Q.length = 0; section.style.removeProperty('--feu'); }
  bouton.addEventListener('click', () => {
    arreter(); jouer('depart'); compterEtape('/action/partie'); joue = true; envoyer.hidden = true; partie = ''; niveau = 0; vagues = []; repit = 0; battu = false; afficherRecord(); delai = .7; duree = 0; patience = 20; appris = false; dernier = -1; finie = null; forme.hidden = true; etage.textContent = ''; charger(); for (const i of S) if (i.complete && !i.naturalWidth) i.src = i.src;
    noter(''); section.classList.add('joue'); section.scrollIntoView({ block: 'start', behavior: calme ? 'auto' : 'smooth' });
  });
  function finir() {
    const r = compter(partie), nom = titreRang(r), lieu = nomNiveau(), avant = memoire(), mieux = r.points > avant; finie = { partie, duree: Math.round(duree * 1000), points: r.points }; arreter(); jouer('fin'); if (mieux) memoire(r.points);
    titrer(titre, `${nom}.<br>${nombre(r.points)} points.`); amorce.hidden = true;
    const conseil = { Apprenti: dire('Regardez le trait avant de lever la lame.', 'Look at the line before you raise the blade.'), Samouraï: dire('Belle lame. Enchaînez sans erreur, chaque série vaut plus cher.', 'Fine blade. Chain your cuts without a slip: every streak is worth more.'), 'Lame de lumière': dire('Votre lame est brûlante. Visez le milieu du trait pour des coups parfaits.', 'Your blade is burning. Aim for the middle of the line to land perfect cuts.'), Légende: dire('Même le panda s’incline.', 'Even the panda bows.') }[rang(r)];
    texte.textContent = `${dire('Votre partie s’arrête au niveau', 'Your hunt ends at level')} ${lieu}. ${conseil} ${DEFI ? (r.points > DEFI ? dire('Défi relevé. ', 'Challenge beaten. ') : dire(`Il manque ${nombre(DEFI - r.points + 1)} points pour relever le défi. `, `${nombre(DEFI - r.points + 1)} more points and the challenge was yours. `)) : ''}${mieux ? dire('C’est votre meilleur score.', 'It is your best score.') : `${dire('Votre meilleur score :', 'Your best score:')} ${nombre(avant)}.`}`; bouton.firstElementChild.textContent = dire('Rejouer', 'Play again');
    carte = null; envoyer.hidden = !r.points; envoyer.textContent = dire('Partager mon score', 'Share my score'); if (r.points) dessinerCarte({ points: r.points, nom, lieu, monstre: choisir() }).then((b) => { if (finie?.points === r.points) carte = b; }).catch(() => {}); // sans image, le texte et le lien suffisent
    const jouee = finie; lireRecord().then(() => { if (finie === jouee && !joue && record && jouee.points > record.points) { texte.textContent = dire(`Votre partie s’arrête au niveau ${lieu}. Personne n’a fait mieux. Signez votre record, il restera affiché ici.`, `Your hunt ends at level ${lieu}. No one has done better. Sign your record, it will stay on display here.`); forme.hidden = false; } });
  }

  let carte = null;
  envoyer.addEventListener('click', async () => {
    if (!finie) return; compterEtape('/action/partage'); const r = await partager({ points: finie.points, nom: titreRang(compter(finie.partie)), carte });
    if (r === 'copie') envoyer.textContent = dire('Lien copié, à coller où vous voulez', 'Link copied, paste it anywhere'); else if (r === 'partage') envoyer.textContent = dire('Partager encore', 'Share again'); else if (r === 'echec') envoyer.textContent = dire('Le partage n’a pas marché. Réessayer', 'Sharing did not work. Try again');
  });

  // ───── record de tous les visiteurs
  function afficherRecord(neuf) {
    zoneRecord.hidden = !record; if (!record) return; zoneRecord.replaceChildren(record.points ? dire('Record à battre', 'Record to beat') : dire('Record à prendre', 'Record up for grabs')); const b = document.createElement('b'); b.textContent = record.points ? `${nombre(record.points)} ${record.nom}` : dire('Personne encore', 'No one yet'); zoneRecord.append(b);
    zoneRecord.classList.remove('neuf'); if (neuf) briller();
  }
  const demander = async (o) => { const r = await fetch(`${base}api/record`, { ...o, signal: AbortSignal.timeout(8000) }); return { statut: r.status, corps: await r.json() }; };
  async function lireRecord() { try { const { statut, corps } = await demander(); if (statut === 200 && Number.isFinite(corps.points) && corps.points >= (record?.points || 0)) { record = corps; afficherRecord(); } } catch { /* sans réseau, on joue sans record */ } }
  champ.addEventListener('input', () => { champ.value = champ.value.normalize('NFD').replace(/[^a-zA-Z]/g, '').toUpperCase(); });
  forme.addEventListener('submit', async (e) => {
    e.preventDefault(); const nom = lettres(champ.value), signer = forme.querySelector('button'); if (!nom) { texte.textContent = champ.value.length < 3 ? dire('Il faut trois lettres.', 'Three letters are needed.') : dire('Choisissez trois autres lettres.', 'Pick three other letters.'); champ.focus(); return; }
    const jouee = finie; signer.disabled = true;
    try {
      const { statut, corps } = await demander({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nom, partie: jouee.partie, duree: jouee.duree }) }); if (finie !== jouee) return;
      if (statut === 429) { texte.textContent = dire('Trop d’envois à la suite. Réessayez dans quelques minutes.', 'Too many attempts in a row. Try again in a few minutes.'); return; }
      if (statut !== 200 && statut !== 409) throw 0;
      record = corps; afficherRecord(true); if (statut === 200) jouer('record'); forme.hidden = true; champ.blur(); texte.textContent = statut === 200 ? dire(`C’est signé, ${nom}. À qui le tour ?`, `Signed, ${nom}. Who’s next?`) : dire('Quelqu’un vient de faire mieux, à l’instant. Il faut y retourner.', 'Someone has just done better. Back to the hunt.');
    } catch { if (finie === jouee) texte.textContent = dire('Le record n’est pas passé. Vérifiez votre connexion et signez à nouveau.', 'The record did not go through. Check your connection and sign again.'); } finally { signer.disabled = false; }
  });

  // ───── lame
  function etinceler(v, a, n) { E.push({ x: v.x, y: v.y, a, l: v.h * (v.geant ? .85 : 1.5), t: 0 }); for (let i = 0; i < n; i++) { const b = a + (Math.random() < .5 ? 0 : Math.PI) + (Math.random() - .5) * .9, f = 200 + Math.random() * 700; E.push({ p: 1, x: v.x, y: v.y, vx: Math.cos(b) * f, vy: Math.sin(b) * f, t: 0 }); } }
  function fendre(v, a) { const n = [-Math.sin(a), Math.cos(a)]; for (const s of [-1, 1]) B.push({ ...v, s, ca: a - v.a, g: H * 1.3, vx: v.vx + n[0] * s * 190, vy: v.vy * .3 + n[1] * s * 190 - 60, va: v.va + s * 1.5, t: 0 }); etinceler(v, a, v.geant ? 46 : 20); }
  const cote = (v) => (v.x / W - .5) * 1.3; // le son vient de là où est le monstre
  const oter = (v) => { const i = V.indexOf(v); if (i >= 0) V.splice(i, 1); };
  function attaquer(v, t) { A.push({ ...v, t: 0 }); mot(v, t, '#ff8a6b'); jouer(v.panda ? 'panda' : 'touche', { v: repit > 0 ? .5 : 1, pan: cote(v) }); if (repit > 0) { choc = Math.max(choc, .5); return; } choc = 1; repit = REPIT; noter('x'); }
  function faute(v, t) { if (v.geant) { attaquer(v, t); v.colere = 0; v.sonne = .55; v.sens = SENS[sensSuivant()]; } else { oter(v); attaquer(v, t); } }
  function juger(v, a, centre) {
    if (fin) return; if (v.panda) return faute(v, dire('Pas le panda !', 'Not the panda!'));
    const d = ecart(a, v.sens);
    if (d > TOLERANCE) {
      for (let i = 0; i < 12; i++) { const b = a + Math.PI + (Math.random() - .5) * 1.4, f = 200 + Math.random() * 400; E.push({ p: 1, x: v.x, y: v.y, vx: Math.cos(b) * f, vy: Math.sin(b) * f, t: 0 }); }
      if (!v.doux) return faute(v, dire('Mauvais sens', 'Wrong way')); mot(v, dire('Dans le sens du trait', 'Follow the line')); v.rebond = 1; jouer('refus', { pan: cote(v) }); if (partie && !partie.endsWith('o')) noter('o'); return;
    }
    // la précision mêle la direction du geste et son passage au milieu du trait
    const note = Math.round(99 * (1 - .65 * d / TOLERANCE - .35 * Math.min(1, centre / (v.h * .4)))), parfait = note >= PARFAIT, code = String(note).padStart(2, '0'), avant = compter(partie).points; appris = true; conseiller('');
    jouer(auHasard('tranche', 3), { pan: cote(v) }); if (parfait) jouer('parfait', { pan: cote(v), v: .55 + chauffe * .1 }); // la série monte d'un cran à chaque palier
    if (v.geant) {
      v.coups++; const r = noter(`b${code}`), dernierCoup = v.coups >= v.max; mot(v, gain(parfait, r.points - avant));
      if (dernierCoup) { jouer('choc', { v: .8 }); oter(v); fendre(v, v.sens); const seul = !geants().length; if (seul) { Q.length = 0; delai = 1.1; } if (!calme) ralenti = seul ? 1.1 : .35; } else { v.plaies.push(v.sens - v.a); etinceler(v, v.sens, 26); v.colere = 0; v.sonne = .5; v.sens = SENS[sensSuivant()]; }
    } else { oter(v); fendre(v, a); const r = noter(`n${code}`); mot(v, gain(parfait, r.points - avant)); if (parfait && !calme) ralenti = .16; }
  }
  const lieu = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
  section.addEventListener('pointerdown', (e) => { if (e.target.closest('button,form') || (joue && e.button > 0)) return; if (joue) e.preventDefault(); doigts.set(e.pointerId, { p: lieu(e), trace: [], bas: true, entre: new Map(), juges: new Set() }); });
  section.addEventListener('pointermove', (e) => {
    const p = lieu(e); let d = doigts.get(e.pointerId); if (!d) { d = { p, trace: [], bas: e.pointerType !== 'mouse' && joue, entre: new Map(), juges: new Set() }; doigts.set(e.pointerId, d); return; }
    const q = d.p, dx = p.x - q.x, dy = p.y - q.y, L = Math.hypot(dx, dy); if (p.t - q.t > 160 && L < 9) { d.p = p; d.entre.clear(); return; } if (L < 9) return; d.p = p; // les petits pas s'additionnent : un écran rapide en envoie beaucoup
    if (d.bas && joue) { d.trace.push(p); if (chauffe > 3 && !calme && Math.random() < .4) E.push({ p: 1, x: p.x, y: p.y, vx: (Math.random() - .5) * 260, vy: -Math.random() * 260, t: 0 }); } // la lame chauffe avec la série
    for (const v of [...V]) {
      const k = Math.max(0, Math.min(1, ((v.x - q.x) * dx + (v.y - q.y) * dy) / (L * L))), pres = Math.hypot(q.x + dx * k - v.x, q.y + dy * k - v.y);
      if (!joue) { if (pres < v.h * .36 && p.t - q.t < 120) { oter(v); fendre(v, Math.atan2(dy, dx)); jouer(auHasard('tranche', 3), { v: .5, pan: cote(v) }); } continue; }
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
  const nomNiveau = () => (niveau > DEBUT.length ? `Expert ${niveau - DEBUT.length}` : `${niveau}`);
  function monter() {
    niveau++; const k = niveau - DEBUT.length, d = DEBUT[niveau - 1]; if (k > 0) { noter('e'); section.style.setProperty('--feu', Math.min(1, .25 + k * .1)); }
    vagues = d ? d.slice(1) : expert(k); etage.textContent = d ? `${dire('Niveau', 'Level')} ${niveau}` : nomNiveau(); if (niveau > 1) jouer('niveau'); annoncer(etage.textContent, d ? d[0] : EXPERTS[Math.min(k, EXPERTS.length) - 1]); delai = 1.15;
  }
  function mener(dt, ds) {
    if (!duree && !pretAJouer()) { // connexion lente : la partie attend les monstres
      section.classList.add('patiente'); conseiller(dire('Ils arrivent…', 'Here they come…')); if ((patience -= dt) < 0) { arreter(); titrer(titre, dire('Les monstres<br>sont en retard.', 'The monsters<br>are late.')); texte.textContent = dire('Ils n’ont pas fini de se charger. Vérifiez votre connexion, puis relancez la chasse.', 'They have not finished loading. Check your connection, then start the hunt again.'); } return;
    }
    if (!duree) { section.classList.remove('patiente'); conseiller(''); } duree += dt;
    if (rappel > 0 && (rappel -= dt) <= 0) conseiller('');
    if (repit > 0) repit -= dt; if (fin) { if ((fin -= dt) <= 0) finir(); return; }
    for (const v of [...V]) {
      if (v.rebond > 0) v.rebond -= dt * 3;
      if (v.tourne) v.sens += v.tourne * ds;
      if (v.geant) { v.y += (H * v.but - v.y) * Math.min(1, ds * 4.5); v.a = Math.sin(duree * 1.3) * .05; if (v.sonne > 0) v.sonne -= dt; else if ((v.colere += dt / v.rage) >= 1) faute(v, dire('Trop tard', 'Too late')); }
      else if (v.y > H + v.h * .55 && v.vy > 0) { oter(v); if (v.panda) continue; if (v.doux) { if (partie && !partie.endsWith('o')) noter('o'); } else { v.y = H - v.h * .3; attaquer(v, dire('Manqué', 'Missed')); } }
      else if (v.doux && !appris && v.y < H * .8) conseiller(GESTE);
    }
    if (fin) return; for (let i = Q.length - 1; i >= 0; i--) if ((Q[i].d -= ds) <= 0) Q.splice(i, 1)[0].f();
    // les pandas encore en l'air n'arrêtent pas la vague suivante, sauf avant un géant ou un nouveau niveau
    if (Q.length || V.some((v) => !v.panda || !vagues.length || vagues[0].g) || (delai -= ds) > 0) return;
    if (vagues.length) { vague(vagues.shift()); delai = niveau > DEBUT.length ? .2 : .32; } else monter();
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
    if (!vues) return; const w = cv.clientWidth, h = cv.clientHeight; D = allure.legere ? 1 : Math.min(devicePixelRatio || 1, 1.5); if (w !== W || h !== H) { const kx = W ? w / W : 1, ky = H ? h / H : 1; for (const v of V) { v.x *= kx; v.y *= ky; v.g *= ky; v.vy *= ky; } W = w; H = h; cv.width = w * D; cv.height = h * D; }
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
      for (let i = 0; i < v.max - v.coups; i++) { const b = a + (i - (v.max - v.coups - 1) / 2) * 24 / r, x = v.x + Math.cos(b) * (r + 19), y = v.y + Math.sin(b) * (r + 19); c.fillStyle = '#ffd36b'; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 5, y); c.lineTo(x, y + 9); c.lineTo(x - 5, y); c.fill(); } // coups qu'il reste à porter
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
    for (const d of doigts.values()) { const T = d.trace; while (T.length && n - T[0].t > 170) T.shift(); for (let i = 1; i < T.length; i++) { const k = i / T.length; c.lineCap = 'round'; for (const [col, ep] of [[`rgba(255,${90 + chauffe * 16},${20 + chauffe * 12},.45)`, 9 + chauffe * 4], ['#fff4d8', 3.5 + chauffe]]) { c.strokeStyle = col; c.lineWidth = ep * k; c.beginPath(); c.moveTo(T[i - 1].x, T[i - 1].y); c.lineTo(T[i].x, T[i].y); c.stroke(); } } }
    c.globalCompositeOperation = 'source-over';
    if (choc) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) * .55); g.addColorStop(0, 'rgba(200,20,0,0)'); g.addColorStop(1, `rgba(210,30,6,${.62 * choc})`); c.fillStyle = g; c.fillRect(-20, -20, W + 40, H + 40); }
    c.textAlign = 'center'; const corps = Math.max(20, Math.min(W * .034, 44) * (niveau > DEBUT.length ? .74 : 1)); c.font = `900 ${corps}px Cinzel, serif`; c.lineJoin = 'round';
    for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.t += dt; if (f.t > .95) { F.splice(i, 1); continue; } const l = c.measureText(f.mot).width / 2 + 14, x = Math.max(l, Math.min(W - l, f.x)), y = Math.min(H * .72, Math.max(H * .3, f.y)) - 34 * Math.min(1, f.t * 2.2); c.globalAlpha = Math.min(1, (.95 - f.t) * 3); c.lineWidth = 6; c.strokeStyle = 'rgba(10,5,8,.8)'; c.strokeText(f.mot, x, y); c.fillStyle = f.col; c.fillText(f.mot, x, y); }
    c.globalAlpha = 1;
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && joue) arreter(); });
  // hors de l'écran, la partie s'arrête
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && joue) arreter(); }).observe(section);
  if (import.meta.env.VITE_ESSAI) window.__chasse = { V, aller(n) { niveau = n - 1; vagues = []; V.length = Q.length = 0; delai = 0; }, finale() { vagues = vagues.slice(-1); V.length = 0; delai = 0; }, get niveau() { return niveau; }, get reste() { return vagues.length; }, get partie() { return partie; }, get joue() { return joue; }, get duree() { return duree; } };
  return { dessiner, get fond() { return !joue ? 'nuit' : niveau > DEBUT.length ? 'tambours-vifs' : 'tambours'; } };
}
