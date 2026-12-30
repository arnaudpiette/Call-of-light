import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { etat, calme, base, borne } from './etat.js';
import M from './manette.json';
gsap.registerPlugin(ScrollTrigger);

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
Object.assign(etat, { manche: 0, page: 0, lames: { manette: { t: 0, a: 0 }, page: { t: 0, a: 0 } } });

// étapes atteintes avec la touche Espace, en fraction du film
export const ETAPES = [.215, .54, .645, .794, .895, 1];

export function creerFilm(sons) {
  const film = $('.film'), scene = $('.scene'), papier = $('.page-g .papier');

  // débris : ajoutés avant la copie, pour exister dans les deux moitiés de page
  const manette = $('.manette', papier);
  M.debris.forEach((d, i) => { const im = new Image(); im.src = `${base}img/debris-${i}.webp`; im.className = 'debris'; im.alt = ''; manette.append(im); });
  const pageD = document.createElement('div'); pageD.className = 'page page-d'; pageD.setAttribute('aria-hidden', 'true');
  const copie = papier.cloneNode(true); copie.querySelectorAll('h1').forEach((h) => { const p = document.createElement('p'); p.className = h.className; p.innerHTML = h.innerHTML; h.replaceWith(p); });
  pageD.append(copie); $('.page-g').after(pageD);

  // le nom : neuf lettres qui se croisent, le E central ne bouge pas
  const nom = $('.nom'); [...'AMATERASU'].forEach((l) => { const s = document.createElement('span'); s.textContent = l; s.setAttribute('aria-hidden', 'true'); nom.append(s); });
  const lettres = $$('span', nom);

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
    const s = etat, k = s.manche, coupe = s.manche > 0; const { u, W, H, port } = G;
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
    scene.style.setProperty('--pli', borne(p * 3));
  }

  /* ── montage ── */
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: film, start: 'top top', end: 'bottom bottom', scrub: calme ? true : .7, invalidateOnRefresh: true } });
  const e = etat, L = e.lames, D = (cible, a, b, vars) => tl.fromTo(cible, vars.de, { ...vars.a, ease: vars.ease || 'none', duration: b - a, immediateRender: false }, a);
  const v = (o, cle, a, b, de, vers, ease) => D(o, a, b, { de: { [cle]: de }, a: { [cle]: vers }, ease });

  // 1. la manette
  gsap.set('.teaser b', { yPercent: 118, rotate: 5 }); gsap.set(mots, { opacity: 0 }); gsap.set(lettres, { yPercent: 110, opacity: 0 }); gsap.set('.d1,.d2', { yPercent: 130 }); gsap.set('.titre > *', { y: 60, opacity: 0 });
  tl.to('.genre', { autoAlpha: 0, y: 20, duration: 2 }, 2.4);
  v(L.manette, 't', 2.5, 6, 0, 1, 'power2.in'); tl.set(L.manette, { a: 1 }, 2.5); v(L.manette, 'a', 6.2, 9, 1, 0);
  v(e, 'flash', 5.4, 6, 0, .85, 'power3.in'); v(e, 'flash', 6.05, 8, .85, 0, 'power2.out');
  v(e, 'manche', 6, 18, 0, 1, 'power3.out');
  tl.fromTo('.teaser b', { yPercent: 118, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 5, stagger: 1.15, ease: 'power3.out' }, 8.5);

  // 2. la page se découpe, on entre
  tl.set(L.page, { a: 1 }, 23.5); v(L.page, 't', 23.5, 26.4, 0, 1, 'power2.in'); v(L.page, 'a', 26.6, 29, 1, 0);
  tl.set(e, { foret: 1 }, 23); v(e, 'flash', 26, 26.5, 0, .35); v(e, 'flash', 26.5, 28, .35, 0);
  v(e, 'page', 26.4, 38, 0, 1, 'power2.in');
  v(e, 'dolly', 26, 45, 0, 1, 'sine.in'); v(e, 'yeux', 30, 38, 0, 1);

  // 3. le pitch
  tl.set('.pitch', { visibility: 'visible' }, 36);
  v(e, 'portail', 33.5, 39.5, 0, 1); v(e, 'zoomP', 33.5, 56, .94, 1.08, 'sine.out'); v(e, 'zoomP', 56, 65, 1.08, 1.4, 'power1.in'); v(e, 'prof', 33.5, 65, -.22, .3);
  v(e, 'allume', 40, 43.2, 0, 1, 'power1.in');
  tl.fromTo(mots, { opacity: 0 }, { opacity: 1, duration: .9, stagger: 9 / mots.length }, 43);
  tl.to('.pitch', { scale: 1.12, opacity: 0, duration: 3.4, ease: 'power2.in' }, 55.2); tl.set('.pitch', { visibility: 'hidden' }, 58.8);

  // 4. la haie monte, puis se fait trancher
  v(e, 'pousse', 56, 64.4, 0, 1); tl.set(e, { planche: 1, zoom: 1.2 }, 64.6);
  v(e, 'coupe', 65, 77, 0, 1); v(e, 'chute', 71.5, 77.5, 0, 1); v(e, 'zoom', 66, 80, 1.2, 1.04, 'power2.out');

  // 5. le duel
  v(e, 'duo', 70, 78.2, 0, 1, 'power2.in'); v(e, 'contact', 78.1, 78.5, 0, 1); v(e, 'contact', 81.8, 82.7, 1, 0);
  v(e, 'flash', 78, 78.25, 0, .4); v(e, 'flash', 78.25, 79.3, .4, 0); v(e, 'secousse', 78.1, 78.3, 0, .05); v(e, 'secousse', 78.4, 79.2, .05, 0);
  tl.set('.duel', { visibility: 'visible' }, 74);
  tl.fromTo('.d1', { yPercent: 130 }, { yPercent: 0, duration: 2, ease: 'power3.out' }, 74.6);
  tl.fromTo(lettres, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.8, stagger: .14, ease: 'power3.out' }, 74.8);
  v(e, 'fente', 79.4, 81.6, 0, 1, 'power2.in'); v(e, 'impact', 81.4, 81.6, 0, 1); v(e, 'impact', 82.5, 82.8, 1, 0);
  v(e, 'secousse', 81.5, 82, 0, .09); v(e, 'secousse', 82.4, 86.5, .09, 0);
  v(e, 'ouvre', 81.8, 87, 0, 1, 'power2.in'); v(e, 'eclairs', 82.8, 86, 0, 1, 'power2.out');
  tl.set(e, { planche: 2, fente: 0, ouvre: 0 }, 87.4);
  // chaque lettre rejoint sa place dans le nom lu à l'envers ; la largeur propre de chacune est respectée
  const place = (i) => { let x = lettres[0].offsetLeft; for (let j = 8; j > i; j--) x += lettres[j].offsetWidth; return x - lettres[i].offsetLeft; };
  lettres.forEach((l, i) => {
    const dist = Math.abs(4 - i), haut = i < 4, a = 82.9 + (4 - dist) * .22, d = 2 + dist * .5;
    tl.to(l, { x: () => place(i), duration: d, ease: 'power2.inOut' }, a);
    tl.to(l, { color: '#c79bff', textShadow: '0 0 .3em #8b3dff', duration: d }, a);
    if (!dist) return;
    tl.to(l, { y: () => l.offsetHeight * (haut ? -.62 : .1), scale: haut ? 1.12 : .78, duration: d / 2, ease: 'sine.out' }, a).to(l, { y: 0, scale: 1, duration: d / 2, ease: 'sine.in' }, a + d / 2);
  });
  tl.fromTo('.d2', { yPercent: 130 }, { yPercent: 0, duration: 1.6, ease: 'power3.out' }, 86.6);

  // 6. l'affiche
  tl.to('.duel', { opacity: 0, y: -30, duration: 1.6 }, 91.2); tl.set('.duel', { visibility: 'hidden' }, 92.9);
  v(e, 'fente', 91, 93, 0, 1, 'power2.in'); v(e, 'flash', 92.8, 93.1, 0, .6); v(e, 'flash', 93.1, 95, .6, 0);
  v(e, 'eclairs', 92.4, 93.6, 1, 0); v(e, 'ouvre', 93, 97.5, 0, 1, 'power2.in');
  tl.set('.titre', { visibility: 'visible' }, 94.5);
  tl.fromTo('.titre > *', { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 2.6, stagger: .5, ease: 'power3.out' }, 94.8);
  tl.to({}, { duration: .1 }, 99.9);

  // sons déclenchés aux passages de lame, dans les deux sens
  const coups = [[.058, 'lame'], [.264, 'page'], [.418, 'lame'], [.655, 'bambou'], [.782, 'choc'], [.816, 'choc'], [.93, 'lame']]; let avant = 0;
  tl.scrollTrigger && ScrollTrigger.create({ trigger: film, start: 'top top', end: 'bottom bottom', onUpdate: (st) => { for (const [x, n] of coups) if ((avant - x) * (st.progress - x) < 0) sons.jouer(n); avant = st.progress; } });

  return { peindre, tl, film, mesurer };
}
