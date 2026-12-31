// Repères des grandes planches, partagés par le rendu 3D et par la couche 2D : ici, pas de moteur 3D à charger.
import { etat, poseDuel, cadre } from './etat.js';

export const PLANCHES = {
  pitch:   { ratio: 16 / 9, fx: .5, fy: .5, mini: .5 },
  duel:    { ratio: 16 / 9, fx: .46, fy: .5, mini: .62 },
  choc:    { ratio: 16 / 9, fx: .50, fy: .5, mini: .56 },
  affiche: { ratio: 2000 / 1562, fx: .5, fy: .40, mini: .70, large: 1.3 },
};

// Où les lames se touchent (0–1 à l'écran) et avec quelle force : les deux héros croisés,
// puis la planche du choc. Partagé par le shader et les étincelles 2D.
export function pointImpact(r) {
  if (etat.eclairs < .01) { const o = poseDuel(r, 1); return { croix: true, x: .5, y: .5 + o.yc, e: etat.contact * .9, taille: .88 / o.h }; }
  const p = PLANCHES.choc, k = cadre(p.ratio, r, etat.planche > 1.5 ? etat.zoom : etat.zoomB, p.fx, p.fy, p.mini);
  return { croix: false, x: (.5175 - k.x) / k.w, y: (.487 - k.y) / k.h, e: etat.eclairs, taille: Math.max(1, k.h) };
}
