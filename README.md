# JsonFlow

**JsonFlow** is a lightweight JSON-first diagramming engine for React. Define nodes, edges and layout direction as structured data and render clean SVG diagrams without learning a diagram DSL.

## v0.2

- Custom React node renderers (`nodeRenderers`) with opaque `data`
- Generic ports and port-anchored edges
- Dynamic node sizing + measured sizes injection
- Optional `lines` on nodes for multi-line secondary content
- SCC-aware layout (cycles, self-loops, disconnected graphs)
- Orthogonal edge routing
- Zoom, pan, fit view, reset view
- Éditeur : déplacement, sélection multiple et rectangulaire, grille, snap, undo/redo, lecture seule
- Connexions : ports, glisser-déposer, validation extensible, cycles configurables, undo/redo
- Controlled/uncontrolled selection + edge highlighting
- Export JSON / SVG
- ATDD specs under `specs/features/` and docs under `docs/`

## Usage

```tsx
import { JsonFlow, type Diagram } from "@jsonflowjs/react";

const diagram: Diagram = {
  direction: "LR",
  nodes: [
    { id: "api", label: "API", type: "service" },
    {
      id: "db",
      label: "PostgreSQL",
      type: "database",
      lines: ["orders", "customers"],
    },
  ],
  edges: [{ from: "api", to: "db", label: "EF Core" }],
};

export function Architecture() {
  return (
    <div style={{ height: 400 }}>
      <JsonFlow data={diagram} />
    </div>
  );
}
```

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
npm run dev -w @jsonflowjs/playground
```

## Packages

- `@jsonflowjs/core` — model, validation, layout, routing, JSON export
- `@jsonflowjs/react` — React/SVG editor, interactions, SVG export
- `@jsonflowjs/playground` — live demos and Playwright E2E

## Documentation

- [Architecture](docs/architecture.md)
- [Graph model](docs/graph-model.md)
- [Custom nodes](docs/custom-nodes.md)
- [Ports and edges](docs/ports-and-edges.md)
- [Connexions](docs/connections.md)
- [Layout](docs/layout.md)
- [Interactions](docs/interactions.md)
- [Éditeur](docs/editor.md)
- [API publique](docs/api.md)
- [Performances](docs/performance/report.md)
- [Migration 0.1 → 0.2](docs/migration-v0.1-to-v0.2.md)
- [Audit moteur générique](docs/audit/2026-11-08-moteur-generique.md)
- [ATDD report](docs/atdd-v0.2-report.md)

## License

MIT

## Release

Published packages: `@jsonflowjs/core`, `@jsonflowjs/react`.

Use **GitHub → Actions → Release JsonFlow** (`publish.yml`) with an explicit version. Do not publish from feature branches without validation.
