# @jsonflowjs/core

JSON-first diagram model, validation, SCC-aware layout, ports and edge routing.

```ts
import {
  validateDiagram,
  layoutDiagram,
  exportDiagramJson,
  type Diagram,
} from "@jsonflowjs/core";

const diagram: Diagram = {
  direction: "LR",
  nodes: [
    {
      id: "a",
      label: "A",
      ports: [{ id: "out", side: "right" }],
      data: { fields: [] },
    },
    { id: "b", label: "B", ports: [{ id: "in", side: "left" }] },
  ],
  edges: [{ from: "a", fromPort: "out", to: "b", toPort: "in" }],
};

validateDiagram(diagram);
const layout = layoutDiagram(diagram, { routing: "orthogonal" });
exportDiagramJson(diagram);
```

See `/docs` for architecture, ports, layout and migration notes.
