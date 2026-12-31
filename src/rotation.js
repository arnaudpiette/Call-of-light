// Quand le téléphone tourne, chaque section change de longueur : une position en pixels ne veut plus rien dire.
// On retient donc le repère regardé (instant du film, section, image) et on y revient dès que la page a changé de largeur.
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { borne } from './etat.js';

const REPERES = 'figure,.journal,tr,li,dt,dd,h2,h3,p,img,.bouton';

export function creerRotation(film, lenis) {
  const racine = document.documentElement, sections = [...document.querySelectorAll('main > section')].filter((s) => s !== film.film);
  const largeur = () => racine.clientWidth, signature = () => `${largeur()} ${innerHeight} ${film.film.offsetHeight}`;
  const marge = (s) => parseFloat(getComputedStyle(s).getPropertyValue('scroll-margin-top')) * -1 || 0; // hauteur de la coupe oblique
  let repere = { film: 0 }, L = largeur(), pose = -99, vu = -1, dernier = 0, verrou = 0, sig = '';

  function relever() {
    const y = scrollY, c = film.course(); if (y <= c) return { film: y / c };
    const m = innerHeight / 2, s = sections.find((e) => e.getBoundingClientRect().bottom > m) || sections.at(-1), r = s.getBoundingClientRect();
    if (s.id === 'salon' || s.id === 'jeu') return { s, salon: -r.top / (r.height - innerHeight) }; // scènes fixes : c'est l'avancée qui compte
    const e = document.elementFromPoint(largeur() / 2, m)?.closest(REPERES), q = e && s.contains(e) && e.getBoundingClientRect();
    return { s, part: (m - r.top) / r.height, e: q && q.height < innerHeight ? e : null, k: q ? (m - q.top) / q.height : 0 };
  }
  function cible() {
    if (repere.film !== undefined) return repere.film * film.course();
    const { s, e } = repere, r = s.getBoundingClientRect(), haut = r.top + scrollY, H = innerHeight, o = marge(s);
    if (repere.salon !== undefined) return haut + repere.salon * (r.height - H);
    const q = e?.getBoundingClientRect(); if (q?.height && s.id !== 'armes' && s.id !== 'chasse') return q.top + scrollY + q.height * repere.k - H / 2;
    const y = haut + r.height * repere.part - H / 2;
    return s.id === 'armes' || s.id === 'chasse' ? borne(y, haut + o, Math.max(haut + o, haut + r.height - H)) : y; // une section d'un écran se montre entière
  }
  function poser() {
    const y = Math.round(borne(cible(), 0, racine.scrollHeight - innerHeight));
    if (Math.abs(scrollY - y) > 1) { if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); } else scrollTo(0, y); }
    pose = vu = scrollY;
  }
  function recaler() {
    ScrollTrigger.refresh(); poser(); ScrollTrigger.update();
    film.tl.scrollTrigger.getTween()?.progress(1); // l'image est déjà la bonne : pas de film en accéléré
  }

  // appelé à chaque image
  return function suivre(n) {
    if (largeur() !== L) { L = largeur(); verrou = n + 900; sig = ''; }
    if (n < verrou) {
      const s = signature(); if (s !== sig) { sig = s; verrou = Math.max(verrou, n + 600); recaler(); } else poser(); // iOS change de taille en plusieurs fois
      return;
    }
    if (verrou) { verrou = 0; recaler(); return; }
    // le repère ne bouge que si la personne défile : aller-retour portrait / paysage sans dérive
    if (Math.abs(scrollY - pose) < 3 || scrollY === vu || n - dernier < 90) return;
    vu = scrollY; pose = -99; dernier = n; repere = relever();
  };
}
