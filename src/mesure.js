// Mesure des visites (Vercel Web Analytics) : sans cookie, sans rien qui identifie le visiteur.
// L'offre gratuite ne compte que des pages : chaque étape franchie et chaque clic important compte donc comme une page, une seule fois par visite.
import { inject, pageview } from '@vercel/analytics';
const actif = import.meta.env.PROD && /\.(com|app)$/.test(location.hostname), vus = new Set();
export function noter(etape) { if (vus.has(etape)) return; vus.add(etape); if (actif) pageview({ route: etape, path: etape }); }
export function mesurerVisite() {
  if (actif) inject({ mode: 'production', beforeSend: (e) => { const u = new URL(e.url, location.href); u.searchParams.delete('defi'); return { ...e, url: u.href }; } });
  const o = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { noter(`/etape/${e.target.id}`); o.unobserve(e.target); } }), { rootMargin: '-45% 0px' });
  for (const id of ['armes', 'jeu', 'chasse', 'salon', 'jouer', 'finale']) o.observe(document.getElementById(id));
}
