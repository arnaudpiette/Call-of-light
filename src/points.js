// Règles du mini-jeu, partagées par le jeu et par le serveur qui garde le record.
// Une partie est une suite de notes : n77 monstre tranché avec 77 % de précision, b77 coup porté au géant,
// o erreur sans gravité pendant l'éveil, x faute qui coûte une vie.
export const VIES = 3, MONSTRES = 14, COUPS_GEANT = 3, PARFAIT = 72;
const BONUS_VIE = 400, NOTES = /[nb]\d\d|[ox]/g;
export const facteur = (serie) => Math.min(5, 1 + Math.floor(serie / 3));

export function compter(partie) {
  let points = 0, serie = 0, vies = VIES, geant = 0;
  for (const n of partie.match(NOTES) || []) {
    if (n === 'x' || n === 'o') { serie = 0; if (n === 'x') vies--; continue; }
    const p = +n.slice(1), v = 50 + p * 2 + (p >= PARFAIT ? 50 : 0); points += (n[0] === 'b' ? v * 2 : v) * facteur(serie); serie++; if (n[0] === 'b') geant++;
  }
  const gagne = geant >= COUPS_GEANT; if (gagne) points += Math.max(0, vies) * BONUS_VIE;
  return { points, serie, vies, gagne };
}
export const MAXIMUM = compter('n99'.repeat(MONSTRES) + 'b99'.repeat(COUPS_GEANT)).points;
export const rang = (r) => !r.gagne || r.points < MAXIMUM * .4 ? 'Apprenti' : r.points < MAXIMUM * .8 ? 'Samouraï' : 'Lame de lumière';

// Le serveur ne croit pas un score sur parole : il le recalcule, et refuse une partie impossible.
export function verifier(partie, duree) {
  if (typeof partie !== 'string' || !/^(n\d\d|[ox]){0,24}(b\d\d|x){0,6}$/.test(partie)) return null;
  const notes = partie.match(NOTES) || [], n = (l) => notes.filter((x) => x[0] === l).length, r = compter(partie);
  if (n('n') > MONSTRES || n('b') > COUPS_GEANT || r.vies < 0 || (r.vies === 0 && !partie.endsWith('x'))) return null;
  if (!(duree > notes.length * 450 && duree < 180000)) return null;
  return r.points > 0 ? r.points : null;
}
const REFUS = /^(PUT|CUL|FDP|NTM|NIQ|PDE|KKK|NAZ|SEX|ASS|FUK|FUC|FUX|FAG|TIT|CON|BIT|SS.?|HH.?)$/;
export const lettres = (s) => { const t = String(s || '').normalize('NFD').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3); return t.length === 3 && !REFUS.test(t) ? t : null; };
