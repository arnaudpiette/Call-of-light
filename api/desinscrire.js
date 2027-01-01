// Le lien « Effacer mon adresse » de l'e-mail. Ouvrir la page ne fait rien (certaines messageries visitent les liens toutes seules) :
// c'est le bouton qui efface, ou le « Se désabonner » de la messagerie, qui envoie la même demande.
import { timingSafeEqual } from 'node:crypto';
import { effacer, lire } from '../src/inscrits.js';
const TEXTES = {
  fr: { demande: 'Effacer votre adresse ?', detail: 'Vous ne serez pas averti de la sortie de Call of Light.', bouton: 'Effacer mon adresse', fait: 'C’est effacé.', suite: 'Votre adresse n’est plus enregistrée.', perime: 'Ce lien ne sert plus.', plus: 'Votre adresse est déjà effacée, ou un e‑mail plus récent contient le bon lien.', panne: 'Votre adresse n’a pas pu être effacée.', encore: 'Réessayez dans quelques minutes.', retour: 'Revenir au site' },
  en: { demande: 'Delete your address?', detail: 'You will not be told when Call of Light is released.', bouton: 'Delete my address', fait: 'It’s deleted.', suite: 'Your address is no longer stored.', perime: 'This link no longer works.', plus: 'Your address is already deleted, or a more recent email has the right link.', panne: 'Your address could not be deleted.', encore: 'Try again in a few minutes.', retour: 'Back to the site' },
};
const page = (l, titre, texte, bouton, statut = 200) => new Response(`<!doctype html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titre} Call of Light</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:1.1rem;padding:1.5rem;box-sizing:border-box;text-align:center;background:#07060b;color:#d9d2c6;font:1.06rem/1.6 Montserrat,Helvetica,Arial,sans-serif}h1{margin:0;font:900 2rem/1.2 Cinzel,Georgia,serif;color:#ffb347}p,form{margin:0}button{border:0;background:#ff9416;color:#1a0b02;font:900 1.06rem/1 Cinzel,Georgia,serif;padding:1.1em 2em;cursor:pointer}a{color:#ffb347}:focus-visible{outline:3px solid #fff3dc;outline-offset:3px}</style></head><body><h1>${titre}</h1><p>${texte}</p>${bouton ? `<form method="post"><button>${bouton}</button></form>` : ''}<a href="${l === 'en' ? '/en/' : '/'}">${TEXTES[l].retour}</a></body></html>`, { status: statut, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'same-origin' } });
const lien = (requete) => { const q = new URL(requete.url, 'http://x').searchParams; return { l: q.get('l') === 'en' ? 'en' : 'fr', id: q.get('id') || '', cle: q.get('cle') || '' }; };

export function GET(requete) { const { l } = lien(requete), x = TEXTES[l]; return page(l, x.demande, x.detail, x.bouton); }

export async function POST(requete) {
  const { l, id, cle } = lien(requete), x = TEXTES[l];
  try {
    if (/^[0-9a-f]{64}$/.test(id) && /^[0-9a-f]{32}$/.test(cle)) { const f = await lire(id); if (f?.cle?.length === 32 && timingSafeEqual(Buffer.from(f.cle), Buffer.from(cle))) { await effacer(id); return page(l, x.fait, x.suite); } }
    return page(l, x.perime, x.plus); // déjà utilisé, remplacé ou faux : même réponse, on ne dit pas qui est inscrit
  } catch (e) { console.error('désinscription', e?.name || 'erreur'); return page(l, x.panne, x.encore, x.bouton, 503); }
}
