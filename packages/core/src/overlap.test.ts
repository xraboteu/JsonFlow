import { describe, expect, it } from "vitest";
import { anyNodesOverlap, rectsOverlap, type PositionedNode } from "./index.js";

function brute(nodes: PositionedNode[], gap = 0): boolean {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (rectsOverlap(nodes[i], nodes[j], gap)) return true;
    }
  }
  return false;
}

function node(id: string, x: number, y: number, width = 40, height = 20): PositionedNode {
  return { id, label: id, x, y, width, height, ports: [] };
}

describe("anyNodesOverlap", () => {
  it("matches the direct comparison, including separated and touching boxes", () => {
    const separated = Array.from({ length: 80 }, (_, index) =>
      node(`n${index}`, (index % 10) * 50, Math.floor(index / 10) * 30),
    );
    const touching = [node("a", 0, 0, 40, 20), node("b", 40, 0, 40, 20)];
    const overlapping = [node("a", 0, 0), node("b", 10, 5), ...separated];
    const negative = [node("a", -100, -40), node("b", -70, -30), ...separated];
    for (const sample of [separated, touching, overlapping, negative]) {
      expect(anyNodesOverlap(sample)).toBe(brute(sample));
      expect(anyNodesOverlap(sample, 8)).toBe(brute(sample, 8));
    }
  });
});
