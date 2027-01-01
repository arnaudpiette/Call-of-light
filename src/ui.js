import { base, calme, borne } from './etat.js';
import { BOUTIQUE } from './config.js';
import { noter } from './mesure.js';
import { jouer, etouffer } from './son.js';
import { EN, t } from './langue.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function creerUi(lenis) {
  // choix d'arme : clic, survol prolongé ou touches 1 à 4
  const armes = $$('.arme'), secArmes = $('.armes');
  let survol = 0;
  const choisir = (i) => { clearTimeout(survol); survol = 0; if (armes[i].getAttribute('aria-pressed') === 'true') return; armes.forEach((a, j) => a.setAttribute('aria-pressed', i === j)); jouer(['feu', 'foudre', 'jade', 'arc'][i], { pan: i * .3 - .45 }); };
  const visible = () => { const r = secArmes.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > innerHeight * .4; };
  // survol : seul un vrai mouvement compte, pas la page qui défile sous un curseur immobile
  armes.forEach((a, i) => {
    a.addEventListener('click', () => choisir(i));
    a.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && !survol) survol = setTimeout(() => choisir(i), 140); });
    a.addEventListener('pointerleave', () => { clearTimeout(survol); survol = 0; });
  });
  addEventListener('keydown', (e) => { const i = 'Digit1 Digit2 Digit3 Digit4'.split(' ').indexOf(e.code), n = i < 0 ? 'Numpad1 Numpad2 Numpad3 Numpad4'.split(' ').indexOf(e.code) : i; if (n >= 0 && visible() && !document.querySelector('dialog[open]')) choisir(n); });

  // fenêtres
  const ouvrir = (d) => { lenis?.stop(); d.showModal(); jouer('lame-2'); etouffer(true); }, surFermeture = (d, f) => d.addEventListener('close', () => { lenis?.start(); etouffer(false); f?.(); });
  $$('[data-ferme]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

  // sortie du jeu : la lame ferme la page, on laisse son adresse
  const btns = $$('[data-sortie]'), fen = $('.lancement'), forme = $('.sortie', fen), mail = $('#mail'), texte = $('.sortie-texte', fen), suite = $('.sortie-jeu', fen), invite = texte.textContent;
  if (BOUTIQUE) { btns.forEach((b) => { b.href = BOUTIQUE; $('span', b).textContent = t('Jouer maintenant', 'Play now'); }); } else {
    btns.forEach((b) => {
      b.setAttribute('role', 'button'); b.setAttribute('aria-haspopup', 'dialog');
      b.addEventListener('click', (e) => { e.preventDefault(); noter('/action/avertir-ouvert'); ouvrir(fen); requestAnimationFrame(() => requestAnimationFrame(() => fen.classList.add('ferme-lame'))); });
      b.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); b.click(); } });
    });
    surFermeture(fen, () => { fen.classList.remove('ferme-lame'); texte.textContent = invite; forme.hidden = false; suite.hidden = true; });
    let envoi = false;
    forme.addEventListener('submit', async (e) => {
      e.preventDefault(); if (envoi) return; envoi = true; texte.textContent = t('Un instant…', 'One moment…');
      try {
        const r = await fetch(`${base}api/avertir`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mail: mail.value, site: forme.elements.site.value, langue: EN ? 'en' : 'fr' }), signal: AbortSignal.timeout(12000) });
        if (r.status === 422) { texte.textContent = t('Cette adresse semble incomplète. Vérifiez-la, puis recommencez.', 'This address looks incomplete. Check it, then try again.'); mail.focus(); return; }
        if (r.status === 429) { texte.textContent = t('Trop d’essais à la suite. Réessayez dans quelques minutes.', 'Too many attempts in a row. Try again in a few minutes.'); return; }
        if (!r.ok) throw new Error(r.status);
        const { mail: parti } = await r.json().catch(() => ({}));
        texte.textContent = parti ? t('C’est noté. Un e‑mail de confirmation vous attend. Rendez‑vous en 2027.', 'You’re on the list. A confirmation email is waiting for you. See you in 2027.') : t('C’est noté. Rendez‑vous en 2027.', 'You’re on the list. See you in 2027.'); noter('/action/avertir-inscrit'); etouffer(false); jouer('allume'); forme.reset(); forme.hidden = true; suite.hidden = false; suite.focus();
      } catch { texte.textContent = t('Votre adresse n’est pas passée. Vérifiez votre connexion, puis recommencez.', 'Your address did not go through. Check your connection, then try again.'); } finally { envoi = false; }
    });
  }

  // image finale : le bouton se forge à partir d'un trait de lame, quand on arrive dessus
  const appel = $('.appel');
  if (!calme) { appel.classList.add('attend'); new IntersectionObserver(([e], o) => { if (e.isIntersecting) { appel.classList.replace('attend', 'forge'); jouer('feu', { v: .7 }); o.disconnect(); } }, { threshold: .5 }).observe(appel); }

  // salon : le journal se remplit au scroll, la télé vacille
  const salon = $('.salon'), li = $$('.journal li'), bleu = $('.ecran-bleu'), fixe = $('.salon-fixe');
  let dedans = false; new IntersectionObserver(([e]) => { dedans = e.isIntersecting; }).observe(salon);
  function salonner(t) {
    if (!dedans) return; const r = salon.getBoundingClientRect(), p = borne(-r.top / (r.height - innerHeight));
    li.forEach((l, i) => { const vu = p > .1 + i * .125; if (vu === l.classList.contains('vu')) return; l.classList.toggle('vu', vu); if (vu) jouer('message', { pan: .4, ton: 1 - i * .02 }); }); fixe.style.setProperty('--zs', calme ? 1 : 1.14 - p * .12);
    if (!calme) bleu.style.opacity = .22 + .1 * Math.sin(t * 2.3) + .09 * Math.sin(t * 7.1 + Math.sin(t * 3)) + (Math.sin(t * 1.3) > .93 ? .2 : 0);
  }
  return { salonner };
}
