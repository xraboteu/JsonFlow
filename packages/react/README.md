# @jsonflowjs/react

React SVG renderer for JsonFlow with custom nodes, viewport controls and selection.

```tsx
import { JsonFlow, type Diagram, type ViewportApi } from "@jsonflowjs/react";
import { useRef } from "react";

const diagram: Diagram = {
  direction: "LR",
  nodes: [
    { id: "api", label: "API", type: "service" },
    { id: "db", label: "DB", type: "database" },
  ],
  edges: [{ from: "api", to: "db" }],
};

export function Demo() {
  const viewportRef = useRef<ViewportApi | null>(null);
  return (
    <div style={{ height: 400 }}>
      <JsonFlow
        data={diagram}
        viewportRef={viewportRef}
        onSelectionChange={console.log}
      />
    </div>
  );
}
```
