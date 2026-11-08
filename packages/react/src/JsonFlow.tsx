import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  layoutDiagram,
  type PositionedNode,
} from "@jsonflowjs/core";
import { DefaultNode } from "./DefaultNode.js";
import { exportSvgFromContainer, serializeSvgElement } from "./exportSvg.js";
import {
  darkTheme,
  lightTheme,
  type JsonFlowProps,
  type ViewportApi,
  type ViewportState,
} from "./types.js";

export { lightTheme, darkTheme };
export type { JsonFlowProps, ViewportApi, ViewportState };

function pointsToPath(points: { x: number; y: number }[]): string {
  if (!points.length) return "";
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`)
    .join(" ");
}

export function JsonFlow({
  data,
  theme,
  className,
  style,
  onNodeClick,
  nodeRenderers,
  defaultSelectedNodeId = null,
  selectedNodeId,
  onSelectionChange,
  minZoom = 0.2,
  maxZoom = 4,
  zoomStep = 0.15,
  onViewportChange,
  viewportRef,
  measuredSizes,
  routing = "orthogonal",
  onKeyDown,
}: JsonFlowProps) {
  const layoutKeyRef = useRef(0);
  const graph = useMemo(() => {
    layoutKeyRef.current += 1;
    return layoutDiagram(data, { measuredSizes, routing });
  }, [data, measuredSizes, routing]);

  const layoutGeneration = layoutKeyRef.current;
  const t = { ...lightTheme, ...theme };

  const isControlled = selectedNodeId !== undefined;
  const [uncontrolledSel, setUncontrolledSel] = useState<string | null>(
    defaultSelectedNodeId,
  );
  const selection = isControlled ? selectedNodeId! : uncontrolledSel;

  const setSelection = useCallback(
    (id: string | null) => {
      if (!isControlled) setUncontrolledSel(id);
      onSelectionChange?.(id);
    },
    [isControlled, onSelectionChange],
  );

  const [viewport, setViewportState] = useState<ViewportState>({
    scale: 1,
    tx: 0,
    ty: 0,
  });
  const viewportStateRef = useRef(viewport);
  viewportStateRef.current = viewport;

  const updateViewport = useCallback(
    (patch: Partial<ViewportState> | ((prev: ViewportState) => ViewportState)) => {
      setViewportState((prev) => {
        const next =
          typeof patch === "function" ? patch(prev) : { ...prev, ...patch };
        const clamped = {
          ...next,
          scale: Math.min(maxZoom, Math.max(minZoom, next.scale)),
        };
        onViewportChange?.(clamped);
        return clamped;
      });
    },
    [maxZoom, minZoom, onViewportChange],
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(
    null,
  );
  const [isPanning, setIsPanning] = useState(false);

  const api = useMemo<ViewportApi>(
    () => ({
      zoomIn: () =>
        updateViewport((v) => ({ ...v, scale: v.scale * (1 + zoomStep) })),
      zoomOut: () =>
        updateViewport((v) => ({ ...v, scale: v.scale / (1 + zoomStep) })),
      panBy: (dx, dy) => updateViewport((v) => ({ ...v, tx: v.tx + dx, ty: v.ty + dy })),
      fitView: () => {
        const el = containerRef.current;
        if (!el) return;
        const cw = el.clientWidth || 1;
        const ch = el.clientHeight || 1;
        const pad = 24;
        const sx = (cw - pad * 2) / Math.max(graph.width, 1);
        const sy = (ch - pad * 2) / Math.max(graph.height, 1);
        const scale = Math.min(maxZoom, Math.max(minZoom, Math.min(sx, sy, 1)));
        const tx = (cw - graph.width * scale) / 2;
        const ty = (ch - graph.height * scale) / 2;
        updateViewport({ scale, tx, ty });
      },
      resetView: () => updateViewport({ scale: 1, tx: 0, ty: 0 }),
      getViewport: () => viewportStateRef.current,
      setViewport: (next) => updateViewport(next),
    }),
    [graph.height, graph.width, maxZoom, minZoom, updateViewport, zoomStep],
  );

  useEffect(() => {
    if (viewportRef) viewportRef.current = api;
  }, [api, viewportRef]);

  const highlightedEdges = useMemo(() => {
    if (!selection) return new Set<string>();
    return new Set(
      graph.edges
        .filter((e) => e.from === selection || e.to === selection)
        .map((e) => e.id),
    );
  }, [graph.edges, selection]);

  const handleNodeClick = (node: PositionedNode, event: ReactMouseEvent) => {
    event.stopPropagation();
    setSelection(node.id);
    onNodeClick?.(node);
  };

  const handleBackgroundClick = () => {
    setSelection(null);
  };

  const onWheel = (event: React.WheelEvent) => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1 + zoomStep : 1 / (1 + zoomStep);
    updateViewport((v) => ({ ...v, scale: v.scale * factor }));
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    const target = event.target as Element;
    if (target.closest("[data-node-id]")) return;
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      tx: viewport.tx,
      ty: viewport.ty,
    };
    setIsPanning(true);
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    updateViewport({
      tx: dragRef.current.tx + dx,
      ty: dragRef.current.ty + dy,
    });
  };

  const onPointerUp = () => {
    dragRef.current = null;
    setIsPanning(false);
  };

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key === "Escape") setSelection(null);
    if (event.key === "+" || event.key === "=") api.zoomIn();
    if (event.key === "-" || event.key === "_") api.zoomOut();
    onKeyDown?.(event);
  };

  const exportSvg = useCallback(() => {
    if (svgRef.current) return serializeSvgElement(svgRef.current);
    return exportSvgFromContainer(containerRef.current);
  }, []);

  // Expose export on viewport ref object for convenience
  useEffect(() => {
    if (viewportRef?.current) {
      (viewportRef.current as ViewportApi & { exportSvg?: () => string }).exportSvg =
        exportSvg;
    }
  }, [exportSvg, viewportRef]);

  void layoutGeneration; // zoom must not re-layout — generation tracked for tests via data attr

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        touchAction: "none",
        cursor: isPanning ? "grabbing" : "default",
        ...style,
      }}
      data-layout-generation={layoutGeneration}
      data-testid="jsonflow-root"
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={handleBackgroundClick}
    >
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        role="img"
        aria-label="JsonFlow diagram"
        tabIndex={0}
        data-testid="jsonflow-svg"
        data-scale={viewport.scale}
        data-tx={viewport.tx}
        data-ty={viewport.ty}
        data-selected={selection ?? ""}
        onKeyDown={handleKeyDown}
        style={{ outline: "none" }}
      >
        <rect width="100%" height="100%" fill={t.background} data-testid="jsonflow-background" />
        <defs>
          <marker
            id="jsonflow-arrow"
            markerWidth="10"
            markerHeight="10"
            refX="8"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L0,6 L9,3 z" fill={t.edge} />
          </marker>
          <marker
            id="jsonflow-arrow-hl"
            markerWidth="10"
            markerHeight="10"
            refX="8"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L0,6 L9,3 z" fill={t.highlightEdge ?? t.edge} />
          </marker>
        </defs>
        <g
          data-testid="jsonflow-viewport"
          transform={`translate(${viewport.tx},${viewport.ty}) scale(${viewport.scale})`}
        >
          <rect
            x={0}
            y={0}
            width={graph.width}
            height={graph.height}
            fill="transparent"
          />
          {graph.groups?.map((group) => (
            <g key={group.id} data-group-id={group.id}>
              <rect
                x={group.x}
                y={group.y}
                width={group.width}
                height={group.height}
                fill={t.groupFill}
                stroke={t.nodeStroke}
                strokeDasharray="5 4"
                rx={8}
              />
              {group.label ? (
                <text
                  x={group.x + 8}
                  y={group.y + 14}
                  fill={t.text}
                  fontFamily="system-ui,sans-serif"
                  fontSize="12"
                >
                  {group.label}
                </text>
              ) : null}
            </g>
          ))}
          {graph.edges.map((e) => {
            const highlighted = highlightedEdges.has(e.id);
            const undirected = e.directed === false;
            const stroke = highlighted
              ? (t.highlightEdge ?? t.edge)
              : t.edge;
            const [a, b] = [e.points[0], e.points[e.points.length - 1]];
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            return (
              <g
                key={e.id}
                data-edge-id={e.id}
                data-directed={undirected ? "false" : "true"}
                data-highlighted={highlighted || undefined}
              >
                <path
                  d={pointsToPath(e.points)}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={highlighted ? 2.5 : 1.5}
                  strokeDasharray={e.type === "dashed" ? "6 5" : undefined}
                  markerEnd={
                    undirected
                      ? undefined
                      : highlighted
                        ? "url(#jsonflow-arrow-hl)"
                        : "url(#jsonflow-arrow)"
                  }
                />
                {e.label && (
                  <text
                    x={mx}
                    y={my - 7}
                    textAnchor="middle"
                    fill={t.text}
                    fontFamily="system-ui,sans-serif"
                    fontSize="12"
                  >
                    {e.label}
                  </text>
                )}
              </g>
            );
          })}
          {graph.nodes.map((n) => {
            const selected = selection === n.id;
            const renderer = n.type ? nodeRenderers?.[n.type] : undefined;
            if (renderer) {
              return (
                <g
                  key={n.id}
                  transform={`translate(${n.x},${n.y})`}
                  data-node-id={n.id}
                  data-selected={selected || undefined}
                  data-has-subgraph={n.subgraph ? "true" : undefined}
                  data-custom-renderer={n.type}
                  onClick={(event) => handleNodeClick(n, event)}
                  role="button"
                  tabIndex={0}
                >
                  {/*
                    Custom renderers return SVG children by default.
                    For HTML, wrap content in <foreignObject> inside the renderer
                    (see docs/custom-nodes.md).
                  */}
                  {renderer({
                    id: n.id,
                    label: n.label,
                    data: n.data,
                    selected,
                    width: n.width,
                    height: n.height,
                    ports: n.ports,
                    node: n,
                    theme: t,
                    onClick: (event) => handleNodeClick(n, event),
                  })}
                  {selected && (
                    <rect
                      x={0}
                      y={0}
                      width={n.width}
                      height={n.height}
                      fill="none"
                      stroke={t.selectionStroke ?? "#2563eb"}
                      strokeWidth={2}
                      rx={4}
                      style={{ pointerEvents: "none" }}
                    />
                  )}
                </g>
              );
            }
            return (
              <DefaultNode
                key={n.id}
                n={n}
                t={t}
                selected={selected}
                onClick={(event) => handleNodeClick(n, event)}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}

/** Helper for tests and consumers: export SVG string from a mounted root. */
export function exportSvg(root: HTMLElement | null): string {
  return exportSvgFromContainer(root);
}
