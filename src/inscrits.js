// Les adresses à prévenir : un fichier privé par adresse, nommé par son empreinte. Partagé par api/avertir.js et api/desinscrire.js.
import { createHash } from 'node:crypto';
import { del, get, put } from '@vercel/blob';
const DOSSIER = `avertis-${process.env.VERCEL_ENV || 'essai'}`; // les essais ne se mêlent jamais aux vraies adresses
const chemin = (id) => `${DOSSIER}/${id}.json`;
export const empreinte = (mail) => createHash('sha256').update(mail).digest('hex');
export async function lire(id) { const f = await get(chemin(id), { access: 'private', useCache: false }); return f?.stream ? new Response(f.stream).json() : null; }
export const ecrire = (id, fiche) => put(chemin(id), JSON.stringify(fiche), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
export const effacer = (id) => del(chemin(id));
