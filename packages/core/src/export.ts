import type {
  Diagram,
  DiagramEdge,
  DiagramGroup,
  DiagramNode,
  DiagramPort,
} from "./types.js";
import { JsonFlowValidationError, validateDiagram } from "./validate.js";

/**
 * Normalize a diagram into a stable JSON-serializable structure.
 * Strips undefined optional fields consistently; never includes functions.
 * Missing edge ids are assigned without reusing an explicit id.
 */
export function normalizeDiagram(diagram: Diagram): Diagram {
  validateDiagram(diagram);
  return normalizeInner(diagram, new WeakSet());
}

function normalizeInner(diagram: Diagram, stack: WeakSet<object>): Diagram {
  if (stack.has(diagram)) {
    throw new JsonFlowValidationError([
      "Diagram contains a circular subgraph reference",
    ]);
  }
  stack.add(diagram);
  try {
    const nodes = diagram.nodes.map((node) => normalizeNode(node, stack));
    const edges = assignEdgeIds(diagram.edges);
    const result: Diagram = { nodes, edges };
    if (diagram.direction !== undefined) result.direction = diagram.direction;
    if (diagram.groups !== undefined) {
      result.groups = diagram.groups.map((group) => normalizeGroup(group));
    }
    if (diagram.data !== undefined) result.data = { ...diagram.data };
    return result;
  } finally {
    stack.delete(diagram);
  }
}

function normalizeGroup(group: DiagramGroup): DiagramGroup {
  const out: DiagramGroup = { id: group.id };
  if (group.label !== undefined) out.label = group.label;
  if (group.parentId !== undefined) out.parentId = group.parentId;
  if (group.data !== undefined) out.data = { ...group.data };
  return out;
}

function normalizeNode(node: DiagramNode, stack: WeakSet<object>): DiagramNode {
  const out: DiagramNode = { id: node.id, label: node.label };
  if (node.type !== undefined) out.type = node.type;
  if (node.width !== undefined) out.width = node.width;
  if (node.height !== undefined) out.height = node.height;
  if (node.group !== undefined) out.group = node.group;
  if (node.lines !== undefined) out.lines = [...node.lines];
  if (node.style !== undefined) out.style = { ...node.style };
  if (node.ports !== undefined) out.ports = node.ports.map(normalizePort);
  if (node.x !== undefined) out.x = node.x;
  if (node.y !== undefined) out.y = node.y;
  if (node.subgraph !== undefined) out.subgraph = normalizeInner(node.subgraph, stack);
  if (node.data !== undefined) out.data = { ...node.data };
  return out;
}

function normalizePort(port: DiagramPort): DiagramPort {
  const out: DiagramPort = { id: port.id, side: port.side };
  if (port.position !== undefined) out.position = port.position;
  if (port.kind !== undefined) out.kind = port.kind;
  if (port.type !== undefined) out.type = port.type;
  return out;
}

/** Assigns `e{index}` ids to edges that lack one, without colliding with explicit ids. */
export function ensureEdgeIds(edges: readonly DiagramEdge[]): DiagramEdge[] {
  if (edges.every((edge) => typeof edge.id === "string" && edge.id.length > 0)) {
    return edges as DiagramEdge[];
  }
  const used = new Set<string>();
  for (const edge of edges) {
    if (typeof edge.id === "string" && edge.id.length > 0) used.add(edge.id);
  }
  return edges.map((edge, index) => {
    if (typeof edge.id === "string" && edge.id.length > 0) return edge;
    let id = `e${index}`;
    let suffix = 1;
    while (used.has(id)) {
      id = `e${index}_${suffix}`;
      suffix += 1;
    }
    used.add(id);
    return { ...edge, id };
  });
}

function assignEdgeIds(edges: DiagramEdge[]): DiagramEdge[] {
  const used = new Set<string>();
  for (const edge of edges) {
    if (typeof edge.id === "string" && edge.id.length > 0) used.add(edge.id);
  }
  return edges.map((edge, index) => {
    let id = edge.id;
    if (!id) {
      id = `e${index}`;
      let suffix = 1;
      while (used.has(id)) {
        id = `e${index}_${suffix}`;
        suffix += 1;
      }
      used.add(id);
    }
    const out: DiagramEdge = { id, from: edge.from, to: edge.to };
    if (edge.fromPort !== undefined) out.fromPort = edge.fromPort;
    if (edge.toPort !== undefined) out.toPort = edge.toPort;
    if (edge.label !== undefined) out.label = edge.label;
    if (edge.type !== undefined) out.type = edge.type;
    if (edge.directed !== undefined) out.directed = edge.directed;
    if (edge.style !== undefined) out.style = { ...edge.style };
    if (edge.data !== undefined) out.data = { ...edge.data };
    return out;
  });
}

export function exportDiagramJson(diagram: Diagram, pretty = true): string {
  const normalized = normalizeDiagram(diagram);
  return pretty ? JSON.stringify(normalized, null, 2) : JSON.stringify(normalized);
}

/** Validate and normalize a diagram from a JSON string or an already parsed value. */
export function parseDiagram(input: string | unknown): Diagram {
  let value: unknown = input;
  if (typeof input === "string") {
    try {
      value = JSON.parse(input);
    } catch {
      throw new JsonFlowValidationError(["Diagram JSON is not valid"]);
    }
  }
  validateDiagram(value);
  return normalizeDiagram(value);
}
