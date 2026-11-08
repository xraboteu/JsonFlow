import React, { useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { exportDiagramJson, type Diagram } from "@jsonflowjs/core";
import {
  exportSvg,
  JsonFlow,
  withNodePositions,
  type EditorApi,
  type NodeRendererProps,
  type ViewportApi,
} from "@jsonflowjs/react";

const examples: Record<string, Diagram> = {
  architecture: {
    direction: "LR",
    nodes: [
      { id: "api", label: "API", type: "service" },
      { id: "queue", label: "RabbitMQ", type: "queue" },
      { id: "worker", label: "Worker", type: "service" },
      { id: "db", label: "PostgreSQL", type: "database" },
    ],
    edges: [
      { from: "api", to: "queue" },
      { from: "queue", to: "worker" },
      { from: "worker", to: "db", label: "EF Core" },
    ],
  },
  customNodes: {
    direction: "LR",
    nodes: [
      {
        id: "users",
        label: "Users",
        type: "entity",
        width: 200,
        height: 120,
        data: {
          fields: [
            { name: "Id", type: "int", key: "PK" },
            { name: "Email", type: "string" },
          ],
        },
        ports: [
          { id: "pk", side: "right", position: 0.35 },
          { id: "out", side: "right", position: 0.7 },
        ],
      },
      {
        id: "orders",
        label: "Orders",
        type: "entity",
        width: 200,
        height: 140,
        data: {
          fields: [
            { name: "Id", type: "int", key: "PK" },
            { name: "UserId", type: "int", key: "FK" },
            { name: "Total", type: "decimal" },
          ],
        },
        ports: [
          { id: "fk-user", side: "left", position: 0.45 },
          { id: "pk", side: "right", position: 0.35 },
        ],
      },
    ],
    edges: [
      {
        id: "users-orders",
        from: "users",
        fromPort: "pk",
        to: "orders",
        toPort: "fk-user",
        label: "1:N",
      },
    ],
  },
  ports: {
    direction: "LR",
    nodes: [
      {
        id: "a",
        label: "Service A",
        type: "service",
        ports: [
          { id: "out1", side: "right", position: 0.3 },
          { id: "out2", side: "right", position: 0.7 },
        ],
      },
      {
        id: "b",
        label: "Service B",
        type: "service",
        ports: [
          { id: "in1", side: "left", position: 0.3 },
          { id: "in2", side: "left", position: 0.7 },
        ],
      },
    ],
    edges: [
      { id: "r1", from: "a", fromPort: "out1", to: "b", toPort: "in1", label: "cmd" },
      { id: "r2", from: "a", fromPort: "out2", to: "b", toPort: "in2", label: "evt", type: "dashed" },
    ],
  },
  cyclic: {
    nodes: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
      { id: "c", label: "C" },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
      { from: "c", to: "a" },
      { id: "self", from: "b", to: "b", label: "retry" },
    ],
  },
  relational: {
    direction: "LR",
    nodes: [
      {
        id: "customer",
        label: "Customer",
        type: "entity",
        width: 220,
        height: 130,
        data: {
          kind: "entity",
          fields: [
            { name: "Id", type: "uuid", key: "PK" },
            { name: "Name", type: "string" },
            { name: "ParentId", type: "uuid", key: "FK" },
          ],
        },
        ports: [
          { id: "pk", side: "right", position: 0.3 },
          { id: "parent", side: "left", position: 0.7 },
        ],
      },
      {
        id: "order",
        label: "Order",
        type: "entity",
        width: 220,
        height: 150,
        data: {
          kind: "entity",
          fields: [
            { name: "Id", type: "uuid", key: "PK" },
            { name: "CustomerId", type: "uuid", key: "FK" },
            { name: "Status", type: "string" },
          ],
        },
        ports: [
          { id: "fk-customer", side: "left", position: 0.4 },
          { id: "pk", side: "right", position: 0.3 },
        ],
      },
      {
        id: "order-line",
        label: "OrderLine",
        type: "entity",
        width: 220,
        height: 150,
        data: {
          kind: "entity",
          fields: [
            { name: "Id", type: "uuid", key: "PK" },
            { name: "OrderId", type: "uuid", key: "FK" },
            { name: "Qty", type: "int" },
          ],
        },
        ports: [{ id: "fk-order", side: "left", position: 0.4 }],
      },
    ],
    edges: [
      {
        id: "cust-self",
        from: "customer",
        fromPort: "pk",
        to: "customer",
        toPort: "parent",
        label: "0..1",
      },
      {
        id: "cust-order",
        from: "customer",
        fromPort: "pk",
        to: "order",
        toPort: "fk-customer",
        label: "1:N",
      },
      {
        id: "order-line",
        from: "order",
        fromPort: "pk",
        to: "order-line",
        toPort: "fk-order",
        label: "1:N",
      },
    ],
  },
  connections: {
    direction: "LR",
    nodes: [
      {
        id: "source",
        label: "Source",
        type: "service",
        x: 48,
        y: 88,
        width: 160,
        height: 96,
        ports: [
          { id: "in", side: "left", position: 0.5, kind: "input", type: "event" },
          { id: "out", side: "right", position: 0.35, kind: "output", type: "event" },
          { id: "cmd", side: "right", position: 0.72, kind: "output", type: "command" },
          { id: "top", side: "top", position: 0.5, kind: "bidirectional", type: "event" },
          { id: "bottom", side: "bottom", position: 0.5, kind: "output", type: "event" },
        ],
      },
      {
        id: "router",
        label: "Router",
        type: "service",
        x: 340,
        y: 48,
        width: 160,
        height: 96,
        ports: [
          { id: "in", side: "left", position: 0.35, kind: "input", type: "event" },
          { id: "cmd", side: "left", position: 0.72, kind: "input", type: "command" },
          { id: "out", side: "right", position: 0.5, kind: "output", type: "event" },
          { id: "top", side: "top", position: 0.5, kind: "input", type: "event" },
          { id: "bottom", side: "bottom", position: 0.5, kind: "bidirectional", type: "event" },
        ],
      },
      {
        id: "sink",
        label: "Sink",
        type: "queue",
        x: 340,
        y: 220,
        width: 160,
        height: 72,
        ports: [
          { id: "in", side: "left", position: 0.5, kind: "input", type: "event" },
          { id: "out", side: "top", position: 0.5, kind: "output", type: "event" },
        ],
      },
    ],
    edges: [
      {
        id: "src-router",
        from: "source",
        fromPort: "out",
        to: "router",
        toPort: "in",
        label: "events",
        style: { stroke: "#0f766e", strokeWidth: 2.25 },
      },
    ],
  },
  large100: (() => {
    const nodes = Array.from({ length: 100 }, (_, i) => ({
      id: `n${i}`,
      label: `N${i}`,
      width: 90,
      height: 40,
    }));
    const edges = Array.from({ length: 120 }, (_, i) => ({
      id: `e${i}`,
      from: `n${i % 100}`,
      to: `n${(i * 3 + 1) % 100}`,
    }));
    return { direction: "LR" as const, nodes, edges };
  })(),
};

function buildLarge(count: number): Diagram {
  const nodes = Array.from({ length: count }, (_, index) => ({
    id: `n${index}`,
    label: `N${index}`,
    width: 90,
    height: 40,
  }));
  const edges = Array.from({ length: Math.floor(count * 1.2) }, (_, index) => ({
    id: `e${index}`,
    from: `n${index % count}`,
    to: `n${(index * 7 + 1) % count}`,
  }));
  return { direction: "LR", nodes, edges };
}

const largeGraph = buildLarge(1000);

function EntityNode({
  label,
  data,
  width,
  height,
  selected,
}: NodeRendererProps) {
  const fields = Array.isArray(data?.fields)
    ? (data!.fields as Array<{ name: string; type?: string; key?: string }>)
    : [];
  return (
    <g>
      <rect
        width={width}
        height={height}
        rx={6}
        fill={selected ? "#dbeafe" : "#f8fafc"}
        stroke="#334155"
        strokeWidth={selected ? 2.5 : 1.5}
      />
      <rect width={width} height={28} rx={6} fill="#0f172a" />
      <text x={12} y={19} fill="#f8fafc" fontFamily="IBM Plex Sans, system-ui" fontSize="13">
        {label}
      </text>
      {fields.map((f, i) => (
        <text
          key={f.name}
          x={12}
          y={48 + i * 18}
          fill="#0f172a"
          fontFamily="IBM Plex Mono, ui-monospace, monospace"
          fontSize="12"
        >
          {f.key ? `[${f.key}] ` : ""}
          {f.name}
          {f.type ? ` : ${f.type}` : ""}
        </text>
      ))}
    </g>
  );
}

type ExampleKey = keyof typeof examples | "viewer" | "validation" | "large";

function diagramFor(example: ExampleKey): Diagram {
  if (example === "viewer") return examples.architecture;
  if (example === "validation") return examples.connections;
  if (example === "large") return largeGraph;
  return examples[example];
}

function App() {
  const [example, setExample] = useState<ExampleKey>("architecture");
  const [text, setText] = useState(JSON.stringify(examples.architecture, null, 2));
  const [docRev, setDocRev] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [showGrid, setShowGrid] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [linkEditing, setLinkEditing] = useState(true);
  const [allowCycles, setAllowCycles] = useState(true);
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState({ canUndo: false, canRedo: false });
  const viewportRef = useRef<ViewportApi | null>(null);
  const editorRef = useRef<EditorApi | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  let data: Diagram | undefined;
  let error = "";
  if (example === "large") {
    data = largeGraph;
  } else {
    try {
      data = JSON.parse(text) as Diagram;
    } catch (e) {
      error = String(e);
    }
  }

  const nodeRenderers = useMemo(
    () => ({
      entity: EntityNode,
    }),
    [],
  );

  return (
    <main
      style={{
        fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
        padding: 24,
        display: "grid",
        gridTemplateColumns: "minmax(320px, 1fr) 2fr",
        gap: 24,
        height: "100vh",
        boxSizing: "border-box",
        background: "linear-gradient(160deg, #f1f5f9, #e2e8f0 40%, #f8fafc)",
      }}
    >
      <section style={{ display: "flex", flexDirection: "column", gap: 12, minHeight: 0 }}>
        <h1 style={{ margin: 0, fontFamily: '"Fraunces", Georgia, serif', fontSize: 28 }}>
          JsonFlow Playground
        </h1>
        <p style={{ margin: 0, color: "#475569" }}>
          Drag a port to connect, a handle to reconnect, and press Delete to remove the selected link. Positions and links are written back into the JSON.
        </p>
        <label>
          Example{" "}
          <select
            aria-label="Example diagram"
            value={example}
            onChange={(e) => {
              const key = e.target.value as ExampleKey;
              setExample(key);
              setReadOnly(key === "viewer");
              setLinkEditing(key !== "viewer");
              setText(
                key === "large"
                  ? "{\n  \"note\": \"1000 nœuds générés. Cette zone ne contient pas le document.\"\n}"
                  : JSON.stringify(diagramFor(key), null, 2),
              );
              setSelectedIds([]);
              setNotice("");
              setDocRev((rev) => rev + 1);
              setHistory({ canUndo: false, canRedo: false });
            }}
          >
            <option value="viewer">Visualiseur</option>
            <option value="architecture">Éditeur</option>
            <option value="validation">Validation personnalisée</option>
            <option value="large">Graphe volumineux (1000)</option>
            <option value="customNodes">Nœuds personnalisés</option>
            <option value="ports">Ports et relations</option>
            <option value="cyclic">Graphe cyclique</option>
            <option value="relational">Données opaques</option>
            <option value="connections">Connexions</option>
            <option value="large100">100 nœuds</option>
          </select>
        </label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" onClick={() => editorRef.current?.undo()} disabled={!history.canUndo}>
            Undo
          </button>
          <button type="button" onClick={() => editorRef.current?.redo()} disabled={!history.canRedo}>
            Redo
          </button>
          <button type="button" aria-pressed={showGrid} onClick={() => setShowGrid((value) => !value)}>
            Grid
          </button>
          <button type="button" aria-pressed={snapToGrid} onClick={() => setSnapToGrid((value) => !value)}>
            Snap
          </button>
          <button type="button" aria-pressed={readOnly} onClick={() => setReadOnly((value) => !value)}>
            Read-only
          </button>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <input
              type="checkbox"
              checked={allowCycles}
              onChange={(event) => setAllowCycles(event.target.checked)}
            />
            Allow cycles
          </label>
          <button type="button" onClick={() => viewportRef.current?.zoomIn()}>
            Zoom +
          </button>
          <button type="button" onClick={() => viewportRef.current?.zoomOut()}>
            Zoom −
          </button>
          <button type="button" onClick={() => viewportRef.current?.fitView()}>
            Fit View
          </button>
          <button type="button" onClick={() => viewportRef.current?.resetView()}>
            Reset
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
          >
            Theme
          </button>
          <button
            type="button"
            onClick={() => {
              if (!data) return;
              const blob = new Blob([exportDiagramJson(data)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "diagram.json";
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => {
              const svg = editorRef.current?.exportSvg() ?? exportSvg(rootRef.current);
              const blob = new Blob([svg], { type: "image/svg+xml" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "diagram.svg";
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Export SVG
          </button>
        </div>
        <div aria-live="polite">Selection: {selectedIds.join(", ") || "(none)"}</div>
        {example === "viewer" ? (
          <p style={{ margin: 0, color: "#475569" }}>
            Lecture seule. La sélection, le zoom et le panoramique restent disponibles.
          </p>
        ) : null}
        {example === "validation" ? (
          <p style={{ margin: 0, color: "#475569" }}>
            Un port event refuse un port command. Les autres contrôles structurels restent actifs.
          </p>
        ) : null}
        {example === "large" ? (
          <p style={{ margin: 0, color: "#475569" }}>
            1 000 nœuds. Le rendu ne monte que la fenêtre visible, avec une marge autour.
          </p>
        ) : null}
        {notice ? (
          <div aria-live="polite" style={{ color: "#b91c1c" }}>
            {notice}
          </div>
        ) : null}
        <textarea
          aria-label="Diagram JSON"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setDocRev((rev) => rev + 1);
          }}
          style={{
            width: "100%",
            flex: 1,
            fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
            fontSize: 12,
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            padding: 12,
          }}
        />
        {error && <pre style={{ color: "#b91c1c" }}>{error}</pre>}
      </section>
      <section
        ref={rootRef}
        style={{
          border: "1px solid #cbd5e1",
          borderRadius: 12,
          overflow: "hidden",
          minHeight: 0,
          background: theme === "dark" ? "#0f172a" : "#fff",
        }}
      >
        {data && (
          <JsonFlow
            key={`${example}-${docRev}`}
            data={data}
            theme={theme === "dark" ? { background: "#0f172a", nodeFill: "#1e293b", text: "#f8fafc" } : undefined}
            nodeRenderers={nodeRenderers}
            selectedNodeIds={selectedIds}
            onSelectedNodeIdsChange={(ids) => setSelectedIds([...ids])}
            viewportRef={viewportRef}
            editorRef={editorRef}
            readOnly={readOnly}
            connections={linkEditing}
            showGrid={showGrid}
            snapToGrid={snapToGrid}
            onError={(layoutError) => setNotice(layoutError.message)}
            connectionPolicy={{ allowCycles }}
            connectionRules={[
              ({ fromPort, toPort }) => {
                if (!fromPort?.type || !toPort?.type || fromPort.type === toPort.type) return true;
                return `Incompatible port types: ${fromPort.type} and ${toPort.type}`;
              },
            ]}
            onPositionsChange={(next) => {
              setText(JSON.stringify(withNodePositions(data, next), null, 2));
            }}
            onEditorEvent={(event) => {
              if (event.type === "historychange") {
                setHistory({ canUndo: event.canUndo, canRedo: event.canRedo });
              }
              if (event.type === "connectionreject") {
                setNotice(event.issues.map((issue) => issue.message).join("; "));
              }
              if (event.type === "graphchange") {
                setNotice("");
                setText(JSON.stringify(event.diagram, null, 2));
              }
            }}
          />
        )}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
