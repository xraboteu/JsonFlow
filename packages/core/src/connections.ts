import type { Diagram, DiagramEdge, DiagramNode, DiagramPort, EdgeType } from "./types.js";

/**
 * Structural connection policy. Business rules stay in `ConnectionRule`.
 * Defaults keep every diagram that `validateDiagram` already accepts editable:
 * cycles, self-loops and several edges are allowed; an identical port pair is not.
 */
export interface ConnectionPolicy {
  /** Directed cycles, and undirected edges that close a path. Default true. */
  allowCycles?: boolean;
  /** `from === to`. Default true. Independent from `allowCycles`. */
  allowSelfLoops?: boolean;
  /** More than one edge between the same ordered node pair. Default true. */
  allowMultiple?: boolean;
  /** Same nodes, ports and direction. Default false. */
  allowDuplicates?: boolean;
  /**
   * When both ports declare `type`, they must be equal.
   * A missing type does not fail. Default false: the host decides.
   */
  requireMatchingPortTypes?: boolean;
}

export interface ConnectionCandidate {
  id?: string;
  from: string;
  to: string;
  fromPort?: string;
  toPort?: string;
  directed?: boolean;
  label?: string;
  type?: EdgeType;
  style?: Record<string, string | number>;
  data?: Record<string, unknown>;
}

export interface ConnectionIssue {
  /** Well-known codes are listed in the connections guide. Host rules may use their own. */
  code: string;
  message: string;
}

export interface ConnectionRuleContext {
  diagram: Diagram;
  /** Candidate. `id` may still be empty when the editor has not assigned one. */
  edge: DiagramEdge;
  /** Edges already present. The edge replaced by a reconnect is omitted. */
  edges: readonly DiagramEdge[];
  fromNode: DiagramNode;
  toNode: DiagramNode;
  fromPort?: DiagramPort;
  toPort?: DiagramPort;
}

export type ConnectionRuleResult =
  | boolean
  | string
  | { ok: false; message: string; code?: string };

/** Return true to allow. Any other result rejects the candidate. */
export type ConnectionRule = (context: ConnectionRuleContext) => ConnectionRuleResult;

export interface ValidateConnectionOptions {
  policy?: ConnectionPolicy;
  rules?: readonly ConnectionRule[];
  /** Skip this edge when checking duplicates, multiplicity, cycles and ids. */
  ignoreEdgeId?: string;
  /** Which end a reconnect is changing. Inferred when omitted. */
  endpoint?: "from" | "to";
}

export interface ConnectionValidation {
  ok: boolean;
  issues: ConnectionIssue[];
}

export type ConnectResult =
  | { ok: true; diagram: Diagram; edge: DiagramEdge }
  | { ok: false; issues: ConnectionIssue[] };

export type DisconnectResult =
  | { ok: true; diagram: Diagram; edge: DiagramEdge }
  | { ok: false; issues: ConnectionIssue[] };

export interface ReconnectPatch {
  from?: string;
  to?: string;
  fromPort?: string;
  toPort?: string;
  directed?: boolean;
}

export type ReconnectResult =
  | {
      ok: true;
      unchanged: boolean;
      diagram: Diagram;
      edge: DiagramEdge;
      previous: DiagramEdge;
      endpoint: "from" | "to";
    }
  | { ok: false; issues: ConnectionIssue[] };

const defaults: Required<ConnectionPolicy> = {
  allowCycles: true,
  allowSelfLoops: true,
  allowMultiple: true,
  allowDuplicates: false,
  requireMatchingPortTypes: false,
};

function policyOf(policy: ConnectionPolicy | undefined): Required<ConnectionPolicy> {
  return { ...defaults, ...policy };
}

function issue(code: string, message: string): ConnectionIssue {
  return { code, message };
}

function relevantEdges(diagram: Diagram, ignoreEdgeId: string | undefined): DiagramEdge[] {
  if (!ignoreEdgeId) return diagram.edges;
  return diagram.edges.filter((edge) => edge.id !== ignoreEdgeId);
}

function endpointKey(edge: ConnectionCandidate): string {
  return [
    edge.from,
    edge.fromPort ?? "",
    edge.to,
    edge.toPort ?? "",
    edge.directed === false ? "0" : "1",
  ].join("\0");
}

function reaches(edges: readonly DiagramEdge[], start: string, goal: string): boolean {
  const next = new Map<string, string[]>();
  const add = (from: string, to: string) => {
    const list = next.get(from);
    if (list) list.push(to);
    else next.set(from, [to]);
  };
  for (const edge of edges) {
    add(edge.from, edge.to);
    if (edge.directed === false) add(edge.to, edge.from);
  }
  const seen = new Set<string>();
  const stack = [start];
  while (stack.length) {
    const current = stack.pop()!;
    if (current === goal) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const neighbor of next.get(current) ?? []) {
      if (!seen.has(neighbor)) stack.push(neighbor);
    }
  }
  return false;
}

function introducesCycle(
  edges: readonly DiagramEdge[],
  from: string,
  to: string,
  directed: boolean,
): boolean {
  if (!directed) return reaches(edges, from, to) || reaches(edges, to, from);
  return reaches(edges, to, from);
}

function materialize(candidate: ConnectionCandidate, id: string): DiagramEdge {
  const edge: DiagramEdge = { id, from: candidate.from, to: candidate.to };
  if (candidate.fromPort !== undefined) edge.fromPort = candidate.fromPort;
  if (candidate.toPort !== undefined) edge.toPort = candidate.toPort;
  if (candidate.label !== undefined) edge.label = candidate.label;
  if (candidate.type !== undefined) edge.type = candidate.type;
  if (candidate.directed !== undefined) edge.directed = candidate.directed;
  if (candidate.style !== undefined) edge.style = { ...candidate.style };
  if (candidate.data !== undefined) edge.data = { ...candidate.data };
  return edge;
}

function nextEdgeId(edges: readonly DiagramEdge[]): string {
  const used = new Set<string>();
  for (const edge of edges) {
    if (typeof edge.id === "string" && edge.id.length > 0) used.add(edge.id);
  }
  let id = `e${edges.length}`;
  let suffix = 1;
  while (used.has(id)) {
    id = `e${edges.length}_${suffix}`;
    suffix += 1;
  }
  return id;
}

function readRule(result: ConnectionRuleResult): ConnectionIssue | null {
  if (result === true) return null;
  if (typeof result === "string") {
    return issue("host", result || "Connection rejected by a host rule");
  }
  if (result && typeof result === "object") {
    return issue(result.code || "host", result.message || "Connection rejected by a host rule");
  }
  return issue("host", "Connection rejected by a host rule");
}

export function validateConnection(
  diagram: Diagram,
  candidate: ConnectionCandidate,
  options: ValidateConnectionOptions = {},
): ConnectionValidation {
  const policy = policyOf(options.policy);
  const issues: ConnectionIssue[] = [];
  const fromNode = diagram.nodes.find((node) => node.id === candidate.from);
  const toNode = diagram.nodes.find((node) => node.id === candidate.to);
  if (!candidate.from || !fromNode) {
    issues.push(issue("missing-node", `Connection references unknown node: ${candidate.from}`));
  }
  if (!candidate.to || !toNode) {
    issues.push(issue("missing-node", `Connection references unknown node: ${candidate.to}`));
  }

  const fromPort = fromNode?.ports?.find((port) => port.id === candidate.fromPort);
  const toPort = toNode?.ports?.find((port) => port.id === candidate.toPort);
  if (fromNode && candidate.fromPort !== undefined && !fromPort) {
    issues.push(
      issue(
        "missing-port",
        `Connection references unknown port "${candidate.fromPort}" on node ${candidate.from}`,
      ),
    );
  }
  if (toNode && candidate.toPort !== undefined && !toPort) {
    issues.push(
      issue(
        "missing-port",
        `Connection references unknown port "${candidate.toPort}" on node ${candidate.to}`,
      ),
    );
  }

  const directed = candidate.directed !== false;
  if (directed && fromPort?.kind === "input") {
    issues.push(
      issue(
        "port-kind",
        `Port "${fromPort.id}" on node ${candidate.from} cannot start a directed connection`,
      ),
    );
  }
  if (directed && toPort?.kind === "output") {
    issues.push(
      issue(
        "port-kind",
        `Port "${toPort.id}" on node ${candidate.to} cannot end a directed connection`,
      ),
    );
  }
  if (
    policy.requireMatchingPortTypes &&
    fromPort?.type &&
    toPort?.type &&
    fromPort.type !== toPort.type
  ) {
    issues.push(
      issue(
        "port-type",
        `Ports "${fromPort.id}" (${fromPort.type}) and "${toPort.id}" (${toPort.type}) are incompatible`,
      ),
    );
  }

  const existing = relevantEdges(diagram, options.ignoreEdgeId);
  if (fromNode && toNode && candidate.from === candidate.to && !policy.allowSelfLoops) {
    issues.push(issue("self-loop", "Self-connections are disabled"));
  }
  if (
    fromNode &&
    toNode &&
    candidate.from !== candidate.to &&
    !policy.allowCycles &&
    introducesCycle(existing, candidate.from, candidate.to, directed)
  ) {
    issues.push(issue("cycle", "Connection would introduce a cycle"));
  }
  if (fromNode && toNode && !policy.allowMultiple) {
    if (existing.some((edge) => edge.from === candidate.from && edge.to === candidate.to)) {
      issues.push(issue("multiple", "Multiple connections between these nodes are disabled"));
    }
  } else if (fromNode && toNode && !policy.allowDuplicates) {
    const key = endpointKey(candidate);
    if (existing.some((edge) => endpointKey(edge) === key)) {
      issues.push(issue("duplicate", "Connection already exists between these ports"));
    }
  }
  if (
    candidate.id &&
    existing.some((edge) => edge.id === candidate.id)
  ) {
    issues.push(issue("duplicate", `Duplicate edge id: ${candidate.id}`));
  }

  if (issues.length || !fromNode || !toNode) return { ok: false, issues };

  const edge = materialize(candidate, candidate.id ?? "");
  for (const rule of options.rules ?? []) {
    const rejection = readRule(
      rule({ diagram, edge, edges: existing, fromNode, toNode, fromPort, toPort }),
    );
    if (rejection) issues.push(rejection);
  }
  return { ok: issues.length === 0, issues };
}

export function connectNodes(
  diagram: Diagram,
  candidate: ConnectionCandidate,
  options?: ValidateConnectionOptions,
): ConnectResult {
  const validation = validateConnection(diagram, candidate, options);
  if (!validation.ok) return { ok: false, issues: validation.issues };
  const id =
    candidate.id && candidate.id.length > 0 ? candidate.id : nextEdgeId(diagram.edges);
  const edge = materialize(candidate, id);
  return { ok: true, diagram: { ...diagram, edges: [...diagram.edges, edge] }, edge };
}

export function disconnectNodes(diagram: Diagram, edgeId: string): DisconnectResult {
  const edge = diagram.edges.find((item) => item.id === edgeId);
  if (!edge) return { ok: false, issues: [issue("missing-edge", `Unknown edge: ${edgeId}`)] };
  return {
    ok: true,
    diagram: { ...diagram, edges: diagram.edges.filter((item) => item.id !== edgeId) },
    edge,
  };
}

function applyPatch(current: DiagramEdge, patch: ReconnectPatch): DiagramEdge {
  const next: DiagramEdge = { ...current };
  if (current.style) next.style = { ...current.style };
  if (current.data) next.data = { ...current.data };
  if (patch.from !== undefined) next.from = patch.from;
  if (patch.to !== undefined) next.to = patch.to;
  if (patch.fromPort !== undefined) next.fromPort = patch.fromPort;
  if (patch.toPort !== undefined) next.toPort = patch.toPort;
  if (patch.directed !== undefined) next.directed = patch.directed;
  return next;
}

function sameEnds(left: DiagramEdge, right: DiagramEdge): boolean {
  return (
    left.from === right.from &&
    left.to === right.to &&
    left.fromPort === right.fromPort &&
    left.toPort === right.toPort &&
    (left.directed !== false) === (right.directed !== false)
  );
}

function inferEndpoint(previous: DiagramEdge, next: DiagramEdge): "from" | "to" {
  const fromChanged = previous.from !== next.from || previous.fromPort !== next.fromPort;
  const toChanged = previous.to !== next.to || previous.toPort !== next.toPort;
  if (fromChanged && !toChanged) return "from";
  return "to";
}

export function reconnectNodes(
  diagram: Diagram,
  edgeId: string,
  patch: ReconnectPatch,
  options: ValidateConnectionOptions = {},
): ReconnectResult {
  const previous = diagram.edges.find((edge) => edge.id === edgeId);
  if (!previous) return { ok: false, issues: [issue("missing-edge", `Unknown edge: ${edgeId}`)] };
  const next = applyPatch(previous, patch);
  const endpoint = options.endpoint ?? inferEndpoint(previous, next);
  if (sameEnds(previous, next)) {
    return { ok: true, unchanged: true, diagram, edge: previous, previous, endpoint };
  }
  const validation = validateConnection(diagram, next, { ...options, ignoreEdgeId: edgeId });
  if (!validation.ok) return { ok: false, issues: validation.issues };
  const edge = materialize(next, edgeId);
  return {
    ok: true,
    unchanged: false,
    endpoint,
    previous,
    edge,
    diagram: {
      ...diagram,
      edges: diagram.edges.map((item) => (item.id === edgeId ? edge : item)),
    },
  };
}
