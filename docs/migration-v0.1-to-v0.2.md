# Migration v0.1.x → v0.2.0

## Compatible sans changement

```ts
import { JsonFlow, type Diagram } from "@jsonflowjs/react";
import { validateDiagram, layoutDiagram } from "@jsonflowjs/core";

validateDiagram(diagram);
layoutDiagram(diagram);
<JsonFlow data={diagram} />;
```

Les diagrammes valides en 0.1.2 restent valides.

## Changements comportementaux

| Sujet | v0.1 | v0.2 |
|-------|------|------|
| `node.type` inconnu | rejeté | **autorisé** (custom nodes) |
| Routage d’arêtes | ligne centre→centre | orthogonal par défaut (ports / bords) |
| `PositionedNode.ports` | absent | toujours un tableau (éventuellement vide) |
| `layoutDiagram` | 1 argument | 2e argument optionnel `LayoutOptions` |

## Nouvelles APIs optionnelles

- Core : `ports`, `fromPort`/`toPort`, `data`, `exportDiagramJson`, `normalizeDiagram`, `LayoutOptions`
- React : `nodeRenderers`, viewport (`viewportRef`), sélection contrôlée, `exportSvg`

## Exemple ERD générique (sans SQL dans Core)

Voir `apps/playground` exemple **relational** et `docs/architecture.md`.
