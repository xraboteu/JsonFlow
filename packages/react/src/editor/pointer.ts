import { moveNodes, type Diagram, type LayoutResult, type NodePositions, type RoutingMode } from "@jsonflowjs/core";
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

export interface EditorRuntime {
  readOnly: boolean;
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
  syncGeometry(svg, moveNodes(runtime.data, runtime.graph, preview, runtime.routing));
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
