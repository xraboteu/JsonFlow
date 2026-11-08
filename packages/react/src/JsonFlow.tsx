import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { flushSync } from "react-dom";
import {
  connectNodes,
  disconnectNodes,
  ensureEdgeIds,
  layoutDiagram,
  moveNodes,
  reconnectNodes,
  validateConnection,
  withNodePositions,
  type ConnectionCandidate,
  type Diagram,
  type DiagramEdge,
  type NodePositions,
  type LayoutResult,
  type Point,
  type ReconnectPatch,
  type RoutingMode,
} from "@jsonflowjs/core";
import { contentBox, windowContains, worldWindow, zoomAt, type WorldWindow } from "./editor/coordinates.js";
import { blankSnapshot, edgeListKey, sameEdges, sameSnapshot, type EditorSnapshot } from "./editor/edges.js";
import {
  createHistory,
  initHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryState,
} from "./editor/history.js";
import { connectionPreviewPoints, setConnectionPreview, setHotPort } from "./editor/preview.js";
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
import { CULL_NODE_THRESHOLD } from "./render/cull.js";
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

const EMPTY_LAYOUT: LayoutResult = { width: 0, height: 0, nodes: [], edges: [] };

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
  connections = true,
  connectionPolicy,
  connectionRules,
  connectionDirected = true,
  onError,
}: JsonFlowProps) {
  const layoutKeyRef = useRef(0);
  const positionsControlled = positions !== undefined;
  const [internalPositions, setInternalPositions] = useState<NodePositions>(
    defaultPositions ?? {},
  );
  const positionOverrides = positionsControlled ? positions! : internalPositions;
  const overrideKey = positionsKey(positionOverrides);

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

  const idsKey = useMemo(() => data.nodes.map((node) => node.id).join("\0"), [data.nodes]);
  const edgesKey = useMemo(() => edgeListKey(data.edges), [data.edges]);
  const [seenIds, setSeenIds] = useState(idsKey);
  const [edgeState, setEdgeState] = useState(() => ({
    sourceKey: edgeListKey(data.edges),
    overlay: null as DiagramEdge[] | null,
  }));
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const historyRef = useRef<HistoryState<EditorSnapshot>>(createHistory(blankSnapshot()));
  if (seenIds !== idsKey) {
    setSeenIds(idsKey);
    historyRef.current = createHistory(blankSnapshot());
    setEdgeState({ sourceKey: edgesKey, overlay: null });
    setSelectedEdgeId(null);
    if (!positionsControlled) setInternalPositions({});
  } else if (edgeState.sourceKey !== edgesKey) {
    const echoed = edgeState.overlay !== null && sameEdges(edgeState.overlay, data.edges);
    if (!echoed) historyRef.current = createHistory(blankSnapshot());
    setEdgeState({ sourceKey: edgesKey, overlay: null });
  }

  const displayedEdges =
    seenIds === idsKey && edgeState.sourceKey === edgesKey
      ? (edgeState.overlay ?? data.edges)
      : data.edges;
  const identifiedEdges = useMemo(() => ensureEdgeIds(displayedEdges), [displayedEdges]);
  const editable = useMemo(
    () => (identifiedEdges === data.edges ? data : { ...data, edges: identifiedEdges }),
    [data, identifiedEdges],
  );
  const baseLayout = useMemo(() => {
    try {
      layoutKeyRef.current += 1;
      return {
        error: null as Error | null,
        layout: layoutDiagram(editable, { measuredSizes, routing }),
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error : new Error(String(error)),
        layout: EMPTY_LAYOUT,
      };
    }
  }, [editable, measuredSizes, routing]);
  const graph = useMemo(
    () =>
      baseLayout.error
        ? baseLayout.layout
        : moveNodes(editable, baseLayout.layout, positionOverrides, routing),
    [editable, baseLayout, overrideKey, positionOverrides, routing],
  );
  if (selectedEdgeId && !identifiedEdges.some((edge) => edge.id === selectedEdgeId)) {
    setSelectedEdgeId(null);
  }

  const [viewport, setViewport] = useState<ViewportState>({ scale: 1, tx: 0, ty: 0 });
  const [viewportBox, setViewportBox] = useState({ width: 0, height: 0, measured: false });
  const [forceFull, setForceFull] = useState(false);
  const viewportStateRef = useRef(viewport);
  const viewportBoxRef = useRef(viewportBox);
  const forceFullRef = useRef(forceFull);
  const mountedWindowRef = useRef<WorldWindow | null>(null);
  const sceneEpoch = useRef(0);
  const sceneMark = useRef<{ graph: LayoutResult; view: WorldWindow | null } | null>(null);
  viewportBoxRef.current = viewportBox;
  forceFullRef.current = forceFull;
  const bagRef = useRef<PointerBag>({ session: null, suppressClick: false });
  if (bagRef.current.session?.kind !== "pan") viewportStateRef.current = viewport;

  const displayedEdgesRef = useRef<DiagramEdge[]>(identifiedEdges);
  displayedEdgesRef.current = identifiedEdges;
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
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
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
  const helpId = `jsonflow-help-${useId().replace(/:/g, "")}`;
  const safeGrid = gridSize > 0 ? gridSize : 20;

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const publish = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      setViewportBox((previous) =>
        previous.measured && previous.width === width && previous.height === height
          ? previous
          : { width, height, measured: true },
      );
    };
    publish();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(publish);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const emit = useCallback((event: JsonFlowEvent) => {
    onEditorEventRef.current?.(event);
  }, []);

  const emitHistory = useCallback(
    (history: HistoryState<EditorSnapshot>) => {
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

  const diagramWith = useCallback((edges: readonly DiagramEdge[], at: NodePositions): Diagram => {
    return withNodePositions({ ...dataRef.current, edges: [...edges] }, at);
  }, []);

  const commitPositions = useCallback(
    (next: NodePositions, movedIds: readonly string[], reason: PositionEditReason) => {
      if (readOnlyRef.current) return;
      const currentEdges = displayedEdgesRef.current;
      let history = historyRef.current;
      if (!history.initialized) {
        history = initHistory({ positions: snapshotPositions(graphRef.current), edges: currentEdges });
      }
      const pushed = pushHistory(history, { positions: next, edges: currentEdges }, sameSnapshot);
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
      const previous = historyRef.current;
      const nextHistory = reason === "undo" ? undoHistory(previous) : redoHistory(previous);
      if (nextHistory === previous) return;
      historyRef.current = nextHistory;
      const positionsChanged = !positionsEqual(previous.present.positions, nextHistory.present.positions);
      const edgesChanged = !sameEdges(previous.present.edges, nextHistory.present.edges);
      if (!positionsControlledRef.current) setInternalPositions(nextHistory.present.positions);
      if (edgesChanged) {
        setEdgeState((state) => ({ sourceKey: state.sourceKey, overlay: [...nextHistory.present.edges] }));
        emit({
          type: "graphchange",
          reason,
          edges: nextHistory.present.edges,
          diagram: diagramWith(nextHistory.present.edges, nextHistory.present.positions),
        });
      }
      if (positionsChanged) {
        const movedIds = Object.keys(nextHistory.present.positions);
        onPositionsChangeRef.current?.(nextHistory.present.positions, { reason, movedIds });
        emit({
          type: "positionscommit",
          positions: nextHistory.present.positions,
          movedIds,
          reason,
        });
      }
      emitHistory(nextHistory);
    },
    [diagramWith, emit, emitHistory],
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
    const mounted = mountedWindowRef.current;
    const box = viewportBoxRef.current;
    if (!mounted || box.width <= 0 || box.height <= 0) return;
    const visible = worldWindow(clamped, box.width, box.height, 0);
    if (!windowContains(mounted, visible)) setViewport(clamped);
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

  const connectionPolicyRef = useRef(connectionPolicy);
  const connectionRulesRef = useRef(connectionRules);
  const connectionDirectedRef = useRef(connectionDirected);
  const connectionsRef = useRef(connections);
  connectionPolicyRef.current = connectionPolicy;
  connectionRulesRef.current = connectionRules;
  connectionDirectedRef.current = connectionDirected;
  connectionsRef.current = connections;

  const editingEnabled = () => connectionsRef.current && !readOnlyRef.current;
  const currentDiagram = (): Diagram => {
    const edges = displayedEdgesRef.current;
    return edges === dataRef.current.edges ? dataRef.current : { ...dataRef.current, edges };
  };
  const validationOptions = () => ({
    policy: connectionPolicyRef.current,
    rules: connectionRulesRef.current,
  });

  const applyGraphEdit = (
    nextEdges: DiagramEdge[],
    reason: "create" | "delete" | "reconnect",
    notify: (edges: DiagramEdge[]) => void,
  ): boolean => {
    if (!editingEnabled()) return false;
    const positions = snapshotPositions(graphRef.current);
    const currentEdges = displayedEdgesRef.current;
    let history = historyRef.current;
    if (!history.initialized) history = initHistory({ positions, edges: currentEdges });
    const pushed = pushHistory(history, { positions, edges: nextEdges }, sameSnapshot);
    if (pushed === history) return false;
    historyRef.current = pushed;
    setEdgeState((state) => ({ sourceKey: state.sourceKey, overlay: nextEdges }));
    notify(nextEdges);
    emit({
      type: "graphchange",
      reason,
      edges: nextEdges,
      diagram: diagramWith(nextEdges, positions),
    });
    emitHistory(pushed);
    return true;
  };

  const connectCommand = (candidate: ConnectionCandidate): boolean => {
    if (!editingEnabled()) return false;
    const draft =
      candidate.directed === undefined && !connectionDirectedRef.current
        ? { ...candidate, directed: false as const }
        : candidate;
    const result = connectNodes(currentDiagram(), draft, validationOptions());
    if (!result.ok) {
      emit({ type: "connectionreject", draft, issues: result.issues });
      return false;
    }
    const applied = applyGraphEdit(result.diagram.edges, "create", (edges) => {
      emit({ type: "edgecreate", edge: result.edge, edges });
    });
    if (applied && result.edge.id) setSelectedEdgeId(result.edge.id);
    return applied;
  };

  const disconnectCommand = (edgeId: string): boolean => {
    if (!editingEnabled()) return false;
    const result = disconnectNodes(currentDiagram(), edgeId);
    if (!result.ok) return false;
    const applied = applyGraphEdit(result.diagram.edges, "delete", (edges) => {
      emit({ type: "edgedelete", edgeId, edge: result.edge, edges });
    });
    if (applied) setSelectedEdgeId((current) => (current === edgeId ? null : current));
    return applied;
  };

  const reconnectCommand = (edgeId: string, patch: ReconnectPatch, endpoint?: "from" | "to"): boolean => {
    if (!editingEnabled()) return false;
    const result = reconnectNodes(currentDiagram(), edgeId, patch, { ...validationOptions(), endpoint });
    if (!result.ok) {
      const current = displayedEdgesRef.current.find((edge) => edge.id === edgeId);
      emit({
        type: "connectionreject",
        endpoint,
        draft: {
          id: edgeId,
          from: patch.from ?? current?.from ?? "",
          to: patch.to ?? current?.to ?? "",
          fromPort: patch.fromPort ?? current?.fromPort,
          toPort: patch.toPort ?? current?.toPort,
          directed: current?.directed,
        },
        issues: result.issues,
      });
      return false;
    }
    if (result.unchanged) return true;
    return applyGraphEdit(result.diagram.edges, "reconnect", (edges) => {
      emit({
        type: "edgereconnect",
        edgeId,
        previous: result.previous,
        edge: result.edge,
        endpoint: result.endpoint,
        edges,
      });
    });
  };

  const commandsRef = useRef({
    connect: connectCommand,
    disconnect: disconnectCommand,
    reconnect: reconnectCommand,
  });
  commandsRef.current = {
    connect: connectCommand,
    disconnect: disconnectCommand,
    reconnect: reconnectCommand,
  };

  const exportDiagramSvg = useCallback(() => {
    const write = () => {
      if (svgRef.current) return serializeSvgElement(svgRef.current);
      return exportSvgFromContainer(containerRef.current);
    };
    if (graphRef.current.nodes.length < CULL_NODE_THRESHOLD || forceFullRef.current) return write();
    flushSync(() => setForceFull(true));
    try {
      return write();
    } finally {
      flushSync(() => setForceFull(false));
    }
  }, []);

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
      getEdges: () => displayedEdgesRef.current,
      connect: (edge) => commandsRef.current.connect(edge),
      disconnect: (edgeId) => commandsRef.current.disconnect(edgeId),
      reconnect: (edgeId, patch) => commandsRef.current.reconnect(edgeId, patch),
      exportSvg: exportDiagramSvg,
    }),
    [commitSelection, commitViewport, exportDiagramSvg, nudge, restoreHistory, zoomBy],
  );

  useEffect(() => {
    if (viewportRef) viewportRef.current = api;
    if (editorRef) editorRef.current = api;
  }, [api, editorRef, viewportRef]);

  useEffect(() => {
    if (baseLayout.error) onErrorRef.current?.(baseLayout.error);
  }, [baseLayout.error]);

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

  const showConnectionPreview = (from: Point, to: Point, valid: boolean | null, hot: { nodeId: string; portId: string } | null) => {
    const svg = svgRef.current;
    if (!svg) return;
    setConnectionPreview(svg, connectionPreviewPoints(from, to, routingRef.current), valid);
    setHotPort(svg, hot?.nodeId ?? null, hot?.portId ?? null);
  };
  const hideConnectionPreview = () => {
    const svg = svgRef.current;
    if (!svg) return;
    setConnectionPreview(svg, null, null);
    setHotPort(svg, null, null);
  };

  runtimeRef.current = {
    readOnly,
    connectionsEnabled: connections && !readOnly,
    directedConnections: connectionDirected,
    snapToGrid,
    gridSize: safeGrid,
    routing,
    data: editable,
    graph,
    selection,
    getViewport: () => viewportStateRef.current,
    getSvg: () => svgRef.current,
    getContainer: () => containerRef.current,
    commitPositions: (next, movedIds) => commitPositions(next, movedIds, "drag"),
    commitSelection,
    commitViewport: (next) => commitViewport(next, "pan"),
    previewViewport,
    portPoint: (nodeId, portId) => {
      const node = graphRef.current.nodes.find((item) => item.id === nodeId);
      const port = node?.ports.find((item) => item.id === portId);
      return port ? { x: port.x, y: port.y } : null;
    },
    edgeEnd: (edgeId, end) => {
      const edge = graphRef.current.edges.find((item) => item.id === edgeId);
      if (!edge?.points.length) return null;
      const point = end === "from" ? edge.points[0] : edge.points[edge.points.length - 1];
      return {
        nodeId: end === "from" ? edge.from : edge.to,
        portId: end === "from" ? edge.fromPort : edge.toPort,
        point,
        directed: edge.directed,
      };
    },
    draftIsValid: (draft, ignoreEdgeId) =>
      validateConnection(currentDiagram(), draft, { ...validationOptions(), ignoreEdgeId }).ok,
    commitConnect: (draft) => {
      commandsRef.current.connect(draft);
    },
    commitReconnect: (edgeId, endpoint, nodeId, portId) => {
      const patch = endpoint === "from" ? { from: nodeId, fromPort: portId } : { to: nodeId, toPort: portId };
      commandsRef.current.reconnect(edgeId, patch, endpoint);
    },
    selectEdge: (edgeId) => setSelectedEdgeId(edgeId),
    showConnectionPreview,
    hideConnectionPreview,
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
      setSelectedEdgeId(null);
      return;
    }
    if ((key === "Delete" || key === "Backspace") && selectedEdgeId) {
      event.preventDefault();
      commandsRef.current.disconnect(selectedEdgeId);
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

  const viewWindow = useMemo(() => {
    if (forceFull || baseLayout.error || graph.nodes.length < CULL_NODE_THRESHOLD) return null;
    if (!viewportBox.measured || viewportBox.width <= 0 || viewportBox.height <= 0) return null;
    return worldWindow(viewport, viewportBox.width, viewportBox.height);
  }, [baseLayout.error, forceFull, graph.nodes.length, viewport, viewportBox]);
  mountedWindowRef.current = viewWindow;
  if (
    !sceneMark.current ||
    sceneMark.current.graph !== graph ||
    sceneMark.current.view !== viewWindow
  ) {
    sceneMark.current = { graph, view: viewWindow };
    sceneEpoch.current += 1;
  }
  const suspendScene =
    !forceFull &&
    !baseLayout.error &&
    graph.nodes.length >= CULL_NODE_THRESHOLD &&
    !viewportBox.measured;

  if (baseLayout.error && !onError) throw baseLayout.error;

  const liveViewport = bagRef.current.session?.kind === "pan" ? viewportStateRef.current : viewport;

  if (baseLayout.error) {
    return (
      <div
        role="alert"
        data-testid="jsonflow-error"
        style={{ padding: 16, color: "#991b1b", ...style }}
      >
        {baseLayout.error.message}
      </div>
    );
  }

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
        if (target instanceof Element && (target.closest("[data-edge-id]") || target.closest("[data-port-id]"))) {
          return;
        }
        if (event.shiftKey) return;
        commitSelection([]);
        setSelectedEdgeId(null);
      }}
    >
      <style>
        {".jsonflow-surface{outline:none}.jsonflow-surface:focus-visible{outline:2px solid #2563eb;outline-offset:-2px}"}
      </style>
      <p
        id={helpId}
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clip: "rect(0 0 0 0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      >
        Diagramme. Flèches pour déplacer la sélection, plus et moins pour zoomer, Échap pour effacer la
        sélection.
      </p>
      <svg
        ref={svgRef}
        className="jsonflow-surface"
        width="100%"
        height="100%"
        role="application"
        aria-roledescription="éditeur de graphe"
        aria-label="JsonFlow diagram"
        aria-describedby={helpId}
        tabIndex={0}
        data-testid="jsonflow-svg"
        data-geometry-token={sceneEpoch.current}
        data-scale={liveViewport.scale}
        data-tx={liveViewport.tx}
        data-ty={liveViewport.ty}
        data-selected={primaryId(selection) ?? ""}
        data-selected-ids={selection.join(",")}
        data-selected-edge={selectedEdgeId ?? ""}
        onKeyDown={handleKeyDown}
        style={{ display: "block", width: "100%", height: "100%" }}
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
            viewWindow={viewWindow}
            suspended={suspendScene}
            selection={selection}
            theme={palette}
            showGrid={showGrid}
            gridSize={safeGrid}
            gridId={gridId}
            readOnly={readOnly}
            interactive={connections && !readOnly}
            selectedEdgeId={selectedEdgeId}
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
