import type { Point, PositionedEdge, PositionedNode, RoutingMode } from "./types.js";
import { defaultAttachment, findPort } from "./ports.js";

const SELF_LOOP_OFFSET = 36;

function orthogonalPath(start: Point, end: Point, bendOffset = 0): Point[] {
  const midX = (start.x + end.x) / 2 + bendOffset;
  const midY = (start.y + end.y) / 2 + bendOffset;
  // Prefer horizontal-then-vertical when |dx| >= |dy|, else vertical-then-horizontal
  if (Math.abs(end.x - start.x) >= Math.abs(end.y - start.y)) {
    return [
      start,
      { x: midX, y: start.y },
      { x: midX, y: end.y },
      end,
    ];
  }
  return [
    start,
    { x: start.x, y: midY },
    { x: end.x, y: midY },
    end,
  ];
}

function selfLoopPath(node: PositionedNode, index: number): Point[] {
  const ox = SELF_LOOP_OFFSET + index * 14;
  const cx = node.x + node.width;
  const cy = node.y + node.height / 2;
  return [
    { x: cx, y: cy - 10 },
    { x: cx + ox, y: cy - 10 },
    { x: cx + ox, y: cy + 10 },
    { x: cx, y: cy + 10 },
  ];
}

function straightPath(start: Point, end: Point): Point[] {
  return [start, end];
}

export interface RouteReuse {
  /** Edges previously routed in the same order and with the same ids. */
  previous: readonly PositionedEdge[];
  /** Endpoints whose geometry must be rebuilt. */
  moved: ReadonlySet<string>;
}

export function routeEdges(
  nodes: PositionedNode[],
  edges: Array<{
    id?: string;
    from: string;
    to: string;
    fromPort?: string;
    toPort?: string;
    label?: string;
    type?: "solid" | "dashed";
    style?: Record<string, string | number>;
    directed?: boolean;
    data?: Record<string, unknown>;
  }>,
  routing: RoutingMode = "orthogonal",
  reuse?: RouteReuse,
): PositionedEdge[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const pairCount = new Map<string, number>();
  const selfCount = new Map<string, number>();

  return edges.map((e, i) => {
    const id = e.id ?? `e${i}`;
    const previous = reuse?.previous[i];
    const untouched =
      previous !== undefined &&
      previous.id === id &&
      previous.from === e.from &&
      previous.to === e.to &&
      !reuse!.moved.has(e.from) &&
      !reuse!.moved.has(e.to);

    if (e.from === e.to) {
      const idx = selfCount.get(e.from) ?? 0;
      selfCount.set(e.from, idx + 1);
      if (untouched) return previous;
      const from = byId.get(e.from)!;
      const to = byId.get(e.to)!;
      const fromPort = findPort(from, e.fromPort);
      const start = fromPort
        ? { x: fromPort.x, y: fromPort.y }
        : { x: from.x + from.width, y: from.y + from.height / 2 };
      const loop = selfLoopPath(from, idx);
      if (fromPort) loop[0] = start;
      const toPort = findPort(to, e.toPort);
      if (toPort) loop[loop.length - 1] = { x: toPort.x, y: toPort.y };
      return { ...e, id, points: loop };
    }

    const pairKey = `${e.from}->${e.to}`;
    const idx = pairCount.get(pairKey) ?? 0;
    pairCount.set(pairKey, idx + 1);
    if (untouched) return previous;
    const from = byId.get(e.from)!;
    const to = byId.get(e.to)!;
    const bend = (idx - ((pairCount.get(pairKey)! - 1) / 2)) * 18;

    const fromPort = findPort(from, e.fromPort);
    const toPort = findPort(to, e.toPort);
    const start = fromPort
      ? { x: fromPort.x, y: fromPort.y }
      : defaultAttachment(from, to, "from");
    const end = toPort
      ? { x: toPort.x, y: toPort.y }
      : defaultAttachment(from, to, "to");

    const points =
      routing === "straight"
        ? straightPath(start, end)
        : orthogonalPath(start, end, bend);

    return { ...e, id, points };
  });
}

/** Simple node-rectangle avoidance for orthogonal midsegments (best-effort). */
export function avoidNodeCenters(
  points: Point[],
  nodes: PositionedNode[],
  ignoreIds: Set<string>,
): Point[] {
  if (points.length < 2) return points;
  // Keep path as-is for v0.2; documented as best-effort orthogonal without global optimality.
  void nodes;
  void ignoreIds;
  return points;
}
