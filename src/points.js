import { t } from './langue.js';
// Règles du mini-jeu, partagées par le jeu et par le serveur qui garde le record.
// Une partie est une suite de notes : n77 monstre tranché avec 77 % de précision, b77 coup porté à un géant,
// o erreur sans gravité, x faute qui coûte une vie, e passage au niveau expert suivant.
export const VIES = 3, MONSTRES = 14, COUPS_GEANT = 3, PARFAIT = 72;
const BONUS_VIE = 400, NOTES = /[nb]\d\d|[oxe]/g;
export const facteur = (serie) => Math.min(5, 1 + Math.floor(serie / 3));

// Niveaux expert, sans fin : k = 1, 2, 3… Plus de monstres, plus de pandas, plus de géants, et tout va plus vite.
// t = temps de vol en secondes, n = monstres, p = pandas, mur = panda géant au milieu, tourne = part des traits qui tournent
// g = géants, coups = coups pour abattre chacun, colere = secondes laissées pour chaque coup (n = monstres qui les aident)
export const allure = (k) => .56 + .62 * .87 ** (k - 1);
export function expert(k) {
  const a = allure(k), n = Math.min(7, 3 + Math.floor(k / 3)), p = Math.min(4, Math.ceil(k / 2)), tourne = k < 4 ? 0 : Math.min(.7, .3 + (k - 4) * .08), vol = (m) => a * (.8 + .34 * m), V = [];
  const horde = (m, q, plus) => V.push({ n: m, p: q, t: vol(m), tourne, ...plus }), eclair = (m) => V.push({ n: m, p: 0, t: a * (1.2 + .22 * m), tourne: 0 });
  horde(n, k > 1 ? p - 1 : 0); eclair(1); horde(n, p); if (k > 1) horde(n - 1, 0, { mur: 1 }); eclair(2); horde(n, p);
  if (k > 3) { eclair(2); horde(n, p); } if (k > 6) { horde(n - 1, 1, { mur: 1 }); horde(n, p); }
  if (k > 4) V.splice(4, 0, { g: 1, coups: 3 + Math.floor(k / 4), colere: 2.1 * a, n: 0, p: 0, t: a * 1.9, tourne: 0 }); // un géant de plus, en plein milieu du niveau
  const g = k < 3 ? 1 : k < 8 ? 2 : 3, coups = Math.min(8, g > 1 ? 2 + Math.floor(k / 4) : 3 + k);
  V.push({ g, coups, colere: 2.1 * a * (.5 + .5 * g), n: k < 2 ? 0 : Math.min(6, k), p: 0, t: a * 1.9, tourne: 0 });
  return V;
}
export const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, t('\u202f', ','));
const quota = (k) => (k ? expert(k).reduce((s, v) => ({ n: s.n + v.n, b: s.b + (v.g || 0) * (v.coups || 0) }), { n: 0, b: 0 }) : { n: MONSTRES, b: COUPS_GEANT });

export function compter(partie) {
  let points = 0, serie = 0, vies = VIES, niveau = 0;
  for (const n of partie.match(NOTES) || []) {
    if (n === 'e') { niveau++; points += Math.max(0, vies) * BONUS_VIE; continue; } // un niveau fini : chaque vie gardée rapporte
    if (n === 'x' || n === 'o') { serie = 0; if (n === 'x') vies--; continue; }
    const p = +n.slice(1), v = 50 + p * 2 + (p >= PARFAIT ? 50 : 0); points += (n[0] === 'b' ? v * 2 : v) * facteur(serie); serie++;
  }
  return { points, serie, vies, niveau };
}
export const rang = ({ niveau }) => (niveau < 1 ? 'Apprenti' : niveau < 4 ? 'Samouraï' : niveau < 8 ? 'Lame de lumière' : 'Légende');

// Le serveur ne croit pas un score sur parole : il le recalcule, et refuse une partie impossible.
export const LONGUEUR = 9000;
export function verifier(partie, duree) {
  if (typeof partie !== 'string' || partie.length > LONGUEUR || !/^(?:[nb]\d\d|[oxe])*$/.test(partie)) return null;
  const r = compter(partie); if (r.vies !== 0 || !partie.endsWith('x')) return null; // une partie dure jusqu'à la troisième vie perdue
  const niveaux = partie.split('e'); let mini = 0;
  for (let k = 0; k < niveaux.length; k++) {
    const notes = niveaux[k].match(NOTES) || [], n = (l) => notes.filter((x) => x[0] === l).length, q = quota(k);
    if (n('n') > q.n || n('b') > q.b || (k < niveaux.length - 1 && n('b') !== q.b)) return null; // on ne passe qu'une fois les géants à terre
    mini += k ? 1000 + notes.length * 120 : notes.length * 450;
  }
  return duree > mini && duree < 3600000 && r.points > 0 ? r.points : null;
}
const REFUS = /^(PUT|CUL|FDP|NTM|NIQ|PDE|KKK|NAZ|SEX|ASS|FUK|FUC|FUX|FAG|TIT|CON|BIT|SS.?|HH.?)$/;
export const lettres = (s) => { const t = String(s || '').normalize('NFD').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3); return t.length === 3 && !REFUS.test(t) ? t : null; };
