import type { LayoutResult } from "@jsonflowjs/core";

export function pointsToPath(points: { x: number; y: number }[]): string {
  if (!points.length) return "";
  return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
}

export function cssEscape(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
  return value.replace(/[^a-zA-Z0-9_-]/g, (char) => `\\${char}`);
}

export function syncGeometry(svg: SVGSVGElement, layout: LayoutResult): void {
  for (const edge of layout.edges) {
    const group = svg.querySelector(`[data-edge-id="${cssEscape(edge.id)}"]`);
    if (!group) continue;
    const path = group.querySelector("path");
    path?.setAttribute("d", pointsToPath(edge.points));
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
