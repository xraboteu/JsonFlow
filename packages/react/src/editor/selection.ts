export interface WorldRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function primaryId(ids: readonly string[]): string | null {
  return ids.length ? ids[ids.length - 1] : null;
}

export function toggleId(current: readonly string[], id: string): string[] {
  return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
}

export function normalizeRect(x0: number, y0: number, x1: number, y1: number): WorldRect {
  const x = Math.min(x0, x1);
  const y = Math.min(y0, y1);
  return { x, y, width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) };
}

export function nodeHitsRect(
  node: { x: number; y: number; width: number; height: number },
  rect: WorldRect,
): boolean {
  return (
    node.x < rect.x + rect.width &&
    node.x + node.width > rect.x &&
    node.y < rect.y + rect.height &&
    node.y + node.height > rect.y
  );
}

export function idsInRect(
  nodes: readonly { id: string; x: number; y: number; width: number; height: number }[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): string[] {
  const rect = normalizeRect(x0, y0, x1, y1);
  return nodes.filter((node) => nodeHitsRect(node, rect)).map((node) => node.id);
}

export function mergeSelection(
  current: readonly string[],
  incoming: readonly string[],
  additive: boolean,
): string[] {
  if (!additive) return [...incoming];
  const next = [...current];
  for (const id of incoming) {
    if (!next.includes(id)) next.push(id);
  }
  return next;
}
