// État partagé : le scroll (film.js) écrit dedans, le rendu (monde.js, fx.js) lit dedans.
// entaille du mot PITCH, relevée sur la planche (fractions de l'image)
export const ENTAILLE = { x0: .298, y0: .478, x1: .705, y1: .368 };

// raccord entre la forêt au loin et l'arche de près. fx, fy : point de fuite commun ; e : agrandissement ;
// c, x, y : déformation relevée sur les deux illustrations, qui superpose les deux arches au pixel près.
export const RACCORD = { fx: .50166, fy: .53526, e: 6.5, c: [.5015, .51], x: [.5005, 6.9038, 9.807], y: [.3755, 6.103, 8.755] };

// angle de la coupe de l'affiche, commun à l'image et au titre
export const COUPE_FINALE = -.62;

export const etat = {
  avance: 0,     // avancée dans la forêt, de l'arche lointaine à l'arche proche
  foret: 0,      // 1 = la forêt est visible derrière la page
  allume: 0,     // la lame écrit le mot PITCH
  zoomP: 1,
  prof: 0,       // avancée en relief dans la planche du pitch
  yeux: 0,       // ouverture des yeux rouges dans la brume
  pousse: 0,     // la haie de bambous monte
  coupe: 0,      // la lame traverse la haie, de gauche à droite
  chute: 0,      // les souches se retirent
  seuil: 1,      // 1 = l'affiche, tant qu'elle n'est pas tranchée, couvre la forêt
  planche: 0,    // 0 = forêt, 1 = duel, 2 = choc des lames
  duo: 0,        // les deux héros se rapprochent, 1 = lames croisées
  contact: 0,    // intensité des étincelles au croisement des lames
  fente: 0,      // tracé de la coupe dans l'image
  ouvre: 0,      // écartement des deux moitiés de l'image
  zoom: 1,
  zoomB: 1.04,   // cadrage de l'image qui apparaît dans la fente
  eclair: 0,     // éclair blanc plein écran quand la manette est tranchée
  eclairs: 0,    // intensité des éclairs au point d'impact
  impact: 0,     // image d'impact en noir et blanc
  flash: 0,      // lumière qui irradie de la lame au moment de la coupe
  secousse: 0,
  lames: {},     // coupes tracées en 2D, voir fx.js
};

export const souris = { x: 0, y: 0, lx: 0, ly: 0 };
export const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const tactile = matchMedia('(pointer: coarse)').matches;
export const base = document.documentElement.dataset.racine || import.meta.env.BASE_URL; // la page anglaise est un dossier plus bas
export const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Pose du duel, en hauteurs d'écran autour du centre. Le double est l'image miroir
// du héros : leurs lames se croisent en x = 0, y = yc.
export function poseDuel(ratio, duo) {
  const h = Math.min(.88, ratio * 1.08), yc = ratio < 1 ? 0 : .07, e = (1 - duo) * h * .95;
  const wa = h * 1502 / 1600, hd = h * 1.05, wd = hd * 1558 / 1600;
  return { yc, h, a: [-.83 * wa - e, yc - .625 * h, wa, h], d: [-.19 * wd + e, yc - .5 * hd, wd, hd] };
}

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
