# Audit JsonFlowJS — moteur graphique générique

Date : 8 novembre 2026. Périmètre : dépôt `xraboteu/JsonFlow` à la version de travail 0.2.0 (`@jsonflowjs/core`, `@jsonflowjs/react`, playground). Aucune version npm n’est modifiée par cet audit.

Objectif : dire ce que le moteur sait déjà faire, ce qui manque pour le réutiliser dans Terraform Studio, CSharpDataGenerator et d’autres hôtes, et quelles évolutions sont justifiées. Une fonctionnalité déjà présente n’est pas réécrite.

## 1. Cartographie

| Zone | Rôle |
|------|------|
| `packages/core` | Modèle, validation, composantes fortement connexes, layout, ports, routage, export JSON. Aucune dépendance React ni DOM. |
| `packages/react` | Rendu SVG, nœuds personnalisés, viewport, sélection, export SVG. Dépend de `@jsonflowjs/core` et de React en peer dependency. |
| `apps/playground` | Démos et un scénario Playwright. |
| `specs/features` | Spécifications Gherkin. Elles ne sont pas exécutées par Cucumber : les tests Vitest en sont la traduction. |
| `docs` | Architecture, ports, layout, interactions, nœuds personnalisés, migration 0.1 → 0.2. |

Core n’importe ni React, ni React Flow, ni Terraform, ni SQL, ni Cosmos DB. Le playground parle d’entités et de clés étrangères uniquement dans des données opaques (`node.data`, `node.lines`).

## 2. Fonctionnalités déjà présentes

### `@jsonflowjs/core`

- Document `Diagram` : `direction` optionnelle (`TB`, `LR`, `RL`, `BT`), `nodes`, `edges`.
- Nœud : `id` obligatoire et unique, `label` obligatoire, `type` libre (les noms intégrés `default`, `service`, `database`, `queue`, `circle`, `group` ne sont pas une liste fermée), `width`, `height`, `lines`, `style`, `group` (chaîne libre), `ports`, `data`.
- Port : `id` unique dans le nœud, `side` (`top`, `right`, `bottom`, `left`), `position` dans `[0, 1]`.
- Arête : `from`, `to`, `fromPort`, `toPort`, `label`, `type` (`solid` ou `dashed` au niveau du type TypeScript), `style`, `id` optionnel.
- `validateDiagram` : forme du document, ids de nœuds, labels, ports, références d’arêtes et de ports, `data` objet sur les nœuds.
- `layoutDiagram` : layout déterministe, `measuredSizes` injectées par l’hôte, `gap`, `nodeGap`, `padding`, routage `orthogonal` ou `straight`.
- `normalizeDiagram` et `exportDiagramJson` : copie JSON sans fonctions. Un id d’arête manquant devient `e` suivi de l’index.
- Géométrie : tailles par défaut (150×64, cercle 72×72, hauteur qui grandit avec `lines`), détection de chevauchement.
- SCC (Tarjan) et niveaux du DAG condensé.

### `@jsonflowjs/react`

- `<JsonFlow data={diagram} />` produit un SVG avec `role="img"`.
- Formes par défaut selon `type`. Un `nodeRenderers[type]` remplace le rendu. Le renderer n’est pas sérialisé.
- Viewport : molette, pan du fond, `zoomIn`, `zoomOut`, `panBy`, `fitView`, `resetView`, bornes `minZoom` / `maxZoom`. Le zoom ne relance pas le layout.
- Sélection contrôlée ou non, surbrillance des arêtes incidentes, Escape, `+` et `-`.
- Le document `data` n’est pas muté.
- `exportSvg` retire les balises `script` et les URL `javascript:`.
- Thèmes clair et sombre.

### Interactions absentes, volontairement hors de cet incrément

Le rendu ne déplace pas les nœuds. Le document est contrôlé par l’hôte : pour persister une position, l’hôte écrit `x` et `y` dans le JSON. Un drag interne entrerait en conflit avec le pan et couplerait l’édition au renderer. Ce n’est pas un écart du modèle.

Le sous-graphe n’est pas dessiné comme un second canvas. L’hôte lit `node.subgraph` et monte un autre `JsonFlow` s’il le souhaite. Le nœud expose `data-has-subgraph` quand un sous-graphe est présent.

## 3. Modèle JSON actuel

```ts
interface Diagram {
  direction?: "TB" | "LR" | "RL" | "BT";
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

interface DiagramNode {
  id: string;
  label: string;
  type?: string;
  width?: number;
  height?: number;
  group?: string;
  lines?: string[];
  style?: Record<string, string | number>;
  ports?: DiagramPort[];
  data?: Record<string, unknown>;
}

interface DiagramPort {
  id: string;
  side: "top" | "right" | "bottom" | "left";
  position?: number;
}

interface DiagramEdge {
  id?: string;
  from: string;
  to: string;
  fromPort?: string;
  toPort?: string;
  label?: string;
  type?: "solid" | "dashed";
  style?: Record<string, string | number>;
}
```

Les positions n’existent qu’après layout, sur `PositionedNode`. Elles ne reviennent pas dans le document. `group` n’est ni validé ni lu par le layout. Un port n’a pas de sens entrée ou sortie : « input » n’est qu’un id choisi par l’appelant. Toute arête est orientée. `data` n’existe que sur le nœud. Il n’y a pas de fonction `parseDiagram` : la validation est une assertion, la désérialisation est laissée à `JSON.parse` sans contrat unique.

## 4. Algorithmes de layout

`layoutDiagram` (`packages/core/src/layout.ts`) :

1. Valide le document.
2. Calcule les composantes fortement connexes (Tarjan, ordre des ids d’entrée). Les auto-boucles ne créent pas une composante multi-nœuds.
3. Condense le graphe et attribue un niveau topologique à chaque composante.
4. Place chaque composante en grille compacte, axe principal selon `LR`/`RL` ou `TB`/`BT`.
5. Écarte les chevauchements résiduels en poussant le nœud le plus bas.
6. Miroir pour `RL` et `BT`.
7. Si un chevauchement subsiste, empile tous les nœuds sur une colonne.
8. Route les arêtes.

Routage (`routing.ts`) : orthogonal (deux coudes) ou droit. Les extrémités suivent `fromPort` / `toPort`, sinon le milieu du côté qui fait face à l’autre nœud. Les arêtes parallèles sont décalées. Une auto-boucle sort par la droite. `avoidNodeCenters` ne modifie pas le chemin : l’évitement global des croisements n’est pas garanti (déjà documenté dans `docs/ports-and-edges.md`).

Taille d’un nœud : `measuredSizes[id]`, sinon `width` / `height`, sinon le défaut.

Le layout est déterministe pour une entrée donnée. Il ne lit pas le DOM.

## 5. Extension

Déjà utilisables par un hôte :

- `node.type` arbitraire et `nodeRenderers`.
- `node.data` opaque. Core ne définit pas `Table`, `ForeignKey` ni `SqlColumn`.
- `measuredSizes` pour injecter une mesure faite par l’hôte.
- `style` de nœud et d’arête.
- Thème partiel fusionné sur le thème clair.
- `routing`, `gap`, `nodeGap`, `padding`.

Limites d’extension constatées : pas de métadonnées d’arête ni de document, pas de groupe structuré, pas de sous-graphe, pas de position réinjectable, pas de sens de port, pas de connexion non orientée, ids d’arêtes instables en cas de collision avec `e0`, `e1`, etc.

## 6. Performance

Budgets de `performance.test.ts` (validate + layout, Node 22 en CI) : 100 nœuds sous 250 ms, 500 nœuds sous 2 000 ms. Le rapport ATDD 0.2 cite un ordre de grandeur local bien en dessous (environ 4 ms et 14 ms).

Limites structurelles, inchangées ici :

- La résolution finale des chevauchements est quadratique.
- Le test de non-chevauchement complet l’est aussi. À 500 nœuds, le test ne vérifie qu’un préfixe de 80 nœuds.
- Le routage orthogonal ne cherche pas un plus court chemin ni un dessin sans croisement. `avoidNodeCenters` est un no-op.
- Chaque changement de `data`, de `measuredSizes` ou de `routing` relance un layout complet. Le zoom ne le fait pas.
- Les marqueurs SVG utilisent des ids fixes (`jsonflow-arrow`). Deux diagrammes dans la même page partagent ces ids. Préexistant, non traité ici.
- Aucun virtualisation : tous les nœuds et toutes les arêtes sont dans le SVG.

Ces limites restent acceptables pour des diagrammes d’architecture de quelques centaines de nœuds. Elles ne justifient pas un nouveau moteur de layout dans cet incrément.

## 7. Tests et couverture

Aucun rapporteur de couverture (c8, istanbul, `@vitest/coverage-v8`) n’est configuré. La couverture est celle des scénarios, pas un pourcentage de lignes.

| Suite | Scénarios |
|-------|-----------|
| `packages/core/src/atdd-v02.test.ts` | 21 tests : compatibilité 0.1.2, ports, tailles, cycles, données opaques, export, `lines`. |
| `packages/core/src/performance.test.ts` | 2 budgets (100 et 500 nœuds). |
| `packages/react/src/atdd-v02.test.tsx` | 11 tests : SVG, renderer, zoom, pan, fit, sélection, clavier, thème, export SVG. |
| `apps/playground/e2e/playground.spec.ts` | 1 parcours Playwright. |

Trous laissés en l’état, parce qu’ils ne bloquent pas le contrat générique : pas de test dédié aux directions `RL` et `BT`, pas de test du no-op `avoidNodeCenters`, les fichiers `.feature` ne sont pas branchés sur un exécuteur Gherkin.

Trous comblés par les tests de cet incrément : ids d’arêtes, sens des ports, arêtes non orientées, positions explicites, métadonnées, groupes, sous-graphes, parse JSON, graphes invalides, compatibilité du schéma 0.1.2 et des coordonnées de référence du layout automatique.

Coordonnées de référence mesurées avant modification, diagramme `v012Architecture`, direction `LR`, options par défaut :

| Id | x | y | width | height |
|----|---|---|-------|--------|
| api | 32 | 32 | 150 | 64 |
| queue | 252 | 32 | 150 | 64 |
| worker | 472 | 32 | 150 | 64 |
| db | 692 | 32 | 150 | 64 |

Les ids normalisés des trois arêtes sans id sont `e0`, `e1`, `e2`.

## 8. Écarts et décisions

| Besoin | Constat | Décision |
|--------|---------|----------|
| Ids stables de nœuds | Déjà obligatoires et uniques. | Conservé. |
| Ids stables de connexions | Optionnels. `normalizeDiagram` assigne `e${index}`, ce qui peut dupliquer un id explicite `e0`. Les doublons explicites ne sont pas rejetés. | Valider l’unicité. Assigner un id manquant sans réutiliser un id déjà pris. Ne pas rendre `id` obligatoire : les schémas 0.1.2 n’ont pas d’id d’arête. |
| Nœuds typés et personnalisables | Déjà en place (`type` ouvert, `nodeRenderers`, `data`). | Conservé. |
| Ports d’entrée et de sortie | Le port est géométrique. Le nom `in` / `out` n’a pas de sémantique. | Ajouter `kind` optionnel : `input`, `output`, `bidirectional`. Sans `kind`, le comportement actuel reste valide. Une arête orientée ne peut pas partir d’un port `input` ni arriver sur un port `output`. |
| Connexions orientées et non orientées | Toutes les arêtes sont orientées et le SVG met toujours une flèche. | Ajouter `directed?: boolean`. L’absence signifie orienté, donc les diagrammes existants gardent leur flèche. |
| Positions explicites et persistantes | Absentes du document. | Ajouter `x` et `y` optionnels, tous les deux ou aucun. Le layout ne déplace pas un nœud qui a les deux. Les nœuds sans position sont layoutés entre eux puis placés à droite du cadre des nœuds épinglés. |
| Métadonnées métier | `data` sur le nœud seulement. | Ajouter `data` optionnel sur le document, l’arête et le groupe. Core ne l’interprète pas. |
| Groupes | `node.group` est une chaîne ignorée. `type: "group"` n’est qu’une forme visuelle. | Ajouter `diagram.groups` optionnel. Sans ce tableau, `node.group` reste une étiquette opaque. Avec le tableau, `node.group` doit citer un groupe. Les groupes peuvent s’imbriquer via `parentId`. Le layout calcule un cadre, il ne reflow pas les nœuds selon le groupe. |
| Sous-graphes | Absents. | Ajouter `node.subgraph?: Diagram`, validé et normalisé récursivement, dans son propre espace d’ids. Le layout parent ne le place pas. |
| Sérialisation | Export seulement. | Ajouter `parseDiagram` (chaîne JSON ou valeur déjà parsée) qui valide puis normalise. |
| Validation structurelle | Incomplète sur les ids d’arêtes, le type d’arête, les dimensions, les groupes. | Étendre `validateDiagram` sans changer les messages déjà couverts par les tests 0.2. |
| Rétrocompatibilité | Les champs nouveaux sont optionnels. Le chemin de layout sans `x`/`y` et sans `groups` reste celui de la 0.2. | Les coordonnées de référence ci-dessus sont verrouillées par un test. |

Hors périmètre, déjà couvert ou trop couplé : réécrire le layout SCC, le routage orthogonal, les renderers, le viewport, la sélection, l’export SVG, le drag de nœuds, un viewer de sous-graphe, toute dépendance React dans Core, tout type Terraform, SQL ou Cosmos DB, React Flow, un changement de version npm, une publication.

Le contrat public qui résulte de ces décisions est décrit dans `docs/graph-model.md`. Les scénarios d’acceptation sont dans `specs/features/graph-model.feature`.
