# API publique

JsonFlow n'expose pas de hook d'état. L'intégration se fait par le composant `JsonFlow`, les refs impératives et les callbacks. Les fonctions de modèle sont réexportées depuis `@jsonflowjs/react` et vivent dans `@jsonflowjs/core`.

## Composant

```tsx
import { JsonFlow, type Diagram } from "@jsonflowjs/react";

export function View({ diagram }: { diagram: Diagram }) {
  return (
    <div style={{ height: 480 }}>
      <JsonFlow data={diagram} />
    </div>
  );
}
```

`data` n'est jamais muté. Un document invalide lève `JsonFlowValidationError` pendant le rendu. Passer `onError` affiche une alerte à la place et appelle le callback.

### Props

| Prop | Rôle |
| --- | --- |
| `data` | Document : nœuds, arêtes, direction, groupes |
| `theme` | Surcharge partielle de `lightTheme` |
| `className`, `style` | Posés sur le conteneur |
| `nodeRenderers` | `type` du nœud → composant React. `data` reste opaque |
| `readOnly` | Bloque le déplacement, le clavier de déplacement, les liens et l'historique |
| `connections` | Création, reconnexion et suppression de liens. Défaut `true`. Ignoré si `readOnly` |
| `connectionPolicy`, `connectionRules`, `connectionDirected` | Validation structurelle, prédicats de l'hôte, sens des nouveaux liens |
| `routing` | `"orthogonal"` (défaut) ou `"straight"` |
| `measuredSizes` | Tailles mesurées, transmises au layout sans DOM dans Core |
| `showGrid`, `snapToGrid`, `gridSize` | Grille visuelle et accrochage. Pas par défaut : 20 |
| `minZoom`, `maxZoom`, `zoomStep` | 0,2, 4 et 0,15 par défaut |
| `positions`, `defaultPositions`, `onPositionsChange` | Carte absolue contrôlée ou interne |
| `selectedNodeId`, `onSelectionChange` | Sélection simple |
| `selectedNodeIds`, `defaultSelectedNodeIds`, `onSelectedNodeIdsChange` | Sélection multiple. Prioritaire sur le mode simple |
| `onNodeClick` | Nœud positionné après le clic |
| `onViewportChange` | Viewport après un zoom, un panoramique validé ou un appel d'API |
| `onEditorEvent` | Tous les événements ci-dessous |
| `onKeyDown` | Avant les raccourcis internes. `preventDefault` les inhibe |
| `onError` | Reçoit l'erreur de layout au lieu de la laisser remonter |
| `viewportRef`, `editorRef` | Même objet impératif |

Les callbacks et l'objet `data` doivent rester stables quand leur contenu ne change pas. Un objet `positions` ou `nodeRenderers` recréé à chaque rendu relance le placement ou le dessin.

## Refs

`EditorApi` étend `ViewportApi`.

| Méthode | Effet |
| --- | --- |
| `zoomIn`, `zoomOut` | Multiplie l'échelle en conservant la translation, dans les bornes `minZoom` / `maxZoom` |
| `panBy(dx, dy)` | Translation en pixels écran |
| `fitView`, `resetView` | Ajuste le contenu, ou revient à l'échelle 1 et à l'origine |
| `getViewport`, `setViewport` | `{ scale, tx, ty }` |
| `undo`, `redo`, `canUndo`, `canRedo` | Historique des positions et des liens |
| `getPositions` | Coordonnées absolues du layout courant |
| `getSelection`, `selectAll`, `nudge(dx, dy)` | Sélection et déplacement clavier |
| `getEdges` | Arêtes affichées, y compris les éditions pas encore réécrites par l'hôte |
| `connect`, `disconnect`, `reconnect` | Retournent `false` si l'édition est refusée ou bloquée |
| `exportSvg` | SVG de tout le graphe, y compris hors de la fenêtre |

```tsx
const editorRef = useRef<EditorApi | null>(null);
<JsonFlow data={diagram} editorRef={editorRef} />;
editorRef.current?.exportSvg();
```

L'identité de cet objet ne change pas lors d'un zoom. `exportSvg(element)`, exporté à côté du composant, sérialise le SVG déjà dans le DOM : sur un grand graphe il ne contient que la fenêtre montée.

## Événements

`onEditorEvent` reçoit un `JsonFlowEvent`.

| `type` | Contenu |
| --- | --- |
| `selectionchange` | `nodeIds`, `primaryId` |
| `positionscommit` | `positions`, `movedIds`, `reason` (`drag`, `nudge`, `undo`, `redo`) |
| `viewportchange` | `viewport`, `reason` (`wheel`, `pan`, `api`, `keyboard`) |
| `historychange` | `canUndo`, `canRedo` |
| `edgecreate` | `edge`, `edges` |
| `edgedelete` | `edgeId`, `edge`, `edges` |
| `edgereconnect` | `edgeId`, `previous`, `edge`, `endpoint`, `edges` |
| `connectionreject` | `draft`, `issues`, `endpoint` optionnel |
| `graphchange` | `reason` (`create`, `delete`, `reconnect`, `undo`, `redo`), `edges`, `diagram` |

`onPositionsChange` et `onSelectionChange` restent les formes courtes de `positionscommit` et de la sélection.

## Rendu de nœud

`NodeRenderer` reçoit `NodeRendererProps` : `id`, `label`, `data`, `selected`, `width`, `height`, `ports`, `node`, `theme`, `onClick`. Le composant est dessiné dans un repère déjà translaté à l'origine du nœud. Il doit être une fonction composant : `JsonFlow` le monte avec `createElement`, donc `memo` s'applique.

`JsonFlowTheme` porte `background`, `nodeFill`, `nodeStroke`, `text`, `edge`, `groupFill`, et en option `selectionStroke`, `highlightEdge`, `gridStroke`. `lightTheme` et `darkTheme` sont exportés.

## Types et fonctions de modèle

Réexportés par `@jsonflowjs/react` et `@jsonflowjs/core` :

- Documents : `Diagram`, `DiagramNode`, `DiagramEdge`, `DiagramGroup`, `DiagramPort`, `Direction`, `NodeType`, `EdgeType`, `PortKind`, `PortSide`
- Layout : `LayoutResult`, `PositionedNode`, `PositionedEdge`, `PositionedGroup`, `LayoutOptions`, `RoutingMode`
- Liens : `connectNodes`, `disconnectNodes`, `reconnectNodes`, `validateConnection`, et les types `ConnectionCandidate`, `ConnectionIssue`, `ConnectionPolicy`, `ConnectionRule`, `ConnectionRuleContext`, `ConnectionValidation`, `ReconnectPatch`
- Positions : `moveNodes`, `withNodePositions`, `NodePositions`
- Document : `parseDiagram`, `normalizeDiagram`, `exportDiagramJson`, `ensureEdgeIds`, `validateDiagram`, `JsonFlowValidationError`

`parseDiagram` valide et normalise. `exportDiagramJson` n'écrit ni les fonctions ni les renderers. `withNodePositions` retourne un nouveau document ; les nœuds absents de la carte gardent leur objet.

Le placement, les ports et les groupes sont décrits dans [graph-model.md](graph-model.md), [ports-and-edges.md](ports-and-edges.md), [connections.md](connections.md) et [layout.md](layout.md).

## Grands graphes

À partir de 200 nœuds, le SVG ne monte que la géométrie qui coupe la vue, plus une marge de 0,75 écran. Le panoramique bouge cette scène par un `transform`. Les nœuds hors marge apparaissent quand la vue sort de la zone montée, ou au relâchement. Le layout, la sélection, l'historique et `exportSvg()` voient toujours le graphe complet.

## Exemples

Le playground (`apps/playground`) contient un visualiseur en lecture seule, l'éditeur, un graphe dont la règle métier refuse de relier un port `event` à un port `command`, et un graphe de 1 000 nœuds. Le banc reproductible est `npm run bench`, documenté dans [performance/report.md](performance/report.md).
