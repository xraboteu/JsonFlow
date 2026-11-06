export type Direction = "TB" | "LR" | "RL" | "BT";
export type NodeType = "default" | "service" | "database" | "queue" | "circle" | "group";
export type EdgeType = "solid" | "dashed";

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
}

export interface DiagramEdge {
  id?: string;
  from: string;
  to: string;
  label?: string;
  type?: EdgeType;
  style?: Record<string, string | number>;
}

export interface Diagram {
  direction?: Direction;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface PositionedNode extends DiagramNode {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PositionedEdge extends DiagramEdge {
  id: string;
  points: { x: number; y: number }[];
}

export interface LayoutResult {
  width: number;
  height: number;
  nodes: PositionedNode[];
  edges: PositionedEdge[];
}

export class JsonFlowValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join("; "));
    this.name = "JsonFlowValidationError";
  }
}

const directions = new Set<Direction>(["TB", "LR", "RL", "BT"]);
const nodeTypes = new Set<NodeType>(["default", "service", "database", "queue", "circle", "group"]);

function defaultNodeSize(n: DiagramNode): { width: number; height: number } {
  if (n.type === "circle") {
    return { width: n.width ?? 72, height: n.height ?? 72 };
  }
  const lineCount = n.lines?.length ?? 0;
  const autoHeight = 64 + (lineCount > 0 ? 8 + lineCount * 16 : 0);
  return { width: n.width ?? 150, height: n.height ?? autoHeight };
}

export function validateDiagram(input: unknown): asserts input is Diagram {
  const issues: string[] = [];
  if (!input || typeof input !== "object") {
    throw new JsonFlowValidationError(["Diagram must be an object"]);
  }
  const d = input as Partial<Diagram>;
  if (!Array.isArray(d.nodes)) issues.push("nodes must be an array");
  if (!Array.isArray(d.edges)) issues.push("edges must be an array");
  if (d.direction && !directions.has(d.direction)) issues.push("direction must be TB, LR, RL or BT");
  if (issues.length) throw new JsonFlowValidationError(issues);

  const ids = new Set<string>();
  for (const [i, n] of d.nodes!.entries()) {
    if (!n?.id || typeof n.id !== "string") issues.push(`nodes[${i}].id is required`);
    else if (ids.has(n.id)) issues.push(`Duplicate node id: ${n.id}`);
    else ids.add(n.id);
    if (!n?.label || typeof n.label !== "string") issues.push(`nodes[${i}].label is required`);
    if (n?.type && !nodeTypes.has(n.type)) issues.push(`Unsupported node type: ${n.type}`);
    if (n?.lines !== undefined) {
      if (!Array.isArray(n.lines) || n.lines.some((line) => typeof line !== "string")) {
        issues.push(`nodes[${i}].lines must be an array of strings`);
      }
    }
  }
  for (const [i, e] of d.edges!.entries()) {
    if (!ids.has(e.from)) issues.push(`edges[${i}].from references unknown node: ${e.from}`);
    if (!ids.has(e.to)) issues.push(`edges[${i}].to references unknown node: ${e.to}`);
  }
  if (issues.length) throw new JsonFlowValidationError(issues);
}

export function layoutDiagram(diagram: Diagram): LayoutResult {
  validateDiagram(diagram);
  const direction = diagram.direction ?? "LR";
  const gap = 70;
  const padding = 32;
  const indegree = new Map(diagram.nodes.map((n) => [n.id, 0]));
  const outgoing = new Map(diagram.nodes.map((n) => [n.id, [] as string[]]));
  diagram.edges.forEach((e) => {
    indegree.set(e.to, (indegree.get(e.to) ?? 0) + 1);
    outgoing.get(e.from)?.push(e.to);
  });
  const level = new Map<string, number>();
  const queue = diagram.nodes.filter((n) => indegree.get(n.id) === 0).map((n) => n.id);
  queue.forEach((id) => level.set(id, 0));
  while (queue.length) {
    const id = queue.shift()!;
    const l = level.get(id) ?? 0;
    for (const next of outgoing.get(id) ?? []) {
      level.set(next, Math.max(level.get(next) ?? 0, l + 1));
      indegree.set(next, (indegree.get(next) ?? 1) - 1);
      if (indegree.get(next) === 0) queue.push(next);
    }
  }
  diagram.nodes.forEach((n) => {
    if (!level.has(n.id)) level.set(n.id, 0);
  });
  const layers = new Map<number, DiagramNode[]>();
  diagram.nodes.forEach((n) => {
    const l = level.get(n.id)!;
    layers.set(l, [...(layers.get(l) ?? []), n]);
  });
  const horizontal = direction === "LR" || direction === "RL";
  const positioned: PositionedNode[] = [];
  let maxX = 0;
  let maxY = 0;
  for (const [l, nodes] of [...layers.entries()].sort((a, b) => a[0] - b[0])) {
    nodes.forEach((n, i) => {
      const size = defaultNodeSize(n);
      const x = horizontal ? padding + l * (150 + gap) : padding + i * (170 + gap);
      const y = horizontal ? padding + i * (Math.max(80, size.height) + gap) : padding + l * (Math.max(64, size.height) + gap);
      positioned.push({ ...n, x, y, width: size.width, height: size.height });
      maxX = Math.max(maxX, x + size.width);
      maxY = Math.max(maxY, y + size.height);
    });
  }
  const width = maxX + padding;
  const height = maxY + padding;
  if (direction === "RL") positioned.forEach((n) => (n.x = width - n.x - n.width));
  if (direction === "BT") positioned.forEach((n) => (n.y = height - n.y - n.height));
  const byId = new Map(positioned.map((n) => [n.id, n]));
  const edges: PositionedEdge[] = diagram.edges.map((e, i) => {
    const a = byId.get(e.from)!;
    const b = byId.get(e.to)!;
    return {
      ...e,
      id: e.id ?? `e${i}`,
      points: [
        { x: a.x + a.width / 2, y: a.y + a.height / 2 },
        { x: b.x + b.width / 2, y: b.y + b.height / 2 },
      ],
    };
  });
  return { width, height, nodes: positioned, edges };
}
