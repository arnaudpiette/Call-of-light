// Deux langues : la page française est index.html ; la page anglaise, en/index.html, en est tirée à la construction (vite.config.js, avec les textes de src/anglais.js).
export const EN = globalThis.document?.documentElement.lang === 'en';
export const t = (fr, en) => (EN ? en : fr);
