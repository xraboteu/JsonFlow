import type {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  MutableRefObject,
  ReactNode,
} from "react";
import type {
  ConnectionCandidate,
  ConnectionIssue,
  ConnectionPolicy,
  ConnectionRule,
  Diagram,
  DiagramEdge,
  NodePositions,
  PositionedEdge,
  PositionedNode,
  PositionedPort,
  ReconnectPatch,
} from "@jsonflowjs/core";

export interface JsonFlowTheme {
  background: string;
  nodeFill: string;
  nodeStroke: string;
  text: string;
  edge: string;
  groupFill: string;
  selectionStroke?: string;
  highlightEdge?: string;
  gridStroke?: string;
}

export const lightTheme: JsonFlowTheme = {
  background: "#fff",
  nodeFill: "#fff",
  nodeStroke: "#334155",
  text: "#0f172a",
  edge: "#64748b",
  groupFill: "#f8fafc",
  selectionStroke: "#2563eb",
  highlightEdge: "#2563eb",
  gridStroke: "#e2e8f0",
};

export const darkTheme: JsonFlowTheme = {
  background: "#0f172a",
  nodeFill: "#1e293b",
  nodeStroke: "#94a3b8",
  text: "#f8fafc",
  edge: "#94a3b8",
  groupFill: "#1e293b",
  selectionStroke: "#38bdf8",
  highlightEdge: "#38bdf8",
  gridStroke: "#334155",
};

export interface ViewportState {
  scale: number;
  tx: number;
  ty: number;
}

export interface ViewportApi {
  zoomIn: () => void;
  zoomOut: () => void;
  panBy: (dx: number, dy: number) => void;
  fitView: () => void;
  resetView: () => void;
  getViewport: () => ViewportState;
  setViewport: (next: Partial<ViewportState>) => void;
}

export type PositionEditReason = "drag" | "nudge" | "undo" | "redo";

export type ViewportChangeReason = "wheel" | "pan" | "api" | "keyboard";

export type JsonFlowEvent =
  | {
      type: "selectionchange";
      nodeIds: readonly string[];
      primaryId: string | null;
    }
  | {
      type: "positionscommit";
      positions: NodePositions;
      movedIds: readonly string[];
      reason: PositionEditReason;
    }
  | {
      type: "viewportchange";
      viewport: ViewportState;
      reason: ViewportChangeReason;
    }
  | {
      type: "historychange";
      canUndo: boolean;
      canRedo: boolean;
    }
  | {
      type: "edgecreate";
      edge: DiagramEdge;
      edges: readonly DiagramEdge[];
    }
  | {
      type: "edgedelete";
      edgeId: string;
      edge: DiagramEdge;
      edges: readonly DiagramEdge[];
    }
  | {
      type: "edgereconnect";
      edgeId: string;
      previous: DiagramEdge;
      edge: DiagramEdge;
      endpoint: "from" | "to";
      edges: readonly DiagramEdge[];
    }
  | {
      type: "connectionreject";
      draft: ConnectionCandidate;
      issues: readonly ConnectionIssue[];
      endpoint?: "from" | "to";
    }
  | {
      type: "graphchange";
      reason: "create" | "delete" | "reconnect" | "undo" | "redo";
      edges: readonly DiagramEdge[];
      diagram: Diagram;
    };

export interface EditorApi extends ViewportApi {
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  /** Absolute coordinates of the current layout. */
  getPositions: () => NodePositions;
  getSelection: () => readonly string[];
  selectAll: () => void;
  /** Moves the current selection by a world delta, in pixels. */
  nudge: (dx: number, dy: number) => void;
  /** Edges currently shown, including edits the host has not written back yet. */
  getEdges: () => readonly DiagramEdge[];
  /** Validates and appends a connection. Returns false when it is rejected. */
  connect: (edge: ConnectionCandidate) => boolean;
  /** Removes a connection by id. Returns false when the id is unknown or editing is blocked. */
  disconnect: (edgeId: string) => boolean;
  /** Moves one end of a connection. Returns false when the result is rejected. */
  reconnect: (edgeId: string, patch: ReconnectPatch) => boolean;
  /**
   * Serializes the whole diagram, including geometry outside the current view.
   * `exportSvg(element)` only snapshots what is currently mounted.
   */
  exportSvg: () => string;
}

export interface NodeRendererProps {
  id: string;
  label: string;
  data?: Record<string, unknown>;
  selected: boolean;
  width: number;
  height: number;
  ports: PositionedPort[];
  node: PositionedNode;
  theme: JsonFlowTheme;
  onClick?: (event: MouseEvent) => void;
}

export type NodeRenderer = (props: NodeRendererProps) => ReactNode;

export interface JsonFlowProps {
  data: Diagram;
  theme?: Partial<JsonFlowTheme>;
  className?: string;
  style?: CSSProperties;
  onNodeClick?: (node: PositionedNode) => void;
  /** Map of node type → custom React renderer (not serialized). */
  nodeRenderers?: Record<string, NodeRenderer>;
  /** Uncontrolled selection initial value. */
  defaultSelectedNodeId?: string | null;
  /** Controlled selection. Ignored when `selectedNodeIds` is set. */
  selectedNodeId?: string | null;
  onSelectionChange?: (nodeId: string | null) => void;
  /** Controlled multi-selection. Takes precedence over `selectedNodeId`. */
  selectedNodeIds?: readonly string[];
  /** Uncontrolled multi-selection seed. */
  defaultSelectedNodeIds?: readonly string[];
  onSelectedNodeIdsChange?: (nodeIds: readonly string[]) => void;
  minZoom?: number;
  maxZoom?: number;
  zoomStep?: number;
  /** External viewport control callback when viewport changes. */
  onViewportChange?: (viewport: ViewportState) => void;
  /** Imperative handle registration. */
  viewportRef?: MutableRefObject<ViewportApi | null>;
  /** Imperative editor handle. Same object also exposes the viewport API. */
  editorRef?: MutableRefObject<EditorApi | null>;
  /**
   * Controlled absolute positions. Missing ids keep the laid-out coordinates.
   * The map is not a delta.
   */
  positions?: NodePositions;
  defaultPositions?: NodePositions;
  onPositionsChange?: (
    positions: NodePositions,
    detail: { reason: PositionEditReason; movedIds: readonly string[] },
  ) => void;
  onEditorEvent?: (event: JsonFlowEvent) => void;
  /** Blocks drag, nudge and undo. Selection and viewport stay available. */
  readOnly?: boolean;
  showGrid?: boolean;
  snapToGrid?: boolean;
  /** World-space grid step. Default 20. */
  gridSize?: number;
  /** Measured sizes forwarded to Core layout (no DOM in Core). */
  measuredSizes?: Record<string, { width: number; height: number }>;
  routing?: "straight" | "orthogonal";
  onKeyDown?: (event: KeyboardEvent<SVGSVGElement>) => void;
  /**
   * Port drag, reconnect and delete. Default true.
   * `readOnly` disables them as well. Ports stay visible either way.
   */
  connections?: boolean;
  /** Structural rules. Business rules belong in `connectionRules`. */
  connectionPolicy?: ConnectionPolicy;
  /** Host predicates. They run after the structural checks succeed. */
  connectionRules?: readonly ConnectionRule[];
  /** New gestures create directed edges. Default true. An explicit `directed` on `connect` wins. */
  connectionDirected?: boolean;
  /**
   * Called when the diagram cannot be laid out.
   * When omitted, the same error is thrown during render.
   */
  onError?: (error: Error) => void;
}

export interface EdgeRenderState {
  edge: PositionedEdge;
  highlighted: boolean;
}
