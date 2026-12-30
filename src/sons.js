// Sons synthétisés dans le navigateur : aucun fichier audio à charger. Coupés par défaut.
export function creerSons(bouton) {
  let A, sortie, actif = false, bruit;
  function init() {
    A = new (window.AudioContext || window.webkitAudioContext)(); sortie = A.createGain(); sortie.gain.value = 0; sortie.connect(A.destination);
    bruit = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // nappe : souffle de forêt et bourdon grave
    const s = A.createBufferSource(); s.buffer = bruit; s.loop = true; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; const g = A.createGain(); g.gain.value = .05; const o = A.createOscillator(), og = A.createGain(); o.frequency.value = .09; og.gain.value = 140; o.connect(og).connect(f.frequency); o.start(); s.connect(f).connect(g).connect(sortie); s.start();
    for (const h of [55, 55.4, 82.5]) { const b = A.createOscillator(), bg = A.createGain(); b.type = 'sine'; b.frequency.value = h; bg.gain.value = .035; b.connect(bg).connect(sortie); b.start(); }
  }
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  function souffle(t, f0, f1, d, v, q = 1.2) { const s = A.createBufferSource(); s.buffer = bruit; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); const g = A.createGain(); env(g, t, .015, d, v); s.connect(f).connect(g).connect(sortie); s.start(t, Math.random()); s.stop(t + d + .1); }
  function metal(t, base, d, v) { for (const [r, k] of [[1, 1], [2.76, .5], [5.4, .28], [8.9, .14]]) { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = base * r; env(g, t, .002, d / Math.sqrt(r), v * k); o.connect(g).connect(sortie); o.start(t); o.stop(t + d + .1); } }
  function coup(t, f, d, v) { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .3, t + d); env(g, t, .004, d, v); o.connect(g).connect(sortie); o.start(t); o.stop(t + d + .1); }
  const R = {
    lame: (t) => { souffle(t, 900, 6500, .22, .5); metal(t + .05, 1180, 1.1, .05); },
    page: (t) => { souffle(t, 2400, 700, .5, .4, .7); souffle(t + .08, 5200, 1500, .35, .22); },
    bambou: (t) => { souffle(t, 900, 7000, .3, .5); for (let i = 0; i < 12; i++) coup(t + .06 + i * .045 + Math.random() * .02, 320 + Math.random() * 460, .1, .16); },
    choc: (t) => { coup(t, 130, .7, .5); metal(t, 840, 1.7, .1); metal(t + .012, 1260, 1.3, .07); souffle(t, 5200, 900, .5, .4); },
    geste: (t) => souffle(t, 1300, 5200, .13, .13),
    tranche: (t) => { souffle(t, 1500, 6000, .14, .36); coup(t, 210, .16, .3); },
  };
  bouton.addEventListener('click', () => {
    if (!A) init(); A.resume(); actif = !actif; sortie.gain.linearRampToValueAtTime(actif ? .8 : 0, A.currentTime + .4);
    bouton.setAttribute('aria-pressed', actif); bouton.textContent = actif ? 'Couper le son' : 'Activer le son'; if (actif) R.lame(A.currentTime);
  });
  return { jouer: (n) => { if (actif) R[n](A.currentTime); } };
}
