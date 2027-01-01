// L'e-mail de confirmation, envoyé une seule fois par adresse après l'inscription (voir api/avertir.js).
// L'affiche est tranchée le long du sabre (outils/courriel.py) ; le bas de la feuille est décalé des mêmes 5,83 % que l'image, pour que tout le message paraisse coupé.
// Mise en page en tableaux et styles dans les balises : c'est ce que toutes les messageries savent lire.
const SITE = 'https://calloflight.arnaudpiette.com/';
// dans un aperçu Vercel, les images viennent du dépôt : elles ne sont pas encore sur le site
const { VERCEL_ENV, VERCEL_GIT_COMMIT_SHA } = process.env;
const IMAGES = VERCEL_ENV === 'preview' && VERCEL_GIT_COMMIT_SHA ? `https://raw.githubusercontent.com/arnaudpiette/Call-of-light/${VERCEL_GIT_COMMIT_SHA}/public/courriel/` : `${SITE}courriel/`;
const TEXTES = {
  fr: {
    objet: 'C’est noté. Rendez‑vous en 2027.', apercu: 'Votre adresse est inscrite : un message vous attendra le jour de la sortie.',
    alt: 'Call of Light : Amaterasu, sabre en feu, devant un torii embrasé sous l’éclipse', titre: 'C’est noté.',
    corps: ['Toute lumière a disparu. Il en reste une, entre vos&nbsp;mains.', 'Votre adresse est bien inscrite. Vous recevrez un seul autre message : celui de la sortie de Call of Light sur PC, en&nbsp;2027.'],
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
// « retrait » : l'adresse de la page qui efface l'inscription
export function confirmation(langue, retrait) {
  const l = langue === 'en' ? 'en' : 'fr', x = TEXTES[l], page = l === 'en' ? `${SITE}en/` : SITE, jeu = `${page}#chasse`, lien = retrait.replaceAll('&', '&amp;');
  const serif = "font-family:Cinzel,'Times New Roman',Georgia,serif", sans = 'font-family:Montserrat,Helvetica,Arial,sans-serif';
  const html = `<!doctype html>
<html lang="${l}" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${x.objet}</title></head>
<body style="margin:0;padding:0;background:#07060b">
<div style="display:none;max-height:0;overflow:hidden;color:#07060b">${x.apercu}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#07060b" style="background:#07060b"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td colspan="3"><a href="${page}" style="color:#ffb347;text-decoration:none"><img src="${IMAGES}coupe.jpg" width="600" alt="${x.alt}" style="display:block;width:100%;height:auto;border:0;${sans};font-size:16px;line-height:24px;color:#ffb347"></a></td></tr>
<tr><td width="35" style="width:5.83%;font-size:0;line-height:0">&nbsp;</td><td width="560" bgcolor="#150f18" style="width:93.34%;background:#150f18;border:1px solid #7a4e24;border-top:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" style="padding:26px 12px 0"><h1 style="margin:0;${serif};font-weight:900;font-size:30px;line-height:38px;color:#ffb347"><img src="${IMAGES}titre-${l}.jpg" width="530" alt="${x.titre}" style="display:block;width:100%;max-width:530px;height:auto;border:0;margin:0 auto"></h1></td></tr>
${x.corps.map((p, i) => `<tr><td align="center" style="padding:${i ? 14 : 18}px 20px 0"><p style="margin:0;${sans};font-size:17px;line-height:27px;color:${i ? '#d9d2c6' : '#fff3dc'}">${p}</p></td></tr>`).join('\n')}
<tr><td align="center" style="padding:30px 14px 0"><p style="margin:0;${serif};font-weight:700;font-size:19px;line-height:27px;color:#fff3dc">${x.attente}</p></td></tr>
<tr><td align="center" style="padding:20px 32px 44px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#ff9416" style="background:#ff9416"><a href="${jeu}" style="display:inline-block;padding:17px 34px;${serif};font-weight:900;font-size:17px;line-height:20px;color:#1a0b02;text-decoration:none">${x.bouton}</a></td></tr></table></td></tr>
</table></td><td width="5" style="width:.83%;font-size:0;line-height:0">&nbsp;</td></tr>
</table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px"><tr><td align="center" style="padding:24px 32px 8px"><p style="margin:0;${sans};font-size:13px;line-height:21px;color:#a89f95">${x.raison} <a href="${lien}" style="color:#ffb347;text-decoration:underline">${x.retrait}</a>.</p><p style="margin:12px 0 0;${sans};font-size:13px;line-height:21px;color:#a89f95">${x.fictif}</p></td></tr></table>
</td></tr></table></body></html>`;
  const text = `${x.titre}\n\n${x.corps.join('\n\n').replaceAll('&nbsp;', ' ')}\n\n${x.attente}\n${x.bouton} : ${jeu}\n\n--\n${x.raison}\n${x.retrait} : ${retrait}\n\n${x.fictif}\n`;
  return { subject: x.objet, html, text };
}
