# JsonFlow

**JsonFlow** is a lightweight JSON-first diagramming engine for React. Define nodes, edges and layout direction as structured data and render clean SVG diagrams without learning a diagram DSL.

## MVP

- JSON-first model with validation
- Directions: `TB`, `LR`, `RL`, `BT`
- Node types: default, service, database, queue, circle, group
- Solid/dashed edges and labels
- Light/dark/custom themes
- React SVG renderer and node click events
- Live JSON playground
- TypeScript strict mode and CI

## Usage

```tsx
import { JsonFlow, type Diagram } from "@jsonflowjs/react";
const diagram: Diagram = { direction: "LR", nodes: [{id:"api",label:"API",type:"service"},{id:"db",label:"PostgreSQL",type:"database"}], edges:[{from:"api",to:"db",label:"EF Core"}] };
export function Architecture(){ return <div style={{height:400}}><JsonFlow data={diagram}/></div>; }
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

Before the first automated release, configure npm Trusted Publishing on **both** package pages with:

- Provider: GitHub Actions
- Organization/user: `xraboteu`
- Repository: `JsonFlow`
- Workflow: `publish.yml`

For a new release, update both package versions and the `@jsonflowjs/core` dependency in `@jsonflowjs/react` to the same version, merge the change to `main`, then create and push the matching tag:

```bash
git tag v0.1.1
git push origin v0.1.1
```

The publish workflow validates that the tag and package versions match, runs typecheck/tests/build, previews the npm tarballs, then publishes core followed by React using npm Trusted Publishing (OIDC).
