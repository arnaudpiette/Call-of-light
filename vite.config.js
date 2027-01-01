import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import textes from './src/anglais.js';

// Les images portent leur empreinte dans l'adresse du dossier : img/ devient img-3f2a9c1e/.
// Le navigateur peut donc les garder un an ; dès qu'une image change, l'adresse change avec elle.
const lister = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? lister(join(d, f.name)) : [join(d, f.name)])).sort();
let sortie;
// la page anglaise : la page française, textes remplacés, un dossier plus bas
const traduire = (html) => textes.reduce((h, [fr, en]) => { if (!h.includes(fr)) throw new Error(`src/anglais.js : texte absent de index.html : ${fr}`); return h.replaceAll(fr, en); }, html).replace(/(["\s])\.\//g, '$1../');
const anglais = {
  name: 'page-anglaise',
  configureServer: (s) => () => s.middlewares.use(async (q, r, suite) => { if (!/^\/en\/?(index\.html)?(\?|$)/.test(q.originalUrl)) return suite(); r.setHeader('Content-Type', 'text/html'); r.end(await s.transformIndexHtml('/en/', traduire(readFileSync('index.html', 'utf8')))); }),
};
const empreinte = {
  name: 'empreinte-des-images', apply: 'build',
  configResolved: (c) => { sortie = c.build.outDir; },
  closeBundle() {
    mkdirSync(join(sortie, 'en'), { recursive: true }); writeFileSync(join(sortie, 'en/index.html'), traduire(readFileSync(join(sortie, 'index.html'), 'utf8')));
    const h = createHash('sha256'); lister(join(sortie, 'img')).forEach((f) => h.update(f.slice(sortie.length)).update(readFileSync(f)));
    const nom = `img-${h.digest('hex').slice(0, 8)}`; renameSync(join(sortie, 'img'), join(sortie, nom));
    for (const f of [join(sortie, 'index.html'), join(sortie, 'en/index.html'), ...lister(join(sortie, 'assets')).filter((x) => /\.(js|css)$/.test(x))]) writeFileSync(f, readFileSync(f, 'utf8').replace(/(?<![\w-])img\//g, `${nom}/`));
  },
};
// les deux polices de la première image partent avec la page, sans attendre la feuille de style
const polices = {
  name: 'polices-en-avance', apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html, { bundle }) => Object.keys(bundle || {}).filter((f) => /(cinzel-latin-900|montserrat-latin-700).*woff2$/.test(f)).map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${f}`, crossorigin: '' }, injectTo: 'head' })) },
};

// chemins relatifs : le même build fonctionne sur Vercel, GitHub Pages ou un simple dossier
export default defineConfig({ base: './', plugins: [anglais, polices, empreinte], build: { chunkSizeWarningLimit: 900 } });
