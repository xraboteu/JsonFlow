import {
  moveNodes,
  type Diagram,
  type LayoutResult,
  type NodePositions,
  type Point,
  type RoutingMode,
} from "@jsonflowjs/core";
import type { ViewportState } from "../types.js";
import { clientToWorld } from "./coordinates.js";
import { clearNodeOffsets, setMarquee, setNodeOffsets, syncGeometry } from "./preview.js";
import { dragDelta } from "./snap.js";
import { idsInRect, mergeSelection, normalizeRect } from "./selection.js";
import { snapshotPositions } from "./positions.js";

const NODE_DRAG_THRESHOLD = 4;

export interface DragSessionBase {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  moved: boolean;
}

export type DragSession =
  | (DragSessionBase & {
      kind: "pan";
      originTx: number;
      originTy: number;
    })
  | (DragSessionBase & {
      kind: "marquee";
      startWorld: { x: number; y: number };
      additive: boolean;
    })
  | (DragSessionBase & {
      kind: "node";
      startWorld: { x: number; y: number };
      originPositions: NodePositions;
      movingIds: string[];
      primaryId: string;
      selectionAtStart: readonly string[];
    })
  | (DragSessionBase & {
      kind: "connect";
      fromNodeId: string;
      fromPortId: string;
      origin: Point;
    })
  | (DragSessionBase & {
      kind: "reconnect";
      edgeId: string;
      endpoint: "from" | "to";
      fixedNodeId: string;
      fixedPortId?: string;
      fixedPoint: Point;
      directed?: boolean;
    })
  | (DragSessionBase & {
      kind: "edge";
      edgeId: string;
    });

export interface PointerBag {
  session: DragSession | null;
  suppressClick: boolean;
}

export interface PointerLike {
  clientX: number;
  clientY: number;
  button: number;
  pointerId: number;
  shiftKey: boolean;
  target: EventTarget | null;
}

export interface ConnectionDraft {
  from: string;
  to: string;
  fromPort?: string;
  toPort?: string;
  directed?: boolean;
}

export interface EditorRuntime {
  readOnly: boolean;
  connectionsEnabled: boolean;
  directedConnections: boolean;
  snapToGrid: boolean;
  gridSize: number;
  routing: RoutingMode;
  data: Diagram;
  graph: LayoutResult;
  selection: readonly string[];
  getViewport: () => ViewportState;
  getSvg: () => SVGSVGElement | null;
  getContainer: () => HTMLDivElement | null;
  commitPositions: (next: NodePositions, movedIds: readonly string[]) => void;
  commitSelection: (ids: readonly string[]) => void;
  commitViewport: (next: ViewportState) => void;
  previewViewport: (next: ViewportState) => void;
  portPoint: (nodeId: string, portId: string) => Point | null;
  edgeEnd: (
    edgeId: string,
    end: "from" | "to",
  ) => { nodeId: string; portId?: string; point: Point; directed?: boolean } | null;
  draftIsValid: (draft: ConnectionDraft, ignoreEdgeId?: string) => boolean;
  commitConnect: (draft: { from: string; to: string; fromPort: string; toPort: string }) => void;
  commitReconnect: (edgeId: string, endpoint: "from" | "to", nodeId: string, portId: string) => void;
  selectEdge: (edgeId: string | null) => void;
  showConnectionPreview: (
    from: Point,
    to: Point,
    valid: boolean | null,
    hot: { nodeId: string; portId: string } | null,
  ) => void;
  hideConnectionPreview: () => void;
}

export function portAt(target: EventTarget | null): { nodeId: string; portId: string } | null {
  if (!(target instanceof Element)) return null;
  const port = target.closest("[data-port-id]");
  if (!port) return null;
  const portId = port.getAttribute("data-port-id");
  const nodeId =
    port.getAttribute("data-port-node") ?? port.closest("[data-node-id]")?.getAttribute("data-node-id");
  if (!portId || !nodeId) return null;
  return { nodeId, portId };
}

export function edgeAt(target: EventTarget | null): { edgeId: string; end: "from" | "to" | null } | null {
  if (!(target instanceof Element)) return null;
  const endElement = target.closest("[data-edge-end]");
  if (endElement) {
    const edgeId = endElement.closest("[data-edge-id]")?.getAttribute("data-edge-id");
    const end = endElement.getAttribute("data-edge-end");
    if (edgeId && (end === "from" || end === "to")) return { edgeId, end };
  }
  const edgeId = target.closest("[data-edge-id]")?.getAttribute("data-edge-id");
  if (!edgeId) return null;
  return { edgeId, end: null };
}

function nodeIdFromTarget(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest("[data-node-id]")?.getAttribute("data-node-id") ?? null;
}

function worldFrom(runtime: EditorRuntime, event: PointerLike) {
  const svg = runtime.getSvg();
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  return clientToWorld(event.clientX, event.clientY, rect, runtime.getViewport());
}

function screenDistance(session: DragSession, event: PointerLike): number {
  return Math.hypot(event.clientX - session.startClientX, event.clientY - session.startClientY);
}

function focusSvg(runtime: EditorRuntime) {
  runtime.getSvg()?.focus();
}

export function handlePointerDown(bag: PointerBag, runtime: EditorRuntime, event: PointerLike): void {
  if (event.button !== 0 && event.button !== 1) return;
  if (bag.session) return;
  const nodeId = nodeIdFromTarget(event.target);
  const base = {
    pointerId: event.pointerId,
    startClientX: event.clientX,
    startClientY: event.clientY,
    moved: false,
  };

  if (event.button === 0 && runtime.connectionsEnabled) {
    const port = portAt(event.target);
    if (port) {
      const origin = runtime.portPoint(port.nodeId, port.portId);
      if (!origin) return;
      focusSvg(runtime);
      bag.session = {
        ...base,
        kind: "connect",
        fromNodeId: port.nodeId,
        fromPortId: port.portId,
        origin,
      };
      return;
    }
    const edge = edgeAt(event.target);
    if (edge?.end) {
      const fixedEnd = edge.end === "from" ? "to" : "from";
      const anchor = runtime.edgeEnd(edge.edgeId, fixedEnd);
      if (!anchor) return;
      focusSvg(runtime);
      bag.session = {
        ...base,
        kind: "reconnect",
        edgeId: edge.edgeId,
        endpoint: edge.end,
        fixedNodeId: anchor.nodeId,
        fixedPortId: anchor.portId,
        fixedPoint: anchor.point,
        directed: anchor.directed,
      };
      return;
    }
    if (edge) {
      focusSvg(runtime);
      bag.session = { ...base, kind: "edge", edgeId: edge.edgeId };
      return;
    }
  }

  if (event.button === 0 && nodeId && !runtime.readOnly && !event.shiftKey) {
    const world = worldFrom(runtime, event);
    if (!world) return;
    const selection = runtime.selection;
    const movingIds = selection.includes(nodeId) ? [...selection] : [nodeId];
    bag.session = {
      ...base,
      kind: "node",
      startWorld: world,
      originPositions: snapshotPositions(runtime.graph),
      movingIds,
      primaryId: nodeId,
      selectionAtStart: selection,
    };
    return;
  }

  if (event.button === 0 && event.shiftKey && !nodeId) {
    const world = worldFrom(runtime, event);
    if (!world) return;
    bag.session = { ...base, kind: "marquee", startWorld: world, additive: false };
    return;
  }

  if (nodeId && event.button === 0) return;
  bag.session = {
    ...base,
    kind: "pan",
    originTx: runtime.getViewport().tx,
    originTy: runtime.getViewport().ty,
  };
}

function previewConnection(runtime: EditorRuntime, session: DragSession, event: PointerLike): void {
  if (session.kind !== "connect" && session.kind !== "reconnect") return;
  const world = worldFrom(runtime, event);
  if (!world) return;
  const hot = portAt(event.target);
  const origin = session.kind === "connect" ? session.origin : session.fixedPoint;
  let valid: boolean | null = null;
  if (hot) {
    const directed = session.kind === "connect"
      ? runtime.directedConnections
        ? undefined
        : false
      : session.directed;
    const draft =
      session.kind === "connect"
        ? {
            from: session.fromNodeId,
            fromPort: session.fromPortId,
            to: hot.nodeId,
            toPort: hot.portId,
            directed,
          }
        : session.endpoint === "from"
          ? {
              from: hot.nodeId,
              fromPort: hot.portId,
              to: session.fixedNodeId,
              toPort: session.fixedPortId,
              directed: session.directed,
            }
          : {
              from: session.fixedNodeId,
              fromPort: session.fixedPortId,
              to: hot.nodeId,
              toPort: hot.portId,
              directed: session.directed,
            };
    valid = runtime.draftIsValid(draft, session.kind === "reconnect" ? session.edgeId : undefined);
  }
  runtime.showConnectionPreview(origin, world, valid, hot);
}

export function handlePointerMove(bag: PointerBag, runtime: EditorRuntime, event: PointerLike): void {
  const session = bag.session;
  if (!session || session.pointerId !== event.pointerId) return;
  const distance = screenDistance(session, event);
  if (session.kind === "pan") {
    if (distance < 1) return;
    session.moved = true;
    const container = runtime.getContainer();
    if (container) container.style.cursor = "grabbing";
    runtime.previewViewport({
      scale: runtime.getViewport().scale,
      tx: session.originTx + (event.clientX - session.startClientX),
      ty: session.originTy + (event.clientY - session.startClientY),
    });
    return;
  }

  if (session.kind === "edge") {
    if (distance >= NODE_DRAG_THRESHOLD) session.moved = true;
    return;
  }

  if (session.kind === "connect" || session.kind === "reconnect") {
    if (distance < NODE_DRAG_THRESHOLD && !session.moved) return;
    session.moved = true;
    previewConnection(runtime, session, event);
    return;
  }

  const world = worldFrom(runtime, event);
  const svg = runtime.getSvg();
  if (!world || !svg) return;

  if (session.kind === "marquee") {
    if (distance < NODE_DRAG_THRESHOLD) return;
    session.moved = true;
    const rect = normalizeRect(session.startWorld.x, session.startWorld.y, world.x, world.y);
    setMarquee(svg, rect);
    return;
  }

  if (distance < NODE_DRAG_THRESHOLD && !session.moved) return;
  session.moved = true;
  const grid = runtime.snapToGrid ? runtime.gridSize : null;
  const origin = session.originPositions[session.primaryId];
  if (!origin) return;
  const delta = dragDelta(session.startWorld, world, origin, grid);
  setNodeOffsets(svg, session.movingIds, delta.x, delta.y);
  const preview: NodePositions = { ...session.originPositions };
  for (const id of session.movingIds) {
    const point = session.originPositions[id];
    if (!point) continue;
    preview[id] = { x: point.x + delta.x, y: point.y + delta.y };
  }
  syncGeometry(
    svg,
    moveNodes(runtime.data, runtime.graph, preview, runtime.routing),
    session.movingIds,
  );
}

export function handlePointerUp(bag: PointerBag, runtime: EditorRuntime, event: PointerLike): void {
  const session = bag.session;
  if (!session || session.pointerId !== event.pointerId) return;
  bag.session = null;
  const container = runtime.getContainer();
  if (container) container.style.cursor = "";
  const svg = runtime.getSvg();

  if (session.kind === "pan") {
    if (session.moved) {
      bag.suppressClick = true;
      runtime.commitViewport({
        scale: runtime.getViewport().scale,
        tx: session.originTx + (event.clientX - session.startClientX),
        ty: session.originTy + (event.clientY - session.startClientY),
      });
    }
    return;
  }

  if (session.kind === "connect" || session.kind === "reconnect" || session.kind === "edge") {
    runtime.hideConnectionPreview();
    if (session.moved) bag.suppressClick = true;
    if (session.kind === "edge") {
      if (!session.moved) runtime.selectEdge(session.edgeId);
      return;
    }
    if (!session.moved) return;
    const hot = portAt(event.target);
    if (!hot) return;
    if (session.kind === "connect") {
      if (hot.nodeId === session.fromNodeId && hot.portId === session.fromPortId) return;
      runtime.commitConnect({
        from: session.fromNodeId,
        fromPort: session.fromPortId,
        to: hot.nodeId,
        toPort: hot.portId,
      });
      return;
    }
    runtime.commitReconnect(session.edgeId, session.endpoint, hot.nodeId, hot.portId);
    return;
  }

  if (!svg) return;

  if (session.kind === "marquee") {
    setMarquee(svg, null);
    if (!session.moved) return;
    bag.suppressClick = true;
    const world = worldFrom(runtime, event);
    if (!world) return;
    const hits = idsInRect(
      runtime.graph.nodes,
      session.startWorld.x,
      session.startWorld.y,
      world.x,
      world.y,
    );
    runtime.commitSelection(mergeSelection(runtime.selection, hits, session.additive));
    return;
  }

  clearNodeOffsets(svg, session.movingIds);
  if (!session.moved) {
    syncGeometry(svg, runtime.graph);
    return;
  }
  const world = worldFrom(runtime, event);
  const origin = session.originPositions[session.primaryId];
  if (!world || !origin) {
    syncGeometry(svg, runtime.graph);
    return;
  }
  const grid = runtime.snapToGrid ? runtime.gridSize : null;
  const delta = dragDelta(session.startWorld, world, origin, grid);
  if (delta.x === 0 && delta.y === 0) {
    syncGeometry(svg, runtime.graph);
    return;
  }
  bag.suppressClick = true;
  const next: NodePositions = { ...session.originPositions };
  for (const id of session.movingIds) {
    const point = session.originPositions[id];
    if (!point) continue;
    next[id] = { x: point.x + delta.x, y: point.y + delta.y };
  }
  runtime.commitPositions(next, session.movingIds);
  if (!session.selectionAtStart.includes(session.primaryId)) {
    runtime.commitSelection([session.primaryId]);
  }
}
