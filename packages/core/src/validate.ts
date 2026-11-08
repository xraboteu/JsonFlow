import type {
  Diagram,
  DiagramEdge,
  DiagramGroup,
  DiagramNode,
  PortKind,
  PortSide,
} from "./types.js";

export class JsonFlowValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join("; "));
    this.name = "JsonFlowValidationError";
  }
}

const directions = new Set(["TB", "LR", "RL", "BT"]);
const portSides = new Set<PortSide>(["top", "right", "bottom", "left"]);
const portKinds = new Set<PortKind>(["input", "output", "bidirectional"]);
const edgeTypes = new Set(["solid", "dashed"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function validateDiagram(input: unknown): asserts input is Diagram {
  const issues = collectIssues(input, "diagram", new WeakSet());
  if (issues.length) throw new JsonFlowValidationError(issues);
}

function locate(path: string, message: string): string {
  return path === "diagram" ? message : `${path}: ${message}`;
}

function collectIssues(
  input: unknown,
  path: string,
  stack: WeakSet<object>,
): string[] {
  if (!input || typeof input !== "object") {
    return [locate(path, "Diagram must be an object")];
  }
  if (stack.has(input)) {
    return [locate(path, "contains a circular subgraph reference")];
  }
  stack.add(input);
  try {
    return collectDiagram(input as Partial<Diagram>, path, stack);
  } finally {
    stack.delete(input);
  }
}

function collectDiagram(
  d: Partial<Diagram>,
  path: string,
  stack: WeakSet<object>,
): string[] {
  const issues: string[] = [];
  const at = (message: string) => locate(path, message);

  if (!Array.isArray(d.nodes)) issues.push(at("nodes must be an array"));
  if (!Array.isArray(d.edges)) issues.push(at("edges must be an array"));
  if (d.direction && !directions.has(d.direction)) {
    issues.push(at("direction must be TB, LR, RL or BT"));
  }
  if (d.groups !== undefined && !Array.isArray(d.groups)) {
    issues.push(at("groups must be an array"));
  }
  if (d.data !== undefined && !isPlainObject(d.data)) {
    issues.push(at("diagram.data must be a plain object when provided"));
  }
  if (issues.length) return issues;

  const groupIds = new Set<string>();
  if (Array.isArray(d.groups)) {
    issues.push(...collectGroups(d.groups, path));
    for (const group of d.groups) {
      if (group && typeof group.id === "string" && group.id) groupIds.add(group.id);
    }
  }

  const ids = new Set<string>();
  const nodes = d.nodes as DiagramNode[];
  for (const [i, n] of nodes.entries()) {
    issues.push(
      ...collectNode(n, i, path, ids, Array.isArray(d.groups), groupIds, stack),
    );
  }

  const nodesById = new Map<string, DiagramNode>();
  for (const node of nodes) {
    if (node && typeof node.id === "string" && node.id && !nodesById.has(node.id)) {
      nodesById.set(node.id, node);
    }
  }

  const edgeIds = new Set<string>();
  for (const [i, e] of (d.edges as DiagramEdge[]).entries()) {
    issues.push(...collectEdge(e, i, path, ids, nodesById, edgeIds));
  }

  return issues;
}

function collectGroups(groups: DiagramGroup[], path: string): string[] {
  const issues: string[] = [];
  const at = (message: string) => locate(path, message);
  const ids = new Set<string>();
  const parentOf = new Map<string, string>();

  for (const [i, group] of groups.entries()) {
    if (!isPlainObject(group)) {
      issues.push(at(`groups[${i}] must be an object`));
      continue;
    }
    if (!group.id || typeof group.id !== "string") {
      issues.push(at(`groups[${i}].id is required`));
    } else if (ids.has(group.id)) {
      issues.push(at(`Duplicate group id: ${group.id}`));
    } else {
      ids.add(group.id);
      if (typeof group.parentId === "string") parentOf.set(group.id, group.parentId);
    }
    if (group.label !== undefined && typeof group.label !== "string") {
      issues.push(at(`groups[${i}].label must be a string`));
    }
    if (group.parentId !== undefined && typeof group.parentId !== "string") {
      issues.push(at(`groups[${i}].parentId must be a string`));
    }
    if (group.data !== undefined && !isPlainObject(group.data)) {
      issues.push(at(`groups[${i}].data must be a plain object when provided`));
    }
  }

  for (const [i, group] of groups.entries()) {
    if (!group?.parentId || typeof group.parentId !== "string") continue;
    if (!ids.has(group.parentId)) {
      issues.push(
        at(`groups[${i}].parentId references unknown group: ${group.parentId}`),
      );
    }
  }

  const state = new Map<string, "visiting" | "done">();
  const visit = (id: string) => {
    const mark = state.get(id);
    if (mark === "visiting") {
      issues.push(at(`groups contain a cycle involving "${id}"`));
      return;
    }
    if (mark === "done") return;
    state.set(id, "visiting");
    const parent = parentOf.get(id);
    if (parent && ids.has(parent)) visit(parent);
    state.set(id, "done");
  };
  for (const id of ids) visit(id);

  return issues;
}

function collectNode(
  n: DiagramNode,
  i: number,
  path: string,
  ids: Set<string>,
  groupsDeclared: boolean,
  groupIds: Set<string>,
  stack: WeakSet<object>,
): string[] {
  const issues: string[] = [];
  const at = (message: string) => locate(path, message);
  if (!isPlainObject(n)) {
    issues.push(at(`nodes[${i}] must be an object`));
    return issues;
  }
  if (!n.id || typeof n.id !== "string") {
    issues.push(at(`nodes[${i}].id is required`));
  } else if (ids.has(n.id)) {
    issues.push(at(`Duplicate node id: ${n.id}`));
  } else {
    ids.add(n.id);
  }
  if (!n.label || typeof n.label !== "string") {
    issues.push(at(`nodes[${i}].label is required`));
  }
  if (n.type !== undefined && typeof n.type !== "string") {
    issues.push(at(`nodes[${i}].type must be a string`));
  }
  if (n.width !== undefined && !isPositiveFinite(n.width)) {
    issues.push(at(`nodes[${i}].width must be a finite number greater than 0`));
  }
  if (n.height !== undefined && !isPositiveFinite(n.height)) {
    issues.push(at(`nodes[${i}].height must be a finite number greater than 0`));
  }
  const hasX = n.x !== undefined;
  const hasY = n.y !== undefined;
  if (
    hasX !== hasY ||
    (hasX && (!Number.isFinite(n.x) || !Number.isFinite(n.y)))
  ) {
    issues.push(
      at(`nodes[${i}].x and nodes[${i}].y must both be finite numbers when a position is set`),
    );
  }
  if (n.group !== undefined) {
    if (typeof n.group !== "string" || n.group.length === 0) {
      issues.push(at(`nodes[${i}].group must be a non-empty string`));
    } else if (groupsDeclared && !groupIds.has(n.group)) {
      issues.push(at(`nodes[${i}].group references unknown group: ${n.group}`));
    }
  }
  if (n.lines !== undefined) {
    if (!Array.isArray(n.lines) || n.lines.some((line) => typeof line !== "string")) {
      issues.push(at(`nodes[${i}].lines must be an array of strings`));
    }
  }
  if (n.style !== undefined && !isPlainObject(n.style)) {
    issues.push(at(`nodes[${i}].style must be a plain object when provided`));
  }
  if (n.ports !== undefined) {
    if (!Array.isArray(n.ports)) {
      issues.push(at(`nodes[${i}].ports must be an array`));
    } else {
      const portIds = new Set<string>();
      for (const [pi, p] of n.ports.entries()) {
        if (!isPlainObject(p)) {
          issues.push(at(`nodes[${i}].ports[${pi}] must be an object`));
          continue;
        }
        if (!p.id || typeof p.id !== "string") {
          issues.push(at(`nodes[${i}].ports[${pi}].id is required`));
        } else if (portIds.has(p.id)) {
          issues.push(at(`Duplicate port id "${p.id}" on node ${n.id}`));
        } else {
          portIds.add(p.id);
        }
        if (!p.side || !portSides.has(p.side)) {
          issues.push(
            at(`nodes[${i}].ports[${pi}].side must be top, right, bottom or left`),
          );
        }
        if (
          p.position !== undefined &&
          (typeof p.position !== "number" ||
            p.position < 0 ||
            p.position > 1 ||
            Number.isNaN(p.position))
        ) {
          issues.push(
            at(`nodes[${i}].ports[${pi}].position must be a number in [0, 1]`),
          );
        }
        if (p.kind !== undefined && !portKinds.has(p.kind)) {
          issues.push(
            at(
              `nodes[${i}].ports[${pi}].kind must be input, output or bidirectional`,
            ),
          );
        }
        if (p.type !== undefined && (typeof p.type !== "string" || p.type.length === 0)) {
          issues.push(at(`nodes[${i}].ports[${pi}].type must be a non-empty string`));
        }
      }
    }
  }
  if (n.data !== undefined && !isPlainObject(n.data)) {
    issues.push(at(`nodes[${i}].data must be a plain object when provided`));
  }
  if (n.subgraph !== undefined) {
    issues.push(...collectIssues(n.subgraph, `${path === "diagram" ? "" : `${path}: `}nodes[${i}].subgraph`, stack));
  }
  return issues;
}

function collectEdge(
  e: DiagramEdge,
  i: number,
  path: string,
  ids: Set<string>,
  nodes: Map<string, DiagramNode>,
  edgeIds: Set<string>,
): string[] {
  const issues: string[] = [];
  const at = (message: string) => locate(path, message);
  if (!isPlainObject(e)) {
    issues.push(at(`edges[${i}] must be an object`));
    return issues;
  }
  if (e.id !== undefined && (typeof e.id !== "string" || e.id.length === 0)) {
    issues.push(at(`edges[${i}].id must be a non-empty string`));
  } else if (typeof e.id === "string") {
    if (edgeIds.has(e.id)) issues.push(at(`Duplicate edge id: ${e.id}`));
    else edgeIds.add(e.id);
  }
  if (typeof e.from !== "string" || !e.from) {
    issues.push(at(`edges[${i}].from is required`));
  } else if (!ids.has(e.from)) {
    issues.push(at(`edges[${i}].from references unknown node: ${e.from}`));
  }
  if (typeof e.to !== "string" || !e.to) {
    issues.push(at(`edges[${i}].to is required`));
  } else if (!ids.has(e.to)) {
    issues.push(at(`edges[${i}].to references unknown node: ${e.to}`));
  }
  if (e.type !== undefined && !edgeTypes.has(e.type)) {
    issues.push(at(`edges[${i}].type must be solid or dashed`));
  }
  if (e.directed !== undefined && typeof e.directed !== "boolean") {
    issues.push(at(`edges[${i}].directed must be a boolean`));
  }
  if (e.label !== undefined && typeof e.label !== "string") {
    issues.push(at(`edges[${i}].label must be a string`));
  }
  if (e.style !== undefined && !isPlainObject(e.style)) {
    issues.push(at(`edges[${i}].style must be a plain object when provided`));
  }
  if (e.data !== undefined && !isPlainObject(e.data)) {
    issues.push(at(`edges[${i}].data must be a plain object when provided`));
  }

  const fromNode = typeof e.from === "string" ? nodes.get(e.from) : undefined;
  const toNode = typeof e.to === "string" ? nodes.get(e.to) : undefined;
  const directed = e.directed !== false;
  issues.push(
    ...checkPortRef(e.fromPort, i, "fromPort", fromNode, e.from, path, directed, "output"),
  );
  issues.push(
    ...checkPortRef(e.toPort, i, "toPort", toNode, e.to, path, directed, "input"),
  );
  return issues;
}

function checkPortRef(
  portId: string | undefined,
  edgeIndex: number,
  field: "fromPort" | "toPort",
  node: DiagramNode | undefined,
  nodeId: string,
  path: string,
  directed: boolean,
  expected: "input" | "output",
): string[] {
  if (portId === undefined) return [];
  const at = (message: string) => locate(path, message);
  if (typeof portId !== "string") {
    return [at(`edges[${edgeIndex}].${field} must be a string`)];
  }
  const port = (node?.ports ?? []).find((p) => p?.id === portId);
  if (node && !port) {
    return [
      at(
        `edges[${edgeIndex}].${field} references unknown port "${portId}" on node ${nodeId}`,
      ),
    ];
  }
  if (!directed || !port?.kind) return [];
  const allowed = expected === "output" ? port.kind !== "input" : port.kind !== "output";
  if (allowed) return [];
  const role = expected === "output" ? "an output or bidirectional port" : "an input or bidirectional port";
  return [
    at(
      `edges[${edgeIndex}].${field} "${portId}" on node ${nodeId} must be ${role}`,
    ),
  ];
}
