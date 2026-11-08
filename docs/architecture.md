# Architecture JsonFlowJS 0.2

## Packages

| Package | Rôle |
|---------|------|
| `@jsonflowjs/core` | Modèle JSON, validation, graphe/SCC, layout, ports, routage, validation de connexions, export JSON |
| `@jsonflowjs/react` | Rendu SVG, éditeur (déplacement, sélection, liens, viewport, historique), export SVG |
| `@jsonflowjs/playground` | Démo interactive + E2E Playwright |

## Principes

- **JSON-first** : le diagramme est un document déclaratif (`Diagram`).
- **Core sans UI** : aucune dépendance React/DOM. Les dimensions mesurées sont injectées via `LayoutOptions.measuredSizes`.
- **Données opaques** : `node.data` transporte le métier applicatif (ex. champs d’entité) sans types SQL dans Core.
- **Compatibilité** : les diagrammes v0.1.2 restent valides ; les nouvelles propriétés sont optionnelles.

## Flux

```
Diagram JSON → validateDiagram → layoutDiagram
                                      ↓
                               LayoutResult
                                      ↓
            positions locales (moveNodes, sans relancer le layout)
                                      ↓
                         JsonFlow (SVG + gestes + viewport + sélection)
```

## Frontière métier

CSharpDataGenerator, Terraform Studio ou toute autre app mappe son modèle vers `Diagram`. Core ne connaît ni `Table`, ni `ForeignKey`, ni ressource Terraform, ni conteneur Cosmos DB.

Le contrat du document (ids, ports `kind`, arêtes `directed`, positions `x`/`y`, `groups`, `subgraph`, `data`, `parseDiagram`) est décrit dans [le modèle de graphe](graph-model.md). L’audit qui justifie ces champs est dans [docs/audit](audit/2026-11-08-moteur-generique.md).

`@jsonflowjs/core` ne dépend pas de React. Le rendu ne dépend pas de React Flow. `validateConnection` et les règles passées par l'hôte portent la compatibilité des liens. Core ne connaît toujours ni table, ni ressource Terraform, ni schéma de base.
