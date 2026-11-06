import type {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  MutableRefObject,
  ReactNode,
} from "react";
import type {
  Diagram,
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
  /** Controlled selection. */
  selectedNodeId?: string | null;
  onSelectionChange?: (nodeId: string | null) => void;
  minZoom?: number;
  maxZoom?: number;
  zoomStep?: number;
  /** External viewport control callback when viewport changes. */
  onViewportChange?: (viewport: ViewportState) => void;
  /** Imperative handle registration. */
  viewportRef?: MutableRefObject<ViewportApi | null>;
  /** Measured sizes forwarded to Core layout (no DOM in Core). */
  measuredSizes?: Record<string, { width: number; height: number }>;
  routing?: "straight" | "orthogonal";
  onKeyDown?: (event: KeyboardEvent<SVGSVGElement>) => void;
}

export interface EdgeRenderState {
  edge: PositionedEdge;
  highlighted: boolean;
}
