# Call of Light, page de lancement

Page de lancement du jeu PC Call of Light, d'après la direction artistique n° 3 (samouraï).
Une seule idée : tout se fait trancher par la lumière.

## Lancer le site

```bash
npm install
npm run dev      # développement
npm run build    # version à mettre en ligne, dans dist/
```

Le build utilise des chemins relatifs : `dist/` fonctionne sur Vercel, GitHub Pages ou un hébergement classique.

## Le déroulé

1. La manette et le titre sont coupés en deux, le texte d'accroche apparaît.
2. La page blanche se fend et s'ouvre comme deux feuilles de papier.
3. La caméra traverse la bambouseraie jusqu'au torii ; la lame allume le mot PITCH.
4. Une haie de bambous en gros plan se fait trancher de gauche à droite.
5. Amaterasu affronte son double. Les lettres d'AMATERASU se croisent et donnent USARETAMA.
6. Les quatre armes, la chasse (mini-jeu), les captures, le salon, puis la fiche du jeu.

Clavier : `Espace` passe à la scène suivante, `1` à `4` changent d'arme, `Échap` ferme.

## À compléter

| Quoi | Où |
| --- | --- |
| Lien de la boutique (vide : le bouton ouvre un faux écran de chargement) | `src/config.js` |
| Noms, textes et statistiques des armes, configuration PC, légendes des captures | `index.html` |
| Domaine de l'image de partage (`og:image`) : automatique sur Vercel, à écrire à la main ailleurs | `index.html` |

## Organisation

- `src/film.js` : la chronologie de l'introduction, pilotée par le défilement
- `src/monde.js` : forêt, haie et planches en relief (Three.js)
- `src/fx.js` : lames, étincelles, éclairs, braises
- `src/chasse.js`, `src/ui.js`, `src/sons.js` : mini-jeu, interface, sons synthétisés
- `outils/` : scripts Python qui ont préparé les images, gardés pour mémoire (les chemins sont à adapter)

Sans WebGL, la page affiche les planches en images fixes. Avec « réduire les animations », les effets sont coupés.
