// Le son : coupé au départ, et rien n'est téléchargé tant que le visiteur ne l'a pas demandé.
// Électro japonaise et bruitages de cinéma, fabriqués par outils/sons.py (les lames partent de vraies prises de métal). jouer(nom) ne fait rien si le son est coupé : on peut l'appeler partout sans vérifier.
import { noter } from './mesure.js';
import { borne } from './etat.js';
import { t as dire } from './langue.js';

const adresses = Object.fromEntries(Object.entries(import.meta.glob('./sons/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(7, -4), v]));
// volume propre à chaque son (1 si absent)
const VOLUME = { 'lame-1': .7, 'lame-2': .7, 'lame-3': .85, manette: .95, papier: .7, allume: .7, envers: .7, cloche: .6, titre: 1, feuilles: .28, chute: .75, 'haie-1': .65, 'haie-2': .65, choc: 1.15, impact: .9, feu: .75, foudre: .75, jade: .75, arc: .7, marteau: .8, piece: .3, parfait: .7, record: .75, message: .4, panda: .85, 'tranche-1': .8, 'tranche-2': .85, 'tranche-3': 1 };
const FONDS = { vent: [24, .5], nuit: [24, .5], brasier: [24, .55], pluie: [24, .5], salon: [60 / 92 * 32, .5], tambours: [60 / 92 * 32, .6], 'tambours-vifs': [60 / 126 * 32, .62] }; // durée de la boucle (outils/sons.py), volume
const MARGE = .06, FONDU = 1.4, VOIX = 22; // secondes, secondes, sons à la fois
const PREMIERS = ['lame-1', 'lame-2', 'lame-3', 'manette', 'papier', 'feu', 'foudre', 'jade', 'arc']; // chargés d'abord

let ctx = null, sortie, filtre, effets, actif = false, fond = '', voix = 0; const tampons = {}, boucles = {}, derniers = {};

async function charger(nom) {
  if (tampons[nom] || !adresses[nom]) return tampons[nom];
  return tampons[nom] = fetch(adresses[nom]).then((r) => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then((b) => new Promise((ok, non) => ctx.decodeAudioData(b, ok, non))).then((b) => (tampons[nom] = b)).catch(() => { delete tampons[nom]; });
}
function installer() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const serre = ctx.createDynamicsCompressor(); serre.threshold.value = -14; serre.ratio.value = 5; serre.attack.value = .004; serre.release.value = .18; // plusieurs coups à la fois ne saturent pas
  filtre = ctx.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = 20000; sortie = ctx.createGain(); sortie.gain.value = 0; effets = ctx.createGain();
  effets.connect(filtre); filtre.connect(serre); serre.connect(sortie); sortie.connect(ctx.destination);
  charger('lame-1').then(() => jouer('lame-1')); // le premier coup répond au clic
  Promise.all(PREMIERS.map(charger)).then(async () => { for (const n in adresses) if (!FONDS[n]) await charger(n); });
}

export function jouer(nom, { v = 1, pan = 0, ton = 1 } = {}) {
  if (!actif || !ctx || ctx.state !== 'running' || document.hidden) return; const b = tampons[nom]; if (!(b instanceof AudioBuffer)) { charger(nom); return; }
  const t = ctx.currentTime; if (voix >= VOIX || t - (derniers[nom] ?? -1) < .05) return; derniers[nom] = t; voix++;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = ton * (1 + (Math.random() - .5) * .05); g.gain.value = v * (VOLUME[nom] ?? 1);
  s.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = borne(pan, -1, 1); g.connect(p); p.connect(effets); } else g.connect(effets);
  s.onended = () => { voix--; }; s.start();
}
export const auHasard = (nom, n) => `${nom}-${1 + Math.floor(Math.random() * n)}`;

// le fond sonore suit l'endroit de la page ; un fondu passe de l'un à l'autre
export function ambiance(nom) {
  if (!actif || nom === fond) return; const t = ctx.currentTime;
  const f = boucles[fond]; if (f) { f.g.gain.cancelScheduledValues(t); f.g.gain.setTargetAtTime(0, t, FONDU / 3); f.s.stop(t + FONDU * 2); delete boucles[fond]; }
  fond = nom; if (!nom) return;
  Promise.resolve(charger(nom)).then((b) => {
    if (!b || fond !== nom || boucles[nom] || !actif) { if (!b && fond === nom) fond = ''; return; }
    const [d, v] = FONDS[nom], s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = MARGE; s.loopEnd = MARGE + d; g.gain.value = 0; g.gain.setTargetAtTime(v, ctx.currentTime, nom.startsWith('tambours') ? .12 : FONDU / 3);
    s.connect(g); g.connect(filtre); s.start(0, MARGE); boucles[nom] = { s, g };
  });
}
// fenêtre ouverte : tout passe derrière une porte
export function etouffer(oui) { if (ctx) filtre.frequency.setTargetAtTime(oui ? 480 : 20000, ctx.currentTime, .12); }

export function creerSon(bouton) {
  if (!(window.AudioContext || window.webkitAudioContext)) { bouton.remove(); return; }
  const texte = bouton.querySelector('span');
  function basculer() {
    actif = !actif; bouton.classList.toggle('actif', actif); texte.textContent = actif ? dire('Couper le son', 'Turn sound off') : dire('Activer le son', 'Turn sound on');
    if (actif) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* anciens iPhone */ } noter('/action/son'); if (!ctx) installer(); ctx.resume(); sortie.gain.cancelScheduledValues(ctx.currentTime); sortie.gain.setTargetAtTime(.76, ctx.currentTime, .05); return; }
    const ici = ctx; ici.resume(); sortie.gain.setTargetAtTime(0, ici.currentTime, .06);
    setTimeout(() => { if (actif) return; for (const n in boucles) { boucles[n].s.stop(); delete boucles[n]; } fond = ''; ici.suspend(); }, 400);
  }
  bouton.addEventListener('click', (e) => { basculer(); if (e.detail) bouton.blur(); }); // à la souris, Espace continue de trancher
  bouton.hidden = false;
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (actif) ctx.resume(); });
  // un appel ou une autre application peut couper le son du téléphone : il revient au prochain geste
  addEventListener('pointerup', () => { if (actif && ctx.state !== 'running') ctx.resume(); }, { passive: true });
}

// ───── l'introduction : chaque son est posé sur la chronologie de film.js (même unité). Il part quand la lecture le franchit vers l'avant
const PARTITION = [
  [4.9, 'lame-1'], [5.85, 'manette'], [9.6, 'cloche', { v: .7 }],
  [21.8, 'lame-2', { ton: .92 }], [22.8, 'papier'], [26.5, 'feuilles', { v: .7 }],
  [42.3, 'allume'], [56, 'feuilles'],
  [62.7, 'lame-1', { pan: -.6 }], [64.2, 'haie-1', { pan: -.6 }], [66.6, 'haie-2', { pan: -.2 }], [69, 'haie-1', { pan: .2, ton: .93 }], [71.2, 'haie-2', { pan: .6, ton: 1.06 }], [72.4, 'chute'],
  [78.1, 'choc'], [95.3, 'lame-3'], [96.5, 'impact'], [98.4, 'envers'], [104.6, 'cloche', { ton: .84 }],
  [121.7, 'lame-2'], [122.9, 'impact', { v: .8 }], [127.7, 'titre'],
];
export function creerPartition(tl, defile) {
  const notes = PARTITION.map(([t, ...n]) => [defile(t), ...n]); let avant = 0;
  return (visible, dt) => {
    const t = tl.time(), d = t - avant; if (!d) return; const a = avant; avant = t;
    if (!actif || !visible || d < 0 || d / Math.max(dt, .008) > 900) return; // en arrière ou à toute vitesse : silence
    for (const [q, nom, o] of notes) if (q > a && q <= t) jouer(nom, o);
  };
}
