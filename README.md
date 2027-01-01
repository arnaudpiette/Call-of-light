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
2. La page blanche se fend et s'ouvre comme deux feuilles de papier sur l'affiche du jeu, avec son bouton.
3. La lame tranche l'affiche : la forêt est derrière.
4. La caméra avance d’un seul trait dans la forêt, de l’arche lointaine à l’arche proche ; la lame écrit le mot PITCH.
5. L’écran se remplit de bambous, la lame les tranche de gauche à droite et chaque tronc tombe à sa profondeur.
6. Amaterasu affronte son double. Les lettres d'AMATERASU se croisent et donnent USARETAMA.
7. Les quatre armes.
8. Le jeu en 14 plans animés (8 autres sont mis de côté dans `src/jeu.json` : retirer « hors » pour les remettre), plein écran : exploration (un parcours : village, villageois possédés, forge, marchand, pont suspendu, belvédère sous l’éclipse), équipement, combats. Pendant les combats, une barre montre les armes en main, une de plus à chaque lieu. Une lame ouvre chaque plan sur le suivant.
9. Le mini-jeu (trois niveaux, puis des niveaux expert sans fin, jusqu’à la troisième vie perdue), le salon, puis la fiche du jeu.

Clavier : `Espace` passe à la scène suivante, `1` à `4` changent d'arme, `Échap` ferme.

## À compléter

| Quoi | Où |
| --- | --- |
| Lien de la boutique (vide : les boutons ouvrent la fenêtre « Être averti de la sortie » ; les adresses vont dans le stockage privé Vercel Blob, dossier `avertis-production/`, voir `api/avertir.js`) | `src/config.js` |
| Noms, textes et statistiques des armes, configuration PC, titres et phrases de la partie « En jeu » | `index.html` |
| Domaine de l'image de partage (`og:image`) : automatique sur Vercel, à écrire à la main ailleurs | `index.html` |

## Organisation

- `src/film.js` : la chronologie de l'introduction, pilotée par le défilement
- `src/monde.js` : forêt et planches en relief (Three.js)
- `src/haie.js` : haie de bambous découpée tronc par tronc (contours dans `src/troncs.json`)
- `src/allure.js`, `src/jeu-leger.js` : version légère pour les téléphones modestes (2 Go de mémoire ou moins, ou moins de 24 images par seconde pendant 5 secondes) : images `-p`, dessin allégé, 30 images par seconde, mémoire rendue hors du film. Si elle peine encore, les scènes de jeu et les armes deviennent fixes. Pour l’essayer sur n’importe quel appareil : `?leger` à la fin de l’adresse. Une nouvelle scène de jeu demande aussi son image `-p` (1200 px de large)
- `src/jeu.js`, `src/jeu-nuanceur.js`, `src/jeu.json` : la partie « En jeu » (défilement, dessin, repères de chaque plan : héros, monstres, barres de vie, impacts, cours d’eau, marteau de la forge)
- `src/vivant.js` : armes animées (katana, chaîne, étoile, arc) et image finale
- `src/glsl.js` : énergie et brume, communes au film et aux images animées ; chaque image a sa carte d'énergie `-e.webp`, et `-r.webp` (relief, lanternes, yeux) pour la partie « En jeu »
- `src/rotation.js` : garde le même endroit quand le téléphone tourne
- `src/petales.js` : pétales de cerisier devant et derrière la manette du premier écran
- `src/fx.js` : lames, étincelles, lumière des coupes, braises
- `src/chasse.js` : mini-jeu ; `src/points.js` : ses règles, le barème et les niveaux expert (`expert(k)`), partagés avec `api/record.js` qui garde le record
- `src/partage.js` : image et lien pour partager son score ; `?defi=12000` ouvre la page sur le mini-jeu avec ce score à battre
- `src/son.js`, `src/sons/` : le son, coupé au départ ; rien n'est téléchargé avant le clic sur « Activer le son ». Volumes, sons de l'introduction (`PARTITION`, même unité que `src/film.js`) et fonds sonores y sont réglés. Les fichiers sont fabriqués par `outils/sons.py`, sans droits à payer (les lames partent de vraies prises de métal du domaine public, dans `outils/prises/`) : `python3 outils/sons.py lame-1` en refait un seul
- La version anglaise (`/en/`) est tirée de `index.html` à la construction. Ses textes : `src/anglais.js` pour la page, `t('français', 'anglais')` dans les scripts, `altEn` dans `src/jeu.json`. Changer une phrase française sans son anglais arrête la construction. Ses images (`public/img/en/`) sont faites par `outils/anglais.py`
- `src/mesure.js` : mesure des visites sans cookie (Vercel Web Analytics, à activer dans le projet) ; chaque étape compte comme une page, `/etape/…` ou `/action/…`
- `src/frein.js` : limite d'envois par visiteur, pour `api/record.js` et `api/avertir.js`
- `src/courriel.js` : l'e-mail de confirmation, en français et en anglais, envoyé une seule fois par adresse par `api/avertir.js` avec Resend. Il faut la variable `RESEND_API_KEY` dans Vercel ; sans elle, l'inscription marche mais aucun e-mail ne part. L'expéditeur est `calloflight@arnaudpiette.com` (variable `COURRIEL_DE` pour en changer), son domaine doit être validé dans Resend. `api/desinscrire.js` efface l'adresse depuis le lien de l'e-mail. Ses images, `public/courriel/`, sont faites par `outils/courriel.py` : l'affiche entière et animée (`affiche.gif`) porte la coupe en biais de la feuille, `pied.png` en ferme le bas ; les largeurs doivent rester celles de `src/courriel.js`.
- `vercel.json` : cache et règles de sécurité du navigateur ; un service extérieur doit y être autorisé
- `src/ui.js` : interface
- `outils/` : scripts Python qui ont préparé les images, gardés pour mémoire (les chemins sont à adapter)

Sans WebGL, la page affiche les planches en images fixes. Avec « réduire les animations », les effets sont coupés.

## Rythme, chargement, référencement

- **« En jeu » au doigt** : un geste = une scène, quelle que soit sa force (`src/jeu.js`). Un écran presque en place (à 22 % près) compte comme en place, et finit de se caler tout seul. Le site prend tous les gestes dès que l'écran est en place, et arrête l'élan qui y arrive : sur iPhone, un geste parti pendant l'élan ne peut pas être retenu autrement.
- **Rythme du défilement** : la table `RYTHME` de `src/film.js` dit combien d'écrans coûte chaque temps de l'introduction. Pour ralentir un coup de lame, augmenter sa ligne, puis reporter le total (+ 100) dans la hauteur de `.film` (`src/style.css`). Même principe pour « En jeu » : 80 pour le premier plan d'un chapitre, 58 pour les suivants, 120 et 100 au doigt (`src/jeu.js` et `.jeu`).
- **Chargement** : le moteur 3D (`src/monde.js`) est un fichier à part, chargé après la première image. Au build, le dossier `img/` prend une empreinte (`img-3f2a9c1e/`) : `vercel.json` peut le garder un an en cache, une image modifiée change d'adresse.
- **Référencement** : adresse officielle, partage et fiche `VideoGame` dans `index.html` ; `public/robots.txt` et `public/sitemap.xml`. Si le domaine change, le remplacer dans ces trois fichiers.
- **Scènes de jeu, préparation** : `outils/barre.py` efface la barre d'armes peinte en bas, `outils/pont.py` remet sur les planches un ennemi du pont suspendu, puis `outils/jeu.py` fait toutes les tailles et les cartes. Dans `src/jeu.json`, `"plan":1` montre la carte ronde à part sur un écran debout, et une force négative au milieu de `temps` fait tomber la neige
- **Affiche du film** (`src/planches.js`) : `affiche` pour un écran couché, `affiche-haute` pour un écran debout, toutes deux sans logo puisque le site pose le sien. L'axe de l'arche (et du soleil, debout) est calé au milieu de l'écran, sous l'étoile du logo. Une seule est gardée en mémoire ; `outils/energie.py` et `outils/depth.py` font leurs cartes d'énergie et de relief
- **Image de partage** : `public/partage-affiche.jpg` (1200 × 630), tirée de l'affiche couchée avec logo, sans phrase, donc la même dans les deux langues. Les réseaux gardent l'ancienne en mémoire : pour en changer, donner un nouveau nom au fichier
