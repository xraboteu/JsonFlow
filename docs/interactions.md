# Interactions (React)

## Viewport

```tsx
const viewportRef = useRef<ViewportApi | null>(null);

<JsonFlow data={diagram} viewportRef={viewportRef} minZoom={0.2} maxZoom={4} />;

viewportRef.current?.zoomIn();
viewportRef.current?.zoomOut();
viewportRef.current?.panBy(20, 10);
viewportRef.current?.fitView();
viewportRef.current?.resetView();
```

- Molette : zoom
- Glisser le fond : pan
- Le zoom **ne recalcule pas** le layout

## Sélection

```tsx
// Non contrôlé
<JsonFlow data={diagram} defaultSelectedNodeId="api" onSelectionChange={setId} />

// Contrôlé
<JsonFlow data={diagram} selectedNodeId={id} onSelectionChange={setId} />
```

Les arêtes incidentes au nœud sélectionné sont surlignées (`data-highlighted`).

Clic fond / `Escape` : désélection. Clavier `+` / `-` : zoom.

Le JSON `data` n’est jamais muté.

## Export

```ts
import { exportDiagramJson } from "@jsonflowjs/core";
import { exportSvg } from "@jsonflowjs/react";

exportDiagramJson(diagram);
exportSvg(containerElement); // SVG autonome, sans <script>
```
