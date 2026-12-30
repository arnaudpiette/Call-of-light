import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { etat, calme, base, borne, COUPE_FINALE } from './etat.js';
import M from './manette.json';
gsap.registerPlugin(ScrollTrigger);

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
Object.assign(etat, { manche: 0, page: 0, lames: { manette: { t: 0, a: 0 }, page: { t: 0, a: 0 } } });

// étapes atteintes avec la touche Espace, en fraction du film
const VOILE = 'polygon(-40% -10%, -40% -10%, -80% 110%, -80% 110%)', DEVOILE = 'polygon(-40% -10%, 150% -10%, 110% 110%, -80% 110%)';

export const ETAPES = [.19, .545, .622, .794, .895, 1];

export function creerFilm() {
  const film = $('.film'), scene = $('.scene'), papier = $('.page-g .papier');

  // débris : ajoutés avant la copie, pour exister dans les deux moitiés de page
  const manette = $('.manette', papier);
  M.debris.forEach((d, i) => { const im = new Image(); im.src = `${base}img/debris-${i}.webp`; im.className = 'debris'; im.alt = ''; manette.append(im); });
  const pageD = document.createElement('div'); pageD.className = 'page page-d'; pageD.setAttribute('aria-hidden', 'true');
  const copie = papier.cloneNode(true); copie.querySelectorAll('h1').forEach((h) => { const p = document.createElement('p'); p.className = h.className; p.innerHTML = h.innerHTML; h.replaceWith(p); });
  pageD.append(copie); $('.page-g').after(pageD);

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
    const W = scene.clientWidth, H = scene.clientHeight, w = manette.offsetWidth, u = w / M.l, port = W < H;
    const cx = W * .5, cy = H * (port ? .47 : .49);
    G = { W, H, u, port, cx, cy, w };
    const a = 56.3 * Math.PI / 180, x = cx + (633 - 704) * u, y = cy + (360 - 480) * u, L = Math.hypot(W, H) * .62;
    Object.assign(etat.lames.manette, { x0: x - Math.cos(a) * L, y0: y - Math.sin(a) * L, x1: x + Math.cos(a) * L, y1: y + Math.sin(a) * L });
    Object.assign(etat.lames.page, { x0: W * .652, y0: -H * .08, x1: W * .348, y1: H * 1.08 });
    scene.style.setProperty('--tx', `${x}px`); scene.style.setProperty('--ty', `${y}px`); // le trait de lumière suit la même droite
    // la même droite découpe le titre géant
    const at = (Y) => x + (Y - y) / Math.tan(a), h = -H * .2, b = H * 1.2;
    const cg = `polygon(-20% ${h}px, ${at(h) + 1.5}px ${h}px, ${at(b) + 1.5}px ${b}px, -20% ${b}px)`, cd = `polygon(${at(h)}px ${h}px, 120% ${h}px, 120% ${b}px, ${at(b)}px ${b}px)`;
    el.mg.forEach((e) => { e.style.clipPath = cg; }); el.md.forEach((e) => { e.style.clipPath = cd; });
  }
  mesurer(); ScrollTrigger.addEventListener('refreshInit', mesurer);

  /* ── peinture des couches papier, à chaque image ── */
  const matrice = (m, u) => `matrix(${m.map((v) => (v * u).toFixed(4)).join(',')})`;
  const mel = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const mot = calme ? 0 : 1;
  function peindre(t) {
    const s = etat, k = s.manche + s.derive * .07, coupe = s.manche > 0; const { u, W, H, port } = G;
    if (s.page < 1) {
      const flotte = Math.sin(t * .9) * 7 * mot * (1 - k * .5), incl = Math.sin(t * .6) * .7 * mot;
      el.man.forEach((e) => { e.style.transform = `translate3d(${G.cx}px,${G.cy + flotte}px,0) rotate(${incl}deg) translate(-50%,-50%)`; });
      el.ombre.forEach((e) => { e.style.transform = `scale(${1 - flotte * .006 + k * .25},${1 - k * .3})`; e.style.opacity = 1 - k * .55; });
      el.ent.forEach((e) => { e.style.visibility = coupe ? 'hidden' : 'visible'; });
      const dx = (port ? .16 : .235) * W / u, dy = (port ? .20 : .035) * H / u, der = Math.sin(t * .7) * 5 * mot;
      for (const [cote, sg, els] of [['L', -1, el.g], ['R', 1, el.d]]) {
        const h = M[cote], e = h.e * (port ? .86 : .94), r = sg * .05, co = Math.cos(r) * e, si = Math.sin(r) * e;
        const ouvert = [co, si, -si, co, h.cx * 1520 - 56 + sg * dx + der * sg, h.cy * 1900 - 417 + sg * dy];
        if (port) ouvert[4] += 90;
        const m = matrice(mel(h.A, ouvert, k), u);
        els.forEach((im) => { im.style.width = `${h.w}px`; im.style.transform = m; im.style.visibility = coupe ? 'visible' : 'hidden'; });
      }
      el.deb.forEach((im, i) => {
        const j = i % M.debris.length, d = M.debris[j], gros = d[2] / 135, X = d[0] * 1520 - 56, Y = d[1] * 1900 - 417;
        const pr = 1 + (j % 5) * .42, lx = 633 + (Y - 360) * .66, x = lx + ((X - lx) * 2.1 * pr + (j % 2 ? 1 : -1) * (gros < .6 ? 330 + j * 22 : 0)) * k, y = 360 + (Y - 360) * (.35 + k * 1.25 * pr) + Math.sin(t + j) * 6 * mot;
        im.style.width = `${d[2]}px`; im.style.opacity = borne(k * 8);
        im.style.transform = `translate(${x * u}px,${y * u}px) translate(-50%,-50%) rotate(${(j % 2 ? 1 : -1) * k * 210 + t * 6 * mot}deg) scale(${.77 * u * (.75 + k * pr * .5) * (1 + gros * .2)})`;
      });
      const f = (k * k * .3 + k * .7) * (port ? 1.9 : 1.15);
      el.mg.forEach((e) => { e.style.transform = `translate3d(${-f * W * .62}px,${-f * H * .34}px,0) rotate(${-f * 7}deg)`; });
      el.md.forEach((e) => { e.style.transform = `translate3d(${f * W * .62}px,${f * H * .34}px,0) rotate(${-f * 7}deg)`; });
    }
    const p = s.page, z = calme ? 0 : 1;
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
  const recouvrement = () => Math.max(0, -parseFloat(getComputedStyle($('.armes')).marginTop) || 0), course = () => film.offsetHeight - innerHeight - recouvrement();
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: film, start: 'top top', end: () => `+=${course()}`, scrub: calme ? true : .85, invalidateOnRefresh: true } });
  const e = etat, L = e.lames, D = (cible, a, b, vars) => tl.fromTo(cible, vars.de, { ...vars.a, ease: vars.ease || 'none', duration: b - a, immediateRender: false }, a);
  const v = (o, cle, a, b, de, vers, ease) => D(o, a, b, { de: { [cle]: de }, a: { [cle]: vers }, ease });

  // 1. la manette
  gsap.set('.trait', { rotation: -33.7, scaleY: 0, opacity: 0 }); // même pente que la coupe
  gsap.set(mots, { opacity: 0 }); gsap.set([...lettres, ...lettresB], { yPercent: 110, opacity: 0 }); gsap.set('.d1,.d2', { yPercent: 130 }); gsap.set('.titre', { opacity: 0 }); gsap.set('.titre img,.titre .accroche', { clipPath: VOILE }); gsap.set('.titre .bouton', { opacity: 0, y: 22 });
  tl.to('.genre', { autoAlpha: 0, y: 20, duration: 2 }, 2.4);
  v(L.manette, 't', 2.5, 5.4, 0, 1, 'power3.in'); tl.set(L.manette, { a: 1 }, 2.5); v(L.manette, 'a', 5.5, 8.4, 1, 0, 'power1.in');
  v(e, 'flash', 5, 5.5, 0, 1, 'power2.in'); v(e, 'flash', 5.5, 9, 1, 0, 'power2.out');
  // la coupe, un silence, puis les moitiés se séparent et ne s'arrêtent plus tout à fait
  v(e, 'manche', 5.4, 7.2, 0, .028, 'power2.out'); v(e, 'manche', 7.2, 17.5, .028, 1, 'power3.out'); v(e, 'derive', 9, 27, 0, 1, 'sine.inOut');
  // il reste un trait de lumière à l'endroit exact de la coupe ; la phrase en sort, moitié de chaque côté
  tl.fromTo('.trait', { opacity: 0, scaleY: 1.5 }, { opacity: 1, scaleY: 1, duration: 4, ease: 'power2.out', immediateRender: false }, 6.2);
  const cache = (g) => `inset(-20% ${g ? 100 : 0}% -20% ${g ? 0 : 100}%)`; // chaque ligne est tirée hors du trait
  [['.t-1', 1, 9], ['.t-2', 0, 12.2]].forEach(([bloc, g, a]) => [1, 2].forEach((n) => {
    const l = `${bloc} b:nth-of-type(${n})`, x = () => G.W * (g ? -.03 : .03); gsap.set(l, { clipPath: cache(g) });
    tl.fromTo(l, { x, clipPath: cache(g) }, { x: 0, clipPath: 'inset(-20% 0% -20% 0%)', duration: 3.6, ease: 'power3.out', immediateRender: false }, a + (n - 1) * .8);
  }));
  tl.to('.trait', { opacity: 0, scaleY: 1.25, duration: 2.6, ease: 'power2.in' }, 19.4);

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
  v(e, 'coupe', 62.6, 75.4, 0, 1); v(e, 'chute', 71.4, 77.4, 0, 1); v(e, 'zoom', 63, 80, 1.2, 1.04, 'sine.inOut');

  // 5. le duel
  v(e, 'duo', 64.5, 78.2, 0, 1, 'power1.in'); v(e, 'contact', 78, 78.3, 0, 2.6, 'power2.in'); v(e, 'contact', 78.3, 80, 2.6, 1, 'power2.out'); v(e, 'contact', 81.6, 82.7, 1, 0);
  v(e, 'secousse', 78.1, 78.3, 0, .05); v(e, 'secousse', 78.4, 79.2, .05, 0);
  tl.set('.duel', { visibility: 'visible' }, 74);
  tl.fromTo('.d1', { yPercent: 130 }, { yPercent: 0, duration: 2, ease: 'power3.out' }, 74.6);
  for (const n of [lettres, lettresB]) tl.fromTo(n, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.8, stagger: .14, ease: 'power3.out' }, 74.8);
  v(e, 'fente', 79.6, 81.4, 0, 1, 'power3.in'); v(e, 'impact', 81.3, 81.5, 0, 1); v(e, 'impact', 82.1, 82.5, 1, 0);
  v(e, 'secousse', 81.4, 81.7, 0, .06); v(e, 'secousse', 81.8, 84, .06, 0, 'power2.out');
  v(e, 'ouvre', 81.3, 83, 0, .016, 'power2.out'); v(e, 'ouvre', 83, 87.4, .016, 1, 'power2.in'); v(e, 'eclairs', 82.8, 86, 0, 1, 'power2.out');
  v(e, 'zoomB', 81.3, 87.4, 1.2, 1.04, 'sine.out');
  tl.set(e, { planche: 2, fente: 0, ouvre: 0 }, 87.4); v(e, 'zoom', 87.4, 98, 1.04, 1.12, 'sine.inOut');
  // chaque lettre rejoint sa place dans le nom lu à l'envers ; la largeur propre de chacune est respectée
  const place = (i) => { let x = lettres[0].offsetLeft; for (let j = 8; j > i; j--) x += lettres[j].offsetWidth; return x - lettres[i].offsetLeft; };
  lettres.forEach((l, i) => {
    // les paires se croisent l'une après l'autre, du centre vers les bords : jamais deux paires au même endroit
    const dist = Math.abs(4 - i), haut = i < 4, a = 82.7 + Math.max(0, dist - 1) * .62, d = 1.7 + dist * .22; l = [l, lettresB[i]];
    tl.to(l, { x: () => place(i), duration: d, ease: 'power2.inOut' }, a);
    tl.to(l, { color: '#c79bff', textShadow: '0 0 .3em #8b3dff', duration: d }, a);
    if (!dist) return;
    tl.to(l, { y: () => lettres[i].offsetHeight * (haut ? -.74 : .06), scale: haut ? 1.08 : .8, opacity: haut ? 1 : .16, duration: d / 2, ease: 'sine.out' }, a).to(l, { y: 0, scale: 1, opacity: 1, duration: d / 2, ease: 'sine.in' }, a + d / 2);
  });
  tl.to('.d1', { opacity: .12, duration: .8 }, 82.6).to('.d1', { opacity: 1, duration: 1.2 }, 86.4); // la phrase s'efface pendant que les lettres se croisent
  tl.fromTo('.d2', { yPercent: 130 }, { yPercent: 0, duration: 1.6, ease: 'power3.out' }, 87.2);

  // 6. l'affiche
  tl.set('.duel', { visibility: 'hidden' }, 98.2);
  v(e, 'fente', 90.8, 92.6, 0, 1, 'power3.in'); v(e, 'eclairs', 92.5, 94.5, 1, 0);
  v(e, 'ouvre', 92.5, 94, 0, .016, 'power2.out'); v(e, 'ouvre', 94, 98.2, .016, 1, 'power2.in');
  v(e, 'zoomB', 92.5, 99.6, 1.2, 1.04, 'sine.out');
  // le titre est dévoilé par la même oblique, chauffé à blanc puis refroidi
  tl.set('.titre', { visibility: 'visible' }, 96.2); tl.fromTo('.titre', { opacity: 0 }, { opacity: 1, duration: 1.2 }, 96.2);
  tl.fromTo('.titre img,.titre .accroche', { clipPath: VOILE }, { clipPath: DEVOILE, duration: 2.2, stagger: .55, ease: 'power2.inOut' }, 96.2);
  tl.fromTo('.titre .bouton', { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 1.4, ease: 'power3.out' }, 98.2);
  tl.fromTo('.titre img', { filter: 'brightness(2.6) saturate(.6)', scale: 1.1 }, { filter: 'brightness(1) saturate(1)', scale: 1, duration: 2.9, ease: 'power2.out' }, 96.7);
  tl.to({}, { duration: .1 }, 99.9);

  return { peindre, tl, film, mesurer, course };
}
