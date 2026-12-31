// Frein simple pour les envois au serveur : pas plus de « limite » envois par machine sur « duree » millisecondes.
// L'adresse IP reste en mémoire le temps de compter, elle n'est jamais enregistrée.
export function creerFrein(limite, duree) {
  const passages = new Map();
  return (requete) => {
    const ip = (requete.headers.get('x-forwarded-for') || '').split(',')[0].trim() || '?', n = Date.now(); if (passages.size > 5000) passages.clear();
    const l = (passages.get(ip) || []).filter((t) => n - t < duree); l.push(n); passages.set(ip, l.slice(-limite - 1)); return l.length > limite;
  };
}
