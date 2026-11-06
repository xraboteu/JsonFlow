# Architecture JsonFlowJS 0.2

## Packages

| Package | Rôle |
|---------|------|
| `@jsonflowjs/core` | Modèle JSON, validation, graphe/SCC, layout, ports, routage, export JSON |
| `@jsonflowjs/react` | Rendu SVG, custom nodes, viewport (zoom/pan/fit), sélection, export SVG |
| `@jsonflowjs/playground` | Démo interactive + E2E Playwright |

## Principes

- **JSON-first** : le diagramme est un document déclaratif (`Diagram`).
- **Core sans UI** : aucune dépendance React/DOM. Les dimensions mesurées sont injectées via `LayoutOptions.measuredSizes`.
- **Données opaques** : `node.data` transporte le métier applicatif (ex. champs d’entité) sans types SQL dans Core.
- **Compatibilité** : les diagrammes v0.1.2 restent valides ; les nouvelles propriétés sont optionnelles.

## Flux

```
Diagram JSON → validateDiagram → layoutDiagram (SCC + couches + ports + routage)
                                      ↓
                               LayoutResult
                                      ↓
                         JsonFlow (SVG + viewport + sélection)
```

## Frontière SQL / ERD

CSharpDataGenerator (ou toute app) mappe son modèle relationnel vers `DiagramNode` + `data` + `ports` + `DiagramEdge`. Core ne connaît pas `Table`, `ForeignKey` ni `DatabaseSchema`.
