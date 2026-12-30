import { defineConfig } from 'vite';

// chemins relatifs : le même build fonctionne sur Vercel, GitHub Pages ou un simple dossier
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } });
