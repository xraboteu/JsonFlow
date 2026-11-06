import type {
  DiagramNode,
  DiagramPort,
  Point,
  PortSide,
  PositionedNode,
  PositionedPort,
} from "./types.js";

export function clamp01(v: number): number {
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

export function portPoint(
  node: { x: number; y: number; width: number; height: number },
  port: Pick<DiagramPort, "side" | "position">,
): Point {
  const t = clamp01(port.position ?? 0.5);
  switch (port.side) {
    case "top":
      return { x: node.x + node.width * t, y: node.y };
    case "bottom":
      return { x: node.x + node.width * t, y: node.y + node.height };
    case "left":
      return { x: node.x, y: node.y + node.height * t };
    case "right":
      return { x: node.x + node.width, y: node.y + node.height * t };
  }
}

export function attachPorts(
  node: {
    x: number;
    y: number;
    width: number;
    height: number;
    ports?: DiagramPort[];
  },
): PositionedPort[] {
  return (node.ports ?? []).map((p) => {
    const pt = portPoint(node, p);
    return { ...p, position: clamp01(p.position ?? 0.5), x: pt.x, y: pt.y };
  });
}

export function findPort(
  node: PositionedNode,
  portId: string | undefined,
): PositionedPort | undefined {
  if (!portId) return undefined;
  return node.ports.find((p) => p.id === portId);
}

/** Default attachment point on the side facing the other node. */
export function defaultAttachment(
  from: PositionedNode,
  to: PositionedNode,
  end: "from" | "to",
): Point {
  const a = end === "from" ? from : to;
  const b = end === "from" ? to : from;
  const acx = a.x + a.width / 2;
  const acy = a.y + a.height / 2;
  const bcx = b.x + b.width / 2;
  const bcy = b.y + b.height / 2;
  const dx = bcx - acx;
  const dy = bcy - acy;
  let side: PortSide;
  if (Math.abs(dx) >= Math.abs(dy)) {
    side = dx >= 0 ? "right" : "left";
  } else {
    side = dy >= 0 ? "bottom" : "top";
  }
  return portPoint(a, { side, position: 0.5 });
}

export function normalizePorts(node: DiagramNode): DiagramPort[] {
  return (node.ports ?? []).map((p) => ({
    ...p,
    position: clamp01(p.position ?? 0.5),
  }));
}
