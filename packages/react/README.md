# @jsonflowjs/react

React SVG editor for JsonFlow: drag, multi-select, marquee, port connections, zoom, pan, grid, undo and read-only mode.

```tsx
import { useRef, useState } from "react";
import {
  JsonFlow,
  withNodePositions,
  type Diagram,
  type EditorApi,
  type NodePositions,
} from "@jsonflowjs/react";

const diagram: Diagram = {
  direction: "LR",
  nodes: [
    { id: "api", label: "API", type: "service" },
    { id: "db", label: "DB", type: "database" },
  ],
  edges: [{ from: "api", to: "db" }],
};

export function Demo() {
  const editorRef = useRef<EditorApi | null>(null);
  const [doc, setDoc] = useState(diagram);
  return (
    <div style={{ height: 400 }}>
      <JsonFlow
        data={doc}
        editorRef={editorRef}
        showGrid
        onPositionsChange={(positions: NodePositions) => {
          setDoc((current) => withNodePositions(current, positions));
        }}
      />
    </div>
  );
}
```

See [docs/editor.md](../../docs/editor.md) and [docs/connections.md](../../docs/connections.md).
