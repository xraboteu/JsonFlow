import type { Point } from "@jsonflowjs/core";

export function snapCoord(value: number, grid: number): number {
  if (!Number.isFinite(grid) || grid <= 0) return value;
  return Math.round(value / grid) * grid;
}

/** Screen drag converted to a world delta. Snap keeps the primary node on the grid. */
export function dragDelta(start: Point, current: Point, origin: Point, grid: number | null): Point {
  const dx = current.x - start.x;
  const dy = current.y - start.y;
  if (!grid || grid <= 0) return { x: dx, y: dy };
  return {
    x: snapCoord(origin.x + dx, grid) - origin.x,
    y: snapCoord(origin.y + dy, grid) - origin.y,
  };
}

export function stepCoord(value: number, direction: -1 | 1, grid: number): number {
  const snapped = snapCoord(value, grid);
  if (direction > 0) return snapped > value ? snapped : snapped + grid;
  return snapped < value ? snapped : snapped - grid;
}

export function keyboardDelta(
  value: number,
  direction: -1 | 0 | 1,
  snap: boolean,
  grid: number,
  multiplier: number,
): number {
  if (direction === 0) return 0;
  if (!snap || grid <= 0) return direction * multiplier;
  let next = value;
  const step = direction < 0 ? -1 : 1;
  for (let i = 0; i < multiplier; i += 1) next = stepCoord(next, step, grid);
  return next - value;
}
