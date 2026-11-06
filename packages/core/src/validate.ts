import type { Diagram, DiagramEdge, DiagramNode, PortSide } from "./types.js";

export class JsonFlowValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join("; "));
    this.name = "JsonFlowValidationError";
  }
}

const directions = new Set(["TB", "LR", "RL", "BT"]);
const portSides = new Set<PortSide>(["top", "right", "bottom", "left"]);

export function validateDiagram(input: unknown): asserts input is Diagram {
  const issues: string[] = [];
  if (!input || typeof input !== "object") {
    throw new JsonFlowValidationError(["Diagram must be an object"]);
  }
  const d = input as Partial<Diagram>;
  if (!Array.isArray(d.nodes)) issues.push("nodes must be an array");
  if (!Array.isArray(d.edges)) issues.push("edges must be an array");
  if (d.direction && !directions.has(d.direction)) {
    issues.push("direction must be TB, LR, RL or BT");
  }
  if (issues.length) throw new JsonFlowValidationError(issues);

  const ids = new Set<string>();
  for (const [i, n] of (d.nodes as DiagramNode[]).entries()) {
    if (!n?.id || typeof n.id !== "string") {
      issues.push(`nodes[${i}].id is required`);
    } else if (ids.has(n.id)) {
      issues.push(`Duplicate node id: ${n.id}`);
    } else {
      ids.add(n.id);
    }
    if (!n?.label || typeof n.label !== "string") {
      issues.push(`nodes[${i}].label is required`);
    }
    if (n?.type !== undefined && typeof n.type !== "string") {
      issues.push(`nodes[${i}].type must be a string`);
    }
    if (n?.lines !== undefined) {
      if (!Array.isArray(n.lines) || n.lines.some((line) => typeof line !== "string")) {
        issues.push(`nodes[${i}].lines must be an array of strings`);
      }
    }
    if (n?.ports !== undefined) {
      if (!Array.isArray(n.ports)) {
        issues.push(`nodes[${i}].ports must be an array`);
      } else {
        const portIds = new Set<string>();
        for (const [pi, p] of n.ports.entries()) {
          if (!p?.id || typeof p.id !== "string") {
            issues.push(`nodes[${i}].ports[${pi}].id is required`);
          } else if (portIds.has(p.id)) {
            issues.push(`Duplicate port id "${p.id}" on node ${n.id}`);
          } else {
            portIds.add(p.id);
          }
          if (!p?.side || !portSides.has(p.side)) {
            issues.push(
              `nodes[${i}].ports[${pi}].side must be top, right, bottom or left`,
            );
          }
          if (
            p?.position !== undefined &&
            (typeof p.position !== "number" ||
              p.position < 0 ||
              p.position > 1 ||
              Number.isNaN(p.position))
          ) {
            issues.push(
              `nodes[${i}].ports[${pi}].position must be a number in [0, 1]`,
            );
          }
        }
      }
    }
    if (n?.data !== undefined && (typeof n.data !== "object" || n.data === null || Array.isArray(n.data))) {
      issues.push(`nodes[${i}].data must be a plain object when provided`);
    }
  }

  for (const [i, e] of (d.edges as DiagramEdge[]).entries()) {
    if (!ids.has(e.from)) {
      issues.push(`edges[${i}].from references unknown node: ${e.from}`);
    }
    if (!ids.has(e.to)) {
      issues.push(`edges[${i}].to references unknown node: ${e.to}`);
    }
    const fromNode = (d.nodes as DiagramNode[]).find((n) => n.id === e.from);
    const toNode = (d.nodes as DiagramNode[]).find((n) => n.id === e.to);
    if (e.fromPort !== undefined) {
      if (typeof e.fromPort !== "string") {
        issues.push(`edges[${i}].fromPort must be a string`);
      } else if (fromNode && !(fromNode.ports ?? []).some((p) => p.id === e.fromPort)) {
        issues.push(
          `edges[${i}].fromPort references unknown port "${e.fromPort}" on node ${e.from}`,
        );
      }
    }
    if (e.toPort !== undefined) {
      if (typeof e.toPort !== "string") {
        issues.push(`edges[${i}].toPort must be a string`);
      } else if (toNode && !(toNode.ports ?? []).some((p) => p.id === e.toPort)) {
        issues.push(
          `edges[${i}].toPort references unknown port "${e.toPort}" on node ${e.to}`,
        );
      }
    }
  }

  if (issues.length) throw new JsonFlowValidationError(issues);
}
