// État partagé : le scroll (film.js) écrit dedans, le rendu (monde.js, fx.js) lit dedans.
export const etat = {
  dolly: 0,      // avancée de la caméra dans la forêt
  foret: 0,      // 1 = la forêt est visible derrière la page
  yeux: 0,       // ouverture des yeux rouges dans la brume
  pousse: 0,     // la haie de bambous monte
  coupe: 0,      // la lame traverse la haie, de gauche à droite
  chute: 0,      // les souches se retirent
  planche: 0,    // 0 = forêt, 1 = duel, 2 = affiche
  fente: 0,      // tracé de la coupe dans l'image
  ouvre: 0,      // écartement des deux moitiés de l'image
  zoom: 1,
  eclairs: 0,    // intensité des éclairs au point d'impact
  impact: 0,     // image d'impact en noir et blanc
  flash: 0,
  secousse: 0,
  lames: {},     // coupes tracées en 2D, voir fx.js
};

export const souris = { x: 0, y: 0, lx: 0, ly: 0 };
export const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const tactile = matchMedia('(pointer: coarse)').matches;
export const base = import.meta.env.BASE_URL;
export const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Cadrage « cover » commun au shader et aux effets 2D. mini = largeur d'image
// à garder visible, pour que les deux duellistes tiennent sur un écran vertical.
export function cadre(ratioImage, ratioEcran, zoom, fx, fy, mini, miniLarge = 0) {
  let w = 1, h = 1;
  if (ratioEcran > ratioImage) h = ratioImage / ratioEcran; else w = ratioEcran / ratioImage;
  w /= zoom; h /= zoom;
  const m = ratioEcran > 1.25 ? Math.max(mini, miniLarge) : mini; // sur grand écran, l'image peut se ranger à droite du texte
  if (w < m) { h *= m / w; w = m; }
  const x = w >= 1 ? 1 - w : borne(fx - w / 2, 0, 1 - w);
  const y = h >= 1 ? (1 - h) * .3 : borne(fy - h / 2, 0, 1 - h);
  return { x, y, w, h };
}
