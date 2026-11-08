# Performances JsonFlow

Mesures du 8 novembre 2026, Node.js 24.17.0, Windows x64, Vitest 3 et jsdom. Le ramasse-miettes n'était pas exposé au worker (`gcExposed: false`) : les octets de tas sont indicatifs. Les temps React mesurent la réconciliation, pas le paint du navigateur.

Scénario officiel : direction `LR`, `n` nœuds, `floor(n × 1.2)` arêtes de `n{i % n}` vers `n{(i × 7 + 1) % n}`. Les colonnes « chaîne » sont un diagnostic à part : un DAG `n0 → n1 → …`.

Rejouer :

```bash
npm run bench
```

`BENCH_LABEL=baseline` a produit [baseline.json](baseline.json) et n'écrase pas ce fichier. Le passage optimisé est [runs/after.json](runs/after.json).

## Avant / après

Temps en millisecondes, médiane après un échauffement. « Glisser » est une frame de pointeur, DOM compris. « Pan » ne produit aucun commit React.

| Nœuds | Charge | Layout | Chaîne | Rendu | DOM | Zoom | Pan | Glisser |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 avant | 0,5 | 1,3 | 1,5 | 109 | 1 010 | 0,97 | 0,08 | 16,1 |
| 100 après | 0,4 | 0,8 | 0,7 | 126 | 1 010 | 1,41 | 0,08 | 0,59 |
| 500 avant | 4,6 | 5,2 | 17,1 | 313 | 5 010 | 2,02 | 0,05 | 423 |
| 500 après | 1,1 | 1,4 | 1,8 | 21 | 172 | 1,11 | 0,06 | 0,64 |
| 1 000 avant | 9,3 | 33,4 | 67,6 | 467 | 10 010 | 8,63 | 0,06 | 1 680 |
| 1 000 après | 1,6 | 2,4 | 4,4 | 19 | 172 | 1,10 | 0,06 | 1,00 |
| 5 000 avant | 170 | 391 | 2 183 | 2 545 | 50 010 | 46,8 | 0,05 | 101 658 |
| 5 000 après | 9,9 | 14,5 | 17,0 | 33 | 172 | 2,02 | 0,06 | 3,64 |

À 5 000 nœuds :

| Mesure | Avant | Après | Rapport |
| --- | ---: | ---: | ---: |
| Chargement (`parseDiagram`) | 170 ms | 9,9 ms | ×17 |
| Validation | 122 ms | 2,1 ms | ×58 |
| Layout du scénario | 391 ms | 14,5 ms | ×27 |
| Layout d'une chaîne | 2 183 ms | 17,0 ms | ×128 |
| Composantes fortement connexes de la chaîne | 1 773 ms | 2,4 ms | ×740 |
| Rendu React / jsdom | 2 545 ms | 33 ms | ×77 |
| Éléments SVG | 50 010 | 172 | ×291 |
| Frame de zoom | 46,8 ms | 2,0 ms | ×23 |
| Frame de panoramique | 0,05 ms | 0,06 ms | inchangé |
| Frame de déplacement | 101 658 ms | 3,6 ms | ×28 000 |
| `moveNodes` d'un seul nœud | 4,7 ms | 3,4 ms | ×1,4 |
| Tas après layout (indicatif) | 58 Mo | 22 Mo | — |
| Tas après rendu (indicatif) | 77 Mo | 30 Mo | — |

La sélection n'est pas dans la colonne « avant » : le clic du banc était avalé par `suppressClick` après le déplacement, donc le compteur valait 0. Après correction du banc, un clic coûte 6,4 ms à 100 nœuds et 1,5 ms à 500, 1 000 et 5 000 nœuds (un commit React).

Le rendu à 100 nœuds passe de 109 ms à 126 ms. Le graphe reste entièrement monté (seuil de culling à 200) et le nombre d'éléments est identique. L'écart tient à la mesure de la taille du conteneur, pas à un changement de scène.

## Ce qui coûtait cher

1. **Déplacement.** `syncGeometry` faisait un `querySelector` par arête et par frame, sur tout le document. À 5 000 nœuds le calcul (`moveNodes`) ne prenait que 4,7 ms ; le DOM en prenait environ 100 s. Le panoramique, lui, ne faisait qu'un `transform` et restait à 0,05 ms, sans commit React.
2. **Chaîne / DAG.** Chaque composante fortement connexe reconstruisait une `Map` de tous les identifiants. Une chaîne de 5 000 nœuds, soit 5 000 composantes, passait 1,8 s rien que là. La file des niveaux utilisait `Array.shift`.
3. **Layout du scénario mixte.** La validation parcourait les nœuds avec `Array.find` pour chaque extrémité, et `layoutDiagram` validait deux fois. Le contrôle de chevauchement comparait toutes les paires même quand le placement par couches n'en produisait aucune (38 ms à 5 000 nœuds).
4. **Premier rendu.** 5 000 nœuds et 6 000 arêtes produisaient 50 010 éléments SVG. Le zoom relançait une réconciliation dont le temps mur suivait cette taille (47 ms), alors que le travail React utile restait court.

## Optimisations retenues

Chacune est liée à une ligne du tableau.

- Index DOM des arêtes, invalidé par `data-geometry-token`, et mise à jour des seules arêtes incidentes au nœud déplacé. C'est le correctif du déplacement.
- Réutilisation de l'objet d'arête quand aucune extrémité ne bouge. `moveNodes` passe de 4,7 ms à 3,4 ms. Le contrat d'immutabilité ne change pas : il ne faut pas muter le résultat d'un layout.
- Une seule table d'ordre pour les composantes, et une file indexée pour les niveaux. La chaîne tombe de 2,2 s à 17 ms.
- Index des nœuds pendant la validation, et une seule validation dans `layoutDiagram`.
- Test de chevauchement par grille. S'il ne trouve rien, la réparation quadratique est sautée. Le tri d'ordre de peinture est conservé, donc l'ordre des nœuds ne change pas. S'il trouve un chevauchement, l'ancienne réparation puis l'empilement de secours restent en place.
- Au-delà de 200 nœuds, seuls les nœuds dont le rectangle coupe la fenêtre, et les arêtes qui touchent un nœud visible ou traversent la fenêtre, sont montés. La marge est de 0,75 écran. Le panoramique continue de bouger le groupe SVG sans React tant que l'écran reste dans cette marge ; au-delà, la fenêtre est recalculée.
- `EdgeView` et `NodeView` sont mémoïsés. Les clés d'identité du document sont mémoïsées pour qu'un zoom ne resérialise pas toutes les arêtes.
- `editor.exportSvg()` remonte toute la scène le temps de la sérialisation, puis revient à la fenêtre. `exportSvg(element)` reste un instantané de ce qui est monté.

## Écartés, faute de gain mesuré

- Regrouper les événements molette dans une frame d'animation. Après le culling, une frame de zoom est à 2 ms.
- Changer l'algorithme de réparation quand des nœuds se chevauchent vraiment. Le cas courant du placement par couches n'en a pas ; le chemin lent historique reste correct.
- Indexer `portPoint` / `edgeEnd`. Ce n'est pas sur le chemin mesuré (le déplacement d'un nœud et le zoom).
- Remplacer le SVG par un canvas. Le panoramique était déjà limité par un attribut `transform`.

## Limites et compromis

- **Fenêtre visible.** Un panoramique plus long que la marge peut découvrir un bord vide pendant le geste, puis se remplir dès que la vue sort de la zone montée ou au relâchement. `fitView` sur un graphe qui tient entier dans l'écran remonte tous les nœuds : l'action est alors aussi lourde que l'ancien rendu.
- **Export.** L'export complet passe par `EditorApi.exportSvg`. L'helper `exportSvg(element)` n'exporte que le DOM présent.
- **Clavier.** Le diagramme est un widget unique (`role="application"`, un seul `tabIndex={0}`). Les nœuds ont `tabIndex={-1}` pour éviter des milliers d'arrêts. Les flèches, `+` / `-`, Échap, Suppr et les raccourcis d'historique restent sur le SVG.
- **Erreurs.** Sans `onError`, un document invalide lève toujours `JsonFlowValidationError` pendant le rendu. Avec `onError`, le composant affiche une alerte et n'interrompt plus l'arbre.
- **jsdom.** Ces chiffres ne sont pas des images par seconde dans Chrome. Ils bornent le travail JavaScript. Le paint GPU n'est pas mesuré.
- **Mémoire.** Sans GC forcé, le tas mélange objets vivants et déchets. Le décompte d'éléments SVG est la mesure fiable : 50 010 → 172 à 5 000 nœuds dans une vue de 800×600.
