/**
 * Serialize an SVG element to a standalone SVG string.
 * Strips scripts and external javascript: URLs for safety.
 */
export function serializeSvgElement(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll("script").forEach((el) => el.remove());
  clone.querySelectorAll("[href], [xlink\\:href]").forEach((el) => {
    const href = el.getAttribute("href") ?? el.getAttribute("xlink:href");
    if (href && /^\s*javascript:/i.test(href)) {
      el.removeAttribute("href");
      el.removeAttribute("xlink:href");
    }
  });
  if (!clone.getAttribute("xmlns")) {
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  }
  const xml = new XMLSerializer().serializeToString(clone);
  if (/<script[\s>]/i.test(xml)) {
    throw new Error("Refusing to export SVG containing script tags");
  }
  return xml;
}

export function exportSvgFromContainer(container: HTMLElement | null): string {
  if (!container) throw new Error("No container for SVG export");
  const svg = container.querySelector("svg");
  if (!svg) throw new Error("No SVG element found for export");
  return serializeSvgElement(svg);
}
