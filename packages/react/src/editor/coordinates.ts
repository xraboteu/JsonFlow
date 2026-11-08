import type { LayoutResult } from "@jsonflowjs/core";
import type { ViewportState } from "../types.js";

export interface ClientRectLike {
  left: number;
  top: number;
}

export interface ContentBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export function clientToWorld(
  clientX: number,
  clientY: number,
  rect: ClientRectLike,
  viewport: ViewportState,
): { x: number; y: number } {
  const scale = viewport.scale || 1;
  return {
    x: (clientX - rect.left - viewport.tx) / scale,
    y: (clientY - rect.top - viewport.ty) / scale,
  };
}

/** Keeps the world point under the pointer stable while the scale changes. */
export function zoomAt(
  viewport: ViewportState,
  factor: number,
  clientX: number,
  clientY: number,
  rect: ClientRectLike,
  minZoom: number,
  maxZoom: number,
): ViewportState {
  const scale = Math.min(maxZoom, Math.max(minZoom, viewport.scale * factor));
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  const ratio = viewport.scale === 0 ? 1 : scale / viewport.scale;
  return {
    scale,
    tx: px - (px - viewport.tx) * ratio,
    ty: py - (py - viewport.ty) * ratio,
  };
}

/** Bounds used by fitView. Matches graph width/height when content stays in that box. */
export function contentBox(graph: LayoutResult): ContentBox {
  let minX = 0;
  let minY = 0;
  let maxX = graph.width;
  let maxY = graph.height;
  const boxes = [...graph.nodes, ...(graph.groups ?? [])];
  for (const box of boxes) {
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
  }
  return {
    minX,
    minY,
    width: Math.max(maxX - minX, 1),
    height: Math.max(maxY - minY, 1),
  };
}
