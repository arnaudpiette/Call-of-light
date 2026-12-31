import { allure } from './allure.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { etat, calme, tactile, base, borne, COUPE_FINALE } from './etat.js';
import M from './manette.json';
import { creerPetales } from './petales.js';
gsap.registerPlugin(ScrollTrigger);

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
Object.assign(etat, { manche: 0, page: 0, lames: { manette: { t: 0, a: 0 }, page: { t: 0, a: 0 } } });

// étapes atteintes avec la touche Espace, en fraction du film
const VOILE = 'polygon(-40% -10%, -40% -10%, -80% 110%, -80% 110%)', DEVOILE = 'polygon(-40% -10%, 150% -10%, 110% 110%, -80% 110%)';

const FIN = 131.4; // durée du film, dans l'unité du montage

// Rythme : combien de défilement coûte chaque temps du montage, en centièmes d'écran (grand écran ; le téléphone garde les proportions).
// Un coup de sabre a besoin de place pour se voir, une image déjà lue n'en a plus besoin. Le total donne la hauteur de .film dans style.css.
export const RYTHME = [
  [2.5, 22], [6, 58],                  // la manette flotte, la lame la traverse
  [20.6, 140], [23, 44],               // elle s'ouvre, le teasing se lit ; la page est entaillée
  [35, 138], [42.5, 92],               // la page s'écarte, on marche jusqu'à l'arche
  [53.9, 125], [55.4, 60], [62.6, 80], // le pitch s'écrit, reste le temps d'être lu ; les bambous montent
  [75.4, 128], [82, 88], [93, 75],     // la haie tombe, le nom s'écrit, un temps pour le lire
  [96.5, 58], [105, 132],              // la lame tranche le duel, les lettres se croisent
  [108, 36], [119.5, 78],              // l'ennemi est nommé, un temps pour le lire
  [123, 58], [130.9, 108], [FIN, 45],  // dernière coupe, le titre, et un temps pour cliquer
];
const TOTAL = RYTHME.reduce((s, r) => s + r[1], 0);
export const defile = (t) => { let a = 0, y = 0; for (const [b, d] of RYTHME) { if (t <= b) return y + (t - a) / (b - a) * d; a = b; y += d; } return y; };
export const ETAPES = [19, 54.5, 62.2, 90, 116, FIN].map((t) => defile(t) / TOTAL);

export function creerFilm() {
  const film = $('.film'), scene = $('.scene'), papier = $('.page-g .papier');

  // images cachées au départ : elles laissent passer la manette et le code, puis arrivent bien avant qu'on en ait besoin
  $$('img[data-src]', scene).forEach((im) => { if (im.dataset.srcset) im.srcset = im.dataset.srcset; im.src = im.dataset.src; });

  // débris : ajoutés avant la copie, pour exister dans les deux moitiés de page
  const manette = $('.manette', papier);
  M.debris.forEach((d, i) => { const im = new Image(); im.src = `${base}img/debris-${i}.webp`; im.className = 'debris'; im.alt = ''; manette.append(im); });
  const petales = creerPetales(papier, manette);
  const pageD = document.createElement('div'); pageD.className = 'page page-d'; pageD.setAttribute('aria-hidden', 'true');
  const copie = papier.cloneNode(true); copie.querySelectorAll('h1').forEach((h) => { const p = document.createElement('p'); p.className = h.className; p.innerHTML = h.innerHTML; h.replaceWith(p); });
  petales.dupliquer(copie); pageD.append(copie); $('.page-g').after(pageD);
  { const a = papier.getAnimations({ subtree: true }), b = copie.getAnimations({ subtree: true }); b.forEach((x, i) => { if (a.length === b.length) x.currentTime = a[i].currentTime || 0; else x.finish(); }); } // les deux moitiés de page jouent la même entrée

  // le nom : neuf lettres qui se croisent, le E central ne bouge pas
  const nom = $('.nom'); [...'AMATERASU'].forEach((l) => { const s = document.createElement('span'); s.textContent = l; s.setAttribute('aria-hidden', 'true'); nom.append(s); });
  // second exemplaire du bloc : chaque moitié du nom part avec son côté de l'image
  const duel = $('.duel'), duelB = duel.cloneNode(true); duelB.classList.add('duel-b'); duelB.setAttribute('aria-hidden', 'true'); duelB.querySelector('.nom').removeAttribute('aria-label'); duel.after(duelB);
  const lettres = $$('span', nom), lettresB = $$('.nom span', duelB);

  // le pitch s'éclaire mot à mot
  const p = $('.faisceau p'), lignes = $$('span', p);
  lignes.forEach((l) => { l.innerHTML = l.textContent.trim().split(' ').map((m) => `<b>${m}</b>`).join(' '); });
  const mots = $$('b', p);

  const q = (s) => $$(s, scene);
  const el = { ent: q('.m-entiere'), g: q('.m-g'), d: q('.m-d'), ombre: q('.manette-ombre'), deb: q('.debris'), mg: q('.moitie-g'), md: q('.moitie-d'), man: q('.manette'), pg: $('.page-g'), pd: $('.page-d') };
  let G = {};
  function mesurer() {
    // passée la page blanche, la manette est masquée et mesure zéro : on la rend au calque le temps de la mesure
    const passe = scene.classList.contains('traversee'); if (passe) scene.classList.remove('traversee');
    const W = scene.clientWidth, H = scene.clientHeight, w = manette.offsetWidth, vu = $('.mots', papier).offsetHeight, u = w / M.l, port = W < H;
    if (passe) scene.classList.add('traversee');
    if (!w || !H) return;
    const cx = W * .5, cy = vu * (port ? .47 : .49); // vu : hauteur toujours visible, barre du navigateur déployée
    G = { W, H, vu, u, port, cx, cy, w };
    const a = 56.3 * Math.PI / 180, x = cx + (633 - 704) * u, y = cy + (360 - 480) * u, L = Math.hypot(W, H) * .62;
    Object.assign(etat.lames.manette, { x0: x - Math.cos(a) * L, y0: y - Math.sin(a) * L, x1: x + Math.cos(a) * L, y1: y + Math.sin(a) * L });
    Object.assign(etat.lames.page, { x0: W * .652, y0: -H * .08, x1: W * .348, y1: H * 1.08 });
    // la même droite découpe le titre géant
    const at = (Y) => x + (Y - y) / Math.tan(a), h = -H * .2, b = H * 1.2;
    const cg = `polygon(-20% ${h}px, ${at(h) + 1.5}px ${h}px, ${at(b) + 1.5}px ${b}px, -20% ${b}px)`, cd = `polygon(${at(h)}px ${h}px, 120% ${h}px, 120% ${b}px, ${at(b)}px ${b}px)`;
    el.mg.forEach((e) => { e.style.clipPath = cg; }); el.md.forEach((e) => { e.style.clipPath = cd; });
  }
  mesurer(); ScrollTrigger.addEventListener('refreshInit', mesurer); new ResizeObserver(mesurer).observe(scene);

  /* ── peinture des couches papier, à chaque image ── */
  const matrice = (m, u) => `matrix(${m.map((v) => (v * u).toFixed(4)).join(',')})`;
  const mel = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const mot = calme ? 0 : 1; let calque = '';
  function peindre(t) {
    const s = etat, k = s.manche, coupe = s.manche > 0; const { u, W, H, port } = G;
    if (s.page < 1) {
      const flotte = Math.sin(t * .9) * 7 * mot * (1 - k * .5), incl = Math.sin(t * .6) * .7 * mot;
      el.man.forEach((e) => { e.style.transform = `translate3d(${G.cx}px,${G.cy + flotte}px,0) rotate(${incl}deg) translate(-50%,-50%)`; });
      el.ombre.forEach((e) => { e.style.transform = `scale(${1 - flotte * .006 + k * .25},${1 - k * .3})`; e.style.opacity = 1 - k * .55; });
      el.ent.forEach((e) => { e.style.visibility = coupe ? 'hidden' : 'inherit'; });
      const dx = (port ? .16 : .235) * W / u, dy = (port ? .20 : .035) * G.vu / u, der = Math.sin(t * .7) * 5 * mot;
      for (const [cote, sg, els] of [['L', -1, el.g], ['R', 1, el.d]]) {
        const h = M[cote], e = h.e * (port ? .86 : .94), r = sg * .05, co = Math.cos(r) * e, si = Math.sin(r) * e;
        const ouvert = [co, si, -si, co, h.cx * 1520 - 56 + sg * dx + der * sg, h.cy * 1900 - 417 + sg * dy];
        if (port) { ouvert[4] += 90; if (sg > 0) ouvert[5] += .055 * G.vu / u; } // la moitié basse laisse la place au texte
        const m = matrice(mel(h.A, ouvert, k), u);
        const mL = allure.legere ? m.replace(/^matrix\(([^,]+),([^,]+),([^,]+),([^,]+)/, (_, ...v) => `matrix(${v.slice(0, 4).map((x) => (x / u).toFixed(4)).join(',')}`) : m;
        els.forEach((im) => { im.style.width = `${allure.legere ? h.w * u : h.w}px`; im.style.transform = mL; im.style.visibility = coupe ? 'inherit' : 'hidden'; });
      }
      el.deb.forEach((im, i) => {
        const j = i % M.debris.length, d = M.debris[j], gros = d[2] / 135, X = d[0] * 1520 - 56, Y = d[1] * 1900 - 417;
        const pr = 1 + (j % 5) * .42, lx = 633 + (Y - 360) * .66, x = lx + ((X - lx) * 2.1 * pr + (j % 2 ? 1 : -1) * (gros < .6 ? 330 + j * 22 : 0)) * k, y = 360 + (Y - 360) * (.35 + k * 1.25 * pr) + Math.sin(t + j) * 6 * mot;
        const c = allure.legere ? u : 1; im.style.width = `${d[2] * c}px`; im.style.opacity = borne(k * 8);
        im.style.transform = `translate(${x * u}px,${y * u}px) translate(-50%,-50%) rotate(${(j % 2 ? 1 : -1) * k * 210 + t * 6 * mot}deg) scale(${.77 * u / c * (.75 + k * pr * .5) * (1 + gros * .2)})`;
      });
      const f = (k * k * .3 + k * .7) * (port ? 1.9 : 1.15);
      el.mg.forEach((e) => { e.style.transform = `translate3d(${-f * W * .62}px,${-f * H * .34}px,0) rotate(${-f * 7}deg)`; });
      el.md.forEach((e) => { e.style.transform = `translate3d(${f * W * .62}px,${f * H * .34}px,0) rotate(${-f * 7}deg)`; });
    }
    if (u) petales.dessiner(t, s.lames.manette);
    const p = s.page, z = calme ? 0 : 1;
    if (allure.legere && calque !== (calque = `${coupe}${s.foret > 0}`)) { scene.classList.toggle('entiere', !coupe); scene.classList.toggle('sans-foret', s.foret <= 0); } // téléphone modeste : les couches encore invisibles ne coûtent rien
    scene.classList.toggle('ouverte', p > 0); scene.classList.toggle('traversee', p >= 1);
    el.pg.style.transform = p ? `perspective(${W * 1.1}px) translate3d(${-p * 66}%,${p * 5}%,0) rotateZ(${-p * 8 * z}deg) rotateY(${p * 42 * z}deg) scale(${1 + p * .55 * z})` : 'none';
    el.pd.style.transform = p ? `perspective(${W * 1.1}px) translate3d(${p * 66}%,${-p * 3}%,0) rotateZ(${-p * 6 * z}deg) rotateY(${-p * 42 * z}deg) scale(${1 + p * .55 * z})` : 'none';
    scene.style.setProperty('--pli', borne(p * 3)); scene.style.setProperty('--braise-bord', borne(1.15 - p * 2.2));
    trancherNom();
  }

  // le nom se fait trancher avec l'image : même droite et même écartement que dans le shader
  let nomCoupe = false;
  function trancherNom() {
    const s = etat, o = s.planche > 1.5 ? s.ouvre * 1.5 : 0, actif = o > 0; if (!actif && !nomCoupe) return;
    if (actif !== nomCoupe) { nomCoupe = actif; for (const b of [duel, duelB]) { b.style.clipPath = ''; b.style.transform = ''; } duelB.style.display = actif ? 'block' : 'none'; if (!actif) return; }
    const { W, H } = G, a = COUPE_FINALE, tx = Math.cos(a), ty = Math.sin(a), nx = -ty, ny = tx, L = 3 * Math.max(W, H), y0 = H - duel.offsetHeight;
    for (const [bloc, c] of [[duel, -1], [duelB, 1]]) {
      const P = [[-L, 0], [L, 0], [L, L], [-L, L]].map(([t, d]) => `${(W / 2 + tx * t + nx * d * c).toFixed(1)}px ${(H / 2 + ty * t + ny * d * c - y0).toFixed(1)}px`);
      bloc.style.clipPath = `polygon(${P.join(',')})`;
      bloc.style.transform = `translate3d(${(c * (nx - tx * .18) * o * H).toFixed(1)}px,${(c * (ny - ty * .18) * o * H).toFixed(1)}px,0)`;
    }
  }

  /* ── montage ── */
  // le film s'achève juste avant que la section suivante, coupée en biais, ne le recouvre
  const recouvrement = () => Math.max(0, -parseFloat(getComputedStyle($('.armes')).marginTop) || 0), course = () => film.offsetHeight - scene.offsetHeight - recouvrement();
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: film, start: 'top top', end: () => `+=${course()}`, scrub: calme ? true : tactile ? .5 : .65, invalidateOnRefresh: true } });
  // le montage est écrit dans sa propre unité ; chaque geste reçoit au passage la place que lui donne le rythme
  for (const m of ['to', 'fromTo', 'set']) {
    const poser = tl[m].bind(tl);
    tl[m] = (...x) => {
      const a = x.pop(), o = x.at(-1), d = m === 'set' ? 0 : o.duration + (o.stagger || 0) * (gsap.utils.toArray(x[0]).length - 1);
      if (d) { const k = (defile(a + d) - defile(a)) / d; o.duration *= k; if (o.stagger) o.stagger *= k; }
      return poser(...x, defile(a));
    };
  }
  const e = etat, L = e.lames, D = (cible, a, b, vars) => tl.fromTo(cible, vars.de, { ...vars.a, ease: vars.ease || 'none', duration: b - a, immediateRender: false }, a);
  const v = (o, cle, a, b, de, vers, ease) => D(o, a, b, { de: { [cle]: de }, a: { [cle]: vers }, ease });

  // 1. la manette
  gsap.set('.teaser b', { yPercent: 118, rotate: 5 });
  gsap.set(mots, { opacity: 0 }); gsap.set([...lettres, ...lettresB], { yPercent: 110, opacity: 0 }); gsap.set('.d1,.d2', { yPercent: 130 }); gsap.set('.titre', { opacity: 0 }); gsap.set('.titre img,.titre .accroche', { clipPath: VOILE }); gsap.set('.titre .bouton', { opacity: 0, y: 22 });
  tl.to('.genre', { autoAlpha: 0, y: 20, duration: 2 }, 2.4);
  v(L.manette, 't', 2.5, 6, 0, 1, 'power2.in'); tl.set(L.manette, { a: 1 }, 2.5); v(L.manette, 'a', 6.2, 9, 1, 0);
  v(e, 'eclair', 5.4, 6, 0, .85, 'power3.in'); v(e, 'eclair', 6.05, 8, .85, 0, 'power2.out');
  v(e, 'manche', 6, 18, 0, 1, 'power3.out');
  tl.fromTo('.teaser b', { yPercent: 118, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 5, stagger: 1.15, ease: 'power3.out' }, 8.5);

  // 2. la page se découpe, on entre
  tl.set(L.page, { a: 1 }, 20.6); v(L.page, 't', 20.6, 23, 0, 1, 'power3.in'); v(L.page, 'a', 23.1, 26, 1, 0, 'power1.in');
  tl.set(e, { foret: 1 }, 20); v(e, 'flash', 22.6, 23.1, 0, 1, 'power2.in'); v(e, 'flash', 23.1, 26.5, 1, 0, 'power2.out');
  v(e, 'page', 23, 25, 0, .011, 'power2.out'); v(e, 'page', 25, 35, .011, 1, 'power2.in');
  v(e, 'yeux', 26, 31, 0, 1);
  // la marche commence dans la fente, puis on file vers l'arche et on freine devant elle
  v(e, 'avance', 23, 34, 0, .13, 'sine.in'); v(e, 'avance', 34, 42.5, .13, 1, 'sine.inOut');

  // 3. le pitch
  tl.set('.pitch', { visibility: 'visible' }, 42);
  v(e, 'zoomP', 42.5, 56, 1, 1.07, 'sine.inOut'); v(e, 'zoomP', 56, 65, 1.07, 1.45, 'power1.in'); v(e, 'prof', 42.5, 65, 0, .3, 'sine.in');
  v(e, 'allume', 42, 45, 0, 1, 'power1.in');
  tl.fromTo(mots, { opacity: 0 }, { opacity: 1, duration: .9, stagger: 8.4 / mots.length }, 44.6);
  tl.to('.pitch', { scale: 1.12, opacity: 0, duration: 3.2, ease: 'power2.in' }, 55.4); tl.set('.pitch', { visibility: 'hidden' }, 58.8);

  // 4. la haie monte, puis se fait trancher
  v(e, 'pousse', 55.4, 62.5, 0, 1); tl.set(e, { planche: 1, zoom: 1.2 }, 62.6);
  v(e, 'coupe', 62.6, 75.4, 0, 1); v(e, 'chute', 71.4, 77.4, 0, 1); v(e, 'zoom', 63, 96, 1.2, 1.04, 'sine.inOut');

  // 5. le duel
  v(e, 'duo', 64.5, 78.2, 0, 1, 'power1.in'); v(e, 'contact', 78, 78.3, 0, 2.6, 'power2.in'); v(e, 'contact', 78.3, 80, 2.6, 1, 'power2.out'); v(e, 'contact', 96.7, 98, 1, 0);
  v(e, 'secousse', 78.1, 78.3, 0, .05); v(e, 'secousse', 78.4, 79.2, .05, 0);
  tl.set('.duel', { visibility: 'visible' }, 74);
  tl.fromTo('.d1', { yPercent: 130 }, { yPercent: 0, duration: 2, ease: 'power3.out' }, 74.6);
  for (const n of [lettres, lettresB]) tl.fromTo(n, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 3, stagger: .5, ease: 'power3.out' }, 75);
  // le nom reste lisible sur plus d'un écran de défilement avant que la lame ne parte
  v(e, 'fente', 93, 96.5, 0, 1, 'power2.in'); v(e, 'impact', 96.4, 96.6, 0, 1); v(e, 'impact', 97.2, 97.6, 1, 0);
  v(e, 'secousse', 96.5, 96.8, 0, .06); v(e, 'secousse', 96.9, 99.5, .06, 0, 'power2.out');
  v(e, 'ouvre', 96.4, 98.6, 0, .016, 'power2.out'); v(e, 'ouvre', 98.6, 105, .016, 1, 'power2.in'); v(e, 'eclairs', 98.2, 102.5, 0, 1, 'power2.out');
  v(e, 'zoomB', 96.4, 105, 1.2, 1.04, 'sine.out');
  tl.set(e, { planche: 2, fente: 0, ouvre: 0 }, 105); v(e, 'zoom', 105, 129.3, 1.04, 1.12, 'sine.inOut');
  // chaque lettre rejoint sa place dans le nom lu à l'envers ; la largeur propre de chacune est respectée
  const place = (i) => { let x = lettres[0].offsetLeft; for (let j = 8; j > i; j--) x += lettres[j].offsetWidth; return x - lettres[i].offsetLeft; };
  lettres.forEach((l, i) => {
    // les paires se croisent l'une après l'autre, du centre vers les bords : jamais deux paires au même endroit
    const dist = Math.abs(4 - i), haut = i < 4, a = 98.4 + Math.max(0, dist - 1) * 1.3, d = 3 + dist * .5; l = [l, lettresB[i]];
    tl.to(l, { x: () => place(i), duration: d, ease: 'power2.inOut' }, a);
    tl.to(l, { color: '#c79bff', textShadow: '0 0 .3em #8b3dff', duration: d }, a);
    if (!dist) return;
    tl.to(l, { y: () => lettres[i].offsetHeight * (haut ? -.74 : .06), scale: haut ? 1.08 : .8, opacity: haut ? 1 : .16, duration: d / 2, ease: 'sine.out' }, a).to(l, { y: 0, scale: 1, opacity: 1, duration: d / 2, ease: 'sine.in' }, a + d / 2);
  });
  tl.to('.d1', { yPercent: -130, opacity: 0, duration: 1.6, ease: 'power2.in' }, 96.9); // sa phrase part avec lui, celle de l'ennemi arrive avec son nom
  tl.fromTo('.d2', { yPercent: 130 }, { yPercent: 0, duration: 2.4, ease: 'power3.out' }, 104.4);

  // 6. l'affiche
  tl.set('.duel', { visibility: 'hidden' }, 129.5);
  v(e, 'fente', 119.5, 123, 0, 1, 'power2.in'); v(e, 'eclairs', 122.9, 125.2, 1, 0);
  v(e, 'ouvre', 122.9, 124.7, 0, .016, 'power2.out'); v(e, 'ouvre', 124.7, 129.5, .016, 1, 'power2.in');
  v(e, 'zoomB', 122.9, 130.9, 1.2, 1.04, 'sine.out');
  // le titre est dévoilé par la même oblique, chauffé à blanc puis refroidi
  tl.set('.titre', { visibility: 'visible' }, 127.5); tl.fromTo('.titre', { opacity: 0 }, { opacity: 1, duration: 1.2 }, 127.5);
  tl.fromTo('.titre img,.titre .accroche', { clipPath: VOILE }, { clipPath: DEVOILE, duration: 2.2, stagger: .55, ease: 'power2.inOut' }, 127.5);
  tl.fromTo('.titre .bouton', { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 1.4, ease: 'power3.out' }, 129.5);
  tl.fromTo('.titre img', { filter: 'brightness(2.6) saturate(.6)', scale: 1.1 }, { filter: 'brightness(1) saturate(1)', scale: 1, duration: 2.9, ease: 'power2.out' }, 128);
  tl.to({}, { duration: .1 }, FIN - .1);

  return { peindre, tl, film, mesurer, course };
}
