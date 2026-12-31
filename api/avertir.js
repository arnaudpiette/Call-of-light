// Les adresses à prévenir le jour de la sortie : une adresse et une date, rien d'autre n'est gardé, et rien ne se lit d'ici.
// Chaque adresse a son fichier privé, nommé par son empreinte : s'inscrire deux fois n'en garde qu'une.
import { createHash } from 'node:crypto';
import { put } from '@vercel/blob';
const DOSSIER = `avertis-${process.env.VERCEL_ENV || 'essai'}`; // les essais ne se mêlent jamais aux vraies adresses
const FORME = /^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[^\s@<>"',;:\\.]{2,}$/;
const rep = (corps, statut = 200) => Response.json(corps, { status: statut, headers: { 'Cache-Control': 'no-store' } });

// frein simple, par machine : 6 envois par tranche de 10 minutes ; l'adresse IP reste en mémoire, jamais enregistrée
const LIMITE = 6, DUREE = 6e5, passages = new Map();
function trop(ip) {
  const n = Date.now(); if (passages.size > 5000) passages.clear();
  const l = (passages.get(ip) || []).filter((t) => n - t < DUREE); l.push(n); passages.set(ip, l.slice(-LIMITE - 1)); return l.length > LIMITE;
}

export async function POST(requete) {
  const origine = requete.headers.get('origin'), hote = requete.headers.get('x-forwarded-host') || requete.headers.get('host');
  if (origine && origine.replace(/^https?:\/\//, '') !== hote) return rep({ erreur: 'origine' }, 403);
  let c; try { const t = await requete.text(); if (t.length > 700) throw 0; c = JSON.parse(t); } catch { return rep({ erreur: 'demande' }, 400); }
  if (trop((requete.headers.get('x-forwarded-for') || '').split(',')[0].trim() || '?')) return rep({ erreur: 'trop' }, 429);
  if (c?.site) return rep({ ok: true }); // champ invisible rempli : un robot
  const mail = typeof c?.mail === 'string' ? c.mail.trim().toLowerCase() : '';
  if (mail.length > 254 || !FORME.test(mail)) return rep({ erreur: 'adresse' }, 422);
  try {
    await put(`${DOSSIER}/${createHash('sha256').update(mail).digest('hex')}.json`, JSON.stringify({ mail, date: new Date().toISOString().slice(0, 10) }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
    return rep({ ok: true });
  } catch (e) { console.error('inscription à la sortie', e?.name || 'erreur'); return rep({ erreur: 'indisponible' }, 503); }
}
