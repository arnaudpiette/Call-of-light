// « En jeu » : une scène fixe où défilent l'exploration, l'équipement et les combats. Le défilement choisit le plan ; un coup de lame ouvre l'un sur l'autre.
// Les plans sont décrits dans jeu.json (repères relevés sur les illustrations, en 2000 x 1125), dessinés par jeu-nuanceur.js.
import tous from './jeu.json';
import { MAX, SOMMET, FRAGMENT } from './jeu-nuanceur.js';
import { SOMMET_L, FRAGMENT_L, SOMMET_P, FRAGMENT_P, SOMMETS, POINTS } from './jeu-leger.js';
import { allure } from './allure.js';
import { textures } from './textures.js';
import { titrer } from './entaille.js';
import { jouer, auHasard } from './son.js';
import { base, borne, calme, souris, tactile } from './etat.js';

const LARGE = 1.2; // au-delà, l'écran est couché : les plans « entier » et les menus se montrent en entier
const plans = tous.filter((p) => !p.hors); // « hors » dans jeu.json : scène mise de côté, images gardées. En remettre une : retirer « hors », puis refaire les deux hauteurs de .jeu (style.css)
const N = plans.length, PERIODE = 4.4, PREMIER = .55, L = 2000, H = 1125; // un coup toutes les 4,4 secondes (« rythme » dans jeu.json : une autre cadence, celle du marteau de la forge)
const ANGLES = [-.5, .42, -.68, .3, -.36, .58]; // inclinaison des coupes
const COULEURS = [[1, .52, .12], [.38, .6, 1], [.45, 1, .3], [.72, .42, 1], [.5, .62, .85], [1, .2, .14]];
const ARSENAL = { 2: [1, 0], 3: [2, 1], 4: [3, 2], 5: [4, 2], 6: [4, 3], 7: [4, 0], 8: [4, 3], 9: [4, 0] }; // chaque lieu ajoute une arme : combien d'emplacements, laquelle est en main (un plan peut en choisir une autre avec « arme »)
// les flèches repartent en volées : quatre par coup, et celles qui visent le boss arrivent avec lui. Le faisceau qui les suit s'éteint après l'impact
const VOLEE = PERIODE / 4, VITESSE = 1500;
// « tour » : les foyers de la scène s'éveillent l'un après l'autre (les cinq coffres du sanctuaire)
const eveilles = new Float32Array(MAX.impacts * 3);
function eveil(I, t) {
  eveilles.set(I); let n = 0; while (n < MAX.impacts && I[n * 3 + 2] > 0) n++;
  for (let k = 0; k < n; k++) { const d = ((t * .62 - k) % n + n) % n, a = d < 1.6 ? Math.sin(Math.PI * Math.pow(d / 1.6, .6)) : 0; eveilles[k * 3 + 2] *= .7 + 2.1 * a * a; }
  return eveilles;
}
function volee(p, t) {
  const F = new Float32Array(MAX.fleches * 4), E = new Float32Array(MAX.fleches * 3);
  (p.fleches || []).forEach(([x0, y0, x1, y1, l, de, a, ph], i) => { const arrive = (a - de) / VITESSE, s = (((t + arrive + ph * VOLEE) % VOLEE) + VOLEE) % VOLEE, loin = de + s * VITESSE, L = Math.hypot(x1 - x0, y1 - y0); F.set([l / H, loin / H, loin > a + L ? 0 : borne(s / .05), a / H], i * 4); E.set(s < arrive ? [0, borne(s / .06), de / H] : [Math.exp((arrive - s) * 8), Math.exp((arrive - s) * 5.5), de / H], i * 3); });
  return [F, E];
}
const cadence = (p) => p.rythme || PERIODE;
const doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// coordonnées de l'illustration ramenées à 0–1, rangées pour la carte graphique
const liste = (n, max, taille, f) => { const t = new Float32Array(max * taille); (n || []).forEach((v, i) => t.set(f(v), i * taille)); return t; };
const boite = (v) => [v[0] / L, v[1] / H, v[2] / L, v[3] / H];
const donnees = plans.map((p) => ({
  uVoile: liste(p.voiles, MAX.voiles, 4, boite), uVoileF: liste(p.voiles, MAX.voiles, 2, (v) => [v[4] / H, v[5]]), uMonstre: liste(p.monstres, MAX.monstres, 4, boite), uMonstreF: liste(p.monstres, MAX.monstres, 1, (v) => [v[4] ?? 1]), uCourant: liste(p.courants, MAX.courants, 4, boite), uCourantL: liste(p.courants, MAX.courants, 1, (v) => [v[4] / H]), uUi: liste(p.ui, MAX.ui, 4, boite),
  uFleche: liste(p.fleches, MAX.fleches, 4, boite), uVie: liste(p.vie, MAX.vie, 4, (v) => [v[0] / L, v[1] / L, v[2] / H, v[3] / H]), uArc: liste(p.arcs, MAX.arcs, 4, boite), uCercle: liste(p.cercles, MAX.cercles, 4, boite), uSec: liste(p.sec, MAX.sec, 4, boite), uChoix: liste(p.choix, MAX.choix, 4, boite), uPente: liste(p.choix && (p.pentes || p.choix.map((c) => [c[1], c[1], c[3], c[3]])), MAX.choix, 4, (v) => v.map((y) => y / H)), uChoixC: liste(p.choix && (p.teintes || p.choix.map(() => [1, .74, .34])), MAX.choix, 3, (v) => v), uImpact: liste(p.impacts, MAX.impacts, 3, (v) => [v[0] / L, v[1] / H, v[2]]),
}));

export function creerJeu(el, lenis) {
  const $ = (s) => el.querySelector(s), ecran = $('.jeu-ecran'), img = $('img'), cv = $('canvas'), lieux = [...el.querySelectorAll('.lieu')], nav = $('.plans');
  const petit = Math.min(innerWidth, innerHeight) < 600 || innerWidth < 800, fichier = (i) => `jeu-${plans[i].id}${allure.legere ? '-p' : petit ? '-m' : ''}`;
  let vise = -1, montre = -1, chapitre = -1, coupe = null, scene = 0, vu = false, pres = false, qualite = 1, lent = 0, dernier = 0, horloge = 0, eclat = '';

  // écran debout : l'image est recadrée, la carte ronde peinte en haut à droite en sort. Les plans marqués « plan » la montrent à part, au même endroit
  const carte = $('.jeu-ecran').appendChild(new Image()); carte.className = 'jeu-carte'; carte.alt = '';
  const montrerCarte = () => { const p = plans[vise], la = !!p?.plan && cv.clientWidth <= cv.clientHeight * LARGE; if (la) carte.src = `${base}img/jeu-${p.id}-c.webp`; carte.classList.toggle('la', la); };
  addEventListener('resize', montrerCarte);
  const armes = [...el.querySelectorAll('.arsenal li')];

  // ── textes et repères ──
  const traits = lieux.map((l, c) => {
    const titre = l.querySelector('h3').textContent, li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), d = document.createElement('div'); li.style.cssText = l.style.cssText;
    b.type = 'button'; s.textContent = titre; d.setAttribute('aria-hidden', 'true'); b.append(s, d); li.append(b); nav.append(li); titrer(l.querySelector('h3'), titre);
    b.addEventListener('click', (e) => { aller(plans.findIndex((p) => p.chapitre === c)); if (e.detail) b.blur(); }); // à la souris, Espace reste « plan suivant »
    return { li, b, points: plans.flatMap((p, i) => (p.chapitre === c ? [[i, d.appendChild(document.createElement('i'))]] : [])) };
  });
  const course = () => el.offsetHeight - el.firstElementChild.offsetHeight, haut = () => el.getBoundingClientRect().top + scrollY;
  // le premier plan d'un chapitre porte un titre à lire : il reste plus longtemps que les suivants (même compte dans la hauteur de .jeu, style.css).
  // Au doigt, un geste porte loin : chaque plan demande à peu près un geste entier
  const bornes = [0]; plans.forEach((p, i) => bornes.push(bornes[i] + (plans[i - 1]?.chapitre === p.chapitre ? (tactile ? 100 : 58) : tactile ? 120 : 80))); const TOUT = bornes[N];
  // au doigt, le premier et le dernier plan se tiennent au bord : un geste de plus et la page repart aussitôt
  const position = (i) => (tactile && i === 0 ? Math.ceil(haut()) + 2 : tactile && i === N - 1 ? Math.floor(haut() + course()) - 2 : Math.round(haut() + course() * (bornes[i] + bornes[i + 1]) / 2 / TOUT));
  const changer = (i) => { annoncer(i); if (!perdu) ranger(); else jouer(auHasard('lame', 3), { v: .5 }); };
  let direct = -1, limite = 0; // direct : plan demandé par un bouton ou un geste de côté, montré tout de suite, sans ceux du chemin
  function aller(i) { i = borne(i, 0, N - 1); direct = i; limite = performance.now() + 2000; if (i !== vise) changer(i); const y = position(i); if (lenis) lenis.scrollTo(y, { duration: 1.15 }); else scrollTo(0, y); }
  function annoncer(i) {
    vise = i; const p = plans[i]; img.src = `${base}img/${fichier(i)}.webp`; img.alt = p.alt; montrerCarte();
    traits.forEach((t) => t.points.forEach(([k, e]) => e.classList.toggle('fait', k <= i)));
    el.classList.toggle('ouvre', plans[i - 1]?.chapitre !== p.chapitre); // le titre ne reste que sur le premier plan : ensuite, toute la place est au jeu
    const [n, tenue] = ARSENAL[p.chapitre] || [0, -1], main = p.arme ?? tenue; armes.forEach((a, k) => { a.classList.toggle('la', k < n); a.classList.toggle('main', k === main); });
    if (p.chapitre !== chapitre) { chapitre = p.chapitre; el.classList.toggle('menu', !!p.panneaux); document.documentElement.classList.toggle('en-menu', !!p.panneaux); lieux.forEach((l, c) => l.classList.toggle('la', c === chapitre)); traits.forEach((t, c) => { t.li.classList.toggle('la', c === chapitre); if (c === chapitre) t.b.setAttribute('aria-current', 'true'); else t.b.removeAttribute('aria-current'); }); }
  }
  // Au doigt, un geste = un plan, quelle que soit sa force. Dès que l'écran est en place, la classe « prend » (style.css) retire le défilement au téléphone :
  // tous les gestes passent par ici, même ceux qui sortent avant le premier plan ou après le dernier.
  // Si le téléphone garde quand même un geste (parti pendant l'élan), il compte aussi : on ne regarde que le chemin du doigt.
  const fixe = el.firstElementChild, SEUIL = 24, APPROCHE = .22; // pixels ; part de l'écran
  // m : à quelle distance du calage on accepte d'être. La page s'arrête rarement au pixel près : un écran presque en place compte comme en place
  const colle = (m = 0) => { const r = el.getBoundingClientRect(), h = fixe.offsetHeight; return r.top <= 1 + m * h && r.bottom >= h - 1 - m * h; };
  const loupe = () => window.visualViewport?.scale > 1.01;
  let doigt = null, pose = false, elan = false, repos = 0, avant = -1, sens = 0, sortie = 0, prend = false;
  addEventListener('touchstart', () => { pose = true; elan = true; }, { passive: true, capture: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, (e) => { pose = e.touches.length > 0; repos = performance.now(); }, { passive: true, capture: true });
  addEventListener('wheel', () => { elan = false; }, { passive: true });
  // avant le premier plan ou après le dernier : la page avance d'un écran ou presque, puis redevient libre
  function sortir(s) { const y = s > 0 ? haut() - innerHeight * .85 : haut() + course() + innerHeight * .85; direct = -1; sortie = performance.now() + 1100; if (lenis) lenis.scrollTo(y, { duration: .9 }); else scrollTo(0, y); }
  fixe.addEventListener('touchstart', (e) => { doigt = e.touches.length === 1 && !loupe() && colle(APPROCHE) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, fait: false } : null; }, { passive: true });
  fixe.addEventListener('touchmove', (e) => {
    if (!doigt || e.touches.length > 1) { doigt = null; return; }
    if (e.cancelable) e.preventDefault(); e.stopPropagation(); // Lenis arrêterait le déplacement en cours
    const x = e.touches[0].clientX - doigt.x, y = e.touches[0].clientY - doigt.y, cote = Math.abs(x) > Math.abs(y), d = cote ? x : y; if (doigt.fait || Math.abs(d) <= SEUIL) return;
    doigt.fait = true; const s = Math.sign(d); if (plans[vise - s]) { sortie = 0; aller(vise - s); } else if (!cote && e.cancelable) sortir(s);
  }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) fixe.addEventListener(n, (e) => { if (doigt) e.stopPropagation(); doigt = null; }, { passive: true });
  // Doigt levé, l'élan qui reste est arrêté aussitôt sur le plan montré : l'écran est collé, cela ne se voit pas.
  // Arrêtée juste avant le premier plan (ou juste après le dernier, en remontant), la page finit d'elle-même son chemin
  function recaler() {
    const n = performance.now(), y = position(vise), d = y - scrollY; if (pose || n < sortie) return;
    if (colle()) { if (Math.abs(d) >= 3) { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo({ top: y, behavior: 'instant' }); } else if (n - repos > 400) elan = false; return; }
    if (n - repos < 160) return;
    elan = false; if (d * sens > 0) { if (lenis) lenis.scrollTo(y, { duration: .7 }); else scrollTo(0, y); }
  }

  // ── carte graphique ──
  let g = null, prog, U, texture, bruitT = null, perdu = calme, points = null, Up, attente = null, monte = false; const cartes = {};
  const reperes = (pr) => new Proxy({}, { get: (o, n) => (n in o ? o[n] : (o[n] = g.getUniformLocation(pr, n))) });
  const chargerBruit = () => texture('bruit', true).then((t) => { bruitT = t; }).catch(() => {});
  // téléphone modeste : les programmes se préparent en arrière-plan, on ne demande le résultat qu'une fois prêt, pour ne jamais figer le défilement
  function monterLeger() {
    monte = false; g.getExtension('KHR_parallel_shader_compile'); if (!bruitT) chargerBruit();
    const faire = (v, f) => { const pr = g.createProgram(); for (const [type, src] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); g.attachShader(pr, s); } g.linkProgram(pr); return pr; };
    attente = [faire(SOMMET_L, FRAGMENT_L), faire(SOMMET_P, FRAGMENT_P)];
  }
  function achever() {
    const fini = g.getExtension('KHR_parallel_shader_compile'); if (fini && attente.some((p) => !g.getProgramParameter(p, fini.COMPLETION_STATUS_KHR))) return false;
    const L = attente; attente = null;
    for (const p of L) if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.warn(g.getProgramInfoLog(p), ...g.getAttachedShaders(p).map((s) => g.getShaderInfoLog(s))); arreter(); return false; }
    [prog, points] = L; U = reperes(prog); Up = reperes(points); g.useProgram(prog); [U.uT, U.uE, U.uR, U.uBruit, U.uH].forEach((l, i) => g.uniform1i(l, i)); g.bindVertexArray(g.createVertexArray()); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); return monte = true;
  }
  // tout est rendu à la mémoire, l'image fixe reste et dérive doucement (.fige, style.css)
  function arreter() { perdu = true; coupe = null; montre = -1; for (const i in cartes) { cartes[i].t?.forEach((x) => g.deleteTexture(x)); delete cartes[i]; } cv.classList.remove('vit'); }
  function monter() {
    if (allure.legere) return monterLeger();
    const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
    const f = sh(g.FRAGMENT_SHADER, FRAGMENT); prog = g.createProgram(); g.attachShader(prog, sh(g.VERTEX_SHADER, SOMMET)); g.attachShader(prog, f); g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.warn(g.getShaderInfoLog(f)); perdu = true; return; }
    g.useProgram(prog); U = reperes(prog); monte = true;
    [U.uT, U.uE, U.uR, U.uBruit, U.uH].forEach((l, i) => g.uniform1i(l, i)); g.bindVertexArray(g.createVertexArray()); bruitT = null; chargerBruit();
  }
  function preparer() {
    if (g || perdu) return !perdu;
    g = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) { perdu = true; return false; }
    texture = textures(g); monter();
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdu = true; coupe = null; montre = -1; for (const i in cartes) delete cartes[i]; cv.classList.remove('vit'); });
    cv.addEventListener('webglcontextrestored', () => { if (allure.fixe) return; perdu = false; bruitT = null; monter(); });
    return !perdu;
  }
  function charger(i) {
    if (i < 0 || i >= N || cartes[i] || !preparer()) return; const c = cartes[i] = {}, n = `jeu-${plans[i].id}`;
    Promise.all([texture(fichier(i)), texture(`${n}-e`), texture(`${n}-r`), ...(plans[i].marteau || plans[i].vol ? [texture(`${n}-h`)] : [])]).then((t) => { if (cartes[i] === c) c.t = t; else t.forEach((x) => g.deleteTexture(x)); }).catch(() => { if (cartes[i] === c) delete cartes[i]; });
  }
  // seuls le plan montré et ses voisins restent en mémoire : le téléphone respire
  function ranger() {
    for (const k in cartes) { const i = +k; if (pres && (Math.abs(i - vise) <= 1 || i === montre || i === coupe?.vers)) continue; cartes[i].t?.forEach((x) => g.deleteTexture(x)); delete cartes[i]; if (i === montre) { montre = -1; coupe = null; cv.classList.remove('vit'); } }
    if (pres) { charger(vise); charger(vise + 1); charger(vise - 1); }
  }
  const pret = (i) => cartes[i]?.t && bruitT && (monte || attente && achever());
  allure.suivre((a) => { if (calme) return; if (a.fixe) { if (g) arreter(); perdu = true; if (vise >= 0) annoncer(vise); } else if (g && !perdu) monter(); });

  // cadrage : la caméra respire, encaisse les coups et, sur un écran debout, va du héros vers sa cible
  function camera(i, T, r) {
    const p = plans[i], C = cadence(p), d = T < PREMIER ? 99 : (T - PREMIER) % C, doucement = p.rythme ? .12 : p.calme ? .25 : 1;
    const elan = T < PREMIER ? doux(.05, PREMIER, T) : doux(C - 1.1, C - .1, d), vif = !p.calme || p.rythme ? { d, elan: p.calme ? 0 : elan } : { d: 99, elan: 0 };
    const va = p.calme ? .5 - .5 * Math.cos(Math.max(0, T - .8) * .62) : T < PREMIER ? doux(.1, PREMIER + .05, T) : 1 - doux(2.1, 3.4, d) + doux(PERIODE - .4, PERIODE, d);
    const zoom = p.entier && r > LARGE ? 1.005 + .05 * Math.pow(1 - borne(T / 1.5), 3) : 1.06 + .11 * Math.pow(1 - borne(T / 1.5), 3) + (p.calme ? .012 * Math.sin(T * .35) : .02 * elan + .035 * Math.exp(-d * 5)), R = 16 / 9;
    if (p.panneaux && r > LARGE) { // écran de menu sur un écran large : on le montre en entier, au-dessus des repères
      const H1 = cv.clientHeight, h = H1 / (H1 - (H1 < 520 ? 74 : 132)) * (1 + .03 * Math.exp(-T * 2)), w = h * r / R, e = w < 1.02 ? 1.02 / w : 1;
      return { d: 99, elan: 0, cadre: [.5 - w * e / 2, -.012, w * e, h * e] };
    }
    if (p.entier && r > LARGE && r < R) { // écran un peu moins large que l'image : on la garde entière, le bas passe sous les repères
      const h = Math.min(R / r, 1.2) / zoom, w = h * r / R;
      return { ...vif, cadre: [borne(.6 - w / 2, 0, Math.max(0, 1 - w)), 0, w, h] };
    }
    const cw = Math.min(1, r / R) / zoom, ch = Math.min(1, R / r) / zoom, s = Math.exp(-d * 7) * .0075 * doucement;
    const x = Math.min(p.plan && r <= LARGE ? .878 - cw / 2 : 1, borne(p.entier && r > LARGE ? .6 : p.cam[0] + (p.cam[1] - p.cam[0]) * va, cw / 2, 1 - cw / 2)) + s * Math.sin(d * 83) * cw, y = p.entier && r > R ? ch / 2 : borne(.46, ch / 2, 1 - ch / 2) + s * Math.sin(d * 67 + 1) * ch;
    return { d: Math.min(d, 99), elan: p.rythme ? 0 : elan * (p.calme ? .5 : 1), cadre: [borne(x - cw / 2, 0, 1 - cw), borne(y - ch / 2, 0, 1 - ch), cw, ch] };
  }
  function poser(i, T, r, role, c) {
    const p = plans[i], D = donnees[i], k = camera(i, T, r), couleur = p.lieu === 3 && p.panneaux ? [1, .7, .3] : COULEURS[p.lieu];
    const [t0, t1, t2, th] = cartes[i].t; [t0, t1, t2, bruitT, th || bruitT].forEach((x, n) => { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, x); });
    for (const n of ['uVoile', 'uMonstre', 'uUi', 'uVie', 'uArc', 'uCercle', 'uSec', 'uChoix', 'uPente', 'uCourant']) g.uniform4fv(U[n], D[n]);
    g.uniform2fv(U.uVoileF, D.uVoileF); g.uniform3fv(U.uImpact, p.tour ? eveil(D.uImpact, T) : D.uImpact); g.uniform3fv(U.uChoixC, D.uChoixC);
    const t = (T + i * 13.7) % 600, lent2 = p.calme ? .7 : 1;
    const F = { uT0: t, uDepuis: k.d, uElan: k.elan, uForce: p.force, uBrume: p.brume, uEau: p.eau, uGraine: Math.floor((p.rythme ? Math.max(0, T - PREMIER) : T) / cadence(p)) + i, uLieu: p.lieu, uCalme: p.calme || 0, uPanneau: p.panneaux || 0, uMarche: p.calme && !p.panneaux && !p.debout ? 1 : 0, uRole: role, uEcran: r, uTrait: T < PREMIER ? 0 : T - PREMIER, uPerte: c?.perte || 0, uFil: c?.fil || 0, uPx: cv.height };
    for (const n in F) g.uniform1f(U[n], F[n]);
    g.uniform1fv(U.uMonstreF, D.uMonstreF); g.uniform1fv(U.uCourantL, D.uCourantL);
    g.uniform3fv(U.uFeuille, p.feuille || (p.lieu === 2 ? [.42, .5, .16] : [.66, .13, .07]));
    g.uniform4fv(U.uVol, p.vol ? boite(p.vol) : [0, 0, 0, 0]); { const [F, E] = volee(p, T - PREMIER); g.uniform4fv(U.uFleche, D.uFleche); g.uniform4fv(U.uFlecheF, F); g.uniform3fv(U.uFlecheE, E); }
    // le marteau monte lentement et retombe d'un coup, juste avant les étincelles
    const M = p.marteau, C = cadence(p); g.uniform4fv(U.uMarteau, M ? boite(M) : [0, 0, 0, 0]); g.uniform1f(U.uLeve, !M ? 0 : T < PREMIER ? doux(0, PREMIER * .7, T) * (1 - doux(PREMIER - .1, PREMIER, T)) : doux(.12 * C, .74 * C, k.d) * (1 - doux(C - .1, C, k.d)));
    g.uniform3fv(U.uTon, p.ton); g.uniform3fv(U.uTemps, p.temps); g.uniform3fv(U.uCouleur, role ? COULEURS[c.lieu] : couleur); g.uniform4fv(U.uTeinte, p.teinte); g.uniform4fv(U.uCadre, k.cadre);
    const h = p.heros, m = p.impacts[0]; g.uniform4f(U.uHeros, h[0] / L, h[1] / H, h[2] / L, h[3] / H); g.uniform2f(U.uCible, m[0] / L, m[1] / H);
    g.uniform2f(U.uCam, (Math.sin(t * .23) * .009 + souris.lx * .011) * lent2, (Math.sin(t * .31) * .005 + souris.ly * .006) * lent2);
    g.uniform3fv(U.uEtoile, p.etoile ? [p.etoile[0] / L, p.etoile[1] / H, p.etoile[2] / H] : [0, 0, 0]); { const f = p.flotte; g.uniform3fv(U.uFlotte, f ? [f[0] / L, f[1] / H, f[2] / H] : [0, 0, 0]); g.uniform2f(U.uFlotteF, f ? (f[3] ?? f[2]) / H : 1, f?.[4] ?? 1); }
    g.uniform1f(U.uTorrent, p.torrent || 1); g.uniform3fv(U.uFoudre, p.bleu ? COULEURS[1] : couleur); g.uniform4fv(U.uDegats, p.degats ? boite(p.degats) : [0, 0, 0, 0]);
    const a = c?.angle || 0; g.uniform4f(U.uCoupe, c?.x || 0, c?.y || 0, -Math.sin(a), Math.cos(a));
    if (!points) { g.drawArrays(g.TRIANGLES, 0, 3); return; }
    for (const cote of role > 1 ? [1, -1] : [0]) { g.uniform1f(U.uCote, cote); g.drawArrays(g.TRIANGLES, 0, SOMMETS); }
    if (role) return; // sous la lame, l'air se vide
    g.useProgram(points); g.enable(g.BLEND);
    for (const n of ['uT0', 'uDepuis', 'uGraine', 'uCalme', 'uEcran', 'uPx']) g.uniform1f(Up[n], F[n]); g.uniform1f(Up.uVoir, borne(T * 2)); g.uniform4fv(Up.uCadre, k.cadre); g.uniform4fv(Up.uTeinte, p.teinte); g.uniform4fv(Up.uMarteau, M ? boite(M) : [0, 0, 0, 0]); g.uniform3fv(Up.uTemps, p.temps); g.uniform3fv(Up.uCouleur, couleur); g.uniform3fv(Up.uFeuille, p.feuille || (p.lieu === 2 ? [.42, .5, .16] : [.66, .13, .07])); g.uniform3fv(Up.uImpact, p.tour ? eveil(D.uImpact, T) : D.uImpact);
    g.drawArrays(g.POINTS, 0, POINTS); g.disable(g.BLEND); g.useProgram(prog);
  }
  // à chaque coup, la voix de l'arme en main ; les suivants se font plus discrets
  const VOIX = ['feu', 'foudre', 'jade', 'arc'];
  function frapper(p, a) {
    if (p.son && a < .8 && scene >= .8) jouer(p.son); if (p.calme && !p.marteau) return;
    const C = cadence(p), k = Math.floor((scene - PREMIER) / C); if (k < 0 || k === Math.floor((a - PREMIER) / C)) return;
    jouer(p.marteau ? 'marteau' : VOIX[p.arme ?? ARSENAL[p.chapitre]?.[1] ?? 0], { v: k ? .32 : .6, pan: (p.impacts[0][0] / L - .5) * .8 });
  }
  function peindre(dt) {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (montre < 0) { if (!pret(vise)) return; montre = vise; scene = 0; }
    if (!coupe && vise !== montre && pret(vise)) coupe = { vers: vise, c: 0, angle: ANGLES[(montre + vise) % ANGLES.length], x: 0, y: -.04, lieu: plans[vise].lieu, duree: plans[vise].chapitre === plans[montre].chapitre ? 1.15 : 1.4 }, jouer(auHasard('lame', 3), { v: .6 });
    const D = allure.legere ? allure.finesse : Math.min(devicePixelRatio || 1, 1.5, 2100 / w) * qualite, W = Math.round(w * D), Y = Math.round(h * D); if (cv.width !== W || cv.height !== Y) { cv.width = W; cv.height = Y; }
    g.viewport(0, 0, W, Y); const r = w / h;
    if (coupe) {
      const c = coupe; c.c += dt / (vise === c.vers ? c.duree : .6); // on défile vite ? la lame aussi
      c.fil = doux(0, .24, c.c) * 1.15; c.perte = Math.pow(borne((c.c - .27) / .73), 2.3); const T = Math.max(0, (c.c - .27) * c.duree);
      if (c.c < .12) scene += dt * (1 - c.c / .12); // l'action se fige sous la lame
      if (c.c >= .27) poser(c.vers, T, r, 1, c);
      if (c.c < 1) poser(montre, scene, r, 2, c); else { montre = c.vers; scene = T; coupe = null; ranger(); }
    } else { const a = scene; scene += dt; frapper(plans[montre], a); poser(montre, scene, r, 0); }
    if (ARSENAL[plans[montre].chapitre]) { const d = scene < PREMIER ? 9 : (scene - PREMIER) % PERIODE, f = Math.exp(-d * 3.4).toFixed(2); if (f !== eclat) el.style.setProperty('--coup', eclat = f); } // l'arme en main s'allume à chaque coup
    cv.classList.add('vit');
  }

  new IntersectionObserver(([e]) => { pres = e.isIntersecting; if (pres && vise < 0) annoncer(0); if (!perdu) ranger(); }, { rootMargin: '120% 0px' }).observe(el);
  new IntersectionObserver(([e]) => { vu = e.isIntersecting; }).observe(el);
  function animer(t, dt) {
    if (!vu || document.hidden || (import.meta.env.VITE_ESSAI && window.__jeu.fige)) return;
    if (scrollY !== avant) { sens = scrollY - avant; avant = scrollY; repos = performance.now(); if (Math.abs(sens) > innerHeight * 1.2) elan = false; } // un saut dans la page n'est pas un élan
    const p = colle(APPROCHE) && !loupe(); if (p !== prend) el.classList.toggle('prend', prend = p);
    const ou = -el.getBoundingClientRect().top / (course() || 1) * TOUT, k = bornes.findIndex((b) => b > ou), i = ou <= 0 ? 0 : k < 0 ? N - 1 : k - 1; 
    if (i === direct || performance.now() > limite) direct = -1;
    const guide = lenis?.isScrolling === 'smooth'; // la page se déplace d'elle-même (lien du menu, scène demandée) : on suit, sans la retenir
    if (elan && !guide && direct < 0 && colle()) recaler(); else if (direct < 0) { if (i !== vise) changer(i); if (elan && !guide && colle(APPROCHE)) recaler(); }
    if (perdu || !g) return; horloge += dt; if (allure.legere) { const pas = Math.min(horloge - dernier, .1); dernier = horloge; peindre(pas); return; } if (tactile && !coupe && horloge - dernier < .030) return;
    if (dt > .04) { if (++lent > 30 && qualite > .55) { qualite *= .8; lent = 0; } } else lent = Math.max(0, lent - .5);
    const pas = Math.min(horloge - dernier, .1); dernier = horloge; peindre(pas);
  }
  const outil = { animer, get lieu() { return chapitre; }, etapes: () => plans.map((_, i) => position(i)) };
  if (import.meta.env.VITE_ESSAI) window.__jeu = { N, aller, fige: false, voir(i, T, c) { if (!pret(i)) return false; const w = cv.clientWidth, h = cv.clientHeight; cv.width = w; cv.height = h; g.viewport(0, 0, w, h); if (c !== undefined) { const k = { c, angle: ANGLES[i % 6], x: 0, y: -.04, lieu: plans[i + 1].lieu, fil: doux(0, .24, c) * 1.15, perte: Math.pow(borne((c - .27) / .73), 2.3) }; if (!pret(i + 1)) return false; if (c >= .27) poser(i + 1, Math.max(0, c - .27), w / h, 1, k); poser(i, T, w / h, 2, k); } else poser(i, T, w / h, 0); cv.classList.add('vit'); return true; }, viser(i) { annoncer(i); pres = true; ranger(); }, etat: () => ({ vise, montre, coupe, qualite, cartes: Object.keys(cartes) }) };
  return outil;
}
