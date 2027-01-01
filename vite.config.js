import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

// Les images portent leur empreinte dans l'adresse du dossier : img/ devient img-3f2a9c1e/.
// Le navigateur peut donc les garder un an ; dès qu'une image change, l'adresse change avec elle.
const lister = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? lister(join(d, f.name)) : [join(d, f.name)])).sort();
let sortie;
const empreinte = {
  name: 'empreinte-des-images', apply: 'build',
  configResolved: (c) => { sortie = c.build.outDir; },
  closeBundle() {
    const h = createHash('sha256'); lister(join(sortie, 'img')).forEach((f) => h.update(f.slice(sortie.length)).update(readFileSync(f)));
    const nom = `img-${h.digest('hex').slice(0, 8)}`; renameSync(join(sortie, 'img'), join(sortie, nom));
    for (const f of [join(sortie, 'index.html'), ...lister(join(sortie, 'assets')).filter((x) => /\.(js|css)$/.test(x))]) writeFileSync(f, readFileSync(f, 'utf8').replace(/(?<![\w-])img\//g, `${nom}/`));
  },
};
// les deux polices de la première image partent avec la page, sans attendre la feuille de style
const polices = {
  name: 'polices-en-avance', apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html, { bundle }) => Object.keys(bundle || {}).filter((f) => /(cinzel-latin-900|montserrat-latin-700).*woff2$/.test(f)).map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${f}`, crossorigin: '' }, injectTo: 'head' })) },
};

// chemins relatifs : le même build fonctionne sur Vercel, GitHub Pages ou un simple dossier
export default defineConfig({ base: './', plugins: [polices, empreinte], build: { chunkSizeWarningLimit: 900 } });
