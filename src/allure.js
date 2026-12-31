// Allure : les téléphones modestes reçoivent une version légère du même site. Même histoire, mêmes mouvements, dessin bien moins coûteux.
// 0 = complète ; 1 = légère ; 2 = légère et images de jeu fixes, si même la version légère peine.
// Elle est choisie d'après la mémoire du téléphone, puis d'après la fluidité mesurée. ?leger dans l'adresse la force, pour l'essayer partout.
import { tactile } from './etat.js';

const CLE = 'allure', suivis = [];
let garde = 0; try { garde = +sessionStorage.getItem(CLE) || 0; } catch { /* navigation privée */ }
const depart = Math.max(garde, navigator.deviceMemory <= 2 || /[?&]leger\b/.test(location.search) ? 1 : 0);

export const allure = {
  niveau: 0, legere: false, fixe: false,
  finesse: 1, // version légère : part de la finesse gardée quand le téléphone peine encore
  suivre(f) { suivis.push(f); if (allure.niveau) f(allure); },
};
function passer(n) {
  allure.niveau = n; allure.legere = n > 0; allure.fixe = n > 1; document.documentElement.classList.toggle('legere', n > 0); document.documentElement.classList.toggle('fige', n > 1);
  try { sessionStorage.setItem(CLE, Math.min(n, 1)); } catch { /* idem */ }
  suivis.forEach((f) => f(allure));
}
if (depart) passer(1);

// fluidité réelle, seconde par seconde ; un à-coup isolé (chargement, changement d'onglet) ne compte pas
let debut = 0, images = 0, lentes = 0, avant = 0, repos = 5000;
export function mesurer(n) {
  if (!tactile || allure.fixe) return; const dt = n - avant; avant = n;
  if (dt > 1000 || document.hidden) { debut = 0; lentes = 0; return; }
  if (n < repos) return; if (!debut) { debut = n; images = 0; return; }
  images++; if (n - debut < 1000) return;
  const parSeconde = images * 1000 / (n - debut); debut = n; images = 0; lentes = parSeconde < (allure.legere ? 18 : 24) ? lentes + 1 : 0;
  if (lentes < (allure.legere ? 3 : 5)) return; lentes = 0; repos = n + 2500;
  if (!allure.legere) passer(1); else if (allure.finesse > .7) allure.finesse -= .2; else passer(2);
}
