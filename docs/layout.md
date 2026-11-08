# Layout

## Entrée

```ts
import { layoutDiagram, type Diagram, type LayoutOptions } from "@jsonflowjs/core";

const options: LayoutOptions = {
  gap: 70,
  nodeGap: 70,
  padding: 32,
  measuredSizes: { "users": { width: 220, height: 140 } },
  routing: "orthogonal",
};

const result = layoutDiagram(diagram, options);
```

## Stratégie SCC

1. Calcul des composantes fortement connexes (Tarjan, ordre déterministe)
2. Condensation en DAG de composantes
3. Niveaux topologiques sur le DAG
4. Placement grille compacte dans chaque SCC (cycles)
5. Passe de résolution des chevauchements résiduels

Garanties :

- Pas de boucle infinie / dépassement de pile volontaire
- Résultat déterministe pour une entrée donnée
- Aucun chevauchement de rectangles de nœuds

## Dimensions

Priorité : `measuredSizes[id]` → `node.width/height` → défauts (150×64, cercle 72×72).

Core ne mesure **jamais** le DOM.

## Positions explicites

Si aucun nœud n’a `x` et `y`, le layout automatique ci-dessus est inchangé.

Si au moins un nœud a les deux coordonnées finies :

- ce nœud reste à `(x, y)`, y compris en `RL` et `BT` (pas de miroir) ;
- les nœuds sans position sont layoutés entre eux, puis décalés à droite du cadre des nœuds épinglés (`gap`, défaut 70) ;
- un nœud épinglé n’est jamais poussé pour éviter un chevauchement.

`layoutDiagram` ne réécrit pas le document. La persistance consiste à garder `x` et `y` dans le JSON. L'éditeur React fournit cette carte via `onPositionsChange` ; `withNodePositions` l'écrit dans un nouveau document.

## Groupes

Si `diagram.groups` est présent, le résultat contient `groups` : un cadre autour des nœuds membres et de leurs descendants. Le cadre ne déplace pas les nœuds. Un groupe vide n’a pas de cadre. Sans tableau `groups`, `node.group` ne produit aucun cadre.
