# Modèles des engins

Les douze engins du mode chantier sont dessinés par des scripts Blender (5.x), en mètres, à partir des chiffres de la physique : `drive/specs.ts` (roues, bras, godets) et `drive/links.ts` (axes des vérins, cabines). Une pièce bouge autour de son origine ; c’est `view/rigs.ts` qui la pose.

```
node tools/rigs/build.mjs            # les douze, environ 30 secondes
node tools/rigs/build.mjs loader     # un seul
```

Variable `BLENDER` : chemin de Blender s’il n’est pas trouvé. Les fichiers produits vont dans `packages/client/public/real/machines/`, lus par `view/garage.ts`. Augmentez `EDITION` dans ce fichier quand un modèle change : les navigateurs les gardent un mois.

- `kit.py` : tôles aux bords adoucis, pièces tournées, flexibles, lettres ; lumière cuite et rangement dans un fichier
- `common.py` : roues, chenilles, cabines, flèches, godets, vérins
- `diggers.py` : pelle, bulldozer, chargeuse, chargeuse-pelleteuse et leurs outils
- `movers.py` : camions, tracteur et ses outils, rouleau, niveleuse, grue, finisseur, traceuse
- `specs.mjs` : donne à Blender les chiffres du jeu

Formes et marques sont inventées : rien ne copie un constructeur réel. Un test (`links.test.ts`) vérifie qu’aucun vérin ne sort de son corps.
