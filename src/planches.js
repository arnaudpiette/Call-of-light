// Repères des grandes planches, partagés par le rendu 3D et par la couche 2D : ici, pas de moteur 3D à charger.
import { etat, poseDuel, cadre } from './etat.js';

export const PLANCHES = {
  pitch:   { ratio: 16 / 9, fx: .5, fy: .5, mini: .5 },
  duel:    { ratio: 16 / 9, fx: .46, fy: .5, mini: .62 },
  choc:    { ratio: 16 / 9, fx: .50, fy: .5, mini: .56 },
  // l'affiche, sans logo : le site pose le sien, animé, là où l'affiche l'attend
  affiche: { nom: 'affiche', ratio: 16 / 9, fx: .5, fy: .5, mini: .64 },
  cote:    { nom: 'affiche', ratio: 16 / 9, fx: .5, fy: .42, mini: .64, large: 1.26 }, // rangée à droite, le titre à gauche
  haute:   { nom: 'affiche-haute', ratio: 4 / 5, fx: .545, fy: .5, mini: .73 },
};
// écran debout : l'affiche en hauteur ; téléphone couché ou écran très large : pas de place sous le héros, le titre passe à gauche (mêmes seuils dans style.css)
const debout = matchMedia('(max-aspect-ratio:1/1)'), etire = matchMedia('(min-aspect-ratio:21/10),(max-height:520px) and (orientation:landscape)');
export const affiche = () => PLANCHES[debout.matches ? 'haute' : etire.matches ? 'cote' : 'affiche'];

// Où les lames se touchent (0–1 à l'écran) et avec quelle force : les deux héros croisés,
// puis la planche du choc. Partagé par le shader et les étincelles 2D.
export function pointImpact(r) {
  if (etat.eclairs < .01) { const o = poseDuel(r, 1); return { croix: true, x: .5, y: .5 + o.yc, e: etat.contact * .9, taille: .88 / o.h }; }
  const p = PLANCHES.choc, k = cadre(p.ratio, r, etat.planche > 1.5 ? etat.zoom : etat.zoomB, p.fx, p.fy, p.mini);
  return { croix: false, x: (.5175 - k.x) / k.w, y: (.487 - k.y) / k.h, e: etat.eclairs, taille: Math.max(1, k.h) };
}
