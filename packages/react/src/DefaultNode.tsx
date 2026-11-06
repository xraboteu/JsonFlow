import type { MouseEvent } from "react";
import type { PositionedNode } from "@jsonflowjs/core";
import type { JsonFlowTheme } from "./types.js";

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
  const label = (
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

  if (n.type === "circle") {
    return (
      <g onClick={onClick} role="button" tabIndex={0} data-node-id={n.id} data-selected={selected || undefined}>
        <circle cx={n.x + n.width / 2} cy={n.y + n.height / 2} r={Math.min(n.width, n.height) / 2} {...common} />
        {label}
      </g>
    );
  }
  if (n.type === "database") {
    return (
      <g onClick={onClick} role="button" tabIndex={0} data-node-id={n.id} data-selected={selected || undefined}>
        <rect x={n.x} y={n.y + 8} width={n.width} height={n.height - 16} {...common} />
        <ellipse cx={n.x + n.width / 2} cy={n.y + 8} rx={n.width / 2} ry={8} {...common} />
        <ellipse cx={n.x + n.width / 2} cy={n.y + n.height - 8} rx={n.width / 2} ry={8} {...common} />
        {label}
      </g>
    );
  }
  return (
    <g onClick={onClick} role="button" tabIndex={0} data-node-id={n.id} data-selected={selected || undefined}>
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
