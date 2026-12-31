// Le meilleur score, tous visiteurs confondus : trois lettres et un nombre, rien d'autre n'est gardé.
import { get, put } from '@vercel/blob';
import { verifier, lettres, LONGUEUR } from '../src/points.js';
import { creerFrein } from '../src/frein.js';
const trop = creerFrein(12, 6e5); // 12 records proposés par tranche de 10 minutes
const FICHIER = `record-${process.env.VERCEL_ENV || 'essai'}.json`; // les essais n'écrasent jamais le vrai record
const rep = (corps, statut = 200, cache = 'no-store') => Response.json(corps, { status: statut, headers: { 'Cache-Control': cache } });

async function lire() {
  const f = await get(FICHIER, { access: 'private', useCache: false });
  if (!f || f.statusCode !== 200) return { record: null };
  return { record: await new Response(f.stream).json(), etag: f.blob.etag };
}

export async function GET() {
  try { return rep((await lire()).record || { points: 0, nom: '' }, 200, 'public, max-age=0, s-maxage=5'); }
  catch (e) { console.error('lecture du record', e); return rep({ erreur: 'indisponible' }, 503); }
}

export async function POST(requete) {
  const origine = requete.headers.get('origin'), hote = requete.headers.get('x-forwarded-host') || requete.headers.get('host');
  if (origine && origine.replace(/^https?:\/\//, '') !== hote) return rep({ erreur: 'origine' }, 403);
  let c; try { const t = await requete.text(); if (t.length > LONGUEUR + 200) throw 0; c = JSON.parse(t); } catch { return rep({ erreur: 'demande' }, 400); }
  if (trop(requete)) return rep({ erreur: 'trop' }, 429);
  const nom = lettres(c?.nom), points = verifier(c?.partie, c?.duree);
  if (!nom) return rep({ erreur: 'nom' }, 422); if (!points) return rep({ erreur: 'partie' }, 422);
  try {
    // deux records au même instant : on relit et on recommence, le plus haut reste
    for (let essai = 0; essai < 3; essai++) {
      const { record, etag } = await lire(); if (record && record.points >= points) return rep(record, 409);
      const neuf = { points, nom, date: new Date().toISOString().slice(0, 10) };
      try { await put(FICHIER, JSON.stringify(neuf), { access: 'private', contentType: 'application/json', addRandomSuffix: false, ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}) }); return rep(neuf); }
      catch (e) { if (essai === 2) throw e; }
    }
  } catch (e) { console.error('écriture du record', e); return rep({ erreur: 'indisponible' }, 503); }
}
