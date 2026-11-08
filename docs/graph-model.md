# Modèle de graphe

Contrat public de `@jsonflowjs/core`. Tous les champs ajoutés après la 0.2.0 sont optionnels. Un diagramme valide en 0.1.2 ou en 0.2.0 reste valide, et le layout automatique (aucun `x`/`y`, aucun `groups`) garde ses coordonnées.

Core ne dépend pas de React. Il ne définit aucun type Terraform, SQL ou Cosmos DB. `data` est opaque.

## Document

```ts
interface Diagram {
  direction?: "TB" | "LR" | "RL" | "BT";
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  groups?: DiagramGroup[];
  data?: Record<string, unknown>;
}
```

## Identifiants

- `node.id` est obligatoire, non vide, unique dans son diagramme.
- `edge.id` est optionnel. S’il est présent, il est non vide et unique.
- `normalizeDiagram` et `parseDiagram` conservent les ids explicites. Un id manquant reçoit `e` + index, puis `e` + index + `_` + n tant que le candidat est déjà pris. L’ordre des arêtes ne réécrit jamais un id explicite.
- Les ids d’un `subgraph` sont un autre espace : ils peuvent répéter ceux du parent.

## Nœuds

`type` est une chaîne libre. Les noms `default`, `service`, `database`, `queue`, `circle` et `group` sont des formes du renderer React. Un autre nom est valide dans Core et sert de clé à `nodeRenderers`.

`lines`, `style`, `width` et `height` restent ceux de la 0.2.0. `width` et `height`, s’ils sont présents, sont des nombres finis strictement positifs.

## Ports

```ts
interface DiagramPort {
  id: string;
  side: "top" | "right" | "bottom" | "left";
  position?: number; // [0, 1]
  kind?: "input" | "output" | "bidirectional";
  type?: string;
}
```

Sans `kind`, le port est seulement un point d’ancrage. Avec `kind`, une arête orientée doit partir d’un port `output` ou `bidirectional` et arriver sur un port `input` ou `bidirectional`.

`type`, s’il est présent, est une chaîne non vide. Core ne la compare pas. `validateConnection` peut l'exiger via `requireMatchingPortTypes`, et une `connectionRule` peut la lire. Voir [connections.md](connections.md).

## Connexions

```ts
interface DiagramEdge {
  id?: string;
  from: string;
  to: string;
  fromPort?: string;
  toPort?: string;
  label?: string;
  type?: "solid" | "dashed";
  directed?: boolean;
  style?: Record<string, string | number>;
  data?: Record<string, unknown>;
}
```

`directed` absent ou `true` : arête orientée, flèche en SVG. `directed: false` : pas de flèche, et le `kind` des ports n’est pas contrôlé. `from` et `to` restent les deux extrémités.

## Positions

`x` et `y` vont ensemble. Les deux sont des nombres finis, ou aucun des deux. Le layout ne déplace pas un nœud qui les a. Il ne modifie pas l’objet passé par l’hôte. `withNodePositions` renvoie un nouveau document ; `moveNodes` déplace un layout déjà calculé et reroute les arêtes sans relancer le placement automatique.

Les nœuds sans position, dans un diagramme qui en a d’autres, sont layoutés entre eux puis placés à droite des nœuds épinglés. Le détail est dans [layout.md](layout.md).

## Métadonnées

`data` peut être posé sur le document, un nœud, une arête ou un groupe. C’est un objet simple, copié de façon superficielle par `normalizeDiagram`. Les fonctions disparaissent à l’export JSON. Core ne lit pas les clés.

## Groupes

```ts
interface DiagramGroup {
  id: string;
  label?: string;
  parentId?: string;
  data?: Record<string, unknown>;
}
```

- Sans `diagram.groups`, `node.group` est une étiquette libre et ne crée pas de cadre.
- Avec `diagram.groups`, chaque `node.group` doit citer un id de ce tableau.
- `parentId` cite un autre groupe. Les cycles sont rejetés.
- Le layout ajoute `LayoutResult.groups` : le rectangle englobe les nœuds du groupe et ceux des descendants. `nodeIds` ne liste que les membres directs. Un groupe sans nœud n’a pas de rectangle.
- `node.type === "group"` reste une forme visuelle. Ce n’est pas un `DiagramGroup`.

## Sous-graphes

`node.subgraph` est un `Diagram` complet. Il est validé et normalisé avec le parent. Le layout du parent ne le place pas. Le renderer pose `data-has-subgraph="true"` sur le nœud. L’hôte qui veut l’afficher monte un second `JsonFlow` avec ce document.

Une référence circulaire d’objet est rejetée. Le JSON ne peut pas en contenir.

## Sérialisation

```ts
validateDiagram(diagram);          // affirme, ou JsonFlowValidationError
const copy = normalizeDiagram(diagram);
const json = exportDiagramJson(diagram, true);
const back = parseDiagram(json);   // chaîne ou valeur déjà parsée
```

`parseDiagram` lève `JsonFlowValidationError` si le JSON est illisible ou si le document est structurellement invalide. `issues` contient les messages. Les messages historiques (`nodes must be an array`, `Duplicate node id`, `unknown node`, `lines must be an array of strings`, port inconnu) sont inchangés au premier niveau.

`JsonFlowValidationError` est une `Error`. `issues` est le tableau brut.

## Layout et rendu

```ts
const result = layoutDiagram(diagram, {
  gap: 70,
  nodeGap: 70,
  padding: 32,
  measuredSizes: { a: { width: 220, height: 140 } },
  routing: "orthogonal", // ou "straight"
});
```

`result.nodes` et `result.edges` ont des coordonnées et des points. `result.groups` n’est présent que si le document a déclaré `groups`.

`<JsonFlow data={diagram} />` consomme le même document. Les renderers, le thème et le viewport ne font pas partie du JSON.

## Ce que ce contrat ne fait pas

- Il ne déplace pas un nœud sous le pointeur. L’hôte met `x` et `y` à jour.
- Il ne dessine pas le sous-graphe à l’intérieur du nœud.
- Il ne garantit pas un routage sans croisement.
- Il n’interprète pas `data`.
