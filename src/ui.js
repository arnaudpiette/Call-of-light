import { base, calme, borne } from './etat.js';
import { BOUTIQUE } from './config.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function creerUi(lenis, vivant) {
  // choix d'arme : clic, survol prolongé ou touches 1 à 4
  const armes = $$('.arme'), secArmes = $('.armes');
  let survol = 0;
  const choisir = (i) => { clearTimeout(survol); survol = 0; if (armes[i].getAttribute('aria-pressed') === 'true') return; armes.forEach((a, j) => a.setAttribute('aria-pressed', i === j)); };
  const visible = () => { const r = secArmes.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > innerHeight * .4; };
  // survol : seul un vrai mouvement compte, pas la page qui défile sous un curseur immobile
  armes.forEach((a, i) => {
    a.addEventListener('click', () => choisir(i));
    a.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && !survol) survol = setTimeout(() => choisir(i), 140); });
    a.addEventListener('pointerleave', () => { clearTimeout(survol); survol = 0; });
  });
  addEventListener('keydown', (e) => { const i = 'Digit1 Digit2 Digit3 Digit4'.split(' ').indexOf(e.code), n = i < 0 ? 'Numpad1 Numpad2 Numpad3 Numpad4'.split(' ').indexOf(e.code) : i; if (n >= 0 && visible() && !document.querySelector('dialog[open]')) choisir(n); });

  // fenêtres
  const ouvrir = (d) => { lenis?.stop(); d.showModal(); }, surFermeture = (d, f) => d.addEventListener('close', () => { lenis?.start(); f?.(); });
  const vis = $('.visionneuse'), vues = $$('.vue'); let cour = 0;
  const montrer = (i) => { cour = (i + vues.length) % vues.length; const v = vues[cour]; $('img', vis).src = `${base}img/${v.dataset.img}.webp`; $('img', vis).alt = $('img', v).alt; $('p', vis).textContent = v.dataset.legende; vivant.montrer($('img', vis), v.dataset.img); };
  vues.forEach((v, i) => v.addEventListener('click', () => { montrer(i); ouvrir(vis); }));
  $$('[data-pas]', vis).forEach((b) => b.addEventListener('click', () => montrer(cour + +b.dataset.pas)));
  vis.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') montrer(cour + 1); if (e.key === 'ArrowLeft') montrer(cour - 1); });
  vis.addEventListener('click', (e) => { if (e.target === vis) vis.close(); }); surFermeture(vis);
  $$('[data-ferme]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

  // lancement du jeu
  const btns = $$('[data-boutique]'), lan = $('.lancement');
  if (BOUTIQUE) { btns.forEach((b) => { b.href = BOUTIQUE; }); } else {
    const barre = $('.barre i', lan), etape = $('.etape', lan); let minuteurs = [];
    const E = [[0, .08, 'Affûtage de la lame'], [1100, .37, 'Extinction du salon'], [2300, .72, 'Réveil des monstres'], [3500, .99, '99 %. Quelqu’un a marché sur le câble.']];
    btns.forEach((b) => b.setAttribute('role', 'button'));
    const lancer = (e) => {
      e.preventDefault(); ouvrir(lan); minuteurs.forEach(clearTimeout);
      requestAnimationFrame(() => requestAnimationFrame(() => lan.classList.add('ferme-lame')));
      minuteurs = E.map(([t, v, m]) => setTimeout(() => { barre.style.transition = calme ? 'none' : 'transform .9s cubic-bezier(.7,0,.2,1)'; barre.style.transform = `scaleX(${v})`; etape.textContent = m; }, t + 500));
    };
    btns.forEach((b) => b.addEventListener('click', lancer));
    surFermeture(lan, () => { minuteurs.forEach(clearTimeout); lan.classList.remove('ferme-lame'); barre.style.transition = 'none'; barre.style.transform = 'scaleX(0)'; etape.textContent = ''; });
  }

  // image finale : le bouton se forge à partir d'un trait de lame, quand on arrive dessus
  const appel = $('.appel');
  if (!calme) { appel.classList.add('attend'); new IntersectionObserver(([e], o) => { if (e.isIntersecting) { appel.classList.replace('attend', 'forge'); o.disconnect(); } }, { threshold: .5 }).observe(appel); }

  // salon : le journal se remplit au scroll, la télé vacille
  const salon = $('.salon'), li = $$('.journal li'), bleu = $('.ecran-bleu'), fixe = $('.salon-fixe');
  let dedans = false; new IntersectionObserver(([e]) => { dedans = e.isIntersecting; }).observe(salon);
  function salonner(t) {
    if (!dedans) return; const r = salon.getBoundingClientRect(), p = borne(-r.top / (r.height - innerHeight));
    li.forEach((l, i) => l.classList.toggle('vu', p > .1 + i * .125)); fixe.style.setProperty('--zs', calme ? 1 : 1.14 - p * .12);
    if (!calme) bleu.style.opacity = .22 + .1 * Math.sin(t * 2.3) + .09 * Math.sin(t * 7.1 + Math.sin(t * 3)) + (Math.sin(t * 1.3) > .93 ? .2 : 0);
  }
  return { salonner };
}
