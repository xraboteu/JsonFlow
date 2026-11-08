import type { Point, PositionedNode, Size } from "./types.js";

export function rectsOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  gap = 0,
): boolean {
  return !(
    a.x + a.width + gap <= b.x ||
    b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y ||
    b.y + b.height + gap <= a.y
  );
}

export function anyNodesOverlap(nodes: PositionedNode[], gap = 0): boolean {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (rectsOverlap(nodes[i], nodes[j], gap)) return true;
    }
  }
  return false;
}

export function defaultNodeSize(node: {
  type?: string;
  lines?: string[];
}): Size {
  if (node.type === "circle") return { width: 72, height: 72 };
  const lineCount = node.lines?.length ?? 0;
  const autoHeight = 64 + (lineCount > 0 ? 8 + lineCount * 16 : 0);
  return { width: 150, height: autoHeight };
}

export function resolveNodeSize(
  node: {
    width?: number;
    height?: number;
    type?: string;
    id: string;
    lines?: string[];
  },
  measured?: Record<string, Size>,
): Size {
  const m = measured?.[node.id];
  const fallback = defaultNodeSize(node);
  return {
    width: m?.width ?? node.width ?? fallback.width,
    height: m?.height ?? node.height ?? fallback.height,
  };
}

export function pointEqual(a: Point, b: Point, eps = 0.01): boolean {
  return Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps;
}

/** True when the node carries a persisted finite position. Partial coordinates are invalid. */
export function hasExplicitPosition(node: { x?: number; y?: number }): boolean {
  return Number.isFinite(node.x) && Number.isFinite(node.y);
}
