# JsonFlow

**JsonFlow** is a lightweight JSON-first diagramming engine for React. Define nodes, edges and layout direction as structured data and render clean SVG diagrams without learning a diagram DSL.

## MVP

- JSON-first model with validation
- Directions: `TB`, `LR`, `RL`, `BT`
- Node types: default, service, database, queue, circle, group
- Solid/dashed edges and labels
- Optional `lines` on nodes for multi-line secondary content
- Light/dark/custom themes
- React SVG renderer and node click events
- Live JSON playground
- TypeScript strict mode and CI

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
npm test
npm run build
npm run dev -w @jsonflowjs/playground
```

## Packages

- `@jsonflowjs/core`: model, validation and deterministic layout.
- `@jsonflowjs/react`: React/SVG renderer.
- `@jsonflowjs/playground`: live JSON demo.

## Roadmap

Next: zoom/pan, selection and fitView; then advanced layout, subgraphs, export and performance work.

## License

MIT



## Release

Published packages:

- `@jsonflowjs/core`
- `@jsonflowjs/react`

npm Trusted Publishing is configured for both packages with GitHub Actions and `.github/workflows/publish.yml`.

To create a new release:

1. Open **GitHub → Actions → Release JsonFlow**.
2. Click **Run workflow**.
3. Select the `main` branch.
4. Enter the new version, for example `0.1.2` or `v0.1.2`.
5. Run the workflow.

The workflow automatically:

- updates the root, core and React package versions;
- updates the React dependency on `@jsonflowjs/core`;
- runs typecheck, tests and build;
- previews the npm tarballs;
- commits the release version to `main`;
- publishes core then React through npm Trusted Publishing (OIDC); because the GitHub repository is private, npm provenance is explicitly disabled;
- creates and pushes the matching Git tag;
- creates the GitHub Release with generated release notes.

No manual `npm publish`, `git tag` or tag push is required.
