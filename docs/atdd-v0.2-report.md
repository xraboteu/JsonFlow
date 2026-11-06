# Rapport ATDD — JsonFlowJS v0.2.0

## Méthode

1. Spécifications Gherkin dans `specs/features/`
2. Tests exécutables Vitest (Core + React) et Playwright (playground)
3. Implémentation minimale → vert
4. Non-régression + perf séparée

## Scénarios obligatoires

| # | Scénario | Couverture |
|---|----------|------------|
| 1 | Chargement diagramme v0.1.2 | `atdd-v02.test.ts` + fixture |
| 2 | Ports valides | `atdd-v02.test.ts` |
| 3 | Port inexistant rejeté | `atdd-v02.test.ts` |
| 4 | Custom node | `atdd-v02.test.tsx` |
| 5 | Dimensions variables sans overlap | `atdd-v02.test.ts` |
| 6 | Relation ports précis | `atdd-v02.test.ts` |
| 7 | Multi-relations | `atdd-v02.test.ts` |
| 8 | Auto-relation | `atdd-v02.test.ts` |
| 9 | Graphe cyclique | `atdd-v02.test.ts` |
| 10 | Graphe déconnecté | `atdd-v02.test.ts` |
| 11 | Zoom | `atdd-v02.test.tsx` |
| 12 | Pan | `atdd-v02.test.tsx` |
| 13 | Fit View | `atdd-v02.test.tsx` |
| 14 | Sélection contrôlée | `atdd-v02.test.tsx` |
| 15 | Surbrillance relations | `atdd-v02.test.tsx` |
| 16 | Export JSON | `atdd-v02.test.ts` |
| 17 | Export SVG | `atdd-v02.test.tsx` |
| 18 | Diagramme vide | `atdd-v02.test.ts` |
| 19 | 100 nœuds | `performance.test.ts` |
| 20 | 500 nœuds | `performance.test.ts` |
| 21 | Thème | `atdd-v02.test.tsx` |
| 22 | Clavier | `atdd-v02.test.tsx` |

## Specs Gherkin

- `specs/features/compatibility-v012.feature`
- `specs/features/ports.feature`
- `specs/features/custom-nodes.feature`
- `specs/features/layout-sizing.feature`
- `specs/features/cycles-and-edges.feature`
- `specs/features/interactions.feature`
- `specs/features/export.feature`
- `specs/features/performance.feature`
- `specs/features/theme.feature`

## Performance (baseline locale indicative)

Mesurée via `performance.test.ts` (budgets CI : 100 nœuds &lt; 250 ms, 500 nœuds &lt; 2000 ms total validate+layout).

Exemple local (Node 22, Windows) :

| Nœuds | validate | layout | total |
|------:|---------:|-------:|------:|
| 100 | ~0.6 ms | ~3.5 ms | ~4 ms |
| 500 | ~3 ms | ~11 ms | ~14 ms |

## Résultat suite

- Core : 21 tests verts (dont 2 perf)
- React : 11 tests verts
- Playground E2E Playwright : scénario zoom/sélection vert
- `npm run typecheck` / `npm test` / `npm run build` : OK

## Commandes de vérification

```bash
npm ci
npm run typecheck
npm test
npm run build
```
