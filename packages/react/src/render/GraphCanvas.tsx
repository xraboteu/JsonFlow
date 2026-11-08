import React, { memo, type MouseEvent } from "react";
import type { LayoutResult, PortKind, PositionedNode } from "@jsonflowjs/core";
import { DefaultNode } from "../DefaultNode.js";
import type { JsonFlowTheme, NodeRenderer } from "../types.js";
import { endpointHandle, pointsToPath } from "../editor/preview.js";

function NodeShape({
  node,
  theme,
  selected,
  renderer,
  onNodeClick,
}: {
  node: PositionedNode;
  theme: JsonFlowTheme;
  selected: boolean;
  renderer?: NodeRenderer;
  onNodeClick: (id: string, event: MouseEvent) => void;
}) {
  if (renderer) {
    return (
      <>
        {renderer({
          id: node.id,
          label: node.label,
          data: node.data,
          selected,
          width: node.width,
          height: node.height,
          ports: node.ports,
          node,
          theme,
          onClick: (event) => onNodeClick(node.id, event),
        })}
        {selected ? (
          <rect
            x={0}
            y={0}
            width={node.width}
            height={node.height}
            fill="none"
            stroke={theme.selectionStroke ?? "#2563eb"}
            strokeWidth={2}
            rx={4}
            style={{ pointerEvents: "none" }}
          />
        ) : null}
      </>
    );
  }
  return <DefaultNode n={node} t={theme} selected={selected} />;
}

function portFill(kind: PortKind | undefined): string {
  if (kind === "input") return "#2563eb";
  if (kind === "output") return "#15803d";
  if (kind === "bidirectional") return "#d97706";
  return "#334155";
}

function edgePresentation(
  edge: LayoutResult["edges"][number],
  highlighted: boolean,
  theme: JsonFlowTheme,
) {
  const style = edge.style ?? {};
  const customStroke = typeof style.stroke === "string" ? style.stroke : undefined;
  const stroke = customStroke ?? (highlighted ? (theme.highlightEdge ?? theme.edge) : theme.edge);
  const width =
    typeof style.strokeWidth === "number" || typeof style.strokeWidth === "string"
      ? style.strokeWidth
      : highlighted
        ? 2.5
        : 1.5;
  const dash =
    edge.type === "dashed"
      ? "6 5"
      : typeof style.strokeDasharray === "string"
        ? style.strokeDasharray
        : undefined;
  const opacity =
    typeof style.opacity === "number" || typeof style.opacity === "string" ? style.opacity : undefined;
  return { stroke, width, dash, opacity };
}

export const GraphCanvas = memo(function GraphCanvas({
  graph,
  selection,
  theme,
  showGrid,
  gridSize,
  gridId,
  readOnly,
  interactive,
  selectedEdgeId,
  nodeRenderers,
  onNodeClick,
}: {
  graph: LayoutResult;
  selection: readonly string[];
  theme: JsonFlowTheme;
  showGrid: boolean;
  gridSize: number;
  gridId: string;
  readOnly: boolean;
  interactive: boolean;
  selectedEdgeId: string | null;
  nodeRenderers?: Record<string, NodeRenderer>;
  onNodeClick: (id: string, event: MouseEvent) => void;
}) {
  const selected = new Set(selection);
  const highlighted = new Set(
    graph.edges
      .filter((edge) => selected.has(edge.from) || selected.has(edge.to))
      .map((edge) => edge.id),
  );

  return (
    <>
      {showGrid ? (
        <>
          <defs>
            <pattern
              id={gridId}
              width={gridSize}
              height={gridSize}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M ${gridSize} 0 L 0 0 0 ${gridSize}`}
                fill="none"
                stroke={theme.gridStroke ?? "#e2e8f0"}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            </pattern>
          </defs>
          <rect
            data-testid="jsonflow-grid"
            x={-4000}
            y={-4000}
            width={8000}
            height={8000}
            fill={`url(#${gridId})`}
            style={{ pointerEvents: "none" }}
          />
        </>
      ) : null}
      <rect x={0} y={0} width={graph.width} height={graph.height} fill="transparent" />
      {graph.groups?.map((group) => (
        <g key={group.id} data-group-id={group.id}>
          <rect
            x={group.x}
            y={group.y}
            width={group.width}
            height={group.height}
            fill={theme.groupFill}
            stroke={theme.nodeStroke}
            strokeDasharray="5 4"
            rx={8}
          />
          {group.label ? (
            <text
              x={group.x + 8}
              y={group.y + 14}
              fill={theme.text}
              fontFamily="system-ui,sans-serif"
              fontSize="12"
            >
              {group.label}
            </text>
          ) : null}
        </g>
      ))}
      {graph.edges.map((edge) => {
        const isHighlighted = highlighted.has(edge.id) || edge.id === selectedEdgeId;
        const undirected = edge.directed === false;
        const look = edgePresentation(edge, isHighlighted, theme);
        const start = edge.points[0];
        const end = edge.points[edge.points.length - 1];
        const midX = start && end ? (start.x + end.x) / 2 : 0;
        const midY = start && end ? (start.y + end.y) / 2 : 0;
        const fromHandle = endpointHandle(edge.points, "from");
        const toHandle = endpointHandle(edge.points, "to");
        const path = pointsToPath(edge.points);
        return (
          <g
            key={edge.id}
            data-edge-id={edge.id}
            data-directed={undirected ? "false" : "true"}
            data-highlighted={isHighlighted || undefined}
            data-selected={edge.id === selectedEdgeId || undefined}
          >
            <path
              d={path}
              fill="none"
              stroke={look.stroke}
              strokeWidth={look.width}
              strokeDasharray={look.dash}
              opacity={look.opacity}
              markerEnd={
                undirected
                  ? undefined
                  : isHighlighted
                    ? "url(#jsonflow-arrow-hl)"
                    : "url(#jsonflow-arrow)"
              }
              style={{ pointerEvents: "none" }}
            />
            <path data-edge-hit="true" d={path} fill="none" stroke="transparent" strokeWidth={12} />
            {interactive ? (
              <>
                <circle
                  data-edge-end="from"
                  cx={fromHandle.x}
                  cy={fromHandle.y}
                  r={5}
                  fill={theme.background}
                  stroke={look.stroke}
                  strokeWidth={1.5}
                  style={{ cursor: "crosshair" }}
                />
                <circle
                  data-edge-end="to"
                  cx={toHandle.x}
                  cy={toHandle.y}
                  r={5}
                  fill={theme.background}
                  stroke={look.stroke}
                  strokeWidth={1.5}
                  style={{ cursor: "crosshair" }}
                />
              </>
            ) : null}
            {edge.label ? (
              <text
                x={midX}
                y={midY - 7}
                textAnchor="middle"
                fill={theme.text}
                fontFamily="system-ui,sans-serif"
                fontSize="12"
                style={{ pointerEvents: "none" }}
              >
                {edge.label}
              </text>
            ) : null}
          </g>
        );
      })}
      {graph.nodes.map((node) => {
        const isSelected = selected.has(node.id);
        const renderer = node.type ? nodeRenderers?.[node.type] : undefined;
        return (
          <g
            key={node.id}
            data-node-id={node.id}
            data-selected={isSelected || undefined}
            data-has-subgraph={node.subgraph ? "true" : undefined}
            data-custom-renderer={renderer ? node.type : undefined}
            role="button"
            tabIndex={0}
            style={{ cursor: readOnly ? "default" : "grab" }}
            onClick={(event) => onNodeClick(node.id, event)}
          >
            {renderer ? (
              <g transform={`translate(${node.x},${node.y})`}>
                <NodeShape
                  node={node}
                  theme={theme}
                  selected={isSelected}
                  renderer={renderer}
                  onNodeClick={onNodeClick}
                />
              </g>
            ) : (
              <NodeShape
                node={node}
                theme={theme}
                selected={isSelected}
                onNodeClick={onNodeClick}
              />
            )}
            {node.ports.map((port) => (
              <g
                key={port.id}
                data-port-node={node.id}
                data-port-id={port.id}
                data-port-side={port.side}
                data-port-kind={port.kind ?? ""}
                data-port-type={port.type}
                style={{ cursor: interactive ? "crosshair" : "default" }}
              >
                <circle cx={port.x} cy={port.y} r={10} fill="transparent" />
                <circle
                  cx={port.x}
                  cy={port.y}
                  r={4.5}
                  fill={portFill(port.kind)}
                  stroke={theme.background}
                  strokeWidth={1.5}
                  style={{ pointerEvents: "none" }}
                />
              </g>
            ))}
          </g>
        );
      })}
      <path
        data-testid="jsonflow-connection-preview"
        visibility="hidden"
        fill="none"
        stroke={theme.highlightEdge ?? theme.edge}
        strokeWidth={1.75}
        strokeDasharray="5 4"
        style={{ pointerEvents: "none" }}
      />
      <rect
        data-testid="jsonflow-marquee"
        visibility="hidden"
        fill="rgba(37, 99, 235, 0.12)"
        stroke="#2563eb"
        strokeDasharray="4 3"
        style={{ pointerEvents: "none" }}
      />
    </>
  );
});
