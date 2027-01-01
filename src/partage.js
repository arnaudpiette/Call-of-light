// Partage du score : une image dessinée sur place, un texte, et un lien qui lance le défi à celui qui le reçoit.
import { base } from './etat.js';
import { nombre } from './points.js';
import { t } from './langue.js';
const L = 1080, H = 1350;
export const DEFI = (() => { const v = new URLSearchParams(location.search).get('defi') || ''; return /^\d{1,7}$/.test(v) ? +v : 0; })(); // score à battre reçu par le lien
export const lien = (points) => `${location.origin}${location.pathname}?defi=${points}`;
const charger = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });

export async function dessinerCarte({ points, nom, lieu, monstre }) {
  const [logo] = await Promise.all([charger(`${base}img/logo-m.webp`), document.fonts.load('900 100px Cinzel'), document.fonts.load('700 40px Montserrat')]);
  const cv = document.createElement('canvas'); cv.width = L; cv.height = H; const c = cv.getContext('2d');
  c.fillStyle = '#07060d'; c.fillRect(0, 0, L, H);
  const g = c.createRadialGradient(L / 2, 640, 40, L / 2, 640, 720); g.addColorStop(0, 'rgba(255,122,24,.5)'); g.addColorStop(.45, 'rgba(150,40,12,.24)'); g.addColorStop(1, 'rgba(7,6,13,0)'); c.fillStyle = g; c.fillRect(0, 0, L, H);
  // le monstre, ouvert en deux par la lame
  if (monstre) {
    const k = Math.min(620 / monstre.naturalWidth, 500 / monstre.naturalHeight), w = monstre.naturalWidth * k, h = monstre.naturalHeight * k, p = -.3, y = 625;
    for (const s of [-1, 1]) {
      c.save(); c.beginPath(); const d = s * 26, a = (x) => y + d + (x - L / 2) * p;
      c.moveTo(0, a(0)); c.lineTo(L, a(L)); c.lineTo(L, s < 0 ? 0 : H); c.lineTo(0, s < 0 ? 0 : H); c.clip();
      c.drawImage(monstre, L / 2 - w / 2 + s * 18, y - h / 2 + d, w, h); c.restore();
    }
    c.save(); c.translate(L / 2, y); c.rotate(Math.atan(p)); const b = c.createLinearGradient(-L * .52, 0, L * .52, 0); b.addColorStop(0, 'rgba(255,154,46,0)'); b.addColorStop(.5, '#fff3d4'); b.addColorStop(1, 'rgba(255,154,46,0)');
    c.shadowColor = '#ff7a18'; c.shadowBlur = 46; c.fillStyle = b; c.beginPath(); c.moveTo(-L * .52, 0); c.quadraticCurveTo(0, -9, L * .52, 0); c.quadraticCurveTo(0, 9, -L * .52, 0); c.fill(); c.fill(); c.restore();
  }
  c.drawImage(logo, L / 2 - 190, 44, 380, 380 * logo.naturalHeight / logo.naturalWidth);
  c.textAlign = 'center'; c.fillStyle = '#ffc861'; let k = 190; const n = nombre(points); do { c.font = `900 ${k}px Cinzel, serif`; k -= 6; } while (c.measureText(n).width > L - 140);
  c.fillText(n, L / 2, 1070);
  c.fillStyle = '#f6dfb0'; c.font = '700 44px Montserrat, sans-serif'; c.fillText(`${nom}, ${t('niveau', 'level')} ${lieu}`, L / 2, 1150);
  c.fillStyle = '#ff9a2e'; c.font = '900 46px Cinzel, serif'; c.fillText(t('Votre lame fait mieux ?', 'Can your blade do better?'), L / 2, 1258);
  return new Promise((ok) => cv.toBlob(ok, 'image/jpeg', .9));
}

// rend « partage », « copie », « annule » ou « echec »
export async function partager({ points, nom, carte }) {
  const url = lien(points), texte = t(`${nombre(points)} points à Call of Light, rang ${nom}. Votre lame fait mieux ?`, `${nombre(points)} points in Call of Light, rank: ${nom}. Can your blade do better?`);
  if (navigator.share) {
    const avec = carte && { files: [new File([carte], 'call-of-light.jpg', { type: 'image/jpeg' })], text: `${texte} ${url}` };
    try { await navigator.share(avec && navigator.canShare?.(avec) ? avec : { text: texte, url }); return 'partage'; }
    catch (e) { if (e.name === 'AbortError') return 'annule'; }
  }
  try { await navigator.clipboard.writeText(`${texte} ${url}`); return 'copie'; } catch { return 'echec'; }
}
