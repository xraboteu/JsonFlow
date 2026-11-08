import type { LayoutResult, Point } from "@jsonflowjs/core";
import type { WorldWindow } from "../editor/coordinates.js";

/** Below this size the scene stays fully mounted. Above it, off-screen geometry is omitted. */
export const CULL_NODE_THRESHOLD = 200;

export function rectIntersectsWindow(
  rect: { x: number; y: number; width: number; height: number },
  view: WorldWindow,
): boolean {
  return (
    rect.x <= view.maxX &&
    rect.x + rect.width >= view.minX &&
    rect.y <= view.maxY &&
    rect.y + rect.height >= view.minY
  );
}

export function pointsIntersectWindow(points: readonly Point[], view: WorldWindow): boolean {
  const first = points[0];
  if (!first) return false;
  let minX = first.x;
  let maxX = first.x;
  let minY = first.y;
  let maxY = first.y;
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    if (point.x < minX) minX = point.x;
    else if (point.x > maxX) maxX = point.x;
    if (point.y < minY) minY = point.y;
    else if (point.y > maxY) maxY = point.y;
  }
  return minX <= view.maxX && maxX >= view.minX && minY <= view.maxY && maxY >= view.minY;
}

/**
 * Keeps nodes inside the window and edges that touch a visible node or cross the window.
 * `null` returns the same layout reference.
 */
export function cullLayout(graph: LayoutResult, view: WorldWindow | null): LayoutResult {
  if (!view || graph.nodes.length < CULL_NODE_THRESHOLD) return graph;
  const visible = new Set<string>();
  const nodes = [];
  for (const node of graph.nodes) {
    if (!rectIntersectsWindow(node, view)) continue;
    visible.add(node.id);
    nodes.push(node);
  }
  const edges = [];
  for (const edge of graph.edges) {
    if (
      visible.has(edge.from) ||
      visible.has(edge.to) ||
      pointsIntersectWindow(edge.points, view)
    ) {
      edges.push(edge);
    }
  }
  if (!graph.groups) {
    return nodes.length === graph.nodes.length && edges.length === graph.edges.length
      ? graph
      : { ...graph, nodes, edges };
  }
  const groups = graph.groups.filter((group) => rectIntersectsWindow(group, view));
  return { ...graph, nodes, edges, groups };
}
