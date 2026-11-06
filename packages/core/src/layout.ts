import { anyNodesOverlap, resolveNodeSize } from "./geometry.js";
import { attachPorts, normalizePorts } from "./ports.js";
import { routeEdges } from "./routing.js";
import { componentLevels, stronglyConnectedComponents } from "./scc.js";
import type {
  Diagram,
  DiagramNode,
  LayoutOptions,
  LayoutResult,
  PositionedNode,
} from "./types.js";
import { validateDiagram } from "./validate.js";

function placeComponentGrid(
  members: DiagramNode[],
  originX: number,
  originY: number,
  gap: number,
  measured?: LayoutOptions["measuredSizes"],
): PositionedNode[] {
  // Compact deterministic grid for SCC members / dense groups
  const cols = Math.max(1, Math.ceil(Math.sqrt(members.length)));
  const sized = members.map((n) => ({
    node: n,
    size: resolveNodeSize(n, measured),
  }));
  const colWidths: number[] = Array.from({ length: cols }, () => 0);
  const rowHeights: number[] = [];

  sized.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    colWidths[col] = Math.max(colWidths[col], item.size.width);
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, item.size.height);
  });

  const colX: number[] = [];
  let x = originX;
  for (let c = 0; c < cols; c++) {
    colX[c] = x;
    x += colWidths[c] + gap;
  }
  const rowY: number[] = [];
  let y = originY;
  for (let r = 0; r < rowHeights.length; r++) {
    rowY[r] = y;
    y += rowHeights[r] + gap;
  }

  return sized.map((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const base = {
      ...item.node,
      x: colX[col],
      y: rowY[row],
      width: item.size.width,
      height: item.size.height,
      ports: normalizePorts(item.node),
    };
    return { ...base, ports: attachPorts(base) };
  });
}

/**
 * Deterministic layered layout with SCC condensation for cycles.
 * Does not depend on the DOM; optional measuredSizes come from the renderer.
 */
export function layoutDiagram(
  diagram: Diagram,
  options: LayoutOptions = {},
): LayoutResult {
  validateDiagram(diagram);

  const direction = diagram.direction ?? "LR";
  const gap = options.gap ?? 70;
  const nodeGap = options.nodeGap ?? gap;
  const padding = options.padding ?? 32;
  const routing = options.routing ?? "orthogonal";
  const measured = options.measuredSizes;

  const nodeIds = diagram.nodes.map((n) => n.id);
  const components = stronglyConnectedComponents(nodeIds, diagram.edges);
  const levels = componentLevels(components, diagram.edges);

  const byLevel = new Map<number, number[]>();
  levels.forEach((lvl, compIndex) => {
    byLevel.set(lvl, [...(byLevel.get(lvl) ?? []), compIndex]);
  });

  const horizontal = direction === "LR" || direction === "RL";
  const positioned: PositionedNode[] = [];
  const nodeById = new Map(diagram.nodes.map((n) => [n.id, n]));

  let cursorMain = padding;
  const sortedLevels = [...byLevel.keys()].sort((a, b) => a - b);

  for (const lvl of sortedLevels) {
    const comps = byLevel.get(lvl)!.sort((a, b) => a - b);
    let cursorCross = padding;
    let layerMainSpan = 0;

    for (const compIndex of comps) {
      const members = components[compIndex].map((id) => nodeById.get(id)!);
      const originX = horizontal ? cursorMain : cursorCross;
      const originY = horizontal ? cursorCross : cursorMain;
      const placed = placeComponentGrid(
        members,
        originX,
        originY,
        nodeGap,
        measured,
      );
      positioned.push(...placed);

      const maxX = Math.max(...placed.map((n) => n.x + n.width));
      const maxY = Math.max(...placed.map((n) => n.y + n.height));
      const minX = Math.min(...placed.map((n) => n.x));
      const minY = Math.min(...placed.map((n) => n.y));
      const spanMain = horizontal ? maxX - minX : maxY - minY;
      const spanCross = horizontal ? maxY - minY : maxX - minX;
      layerMainSpan = Math.max(layerMainSpan, spanMain);
      cursorCross += spanCross + nodeGap;
    }

    cursorMain += layerMainSpan + gap;
  }

  // Isolated safety: if somehow empty
  if (!positioned.length && diagram.nodes.length) {
    diagram.nodes.forEach((n, i) => {
      const size = resolveNodeSize(n, measured);
      const base = {
        ...n,
        x: padding,
        y: padding + i * (size.height + nodeGap),
        width: size.width,
        height: size.height,
        ports: normalizePorts(n),
      };
      positioned.push({ ...base, ports: attachPorts(base) });
    });
  }

  // Resolve residual overlaps by pushing down/right (deterministic)
  positioned.sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
  for (let i = 0; i < positioned.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = positioned[i];
      const b = positioned[j];
      if (
        !(
          a.x + a.width + 0 <= b.x ||
          b.x + b.width + 0 <= a.x ||
          a.y + a.height + 0 <= b.y ||
          b.y + b.height + 0 <= a.y
        )
      ) {
        // Push a below b
        a.y = b.y + b.height + nodeGap;
        a.ports = attachPorts(a);
      }
    }
  }

  let maxX = 0;
  let maxY = 0;
  for (const n of positioned) {
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }
  let width = diagram.nodes.length ? maxX + padding : padding * 2;
  let height = diagram.nodes.length ? maxY + padding : padding * 2;

  if (direction === "RL") {
    positioned.forEach((n) => {
      n.x = width - n.x - n.width;
      n.ports = attachPorts(n);
    });
  }
  if (direction === "BT") {
    positioned.forEach((n) => {
      n.y = height - n.y - n.height;
      n.ports = attachPorts(n);
    });
  }

  // Recompute bounds after mirroring
  maxX = 0;
  maxY = 0;
  for (const n of positioned) {
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }
  width = diagram.nodes.length ? maxX + padding : padding * 2;
  height = diagram.nodes.length ? maxY + padding : padding * 2;

  const edges = routeEdges(positioned, diagram.edges, routing);

  // Debug assertion aid for tests — layout guarantees no overlap
  if (anyNodesOverlap(positioned)) {
    // Final pass: stack remaining overlaps vertically
    positioned.sort((a, b) => a.id.localeCompare(b.id));
    let y = padding;
    for (const n of positioned) {
      n.x = padding;
      n.y = y;
      n.ports = attachPorts(n);
      y += n.height + nodeGap;
    }
    maxX = Math.max(...positioned.map((n) => n.x + n.width), 0);
    maxY = Math.max(...positioned.map((n) => n.y + n.height), 0);
    width = diagram.nodes.length ? maxX + padding : padding * 2;
    height = diagram.nodes.length ? maxY + padding : padding * 2;
    return {
      width,
      height,
      nodes: positioned,
      edges: routeEdges(positioned, diagram.edges, routing),
    };
  }

  return { width, height, nodes: positioned, edges };
}
