// L'e-mail de confirmation, envoyé une seule fois par adresse après l'inscription (voir api/avertir.js).
// Le message ressemble à une feuille coupée en biais et posée sur du blanc : l'affiche animée (affiche.gif) porte la coupe, pied.png ferme la feuille (outils/courriel.py).
// Le morceau du bas commence à 34 pixels du bord et en fait 548 sur 600, comme dans ces deux images ; BORD prolonge leur ombre sur les côtés du texte.
// Mise en page en tableaux et styles dans les balises : c'est ce que toutes les messageries savent lire.
const SITE = 'https://calloflight.arnaudpiette.com/';
// dans un aperçu Vercel, les images viennent du dépôt : elles ne sont pas encore sur le site
const { VERCEL_ENV, VERCEL_GIT_COMMIT_SHA } = process.env;
const IMAGES = VERCEL_ENV === 'preview' && VERCEL_GIT_COMMIT_SHA ? `https://raw.githubusercontent.com/arnaudpiette/Call-of-light/${VERCEL_GIT_COMMIT_SHA}/public/courriel/` : `${SITE}courriel/`;
const TEXTES = {
  fr: {
    objet: 'C’est noté. Rendez‑vous en 2027.', apercu: 'Votre adresse est inscrite : un message vous attendra le jour de la sortie.',
    alt: 'Call of Light : Amaterasu, sabre en feu, devant un torii embrasé sous l’éclipse', titre: 'C’est noté.',
    corps: ['Toute lumière a disparu. Il en reste une, entre vos&nbsp;mains.', 'Votre adresse est bien inscrite. Vous recevrez un seul autre message : celui de la sortie de Call of Light sur&nbsp;PC, en&nbsp;2027.'],
    attente: 'D’ici là, faites chauffer votre lame.', bouton: 'Jouer au mini-jeu',
    raison: 'Vous recevez ce message parce que cette adresse a été inscrite sur calloflight.arnaudpiette.com. Ce n’était pas vous, ou vous avez changé d’avis ?', retrait: 'Effacer mon adresse', fictif: 'Call of Light est un projet fictif d’Arnaud Piette.',
  },
  en: {
    objet: 'You’re on the list. See you in 2027.', apercu: 'Your address is registered: a message will be waiting on release day.',
    alt: 'Call of Light: Amaterasu, blade on fire, before a blazing torii under the eclipse', titre: 'You’re on the list.',
    corps: ['All light is gone. One remains, in your&nbsp;hands.', 'Your address is registered. You will get just one more message: the one announcing the release of Call of Light on PC, in&nbsp;2027.'],
    attente: 'Until then, keep your blade hot.', bouton: 'Play the mini-game',
    raison: 'You are receiving this message because this address was registered on calloflight.arnaudpiette.com. Wasn’t you, or changed your mind?', retrait: 'Delete my address', fictif: 'Call of Light is a fictional project by Arnaud Piette.',
  },
};
const gris = (d) => { const e = (q, f) => 1 / (1 + Math.exp(1.7 * q / f)), o = 1 - (1 - .42 * e(d, 8)) * (1 - .3 * e(d, 2)), v = Math.round(255 - 243 * o); return `rgb(${v},${v},${v})`; };
const BORD = (sens, largeur, decalage) => `background:#ffffff linear-gradient(to ${sens},${[0, .08, .18, .32, .5, .7, 1].map((k) => `${gris(k * largeur - decalage)} ${k * 100}%`).join(',')})`;
// « retrait » : l'adresse de la page qui efface l'inscription
export function confirmation(langue, retrait) {
  const l = langue === 'en' ? 'en' : 'fr', x = TEXTES[l], page = l === 'en' ? `${SITE}en/` : SITE, jeu = `${page}#chasse`, lien = retrait.replaceAll('&', '&amp;');
  const serif = "font-family:Cinzel,'Times New Roman',Georgia,serif", sans = 'font-family:Montserrat,Helvetica,Arial,sans-serif';
  const html = `<!doctype html>
<html lang="${l}" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${x.objet}</title></head>
<body style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden;color:#ffffff">${x.apercu}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff"><tr><td align="center" style="padding:12px 4px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;table-layout:fixed">
<tr><td style="font-size:0;line-height:0"><a href="${page}" style="color:#8a3d00;text-decoration:none"><img src="${IMAGES}affiche.gif" width="600" alt="${x.alt}" style="display:block;width:100%;height:auto;border:0;${sans};font-size:16px;line-height:24px;color:#8a3d00"></a></td></tr></table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;table-layout:fixed"><tr><td width="34" style="width:5.67%;font-size:0;line-height:0;${BORD('left', 34, -2)}">&nbsp;</td><td width="548" bgcolor="#100c13" style="width:91.33%;background:#100c13"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" style="padding:10px 12px 0"><h1 style="margin:0;${serif};font-weight:900;font-size:30px;line-height:38px;color:#ffb347"><img src="${IMAGES}titre-${l}.jpg" width="524" alt="${x.titre}" style="display:block;width:100%;max-width:524px;height:auto;border:0;margin:0 auto"></h1></td></tr>
${x.corps.map((p, i) => `<tr><td align="center" style="padding:${i ? 14 : 18}px 20px 0"><p style="margin:0;${sans};font-size:17px;line-height:27px;color:${i ? '#d9d2c6' : '#fff3dc'}">${p}</p></td></tr>`).join('\n')}
<tr><td align="center" style="padding:30px 14px 0"><p style="margin:0;${serif};font-weight:700;font-size:19px;line-height:27px;color:#fff3dc">${x.attente}</p></td></tr>
<tr><td align="center" style="padding:20px 32px 22px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#ff9416" style="background:#ff9416"><a href="${jeu}" style="display:inline-block;padding:17px 34px;${serif};font-weight:900;font-size:17px;line-height:20px;color:#1a0b02;text-decoration:none">${x.bouton}</a></td></tr></table></td></tr>
</table></td><td width="18" style="width:3%;font-size:0;line-height:0;${BORD('right', 18, 2)}">&nbsp;</td></tr></table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;table-layout:fixed"><tr><td style="font-size:0;line-height:0"><img src="${IMAGES}pied.png" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>
</table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px"><tr><td align="center" style="padding:14px 32px 12px"><p style="margin:0;${sans};font-size:13px;line-height:21px;color:#5c5560">${x.raison} <a href="${lien}" style="color:#8a3d00;text-decoration:underline">${x.retrait}</a>.</p><p style="margin:12px 0 0;${sans};font-size:13px;line-height:21px;color:#5c5560">${x.fictif}</p></td></tr></table>
</td></tr></table></body></html>`;
  const text = `${x.titre}\n\n${x.corps.join('\n\n').replaceAll('&nbsp;', ' ')}\n\n${x.attente}\n${x.bouton} : ${jeu}\n\n--\n${x.raison}\n${x.retrait} : ${retrait}\n\n${x.fictif}\n`;
  return { subject: x.objet, html, text };
}
