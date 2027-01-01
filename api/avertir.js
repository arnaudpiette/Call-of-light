// Les adresses à prévenir le jour de la sortie : l'adresse, la date, la langue et de quoi se désinscrire. Rien ne se lit d'ici.
// Une première inscription reçoit un e-mail de confirmation, par Resend. S'inscrire deux fois n'en envoie pas deux.
import { randomBytes } from 'node:crypto';
import { confirmation } from '../src/courriel.js';
import { creerFrein } from '../src/frein.js';
import { ecrire, empreinte, lire } from '../src/inscrits.js';
const FORME = /^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[^\s@<>"',;:\\.]{2,}$/;
const EXPEDITEUR = process.env.COURRIEL_DE || 'Call of Light <calloflight@arnaudpiette.com>';
const rep = (corps, statut = 200) => Response.json(corps, { status: statut, headers: { 'Cache-Control': 'no-store' } });

const trop = creerFrein(6, 6e5); // 6 envois par tranche de 10 minutes

// une panne de l'e-mail ne fait jamais perdre l'inscription : on le note, et la prochaine inscription de cette adresse réessaie
async function confirmer(id, fiche, hote) {
  const cle = process.env.RESEND_API_KEY; if (!cle) return false;
  const retrait = `https://${hote}/api/desinscrire?id=${id}&cle=${fiche.cle}${fiche.langue === 'en' ? '&l=en' : ''}`;
  const envoi = { method: 'POST', headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json', 'Idempotency-Key': `confirmation-${id}-${fiche.cle}` }, body: JSON.stringify({ from: EXPEDITEUR, to: [fiche.mail], ...confirmation(fiche.langue, retrait), headers: { 'List-Unsubscribe': `<${retrait}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }) };
  for (let essai = 0; essai < 2; essai++) {
    if (essai) await new Promise((r) => setTimeout(r, 700));
    try {
      const r = await fetch('https://api.resend.com/emails', { ...envoi, signal: AbortSignal.timeout(4000) });
      if (r.ok) return true;
      console.error('e-mail de confirmation', r.status); if (r.status < 500 && r.status !== 429) return false;
    } catch (e) { console.error('e-mail de confirmation', e?.name || 'erreur'); }
  }
  return false;
}

export async function POST(requete) {
  const origine = requete.headers.get('origin'), hote = requete.headers.get('x-forwarded-host') || requete.headers.get('host');
  if (origine && origine.replace(/^https?:\/\//, '') !== hote) return rep({ erreur: 'origine' }, 403);
  let c; try { const t = await requete.text(); if (t.length > 700) throw 0; c = JSON.parse(t); } catch { return rep({ erreur: 'demande' }, 400); }
  if (trop(requete)) return rep({ erreur: 'trop' }, 429);
  if (c?.site) return rep({ ok: true }); // champ invisible rempli : un robot
  const mail = typeof c?.mail === 'string' ? c.mail.trim().toLowerCase() : '';
  if (mail.length > 254 || !FORME.test(mail)) return rep({ erreur: 'adresse' }, 422);
  try {
    const id = empreinte(mail), deja = await lire(id);
    if (deja?.confirme) return rep({ ok: true, mail: true }); // même réponse que la première fois : on ne dit pas qui est inscrit
    const fiche = { mail, date: deja?.date || new Date().toISOString().slice(0, 10), langue: c.langue === 'en' ? 'en' : 'fr', cle: deja?.cle || randomBytes(16).toString('hex') };
    await ecrire(id, fiche);
    const parti = await confirmer(id, fiche, hote);
    if (parti) await ecrire(id, { ...fiche, confirme: true }).catch((e) => console.error('inscription à la sortie', e?.name || 'erreur'));
    return rep({ ok: true, mail: parti });
  } catch (e) { console.error('inscription à la sortie', e?.name || 'erreur'); return rep({ erreur: 'indisponible' }, 503); }
}
