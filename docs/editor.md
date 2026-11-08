# Éditeur graphique

`JsonFlow` sépare le document, la sélection, le viewport, les gestes et le SVG. Un déplacement met à jour le DOM directement. React ne reconstruit le graphe qu'au relâchement du pointeur.

Le document reçu dans `data` n'est jamais muté. Pour garder un déplacement, l'hôte écrit les coordonnées absolues avec `withNodePositions`.

## Gestes

| Geste | Effet |
| --- | --- |
| Glisser un nœud | Déplace la sélection qui le contient, ou ce nœud seul |
| Clic | Sélectionne ce nœud |
| Ctrl ou Cmd + clic | Ajoute ou retire le nœud |
| Glisser le fond | Panoramique |
| Shift + glisser le fond | Sélection rectangulaire |
| Molette | Zoom autour du pointeur |
| Flèches | Pousse la sélection d'un pixel, ou d'un pas de grille |
| Shift + flèche | Cinq pas |
| + / - | Zoom |
| Ctrl ou Cmd + Z | Annule |
| Ctrl ou Cmd + Shift + Z, ou Ctrl + Y | Rétablit |
| Ctrl ou Cmd + A | Sélectionne tout |
| Glisser un port | Crée un lien vers le port relâché |
| Glisser une poignée de lien | Reconnecte cette extrémité |
| Suppr ou Retour arrière | Supprime le lien sélectionné |
| Échap | Efface la sélection |

`readOnly` bloque le déplacement, le clavier de déplacement, l'édition des liens et l'historique. La sélection, le zoom et le panoramique restent actifs. Les ports restent affichés. `connections={false}` laisse le déplacement et retire la création, la reconnexion et la suppression de liens.

`showGrid` dessine une grille dans le repère du diagramme. `snapToGrid` aligne le nœud sous le pointeur sur `gridSize` (20 par défaut) et applique le même décalage au reste de la sélection.

## Modes contrôlé et non contrôlé

```tsx
import { useRef, useState } from "react";
import {
  JsonFlow,
  withNodePositions,
  type Diagram,
  type EditorApi,
  type NodePositions,
} from "@jsonflowjs/react";

export function Editor({ diagram }: { diagram: Diagram }) {
  const editorRef = useRef<EditorApi | null>(null);
  const [doc, setDoc] = useState(diagram);
  const [selected, setSelected] = useState<readonly string[]>([]);

  return (
    <div style={{ height: 480 }}>
      <button type="button" onClick={() => editorRef.current?.undo()}>
        Annuler
      </button>
      <button type="button" onClick={() => editorRef.current?.fitView()}>
        Ajuster
      </button>
      <JsonFlow
        data={doc}
        editorRef={editorRef}
        selectedNodeIds={selected}
        onSelectedNodeIdsChange={setSelected}
        showGrid
        snapToGrid
        onPositionsChange={(positions: NodePositions) => {
          setDoc(withNodePositions(doc, positions));
        }}
      />
    </div>
  );
}
```

Sans `positions`, le composant garde les coordonnées. `onPositionsChange` reçoit la carte absolue de tous les nœuds et la raison (`drag`, `nudge`, `undo`, `redo`).

`positions` rend cette carte contrôlée : le composant n'écrit son état qu'après le retour de la prop. `defaultPositions` ne sert qu'au premier rendu.

`selectedNodeId` et `onSelectionChange` restent le mode simple, contrôlé quand `selectedNodeId` est fourni. `selectedNodeIds` a priorité et porte la sélection multiple. Le dernier id est le primaire (`data-selected`). Les arêtes incidentes à n'importe quel nœud sélectionné sont surlignées.

`onEditorEvent` publie `selectionchange`, `positionscommit`, `viewportchange`, `historychange`, `edgecreate`, `edgedelete`, `edgereconnect`, `connectionreject` et `graphchange`. Le détail des liens est dans [connections.md](connections.md). L'hôte enregistre le graphe sur `graphchange`.

## Viewport

`viewportRef` et `editorRef` reçoivent le même objet. Il expose `zoomIn`, `zoomOut`, `panBy`, `fitView`, `resetView`, `getViewport` et `setViewport`. `editorRef` ajoute `undo`, `redo`, `canUndo`, `canRedo`, `getPositions`, `getSelection`, `selectAll`, `nudge`, `getEdges`, `connect`, `disconnect`, `reconnect` et `exportSvg`.

Le panoramique au pointeur notifie `onViewportChange` au relâchement. `panBy`, la molette et les raccourcis notifient tout de suite. `getViewport()` reste à jour pendant le geste. Le zoom ne relance pas le layout.

Le SVG est le seul arrêt de tabulation. Les flèches agissent sur la sélection déjà active. Au-delà de 200 nœuds, le DOM ne contient que la fenêtre visible et une marge : `exportSvg()` sur l'API éditeur sérialise tout le graphe, alors que `exportSvg(element)` n'exporte que les éléments montés. Le détail des props, types et événements est dans [api.md](api.md). Les mesures sont dans [performance/report.md](performance/report.md).
