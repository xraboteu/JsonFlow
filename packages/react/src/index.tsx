import React, { CSSProperties, useMemo } from "react";
import { Diagram, PositionedNode, layoutDiagram } from "@jsonflowjs/core";

export type { Diagram, DiagramNode, DiagramEdge, Direction, NodeType, EdgeType } from "@jsonflowjs/core";

export interface JsonFlowTheme {
  background: string;
  nodeFill: string;
  nodeStroke: string;
  text: string;
  edge: string;
  groupFill: string;
}

export const lightTheme: JsonFlowTheme = {
  background: "#fff",
  nodeFill: "#fff",
  nodeStroke: "#334155",
  text: "#0f172a",
  edge: "#64748b",
  groupFill: "#f8fafc",
};

export const darkTheme: JsonFlowTheme = {
  background: "#0f172a",
  nodeFill: "#1e293b",
  nodeStroke: "#94a3b8",
  text: "#f8fafc",
  edge: "#94a3b8",
  groupFill: "#1e293b",
};

export interface JsonFlowProps {
  data: Diagram;
  theme?: Partial<JsonFlowTheme>;
  className?: string;
  style?: CSSProperties;
  onNodeClick?: (node: PositionedNode) => void;
}

function NodeLabel({ n, t }: { n: PositionedNode; t: JsonFlowTheme }) {
  const lines = n.lines ?? [];
  if (lines.length === 0) {
    return (
      <text
        x={n.x + n.width / 2}
        y={n.y + n.height / 2 + 5}
        textAnchor="middle"
        fill={t.text}
        fontFamily="system-ui,sans-serif"
        fontSize="14"
      >
        {n.label}
      </text>
    );
  }
  const startY = n.y + 22;
  return (
    <g>
      <text
        x={n.x + n.width / 2}
        y={startY}
        textAnchor="middle"
        fill={t.text}
        fontFamily="system-ui,sans-serif"
        fontSize="14"
        fontWeight={600}
      >
        {n.label}
      </text>
      {lines.map((line, i) => (
        <text
          key={`${n.id}-line-${i}`}
          x={n.x + n.width / 2}
          y={startY + 18 + i * 16}
          textAnchor="middle"
          fill={t.text}
          fontFamily="system-ui,sans-serif"
          fontSize="12"
        >
          {line}
        </text>
      ))}
    </g>
  );
}

function NodeShape({
  n,
  t,
  onClick,
}: {
  n: PositionedNode;
  t: JsonFlowTheme;
  onClick?: () => void;
}) {
  const common = {
    fill: n.type === "group" ? t.groupFill : t.nodeFill,
    stroke: t.nodeStroke,
    strokeWidth: 1.5,
    ...n.style,
  };
  const label = <NodeLabel n={n} t={t} />;
  if (n.type === "circle") {
    return (
      <g onClick={onClick} role="button">
        <circle cx={n.x + n.width / 2} cy={n.y + n.height / 2} r={Math.min(n.width, n.height) / 2} {...common} />
        {label}
      </g>
    );
  }
  if (n.type === "database") {
    return (
      <g onClick={onClick} role="button">
        <rect x={n.x} y={n.y + 8} width={n.width} height={n.height - 16} {...common} />
        <ellipse cx={n.x + n.width / 2} cy={n.y + 8} rx={n.width / 2} ry={8} {...common} />
        <ellipse cx={n.x + n.width / 2} cy={n.y + n.height - 8} rx={n.width / 2} ry={8} {...common} />
        {label}
      </g>
    );
  }
  return (
    <g onClick={onClick} role="button">
      <rect
        x={n.x}
        y={n.y}
        width={n.width}
        height={n.height}
        rx={n.type === "service" ? 10 : n.type === "queue" ? 18 : 4}
        {...common}
      />
      {label}
    </g>
  );
}

export function JsonFlow({ data, theme, className, style, onNodeClick }: JsonFlowProps) {
  const graph = useMemo(() => layoutDiagram(data), [data]);
  const t = { ...lightTheme, ...theme };
  return (
    <svg
      className={className}
      style={style}
      viewBox={`0 0 ${graph.width} ${graph.height}`}
      width="100%"
      height="100%"
      role="img"
      aria-label="JsonFlow diagram"
    >
      <rect width="100%" height="100%" fill={t.background} />
      <defs>
        <marker id="jsonflow-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
          <path d="M0,0 L0,6 L9,3 z" fill={t.edge} />
        </marker>
      </defs>
      {graph.edges.map((e) => {
        const [a, b] = e.points;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        return (
          <g key={e.id}>
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={t.edge}
              strokeWidth="1.5"
              strokeDasharray={e.type === "dashed" ? "6 5" : undefined}
              markerEnd="url(#jsonflow-arrow)"
            />
            {e.label && (
              <text x={mx} y={my - 7} textAnchor="middle" fill={t.text} fontFamily="system-ui,sans-serif" fontSize="12">
                {e.label}
              </text>
            )}
          </g>
        );
      })}
      {graph.nodes.map((n) => (
        <NodeShape key={n.id} n={n} t={t} onClick={onNodeClick ? () => onNodeClick(n) : undefined} />
      ))}
    </svg>
  );
}
