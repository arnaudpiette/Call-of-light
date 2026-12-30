import { defineConfig } from 'vite';

// Les réseaux sociaux exigent une adresse complète pour l'image de partage.
// Vercel fournit le domaine de production au moment du build ; ailleurs, le chemin reste relatif.
const domaine = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const partage = {
  name: 'image-de-partage',
  transformIndexHtml: (html) => (domaine ? html.replace('content="./partage.jpg"', `content="https://${domaine}/partage.jpg"`) : html),
};

// chemins relatifs : le même build fonctionne sur Vercel, GitHub Pages ou un simple dossier
export default defineConfig({ base: './', plugins: [partage], build: { chunkSizeWarningLimit: 900 } });
