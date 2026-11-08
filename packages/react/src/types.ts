import type {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  MutableRefObject,
  ReactNode,
} from "react";
import type {
  Diagram,
  NodePositions,
  PositionedEdge,
  PositionedNode,
  PositionedPort,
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
}

export interface EdgeRenderState {
  edge: PositionedEdge;
  highlighted: boolean;
}
