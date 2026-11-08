import type { MouseEvent } from "react";
import type { PositionedNode } from "@jsonflowjs/core";
import type { JsonFlowTheme } from "./types.js";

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
        style={{ pointerEvents: "none" }}
      >
        {n.label}
      </text>
    );
  }
  const startY = n.y + 22;
  return (
    <g style={{ pointerEvents: "none" }}>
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

export function DefaultNode({
  n,
  t,
  selected,
  onClick,
}: {
  n: PositionedNode;
  t: JsonFlowTheme;
  selected: boolean;
  onClick?: (event: MouseEvent) => void;
}) {
  const stroke = selected ? (t.selectionStroke ?? t.nodeStroke) : t.nodeStroke;
  const strokeWidth = selected ? 2.5 : 1.5;
  const common = {
    fill: n.type === "group" ? t.groupFill : t.nodeFill,
    stroke,
    strokeWidth,
    ...n.style,
  };
  const label = <NodeLabel n={n} t={t} />;

  if (n.type === "circle") {
    return (
      <g onClick={onClick} role="button" tabIndex={0} data-node-id={n.id} data-selected={selected || undefined} data-has-subgraph={n.subgraph ? "true" : undefined}>
        <circle cx={n.x + n.width / 2} cy={n.y + n.height / 2} r={Math.min(n.width, n.height) / 2} {...common} />
        {label}
      </g>
    );
  }
  if (n.type === "database") {
    return (
      <g onClick={onClick} role="button" tabIndex={0} data-node-id={n.id} data-selected={selected || undefined} data-has-subgraph={n.subgraph ? "true" : undefined}>
        <rect x={n.x} y={n.y + 8} width={n.width} height={n.height - 16} {...common} />
        <ellipse cx={n.x + n.width / 2} cy={n.y + 8} rx={n.width / 2} ry={8} {...common} />
        <ellipse cx={n.x + n.width / 2} cy={n.y + n.height - 8} rx={n.width / 2} ry={8} {...common} />
        {label}
      </g>
    );
  }
  return (
    <g onClick={onClick} role="button" tabIndex={0} data-node-id={n.id} data-selected={selected || undefined} data-has-subgraph={n.subgraph ? "true" : undefined}>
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
