import { positionGroups } from "./groups.js";
import { attachPorts } from "./ports.js";
import { routeEdges } from "./routing.js";
import type { Diagram, LayoutResult, Point, RoutingMode } from "./types.js";

/** Absolute top-left coordinates keyed by node id. */
export type NodePositions = Record<string, Point>;

const PADDING = 32;

/**
 * Returns a new diagram with persisted coordinates.
 * The input diagram and its node objects are not mutated.
 * Nodes absent from the map keep their previous object.
 */
export function withNodePositions(diagram: Diagram, positions: NodePositions): Diagram {
  let changed = false;
  const nodes = diagram.nodes.map((node) => {
    const next = positions[node.id];
    if (!next || !Number.isFinite(next.x) || !Number.isFinite(next.y)) return node;
    if (node.x === next.x && node.y === next.y) return node;
    changed = true;
    return { ...node, x: next.x, y: next.y };
  });
  if (!changed) return diagram;
  return { ...diagram, nodes };
}

/**
 * Places nodes at absolute coordinates and reroutes edges.
 * Nodes missing from the map keep the layout position.
 * Returns the same layout reference when nothing moves.
 */
export function moveNodes(
  diagram: Diagram,
  layout: LayoutResult,
  positions: NodePositions,
  routing: RoutingMode = "orthogonal",
): LayoutResult {
  let changed = false;
  const moved = new Set<string>();
  const nodes = layout.nodes.map((node) => {
    const next = positions[node.id];
    if (!next || !Number.isFinite(next.x) || !Number.isFinite(next.y)) return node;
    if (next.x === node.x && next.y === node.y) return node;
    changed = true;
    moved.add(node.id);
    const shifted = { ...node, x: next.x, y: next.y };
    return { ...shifted, ports: attachPorts(shifted) };
  });
  if (!changed) return layout;

  const edges = routeEdges(nodes, diagram.edges, routing, {
    previous: layout.edges,
    moved,
  });
  let maxX = 0;
  let maxY = 0;
  for (const node of nodes) {
    maxX = Math.max(maxX, node.x + node.width);
    maxY = Math.max(maxY, node.y + node.height);
  }
  let width = nodes.length ? maxX + PADDING : PADDING * 2;
  let height = nodes.length ? maxY + PADDING : PADDING * 2;
  if (diagram.groups === undefined) return { width, height, nodes, edges };

  const groups = positionGroups(diagram, nodes);
  for (const group of groups) {
    width = Math.max(width, group.x + group.width);
    height = Math.max(height, group.y + group.height);
  }
  return { width, height, nodes, edges, groups };
}
