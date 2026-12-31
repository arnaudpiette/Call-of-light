// Images de la carte graphique : décodées hors du fil principal, envoyées une par une pour ne jamais figer le défilement.
import { base } from './etat.js';

export function textures(g) {
  let file = Promise.resolve();
  // repete : true = dans les deux sens, 'x' = seulement en largeur
  return async function texture(nom, repete) {
    const url = `${base}img/${nom}.webp`; let s;
    try { s = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { s = new Image(); s.src = url; await s.decode(); }
    let t = null; file = file.then(() => new Promise((ok) => requestAnimationFrame(() => {
      if (!g.isContextLost()) {
        t = g.createTexture(); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, s instanceof Image); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, s); g.generateMipmap(g.TEXTURE_2D);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, repete ? g.REPEAT : g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, repete === true ? g.REPEAT : g.CLAMP_TO_EDGE);
      } s.close?.(); ok();
    }))); await file; if (!t) throw new Error('carte graphique indisponible'); return t;
  };
}
