import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  layoutDiagram,
  moveNodes,
  type NodePositions,
  type RoutingMode,
} from "@jsonflowjs/core";
import { contentBox, zoomAt } from "./editor/coordinates.js";
import {
  createHistory,
  initHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryState,
} from "./editor/history.js";
import { keyboardDelta } from "./editor/snap.js";
import {
  handlePointerDown,
  handlePointerMove,
  handlePointerUp,
  type EditorRuntime,
  type PointerBag,
} from "./editor/pointer.js";
import { positionsEqual, positionsKey, snapshotPositions } from "./editor/positions.js";
import { primaryId, toggleId } from "./editor/selection.js";
import { exportSvgFromContainer, serializeSvgElement } from "./exportSvg.js";
import { GraphCanvas } from "./render/GraphCanvas.js";
import {
  darkTheme,
  lightTheme,
  type EditorApi,
  type JsonFlowEvent,
  type JsonFlowProps,
  type PositionEditReason,
  type ViewportApi,
  type ViewportChangeReason,
  type ViewportState,
} from "./types.js";

export { lightTheme, darkTheme };
export type { JsonFlowProps, ViewportApi, ViewportState, EditorApi };

function applyViewportDom(
  group: SVGGElement | null,
  svg: SVGSVGElement | null,
  viewport: ViewportState,
) {
  group?.setAttribute(
    "transform",
    `translate(${viewport.tx},${viewport.ty}) scale(${viewport.scale})`,
  );
  if (!svg) return;
  svg.setAttribute("data-scale", String(viewport.scale));
  svg.setAttribute("data-tx", String(viewport.tx));
  svg.setAttribute("data-ty", String(viewport.ty));
}

function clampViewport(viewport: ViewportState, minZoom: number, maxZoom: number): ViewportState {
  return {
    ...viewport,
    scale: Math.min(maxZoom, Math.max(minZoom, viewport.scale)),
  };
}

export function JsonFlow({
  data,
  theme,
  className,
  style,
  onNodeClick,
  nodeRenderers,
  defaultSelectedNodeId = null,
  defaultSelectedNodeIds,
  selectedNodeId,
  selectedNodeIds,
  onSelectionChange,
  onSelectedNodeIdsChange,
  minZoom = 0.2,
  maxZoom = 4,
  zoomStep = 0.15,
  onViewportChange,
  viewportRef,
  editorRef,
  positions,
  defaultPositions,
  onPositionsChange,
  onEditorEvent,
  readOnly = false,
  showGrid = false,
  snapToGrid = false,
  gridSize = 20,
  measuredSizes,
  routing = "orthogonal",
  onKeyDown,
}: JsonFlowProps) {
  const layoutKeyRef = useRef(0);
  const baseLayout = useMemo(() => {
    layoutKeyRef.current += 1;
    return layoutDiagram(data, { measuredSizes, routing });
  }, [data, measuredSizes, routing]);

  const positionsControlled = positions !== undefined;
  const [internalPositions, setInternalPositions] = useState<NodePositions>(
    defaultPositions ?? {},
  );
  const positionOverrides = positionsControlled ? positions! : internalPositions;
  const overrideKey = positionsKey(positionOverrides);
  const graph = useMemo(
    () => moveNodes(data, baseLayout, positionOverrides, routing),
    [data, baseLayout, overrideKey, positionOverrides, routing],
  );

  const selectionMode = selectedNodeIds !== undefined
    ? "multi"
    : selectedNodeId !== undefined
      ? "single"
      : "uncontrolled";
  const [internalSelection, setInternalSelection] = useState<string[]>(() => {
    if (defaultSelectedNodeIds?.length) return [...defaultSelectedNodeIds];
    if (defaultSelectedNodeId) return [defaultSelectedNodeId];
    return [];
  });
  const rawSelection =
    selectionMode === "multi"
      ? selectedNodeIds!
      : selectionMode === "single"
        ? selectedNodeId
          ? [selectedNodeId]
          : []
        : internalSelection;
  const selectionKey = rawSelection.join("\0");
  const selection = useMemo(
    () => (selectionKey ? selectionKey.split("\0") : []),
    [selectionKey],
  );

  const idsKey = data.nodes.map((node) => node.id).join("\0");
  const [seenIds, setSeenIds] = useState(idsKey);
  const historyRef = useRef<HistoryState<NodePositions>>(createHistory({}));
  if (seenIds !== idsKey) {
    setSeenIds(idsKey);
    historyRef.current = createHistory({});
    if (!positionsControlled) setInternalPositions({});
  }

  const [viewport, setViewport] = useState<ViewportState>({ scale: 1, tx: 0, ty: 0 });
  const viewportStateRef = useRef(viewport);
  const bagRef = useRef<PointerBag>({ session: null, suppressClick: false });
  if (bagRef.current.session?.kind !== "pan") viewportStateRef.current = viewport;

  const graphRef = useRef(graph);
  const dataRef = useRef(data);
  const selectionRef = useRef<readonly string[]>(selection);
  const readOnlyRef = useRef(readOnly);
  const snapRef = useRef(snapToGrid);
  const gridRef = useRef(gridSize > 0 ? gridSize : 20);
  const minZoomRef = useRef(minZoom);
  const maxZoomRef = useRef(maxZoom);
  const zoomStepRef = useRef(zoomStep);
  const routingRef = useRef<RoutingMode>(routing);
  const positionsControlledRef = useRef(positionsControlled);
  const onViewportChangeRef = useRef(onViewportChange);
  const onPositionsChangeRef = useRef(onPositionsChange);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const onSelectedNodeIdsChangeRef = useRef(onSelectedNodeIdsChange);
  const onEditorEventRef = useRef(onEditorEvent);
  const onNodeClickRef = useRef(onNodeClick);
  const onKeyDownRef = useRef(onKeyDown);
  graphRef.current = graph;
  dataRef.current = data;
  selectionRef.current = selection;
  readOnlyRef.current = readOnly;
  snapRef.current = snapToGrid;
  gridRef.current = gridSize > 0 ? gridSize : 20;
  minZoomRef.current = minZoom;
  maxZoomRef.current = maxZoom;
  zoomStepRef.current = zoomStep;
  routingRef.current = routing;
  positionsControlledRef.current = positionsControlled;
  onViewportChangeRef.current = onViewportChange;
  onPositionsChangeRef.current = onPositionsChange;
  onSelectionChangeRef.current = onSelectionChange;
  onSelectedNodeIdsChangeRef.current = onSelectedNodeIdsChange;
  onEditorEventRef.current = onEditorEvent;
  onNodeClickRef.current = onNodeClick;
  onKeyDownRef.current = onKeyDown;

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const viewportGRef = useRef<SVGGElement>(null);
  const runtimeRef = useRef<EditorRuntime | null>(null);
  const palette = useMemo(() => ({ ...lightTheme, ...theme }), [theme]);
  const gridId = `jsonflow-grid-${useId().replace(/:/g, "")}`;
  const safeGrid = gridSize > 0 ? gridSize : 20;

  const emit = useCallback((event: JsonFlowEvent) => {
    onEditorEventRef.current?.(event);
  }, []);

  const emitHistory = useCallback(
    (history: HistoryState<NodePositions>) => {
      emit({
        type: "historychange",
        canUndo: history.past.length > 0,
        canRedo: history.future.length > 0,
      });
    },
    [emit],
  );

  const commitSelection = useCallback(
    (ids: readonly string[]) => {
      const next = [...ids];
      selectionRef.current = next;
      if (selectedNodeIds === undefined && selectedNodeId === undefined) setInternalSelection(next);
      const primary = primaryId(next);
      onSelectionChangeRef.current?.(primary);
      onSelectedNodeIdsChangeRef.current?.(next);
      emit({ type: "selectionchange", nodeIds: next, primaryId: primary });
    },
    [emit, selectedNodeId, selectedNodeIds],
  );

  const commitPositions = useCallback(
    (next: NodePositions, movedIds: readonly string[], reason: PositionEditReason) => {
      if (readOnlyRef.current) return;
      let history = historyRef.current;
      if (!history.initialized) history = initHistory(snapshotPositions(graphRef.current));
      const pushed = pushHistory(history, next, positionsEqual);
      if (pushed === history) return;
      historyRef.current = pushed;
      if (!positionsControlledRef.current) setInternalPositions(next);
      onPositionsChangeRef.current?.(next, { reason, movedIds });
      emit({ type: "positionscommit", positions: next, movedIds, reason });
      emitHistory(pushed);
    },
    [emit, emitHistory],
  );

  const restoreHistory = useCallback(
    (reason: "undo" | "redo") => {
    if (readOnlyRef.current) return;
    const nextHistory = reason === "undo" ? undoHistory(historyRef.current) : redoHistory(historyRef.current);
    if (nextHistory === historyRef.current) return;
    historyRef.current = nextHistory;
      if (!positionsControlledRef.current) setInternalPositions(nextHistory.present);
      const movedIds = Object.keys(nextHistory.present);
      onPositionsChangeRef.current?.(nextHistory.present, { reason, movedIds });
      emit({
        type: "positionscommit",
        positions: nextHistory.present,
        movedIds,
        reason,
      });
      emitHistory(nextHistory);
    },
    [emit, emitHistory],
  );

  const commitViewport = useCallback(
    (next: ViewportState, reason: ViewportChangeReason) => {
      const clamped = clampViewport(next, minZoomRef.current, maxZoomRef.current);
      viewportStateRef.current = clamped;
      applyViewportDom(viewportGRef.current, svgRef.current, clamped);
      setViewport(clamped);
      onViewportChangeRef.current?.(clamped);
      emit({ type: "viewportchange", viewport: clamped, reason });
    },
    [emit],
  );

  const previewViewport = useCallback((next: ViewportState) => {
    const clamped = clampViewport(next, minZoomRef.current, maxZoomRef.current);
    viewportStateRef.current = clamped;
    applyViewportDom(viewportGRef.current, svgRef.current, clamped);
  }, []);

  const zoomBy = useCallback(
    (
      factor: number,
      reason: ViewportChangeReason,
      client?: { x: number; y: number },
    ) => {
      const current = viewportStateRef.current;
      const svg = svgRef.current;
      if (client && svg) {
        commitViewport(
          zoomAt(
            current,
            factor,
            client.x,
            client.y,
            svg.getBoundingClientRect(),
            minZoomRef.current,
            maxZoomRef.current,
          ),
          reason,
        );
        return;
      }
      commitViewport({ ...current, scale: current.scale * factor }, reason);
    },
    [commitViewport],
  );

  const nudge = useCallback(
    (dx: number, dy: number) => {
      if (readOnlyRef.current || (dx === 0 && dy === 0)) return;
      const ids = selectionRef.current;
      if (!ids.length) return;
      const current = snapshotPositions(graphRef.current);
      const next: NodePositions = { ...current };
      const moved: string[] = [];
      for (const id of ids) {
        const point = current[id];
        if (!point) continue;
        next[id] = { x: point.x + dx, y: point.y + dy };
        moved.push(id);
      }
      commitPositions(next, moved, "nudge");
    },
    [commitPositions],
  );

  const api = useMemo<EditorApi>(
    () => ({
      zoomIn: () => zoomBy(1 + zoomStepRef.current, "api"),
      zoomOut: () => zoomBy(1 / (1 + zoomStepRef.current), "api"),
      panBy: (dx, dy) => {
        const current = viewportStateRef.current;
        commitViewport({ ...current, tx: current.tx + dx, ty: current.ty + dy }, "api");
      },
      fitView: () => {
        const element = containerRef.current;
        const currentGraph = graphRef.current;
        if (!element || !currentGraph) return;
        const cw = element.clientWidth || 1;
        const ch = element.clientHeight || 1;
        const box = contentBox(currentGraph);
        const pad = 24;
        const sx = (cw - pad * 2) / Math.max(box.width, 1);
        const sy = (ch - pad * 2) / Math.max(box.height, 1);
        const scale = Math.min(
          maxZoomRef.current,
          Math.max(minZoomRef.current, Math.min(sx, sy, 1)),
        );
        commitViewport(
          {
            scale,
            tx: (cw - box.width * scale) / 2 - box.minX * scale,
            ty: (ch - box.height * scale) / 2 - box.minY * scale,
          },
          "api",
        );
      },
      resetView: () => commitViewport({ scale: 1, tx: 0, ty: 0 }, "api"),
      getViewport: () => viewportStateRef.current,
      setViewport: (next) => commitViewport({ ...viewportStateRef.current, ...next }, "api"),
      undo: () => restoreHistory("undo"),
      redo: () => restoreHistory("redo"),
      canUndo: () => historyRef.current.past.length > 0,
      canRedo: () => historyRef.current.future.length > 0,
      getPositions: () => snapshotPositions(graphRef.current),
      getSelection: () => selectionRef.current,
      selectAll: () => commitSelection(graphRef.current.nodes.map((node) => node.id)),
      nudge,
    }),
    [commitSelection, commitViewport, nudge, restoreHistory, zoomBy],
  );

  useEffect(() => {
    if (viewportRef) viewportRef.current = api;
    if (editorRef) editorRef.current = api;
  }, [api, editorRef, viewportRef]);

  const exportSvg = useCallback(() => {
    if (svgRef.current) return serializeSvgElement(svgRef.current);
    return exportSvgFromContainer(containerRef.current);
  }, []);

  useEffect(() => {
    if (viewportRef?.current) {
      (viewportRef.current as ViewportApi & { exportSvg?: () => string }).exportSvg = exportSvg;
    }
  }, [exportSvg, viewportRef]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (!runtimeRef.current) return;
      handlePointerMove(bagRef.current, runtimeRef.current, event);
    };
    const onUp = (event: PointerEvent) => {
      if (!runtimeRef.current) return;
      handlePointerUp(bagRef.current, runtimeRef.current, event);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  runtimeRef.current = {
    readOnly,
    snapToGrid,
    gridSize: safeGrid,
    routing,
    data,
    graph,
    selection,
    getViewport: () => viewportStateRef.current,
    getSvg: () => svgRef.current,
    getContainer: () => containerRef.current,
    commitPositions: (next, movedIds) => commitPositions(next, movedIds, "drag"),
    commitSelection,
    commitViewport: (next) => commitViewport(next, "pan"),
    previewViewport,
  };

  const onCanvasNodeClick = useCallback(
    (id: string, event: ReactMouseEvent) => {
      event.stopPropagation();
      if (bagRef.current.suppressClick) {
        bagRef.current.suppressClick = false;
        return;
      }
      const next = event.ctrlKey || event.metaKey ? toggleId(selectionRef.current, id) : [id];
      commitSelection(next);
      const node = graphRef.current.nodes.find((item) => item.id === id);
      if (node) onNodeClickRef.current?.(node);
    },
    [commitSelection],
  );

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    onKeyDownRef.current?.(event);
    if (event.defaultPrevented) return;
    const key = event.key;
    if (key === "Escape") {
      commitSelection([]);
      return;
    }
    if (key === "+" || key === "=") {
      event.preventDefault();
      zoomBy(1 + zoomStepRef.current, "keyboard");
      return;
    }
    if (key === "-" || key === "_") {
      event.preventDefault();
      zoomBy(1 / (1 + zoomStepRef.current), "keyboard");
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "a") {
      event.preventDefault();
      commitSelection(graphRef.current.nodes.map((node) => node.id));
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "z") {
      event.preventDefault();
      restoreHistory(event.shiftKey ? "redo" : "undo");
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "y") {
      event.preventDefault();
      restoreHistory("redo");
      return;
    }
    const directionX = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
    const directionY = key === "ArrowUp" ? -1 : key === "ArrowDown" ? 1 : 0;
    if (directionX === 0 && directionY === 0) return;
    event.preventDefault();
    if (readOnlyRef.current || !selectionRef.current.length) return;
    const current = snapshotPositions(graphRef.current);
    const anchorId = selectionRef.current[selectionRef.current.length - 1];
    const anchor = current[anchorId];
    if (!anchor) return;
    const multiplier = event.shiftKey ? 5 : 1;
    nudge(
      keyboardDelta(anchor.x, directionX, snapRef.current, gridRef.current, multiplier),
      keyboardDelta(anchor.y, directionY, snapRef.current, gridRef.current, multiplier),
    );
  };

  const liveViewport = bagRef.current.session?.kind === "pan" ? viewportStateRef.current : viewport;

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        touchAction: "none",
        userSelect: "none",
        ...style,
      }}
      data-layout-generation={layoutKeyRef.current}
      data-testid="jsonflow-root"
      data-readonly={readOnly ? "true" : "false"}
      onWheel={(event) => {
        event.preventDefault();
        const factor = event.deltaY < 0 ? 1 + zoomStepRef.current : 1 / (1 + zoomStepRef.current);
        zoomBy(factor, "wheel", { x: event.clientX, y: event.clientY });
      }}
      onPointerDown={(event) => {
        if (!runtimeRef.current) return;
        handlePointerDown(bagRef.current, runtimeRef.current, event);
      }}
      onClick={(event) => {
        if (bagRef.current.suppressClick) {
          bagRef.current.suppressClick = false;
          return;
        }
        const target = event.target;
        if (target instanceof Element && target.closest("[data-node-id]")) return;
        if (event.shiftKey) return;
        commitSelection([]);
      }}
    >
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        role="img"
        aria-label="JsonFlow diagram"
        tabIndex={0}
        data-testid="jsonflow-svg"
        data-scale={liveViewport.scale}
        data-tx={liveViewport.tx}
        data-ty={liveViewport.ty}
        data-selected={primaryId(selection) ?? ""}
        data-selected-ids={selection.join(",")}
        onKeyDown={handleKeyDown}
        style={{ outline: "none", display: "block", width: "100%", height: "100%" }}
      >
        <rect width="100%" height="100%" fill={palette.background} data-testid="jsonflow-background" />
        <defs>
          <marker
            id="jsonflow-arrow"
            markerWidth="10"
            markerHeight="10"
            refX="8"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L0,6 L9,3 z" fill={palette.edge} />
          </marker>
          <marker
            id="jsonflow-arrow-hl"
            markerWidth="10"
            markerHeight="10"
            refX="8"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L0,6 L9,3 z" fill={palette.highlightEdge ?? palette.edge} />
          </marker>
        </defs>
        <g
          ref={viewportGRef}
          data-testid="jsonflow-viewport"
          transform={`translate(${liveViewport.tx},${liveViewport.ty}) scale(${liveViewport.scale})`}
        >
          <GraphCanvas
            graph={graph}
            selection={selection}
            theme={palette}
            showGrid={showGrid}
            gridSize={safeGrid}
            gridId={gridId}
            readOnly={readOnly}
            nodeRenderers={nodeRenderers}
            onNodeClick={onCanvasNodeClick}
          />
        </g>
      </svg>
    </div>
  );
}

/** Helper for tests and consumers: export SVG string from a mounted root. */
export function exportSvg(root: HTMLElement | null): string {
  return exportSvgFromContainer(root);
}
