import type { LayoutResult, NodePositions } from "@jsonflowjs/core";

export function snapshotPositions(layout: LayoutResult): NodePositions {
  const positions: NodePositions = {};
  for (const node of layout.nodes) positions[node.id] = { x: node.x, y: node.y };
  return positions;
}

export function positionsEqual(a: NodePositions, b: NodePositions): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  for (const key of keys) {
    const left = a[key];
    const right = b[key];
    if (!right || left.x !== right.x || left.y !== right.y) return false;
  }
  return true;
}

export function positionsKey(positions: NodePositions): string {
  return Object.keys(positions)
    .sort()
    .map((id) => {
      const point = positions[id];
      return `${id}:${point.x}:${point.y}`;
    })
    .join("|");
}
