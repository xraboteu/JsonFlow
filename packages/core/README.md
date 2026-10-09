# @jsonflowjs/core

Core JSON-first model, validation and deterministic layout engine for JsonFlow.

## Install

```bash
npm install @jsonflowjs/core
```

## What it provides

- Diagram model for nodes and edges
- Validation with explicit errors
- Deterministic layouts: `LR`, `RL`, `TB`, `BT`
- Positioned nodes and edges ready for rendering
- No React dependency

## Example

```ts
import { layoutDiagram, type Diagram } from "@jsonflowjs/core";

const diagram: Diagram = {
  direction: "LR",
  nodes: [
    { id: "api", label: "API", type: "service" },
    { id: "db", label: "PostgreSQL", type: "database" }
  ],
  edges: [
    { from: "api", to: "db", label: "EF Core" }
  ]
};

const layout = layoutDiagram(diagram);
console.log(layout.nodes);
```

## Validation

```ts
import { validateDiagram } from "@jsonflowjs/core";

validateDiagram(diagram);
```

Invalid references, duplicate IDs and unsupported values raise a `JsonFlowValidationError`.

## React

If you want the SVG React renderer, install:

```bash
npm install @jsonflowjs/react
```

## License

MIT
