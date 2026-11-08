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
export type PortKind = "input" | "output" | "bidirectional";
export type RoutingMode = "straight" | "orthogonal";

export interface DiagramPort {
  id: string;
  side: PortSide;
  /** Relative position along the side in [0, 1]. Default 0.5. */
  position?: number;
  /**
   * Flow role. Omitted ports stay compatible with diagrams that only use geometry.
   * Directed edges may leave an output or bidirectional port and enter an input or bidirectional port.
   */
  kind?: PortKind;
  /**
   * Optional type name. Core never interprets it.
   * A connection policy or a host rule may compare the two ends.
   */
  type?: string;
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
  /**
   * Persisted top-left corner. Both coordinates are required together.
   * Layout keeps a node that has both and does not write them back into this document.
   */
  x?: number;
  y?: number;
  /** Nested diagram. Identifiers are local to the subgraph and are not laid out with the parent. */
  subgraph?: Diagram;
  /** Opaque application data — Core never interprets this. */
  data?: Record<string, unknown>;
}

export interface DiagramGroup {
  id: string;
  label?: string;
  /** Parent group id. Membership of nodes stays on `DiagramNode.group`. */
  parentId?: string;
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
  /**
   * `false` draws an undirected connection. Omitted or `true` keeps the historical directed edge.
   */
  directed?: boolean;
  style?: Record<string, string | number>;
  /** Opaque application data — Core never interprets this. */
  data?: Record<string, unknown>;
}

export interface Diagram {
  direction?: Direction;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  /**
   * Structural groups. When omitted, `DiagramNode.group` stays an opaque label.
   * When present, every `node.group` must reference one of these ids.
   */
  groups?: DiagramGroup[];
  /** Opaque application data — Core never interprets this. */
  data?: Record<string, unknown>;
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

export interface PositionedGroup {
  id: string;
  label?: string;
  parentId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Nodes whose `group` is this id. Descendants contribute to the frame only. */
  nodeIds: string[];
  data?: Record<string, unknown>;
}

export interface LayoutResult {
  width: number;
  height: number;
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  /** Present only when the diagram declared `groups`. */
  groups?: PositionedGroup[];
}
