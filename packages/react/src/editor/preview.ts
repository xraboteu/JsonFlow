import type { LayoutResult, Point, RoutingMode } from "@jsonflowjs/core";

export function pointsToPath(points: { x: number; y: number }[]): string {
  if (!points.length) return "";
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
}

export function cssEscape(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
  return value.replace(/[^a-zA-Z0-9_-]/g, (char) => `\\${char}`);
}

/** Pulls an endpoint handle off the port, back along the first segment. */
export function endpointHandle(points: Point[], end: "from" | "to"): Point {
  const tip = end === "from" ? points[0] : points[points.length - 1];
  const inner = end === "from" ? points[1] : points[points.length - 2];
  if (!tip) return { x: 0, y: 0 };
  if (!inner) return tip;
  const dx = inner.x - tip.x;
  const dy = inner.y - tip.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return tip;
  const distance = Math.min(22, length * 0.45);
  return { x: tip.x + (dx / length) * distance, y: tip.y + (dy / length) * distance };
}

export function connectionPreviewPoints(start: Point, end: Point, routing: RoutingMode): Point[] {
  if (routing === "straight" || (start.x === end.x && start.y === end.y)) return [start, end];
  if (Math.abs(end.x - start.x) >= Math.abs(end.y - start.y)) {
    const midX = (start.x + end.x) / 2;
    return [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
  }
  const midY = (start.y + end.y) / 2;
  return [start, { x: start.x, y: midY }, { x: end.x, y: midY }, end];
}

export function setConnectionPreview(
  svg: SVGSVGElement,
  points: Point[] | null,
  valid: boolean | null,
): void {
  const path = svg.querySelector('[data-testid="jsonflow-connection-preview"]');
  if (!(path instanceof SVGElement)) return;
  if (!points) {
    path.setAttribute("visibility", "hidden");
    path.removeAttribute("d");
    path.removeAttribute("data-valid");
    return;
  }
  path.setAttribute("visibility", "visible");
  path.setAttribute("d", pointsToPath(points));
  path.setAttribute("stroke", valid === false ? "#b91c1c" : "#2563eb");
  if (valid === null) path.removeAttribute("data-valid");
  else path.setAttribute("data-valid", valid ? "true" : "false");
}

export function setHotPort(svg: SVGSVGElement, nodeId: string | null, portId: string | null): void {
  svg.querySelectorAll("[data-port-hot]").forEach((element) => element.removeAttribute("data-port-hot"));
  if (!nodeId || !portId) return;
  svg
    .querySelector(`[data-port-node="${cssEscape(nodeId)}"][data-port-id="${cssEscape(portId)}"]`)
    ?.setAttribute("data-port-hot", "true");
}

const edgeIndexCache = new WeakMap<SVGSVGElement, { token: string; map: Map<string, Element> }>();

function edgeElements(svg: SVGSVGElement): Map<string, Element> {
  const token = svg.getAttribute("data-geometry-token") ?? "";
  const cached = edgeIndexCache.get(svg);
  if (cached && cached.token === token) return cached.map;
  const map = new Map<string, Element>();
  for (const element of svg.querySelectorAll("[data-edge-id]")) {
    const id = element.getAttribute("data-edge-id");
    if (id) map.set(id, element);
  }
  edgeIndexCache.set(svg, { token, map });
  return map;
}

export function syncGeometry(
  svg: SVGSVGElement,
  layout: LayoutResult,
  affectedNodeIds?: readonly string[],
): void {
  const affected = affectedNodeIds ? new Set(affectedNodeIds) : null;
  const index = edgeElements(svg);
  for (const edge of layout.edges) {
    if (affected && !affected.has(edge.from) && !affected.has(edge.to)) continue;
    const group = index.get(edge.id);
    if (!group) continue;
    const d = pointsToPath(edge.points);
    group.querySelectorAll("path").forEach((path) => path.setAttribute("d", d));
    const from = endpointHandle(edge.points, "from");
    const to = endpointHandle(edge.points, "to");
    const fromHandle = group.querySelector('[data-edge-end="from"]');
    const toHandle = group.querySelector('[data-edge-end="to"]');
    fromHandle?.setAttribute("cx", String(from.x));
    fromHandle?.setAttribute("cy", String(from.y));
    toHandle?.setAttribute("cx", String(to.x));
    toHandle?.setAttribute("cy", String(to.y));
    const label = group.querySelector("text");
    if (label && edge.points.length) {
      const start = edge.points[0];
      const end = edge.points[edge.points.length - 1];
      label.setAttribute("x", String((start.x + end.x) / 2));
      label.setAttribute("y", String((start.y + end.y) / 2 - 7));
    }
  }
  for (const group of layout.groups ?? []) {
    const frame = svg.querySelector(`[data-group-id="${cssEscape(group.id)}"]`);
    const rect = frame?.querySelector("rect");
    if (!rect) continue;
    rect.setAttribute("x", String(group.x));
    rect.setAttribute("y", String(group.y));
    rect.setAttribute("width", String(group.width));
    rect.setAttribute("height", String(group.height));
    const text = frame?.querySelector("text");
    if (text) {
      text.setAttribute("x", String(group.x + 8));
      text.setAttribute("y", String(group.y + 14));
    }
  }
}

export function setNodeOffsets(
  svg: SVGSVGElement,
  ids: readonly string[],
  dx: number,
  dy: number,
): void {
  for (const id of ids) {
    const element = svg.querySelector(`[data-node-id="${cssEscape(id)}"]`);
    if (!element) continue;
    if (dx === 0 && dy === 0) element.removeAttribute("transform");
    else element.setAttribute("transform", `translate(${dx},${dy})`);
  }
}

export function clearNodeOffsets(svg: SVGSVGElement, ids: readonly string[]): void {
  setNodeOffsets(svg, ids, 0, 0);
}

export function setMarquee(
  svg: SVGSVGElement,
  rect: { x: number; y: number; width: number; height: number } | null,
): void {
  const element = svg.querySelector('[data-testid="jsonflow-marquee"]');
  if (!element) return;
  if (!rect) {
    element.setAttribute("visibility", "hidden");
    return;
  }
  element.setAttribute("visibility", "visible");
  element.setAttribute("x", String(rect.x));
  element.setAttribute("y", String(rect.y));
  element.setAttribute("width", String(rect.width));
  element.setAttribute("height", String(rect.height));
}
