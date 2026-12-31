// Mesure des visites (Vercel Web Analytics) : sans cookie, sans rien qui identifie le visiteur.
// L'offre gratuite ne compte que des pages : chaque étape franchie et chaque clic important compte donc comme une page, une seule fois par visite.
import { inject, pageview } from '@vercel/analytics';
const actif = import.meta.env.PROD && /\.(com|app)$/.test(location.hostname), vus = new Set(), file = [];
let pret = false, minuteur = 0;
// l'outil de Vercel ne retient qu'une adresse à la fois : deux étapes au même instant porteraient le même nom. Elles partent donc une par une
function vider() { if (!pret || minuteur || !file.length) return; const e = file.shift(); pageview({ route: e, path: e }); minuteur = setTimeout(() => { minuteur = 0; vider(); }, 350); }
export function noter(etape) { if (vus.has(etape)) return; vus.add(etape); if (actif) { file.push(etape); vider(); } }
export function mesurerVisite() {
  if (actif) inject({ mode: 'production', beforeSend: (e) => { const u = new URL(e.url, location.href); u.searchParams.delete('defi'); return { ...e, url: u.href }; } });
  document.querySelector('script[src*="/insights/"],script[data-sdkn]')?.addEventListener('load', () => setTimeout(() => { pret = true; vider(); }, 500)); // la visite elle-même d'abord
  const o = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { noter(`/etape/${e.target.id}`); o.unobserve(e.target); } }), { rootMargin: '-45% 0px' });
  for (const id of ['armes', 'jeu', 'chasse', 'salon', 'jouer', 'finale']) o.observe(document.getElementById(id));
}
