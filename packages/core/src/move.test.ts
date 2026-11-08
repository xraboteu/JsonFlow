import { describe, expect, it } from "vitest";
import { layoutDiagram } from "./layout.js";
import { moveNodes, withNodePositions } from "./move.js";
import type { Diagram } from "./types.js";

const diagram: Diagram = {
  direction: "LR",
  groups: [{ id: "net", label: "Réseau" }],
  nodes: [
    { id: "a", label: "A", x: 40, y: 40, width: 80, height: 40, group: "net" },
    { id: "b", label: "B", x: 200, y: 40, width: 80, height: 40 },
  ],
  edges: [{ id: "e", from: "a", to: "b" }],
};

describe("moveNodes / withNodePositions", () => {
  it("déplace un nœud, reroute l'arête et ne mute ni le layout ni le document", () => {
    const layout = layoutDiagram(diagram);
    const before = layout.nodes.map((node) => ({ id: node.id, x: node.x, y: node.y }));
    const edgeBefore = layout.edges[0].points.map((point) => ({ ...point }));
    const moved = moveNodes(diagram, layout, { a: { x: 120, y: 90 } });

    expect(layout.nodes.map((node) => ({ id: node.id, x: node.x, y: node.y }))).toEqual(before);
    expect(moved.nodes.find((node) => node.id === "a")).toMatchObject({ x: 120, y: 90 });
    expect(moved.nodes.find((node) => node.id === "b")?.x).toBe(200);
    expect(moved.edges[0].points).not.toEqual(edgeBefore);
    expect(moved.groups?.find((group) => group.id === "net")?.x).not.toBe(
      layout.groups?.find((group) => group.id === "net")?.x,
    );

    const frozen = structuredClone(diagram);
    const next = withNodePositions(frozen, { a: { x: 120, y: 90 } });
    expect(frozen).toEqual(diagram);
    expect(next).not.toBe(diagram);
    expect(next.nodes[0]).toMatchObject({ id: "a", x: 120, y: 90 });
    expect(next.nodes[1]).toBe(frozen.nodes[1]);
  });

  it("retourne le même layout si les coordonnées sont inchangées", () => {
    const layout = layoutDiagram(diagram);
    expect(moveNodes(diagram, layout, { a: { x: 40, y: 40 } })).toBe(layout);
    expect(withNodePositions(diagram, { a: { x: 40, y: 40 } })).toBe(diagram);
  });
});
