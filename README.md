# Walking Fortress

Tower defense / stratégie 2D en vue plongeante, pensé mobile first.
Une forteresse médiévale steampunk marche de région en région, se pose pour extraire des ressources et repousse 3 vagues de monstres, puis un Colosse.

## Lancer le jeu

- Double-cliquer sur `index.html` (aucune dépendance, aucun serveur nécessaire), ou
- ouvrir `dist/walking-fortress.html` (version tout-en-un), ou
- `npx serve .` pour tester sur téléphone en réseau local.

## Comment jouer

- **Carte** : choisis un niveau (10 niveaux, 4 régions). Les niveaux terminés peuvent être rejoués pour farmer.
- **Toucher un emplacement** (cercles autour de la forteresse) : construire, améliorer, supprimer, déplacer/échanger un bâtiment.
- **Toucher la forteresse** (ou bouton *Ville*) : améliorer l'hôtel de ville.
- **Troupes** : effectifs (+/−) et amélioration de chaque type.
- **Toucher un butin** au sol : envoie un récolteur le ramasser (ou laisse la récolte auto).
- **Vague** : lance la vague ; pendant la vague, le bouton bascule la vitesse ×1 / ×2.

## Règles clés

| | Niv. ville 1 | Niv. 2 | Niv. 3 |
|---|---|---|---|
| Emplacements de bâtiments | 3 | 5 | 7 |
| Soldats | 10 | 15 | 20 |
| Niveau max troupes/bâtiments | 10 | 20 | 30 |

- Monstres : +1 niveau par vague (30 niveaux sur tout le jeu).
- Monstres basiques → **cristaux** (améliorent les troupes) ; cuirassés → **ferraille** (améliore les bâtiments).
- L'hôtel de ville coûte les deux monnaies et débloque emplacements, effectif et niveau max.

## Organisation du code

```
index.html              page + ordre de chargement des scripts
css/style.css           thème mobile bois/laiton
js/
  config/               constants.js (monde, slots) · balance.js (TOUS les chiffres) · levels.js (régions, vagues)
  core/                 utils.js · save.js (localStorage)
  entities/             enemy · troop · building · projectile (+nappes d'huile) · drop
  game/                 game.js (état persistant du joueur) · battle.js (moteur d'un niveau)
  render/               renderer.js · scenery.js (décors) · fortress-draw.js · sprites.js
  ui/                   panels.js (feuilles du bas) · screens.js (titre, carte, HUD, résultats)
  main.js               boucle principale, entrées tactiles, enchaînement des écrans
tools/
  simulate.js           simulation headless (Node) pour équilibrer la difficulté
  browser-test.js       test de fumée Chrome headless + captures (Playwright)
  build-single.js       génère dist/walking-fortress.html (fichier unique)
```

La logique (`config`, `entities`, `game`) ne touche ni au DOM ni au canvas : elle est testable en Node.

## Équilibrer le jeu

Tout se règle dans `js/config/balance.js` (stats, coûts, butin) et `js/config/levels.js` (composition des vagues).
`node tools/simulate.js 5` fait jouer 5 parties à un bot et affiche la progression.
