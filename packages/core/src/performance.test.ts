import { describe, expect, it } from "vitest";
import { anyNodesOverlap, layoutDiagram, validateDiagram, type Diagram } from "./index.js";

function generateDiagram(n: number, edgeFactor = 1.2): Diagram {
  const nodes = Array.from({ length: n }, (_, i) => ({
    id: `n${i}`,
    label: `N${i}`,
    width: 80 + (i % 5) * 10,
    height: 40 + (i % 3) * 8,
  }));
  const edges = [];
  const edgeCount = Math.floor(n * edgeFactor);
  for (let i = 0; i < edgeCount; i++) {
    const from = i % n;
    const to = (i * 7 + 1) % n;
    edges.push({ id: `e${i}`, from: `n${from}`, to: `n${to}` });
  }
  return { direction: "LR", nodes, edges };
}

/** Budgets after local baseline on Node 22 — generous for CI variance. */
const BUDGET_MS: Record<number, number> = {
  100: 250,
  500: 2000,
};

function chainDiagram(n: number): Diagram {
  return {
    direction: "LR",
    nodes: Array.from({ length: n }, (_, i) => ({
      id: `c${i}`,
      label: `C${i}`,
      width: 80,
      height: 40,
    })),
    edges: Array.from({ length: n - 1 }, (_, i) => ({
      id: `ce${i}`,
      from: `c${i}`,
      to: `c${i + 1}`,
    })),
  };
}

describe("ATDD performance (separated from functional)", () => {
  it.each([100, 500] as const)("%i nodes validate+layout under budget", (n) => {
    const d = generateDiagram(n);
    const t0 = performance.now();
    validateDiagram(d);
    const t1 = performance.now();
    const r = layoutDiagram(d);
    const t2 = performance.now();
    const total = t2 - t0;
    // eslint-disable-next-line no-console
    console.log(
      `[perf] n=${n} validate=${(t1 - t0).toFixed(1)}ms layout=${(t2 - t1).toFixed(1)}ms total=${total.toFixed(1)}ms`,
    );
    expect(total).toBeLessThan(BUDGET_MS[n]);
    expect(r.nodes).toHaveLength(n);
    // Sample overlap check (full check is O(n²); for 500 check first 50 pairs of sorted)
    if (n <= 100) {
      expect(anyNodesOverlap(r.nodes)).toBe(false);
    } else {
      expect(anyNodesOverlap(r.nodes.slice(0, 80))).toBe(false);
    }
  });

  it("keeps a long chain under the layout budget", () => {
    const started = performance.now();
    const laidOut = layoutDiagram(chainDiagram(4000));
    const elapsed = performance.now() - started;
    expect(laidOut.nodes).toHaveLength(4000);
    expect(elapsed).toBeLessThan(1000);
  });
});
