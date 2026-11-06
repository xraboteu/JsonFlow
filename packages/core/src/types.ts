/** Built-in visual node kinds (React may map these to default shapes). */
export type BuiltinNodeType =
  | "default"
  | "service"
  | "database"
  | "queue"
  | "circle"
  | "group";

/**
 * Node type string. Built-ins are preserved; arbitrary strings enable custom renderers.
 * Unknown types are valid in Core (no Table/SQL concepts).
 */
export type NodeType = BuiltinNodeType | (string & {});

export type Direction = "TB" | "LR" | "RL" | "BT";
export type EdgeType = "solid" | "dashed";
export type PortSide = "top" | "right" | "bottom" | "left";
export type RoutingMode = "straight" | "orthogonal";

export interface DiagramPort {
  id: string;
  side: PortSide;
  /** Relative position along the side in [0, 1]. Default 0.5. */
  position?: number;
}

export interface DiagramNode {
  id: string;
  label: string;
  type?: NodeType;
  width?: number;
  height?: number;
  group?: string;
  /** Optional secondary text lines rendered under the label (generic content). */
  lines?: string[];
  style?: Record<string, string | number>;
  ports?: DiagramPort[];
  /** Opaque application data — Core never interprets this. */
  data?: Record<string, unknown>;
}

export interface DiagramEdge {
  id?: string;
  from: string;
  to: string;
  fromPort?: string;
  toPort?: string;
  label?: string;
  type?: EdgeType;
  style?: Record<string, string | number>;
}

export interface Diagram {
  direction?: Direction;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface LayoutOptions {
  gap?: number;
  padding?: number;
  /** Extra spacing between nodes in the same layer. */
  nodeGap?: number;
  /** Measured sizes from a renderer — Core does not touch the DOM. */
  measuredSizes?: Record<string, Size>;
  routing?: RoutingMode;
}

export interface PositionedPort extends DiagramPort {
  x: number;
  y: number;
}

export interface PositionedNode extends DiagramNode {
  x: number;
  y: number;
  width: number;
  height: number;
  ports: PositionedPort[];
}

export interface PositionedEdge extends DiagramEdge {
  id: string;
  points: Point[];
}

export interface LayoutResult {
  width: number;
  height: number;
  nodes: PositionedNode[];
  edges: PositionedEdge[];
}
