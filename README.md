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
