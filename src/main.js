import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { etat, souris, calme, borne, base } from './etat.js';
import { affiche } from './planches.js';
import { creerFx } from './fx.js';
import { creerFilm, defile, ETAPES } from './film.js';
import { creerLame } from './lame.js';
import { creerChasse } from './chasse.js';
import { creerUi } from './ui.js';
import { entailler } from './entaille.js';
import { creerRotation } from './rotation.js';
import { creerVivant } from './vivant.js';
import { creerJeu } from './jeu.js';
import { allure, mesurer } from './allure.js';
import { mesurerVisite, noter } from './mesure.js';
import { DEFI } from './partage.js';
import { creerSon, creerPartition, ambiance } from './son.js';

const $ = (s) => document.querySelector(s);
entailler(document.querySelectorAll('main section > h2, .chasse-texte h2, .salon-fixe h2, .fin-texte h2, .accroche'));
history.scrollRestoration = 'manual';
gsap.ticker.lagSmoothing(0);
allure.suivre(() => gsap.ticker.fps(30)); // téléphone modeste : 30 images régulières valent mieux que 60 qui trébuchent

const lenis = calme ? null : new Lenis({ lerp: .1, wheelMultiplier: .95, anchors: { duration: 1.6 } });
lenis?.on('scroll', ScrollTrigger.update);

// le moteur 3D pèse les deux tiers du code : il arrive après la première image, la manette et le titre n'en ont pas besoin
let monde, images = false;
const charger3D = () => import('./monde.js').then(({ creerMonde }) => { monde = creerMonde($('.monde')); if (images) monde.chargerPlanches(); })
  .catch((e) => { console.warn('WebGL indisponible, version illustrée.', e); document.documentElement.classList.add('sans-webgl'); });
requestAnimationFrame(() => setTimeout(charger3D));
const film = creerFilm(), fx = creerFx($('.fx'), { lame: () => monde?.lame() || { x: 0, y: .5, pente: 0 }, vivant: () => !!monde });
const lame = creerLame($('.lame')), chasse = creerChasse($('.chasse')), vivant = creerVivant([...document.querySelectorAll('.arme,.finale-image')].map((v) => { const i = v.querySelector('img'); return [i, v.dataset.img || i.getAttribute('src').match(/arme-\d/)[0]]; })), ui = creerUi(lenis), jeu = creerJeu($('.jeu'), lenis), suivreRotation = creerRotation(film, lenis);

addEventListener('pointermove', (e) => { souris.x = e.clientX / innerWidth * 2 - 1; souris.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

/* étapes : la touche Espace tranche jusqu'à la scène suivante */
const sections = ['#armes', '#chasse', '#salon', '#jouer'].map((s) => $(s));
const hautDe = (el) => el.getBoundingClientRect().top + scrollY;
const calage = (s) => Math.round(hautDe(s) + (parseFloat(getComputedStyle(s).getPropertyValue('scroll-margin-top')) * -1 || 0));
function etapes() { const h = film.course(); return [...ETAPES.map((e) => Math.round(h * e)), ...jeu.etapes(), ...sections.map((s) => s.id === 'jouer' ? Math.round(hautDe(s) - 110) : calage(s)), document.documentElement.scrollHeight - innerHeight]; }
addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.shiftKey || e.target.closest('button,a,input,dialog,summary') || $('dialog[open]')) return;
  e.preventDefault(); if (e.repeat) return;
  const y = scrollY, cible = etapes().find((v) => v > y + 8); if (cible === undefined) return;
  if (!lenis) return scrollTo(0, cible);
  lenis.scrollTo(cible, { duration: borne((cible - y) / innerHeight * 1.15, 1.2, 4.2), easing: (t) => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) });
});

/* « Passer l'intro » et le mini-jeu depuis la fenêtre de sortie : on y est tout de suite, sans faire défiler toute la page */
document.querySelectorAll('[data-file]').forEach((a) => a.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); e.stopPropagation(); // Lenis ferait défiler jusque-là
  if (a.matches('.passer')) noter('/action/passer-intro'); a.closest('dialog')?.close(); filer($(a.getAttribute('href')));
}));
function filer(s) {
  const y = calage(s);
  if (lenis) { lenis.start(); lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); } else scrollTo({ top: y, behavior: 'instant' });
  const but = s.querySelector('[data-chasse]') || s; if (but === s) s.tabIndex = -1; but.focus({ preventScroll: true });
}
if (DEFI) requestAnimationFrame(() => filer($('#chasse'))); // venu par un score partagé : droit au mini-jeu
mesurerVisite();

/* affichage tête haute */
const racine = document.documentElement, ath = $('.ath'), teinte = $('meta[name=theme-color]'), finale = $('.fin'), rideau = $('.finale');
let surPapier = null;
// le logo et les repères du bas s'effacent quand un texte de la page passe dessous
const reperes = ['.tete-logo', '.ath-touche', '.ath-jauge'].map((s) => $(s)), textes = [...document.querySelectorAll('.armes,.jeu,.chasse,.salon')].map((s) => [s, [...s.querySelectorAll('h2:not(.cachee),.arme kbd,.arme strong,.arme-detail,.stats,.plans,.chasse-texte,.record,.journal li')]]);
const debout = matchMedia('(max-aspect-ratio: 1/1)');
// arme repliée : seul son numéro se voit, et son nom sur téléphone
function degager() {
  const R = [], H = innerHeight;
  for (const [s, L] of textes) { const b = s.getBoundingClientRect(); if (b.bottom < 0 || b.top > H) continue; for (const e of L) { if (e.tagName !== 'KBD' && e.closest('[aria-pressed=false]') && !(e.tagName === 'STRONG' && debout.matches)) continue; const r = e.getBoundingClientRect(); if (r.height && r.bottom > 0 && r.top < H) R.push(r); } }
  for (const e of reperes) { const a = R.length && e.getBoundingClientRect(); e.classList.toggle('efface', R.some((r) => r.left < a.right && r.right > a.left && r.top < a.bottom + 4 && r.bottom > a.top - 4)); }
}
// chaque section entre par une coupe oblique, parcourue par la lame au scroll
const coutures = [...document.querySelectorAll('.armes,.jeu,.chasse,.salon,.fin,.finale')].map((s) => { const i = document.createElement('i'); i.className = 'couture'; i.setAttribute('aria-hidden', 'true'); s.append(i); return i; });
function tableau() {
  const y = scrollY, h = film.course(), bas = finale.getBoundingClientRect().top, nuit = rideau.getBoundingClientRect().top;
  const papier = (y < h && etat.page < .55) || (bas < 60 && nuit > innerHeight * .02); // la page blanche passe sous l'en-tête
  if (papier !== surPapier) { surPapier = papier; racine.classList.toggle('sur-papier', papier); teinte.content = papier ? '#ecebf3' : '#07060d'; }
  racine.classList.toggle('apres-intro', y > h - innerHeight * .1); degager();
  racine.classList.toggle('au-bout', bas < innerHeight * .4);
  const j = $('.jeu').getBoundingClientRect(), en = j.top < innerHeight * .15 && j.bottom > innerHeight * .6; racine.classList.toggle('en-jeu', en); // le jeu a ses propres barres : le logo s'efface
  const surAffiche = etat.seuil && etat.page > .35 && etat.ouvre < .35; racine.classList.toggle('sur-affiche', surAffiche);
  racine.classList.toggle('grand-titre', nuit < innerHeight * .4 || surAffiche); // un seul logo à l'écran
  for (const c of coutures) { const r = c.parentElement.getBoundingClientRect().top / innerHeight; if (r < 1.1 && r > -.4) c.style.setProperty('--c', borne((1 - r) / .8).toFixed(3)); }
  ath.style.setProperty('--lum', borne(y / (hautDe(finale) || 1)).toFixed(3));
  ath.classList.toggle('cache', bas < innerHeight * .8 || $('.chasse').classList.contains('joue'));
}

document.querySelectorAll('a[hreflang]').forEach((l) => { l.search = location.search; }); // changer de langue garde le défi reçu
// sans WebGL, la planche en cours devient le fond de la scène
let planche = '';
function illustrer() {
  const s = etat, n = s.seuil ? (s.ouvre > .4 ? 'foret-loin-m' : affiche().nom) : s.planche > 1.5 ? 'choc' : s.planche > .5 && s.coupe > .5 ? (s.ouvre > .4 ? 'choc' : 'duel') : s.pousse > .5 ? 'bambous-m' : s.avance < .5 ? 'foret-loin-m' : 'pitch';
  if (n !== planche) { planche = n; $('.scene').style.backgroundImage = `url(${base}img/${n}.webp)`; }
}

// tant que les images 3D manquent (chargement, mémoire vidée par le téléphone), les illustrations tiennent la scène
let relais = false;
function peindreScene(t) {
  const ok = monde.prete();
  if (ok === relais) { relais = !ok; racine.classList.toggle('sans-webgl', relais); if (ok) { planche = ''; $('.scene').style.backgroundImage = ''; } }
  if (ok) monde.rendre(t); else if (etat.foret > .5) illustrer(); // la page blanche couvre encore tout : rien à illustrer
}

/* le fond sonore : celui de la section qui tient le milieu de l'écran */
creerSon($('.son')); const partition = creerPartition(film.tl, defile);
const LIEUX = ['nuit', 'brasier', 'brasier', 'pluie', 'nuit', 'brasier', 'brasier'], endroits = [...document.querySelectorAll('main > section')].reverse(); // un fond par lieu de « En jeu »
function sonoriser() {
  const s = endroits.find((e) => e.getBoundingClientRect().top < innerHeight * .5), id = s?.id;
  ambiance(id === 'debut' ? (etat.page < .2 ? 'vent' : etat.seuil || etat.duo > .6 ? 'brasier' : 'nuit') : id === 'armes' || id === 'finale' ? 'brasier' : id === 'jeu' ? LIEUX[jeu.lieu] || 'nuit' : id === 'chasse' ? chasse.fond : id === 'salon' ? 'salon' : 'vent');
}

let filmVisible = true; new IntersectionObserver(([e]) => { filmVisible = e.isIntersecting; }).observe(film.film);
// téléphone modeste : loin du film, ses images quittent la mémoire ; elles reviennent un peu avant lui
new IntersectionObserver(([e]) => { if (!allure.legere || !monde || !images) return; if (e.isIntersecting) monde.chargerPlanches(); else monde.reposer(); }, { rootMargin: '70% 0px' }).observe(film.film);
const demarre = performance.now(); let avant = demarre;
function image() {
  const n = performance.now(), dt = Math.min(allure.legere ? .1 : .05, (n - avant) / 1000), t = (n - demarre) / 1000; avant = n; mesurer(n);
  lenis?.raf(n); suivreRotation(n);
  souris.lx += (souris.x - souris.lx) * Math.min(1, dt * 3.2); souris.ly += (souris.y - souris.ly) * Math.min(1, dt * 3.2);
  if (filmVisible && !document.hidden) { film.peindre(t); if (monde && !(allure.legere && etat.foret <= 0)) peindreScene(t); else if (etat.foret > .5) illustrer(); fx.dessiner(t, dt); }
  chasse.dessiner(t, dt); vivant.animer(t, dt); jeu.animer(t, dt); ui.salonner(t); lame.dessiner(n); tableau(); partition(filmVisible, dt); sonoriser();
}
gsap.ticker.add(image);

// les grandes images du duel se chargent dès que la première scène est prête
addEventListener('load', () => { setTimeout(() => { images = true; monde?.chargerPlanches(); }, 300); ScrollTrigger.refresh(); });
document.fonts?.ready.then(() => ScrollTrigger.refresh());
if (import.meta.env.DEV) window.__col = { etat, film, lenis, monde };
