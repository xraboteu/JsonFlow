# @jsonflowjs/react

Lightweight React/SVG renderer for JsonFlow.

Define a diagram as JSON and render it directly as SVG.

## Install

```bash
npm install @jsonflowjs/react
```

`@jsonflowjs/core` is installed automatically.

## Example

```tsx
import { JsonFlow, type Diagram } from "@jsonflowjs/react";

const diagram: Diagram = {
  direction: "LR",
  nodes: [
    { id: "api", label: "API", type: "service" },
    { id: "queue", label: "RabbitMQ", type: "queue" },
    { id: "worker", label: "Worker", type: "service" },
    { id: "db", label: "PostgreSQL", type: "database" }
  ],
  edges: [
    { from: "api", to: "queue" },
    { from: "queue", to: "worker" },
    { from: "worker", to: "db", label: "EF Core" }
  ]
};

export function ArchitectureDiagram() {
  return (
    <div style={{ height: 400 }}>
      <JsonFlow data={diagram} />
    </div>
  );
}
```

## Supported today

- Directions: `LR`, `RL`, `TB`, `BT`
- Node types: `default`, `service`, `database`, `queue`, `circle`, `group`
- Solid and dashed edges
- Edge labels
- Light, dark and custom themes
- SVG output
- Node click events

## Custom theme

```tsx
<JsonFlow
  data={diagram}
  theme={{
    nodeFill: "#111827",
    nodeStroke: "#94a3b8",
    text: "#f8fafc"
  }}
/>
```

## License

MIT
