import type { Diagram, DiagramEdge, DiagramNode } from "./types.js";
import { validateDiagram } from "./validate.js";

/**
 * Normalize a diagram into a stable JSON-serializable structure.
 * Strips undefined optional fields consistently; never includes functions.
 */
export function normalizeDiagram(diagram: Diagram): Diagram {
  validateDiagram(diagram);
  const nodes: DiagramNode[] = diagram.nodes.map((n) => {
    const out: DiagramNode = { id: n.id, label: n.label };
    if (n.type !== undefined) out.type = n.type;
    if (n.width !== undefined) out.width = n.width;
    if (n.height !== undefined) out.height = n.height;
    if (n.group !== undefined) out.group = n.group;
    if (n.lines !== undefined) out.lines = [...n.lines];
    if (n.style !== undefined) out.style = { ...n.style };
    if (n.ports !== undefined) {
      out.ports = n.ports.map((p) => ({
        id: p.id,
        side: p.side,
        ...(p.position !== undefined ? { position: p.position } : {}),
      }));
    }
    if (n.data !== undefined) out.data = { ...n.data };
    return out;
  });
  const edges: DiagramEdge[] = diagram.edges.map((e, i) => {
    const out: DiagramEdge = {
      id: e.id ?? `e${i}`,
      from: e.from,
      to: e.to,
    };
    if (e.fromPort !== undefined) out.fromPort = e.fromPort;
    if (e.toPort !== undefined) out.toPort = e.toPort;
    if (e.label !== undefined) out.label = e.label;
    if (e.type !== undefined) out.type = e.type;
    if (e.style !== undefined) out.style = { ...e.style };
    return out;
  });
  const result: Diagram = { nodes, edges };
  if (diagram.direction !== undefined) result.direction = diagram.direction;
  return result;
}

export function exportDiagramJson(diagram: Diagram, pretty = true): string {
  const normalized = normalizeDiagram(diagram);
  return pretty
    ? JSON.stringify(normalized, null, 2)
    : JSON.stringify(normalized);
}
