import React, { memo, useMemo, type MouseEvent } from "react";
import type { LayoutResult, PortKind, PositionedEdge, PositionedNode } from "@jsonflowjs/core";
import type { WorldWindow } from "../editor/coordinates.js";
import { DefaultNode } from "../DefaultNode.js";
import { endpointHandle, pointsToPath } from "../editor/preview.js";
import type { JsonFlowTheme, NodeRenderer } from "../types.js";
import { cullLayout } from "./cull.js";

function portFill(kind: PortKind | undefined): string {
  if (kind === "input") return "#2563eb";
  if (kind === "output") return "#15803d";
  if (kind === "bidirectional") return "#d97706";
  return "#334155";
}

function edgePresentation(edge: PositionedEdge, highlighted: boolean, theme: JsonFlowTheme) {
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

const EdgeView = memo(function EdgeView({
  edge,
  highlighted,
  selected,
  theme,
  interactive,
}: {
  edge: PositionedEdge;
  highlighted: boolean;
  selected: boolean;
  theme: JsonFlowTheme;
  interactive: boolean;
}) {
  const undirected = edge.directed === false;
  const look = edgePresentation(edge, highlighted, theme);
  const start = edge.points[0];
  const end = edge.points[edge.points.length - 1];
  const midX = start && end ? (start.x + end.x) / 2 : 0;
  const midY = start && end ? (start.y + end.y) / 2 : 0;
  const fromHandle = endpointHandle(edge.points, "from");
  const toHandle = endpointHandle(edge.points, "to");
  const path = pointsToPath(edge.points);
  return (
    <g
      data-edge-id={edge.id}
      data-directed={undirected ? "false" : "true"}
      data-highlighted={highlighted || undefined}
      data-selected={selected || undefined}
    >
      <path
        d={path}
        fill="none"
        stroke={look.stroke}
        strokeWidth={look.width}
        strokeDasharray={look.dash}
        opacity={look.opacity}
        markerEnd={
          undirected ? undefined : highlighted ? "url(#jsonflow-arrow-hl)" : "url(#jsonflow-arrow)"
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
});

const NodeView = memo(function NodeView({
  node,
  selected,
  theme,
  readOnly,
  interactive,
  renderer,
  onNodeClick,
}: {
  node: PositionedNode;
  selected: boolean;
  theme: JsonFlowTheme;
  readOnly: boolean;
  interactive: boolean;
  renderer?: NodeRenderer;
  onNodeClick: (id: string, event: MouseEvent) => void;
}) {
  const Renderer = renderer;
  return (
    <g
      data-node-id={node.id}
      data-selected={selected || undefined}
      data-has-subgraph={node.subgraph ? "true" : undefined}
      data-custom-renderer={Renderer ? node.type : undefined}
      role="button"
      tabIndex={-1}
      aria-label={node.label}
      style={{ cursor: readOnly ? "default" : "grab" }}
      onClick={(event) => onNodeClick(node.id, event)}
    >
      {Renderer ? (
        <g transform={`translate(${node.x},${node.y})`}>
          <Renderer
            id={node.id}
            label={node.label}
            data={node.data}
            selected={selected}
            width={node.width}
            height={node.height}
            ports={node.ports}
            node={node}
            theme={theme}
            onClick={(event) => onNodeClick(node.id, event)}
          />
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
        </g>
      ) : (
        <DefaultNode n={node} t={theme} selected={selected} />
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
});

function SceneOverlays({ theme }: { theme: JsonFlowTheme }) {
  return (
    <>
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
}

export const GraphCanvas = memo(function GraphCanvas({
  graph,
  viewWindow,
  suspended = false,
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
  viewWindow: WorldWindow | null;
  suspended?: boolean;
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
  const scene = useMemo(() => cullLayout(graph, suspended ? null : viewWindow), [graph, suspended, viewWindow]);
  const selected = useMemo(() => new Set(selection), [selection]);
  const highlighted = useMemo(() => {
    const ids = new Set<string>();
    for (const edge of scene.edges) {
      if (selected.has(edge.from) || selected.has(edge.to)) ids.add(edge.id);
    }
    return ids;
  }, [scene.edges, selected]);

  return (
    <>
      {showGrid ? (
        <>
          <defs>
            <pattern id={gridId} width={gridSize} height={gridSize} patternUnits="userSpaceOnUse">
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
      {suspended
        ? null
        : scene.groups?.map((group) => (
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
      {suspended
        ? null
        : scene.edges.map((edge) => (
            <EdgeView
              key={edge.id}
              edge={edge}
              highlighted={highlighted.has(edge.id) || edge.id === selectedEdgeId}
              selected={edge.id === selectedEdgeId}
              theme={theme}
              interactive={interactive}
            />
          ))}
      {suspended
        ? null
        : scene.nodes.map((node) => (
            <NodeView
              key={node.id}
              node={node}
              selected={selected.has(node.id)}
              theme={theme}
              readOnly={readOnly}
              interactive={interactive}
              renderer={node.type ? nodeRenderers?.[node.type] : undefined}
              onNodeClick={onNodeClick}
            />
          ))}
      <SceneOverlays theme={theme} />
    </>
  );
});
