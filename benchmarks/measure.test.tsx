/**
 * Reproducible JsonFlow performance suite.
 *
 * Official graph: direction LR, n nodes, floor(n * 1.2) edges,
 * from n{i % n} to n{(i * 7 + 1) % n}, sizes 80–120 by 40–56.
 * Chain diagnostic: a pure DAG n0 → n1 → … used to expose SCC costs.
 *
 * Run: npm run bench
 * BENCH_LABEL=baseline writes docs/performance/baseline.json (refuses to overwrite).
 * Any other label writes docs/performance/runs/<label>.json.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import React, { Profiler, type ProfilerOnRenderCallback } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterAll, describe, expect, it } from "vitest";
import {
  anyNodesOverlap,
  layoutDiagram,
  moveNodes,
  parseDiagram,
  routeEdges,
  validateDiagram,
  type Diagram,
  type LayoutResult,
} from "@jsonflowjs/core";
import { JsonFlow, type EditorApi } from "@jsonflowjs/react";
import { componentLevels, stronglyConnectedComponents } from "../packages/core/src/scc.js";

const SIZES = [100, 500, 1000, 5000] as const;
const EDGE_FACTOR = 1.2;
const VIEWPORT = { width: 800, height: 600 };

interface FrameStat {
  frames: number;
  firstMs: number;
  medianMs: number;
  commits: number;
  actualMs: number;
}

interface SizeResult {
  nodes: number;
  edges: number;
  samples: { layout: number; chain: number };
  loadMs: number;
  validateMs: number;
  layoutMs: number;
  dragComputeMs: number;
  heapRetainedBytes: number;
  overlapAfterLayout: boolean;
  diagnostics: {
    sccMs: number;
    levelsMs: number;
    routeMs: number;
    overlapScanMs: number;
    chainLayoutMs: number;
    chainSccMs: number;
  };
  react: {
    renderMs: number;
    domElements: number;
    mountedNodes: number;
    mountedEdges: number;
    heapRetainedBytes: number;
    zoom: FrameStat;
    pan: FrameStat;
    drag: FrameStat;
    selectionActualMs: number;
    selectionCommits: number;
  };
}

function generateDiagram(n: number): Diagram {
  const nodes = Array.from({ length: n }, (_, i) => ({
    id: `n${i}`,
    label: `N${i}`,
    width: 80 + (i % 5) * 10,
    height: 40 + (i % 3) * 8,
  }));
  const edgeCount = Math.floor(n * EDGE_FACTOR);
  const edges = Array.from({ length: edgeCount }, (_, i) => ({
    id: `e${i}`,
    from: `n${i % n}`,
    to: `n${(i * 7 + 1) % n}`,
  }));
  return { direction: "LR", nodes, edges };
}

function chainDiagram(n: number): Diagram {
  return {
    direction: "LR",
    nodes: Array.from({ length: n }, (_, i) => ({
      id: `c${i}`,
      label: `C${i}`,
      width: 80,
      height: 40,
    })),
    edges: Array.from({ length: Math.max(0, n - 1) }, (_, i) => ({
      id: `ce${i}`,
      from: `c${i}`,
      to: `c${i + 1}`,
    })),
  };
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function sampleBudget(n: number): number {
  if (n >= 5000) return 2;
  if (n >= 1000) return 2;
  return 3;
}

/** Warm once, then take the median. Stops early when a sample is already very slow. */
function measure(n: number, run: () => void): { ms: number; samples: number } {
  run();
  const budget = sampleBudget(n);
  const samples: number[] = [];
  for (let i = 0; i < budget; i += 1) {
    const start = performance.now();
    run();
    const elapsed = performance.now() - start;
    samples.push(elapsed);
    if (elapsed > 8000 && samples.length >= 1) break;
  }
  return { ms: median(samples), samples: samples.length };
}

function retainedBytes(produce: () => unknown): { bytes: number; value: unknown } {
  const gc = (globalThis as { gc?: () => void }).gc;
  gc?.();
  const before = process.memoryUsage().heapUsed;
  const value = produce();
  gc?.();
  const after = process.memoryUsage().heapUsed;
  return { bytes: Math.max(0, after - before), value };
}

function framePlan(n: number): { zoom: number; pan: number; drag: number } {
  if (n >= 5000) return { zoom: 8, pan: 8, drag: 2 };
  if (n >= 1000) return { zoom: 12, pan: 12, drag: 4 };
  if (n >= 500) return { zoom: 16, pan: 16, drag: 8 };
  return { zoom: 20, pan: 20, drag: 12 };
}

function installViewportStub(): () => void {
  const proto = HTMLElement.prototype;
  const width = Object.getOwnPropertyDescriptor(proto, "clientWidth");
  const height = Object.getOwnPropertyDescriptor(proto, "clientHeight");
  Object.defineProperty(proto, "clientWidth", { configurable: true, get: () => VIEWPORT.width });
  Object.defineProperty(proto, "clientHeight", { configurable: true, get: () => VIEWPORT.height });
  return () => {
    if (width) Object.defineProperty(proto, "clientWidth", width);
    if (height) Object.defineProperty(proto, "clientHeight", height);
  };
}

function measureReact(diagram: Diagram): SizeResult["react"] {
  const plan = framePlan(diagram.nodes.length);
  const stats = { commits: 0, actual: 0 };
  const onRender: ProfilerOnRenderCallback = (_id, _phase, actualDuration) => {
    stats.commits += 1;
    stats.actual += actualDuration;
  };
  const editorRef: { current: EditorApi | null } = { current: null };
  const restoreViewport = installViewportStub();
  stats.commits = 0;
  stats.actual = 0;
  const renderStart = performance.now();
  const heap = retainedBytes(() => {
    render(
      <Profiler id="jsonflow-bench" onRender={onRender}>
        <JsonFlow data={diagram} editorRef={editorRef} />
      </Profiler>,
    );
    return document.body.innerHTML.length;
  });
  const renderMs = performance.now() - renderStart;
  const domElements = document.querySelectorAll("svg *").length;
  const mountedNodes = document.querySelectorAll("[data-node-id]").length;
  const mountedEdges = document.querySelectorAll("[data-edge-id]").length;
  const node = document.querySelector("[data-node-id]");
  stats.commits = 0;
  stats.actual = 0;
  if (node) fireEvent.click(node);
  const selectionActualMs = stats.actual;
  const selectionCommits = stats.commits;

  const zoom = collectFrames(plan.zoom, stats, () => {
    fireEvent.wheel(screen.getByTestId("jsonflow-root"), {
      deltaY: -80,
      clientX: 120,
      clientY: 80,
    });
  });

  const background = screen.getByTestId("jsonflow-background");
  fireEvent.pointerDown(background, { clientX: 8, clientY: 8, button: 0, pointerId: 4 });
  const pan = collectFrames(plan.pan, stats, (index) => {
    fireEvent.pointerMove(background, {
      clientX: 8 + (index + 1) * 12,
      clientY: 8 + (index + 1) * 6,
      button: 0,
      pointerId: 4,
    });
  });
  fireEvent.pointerUp(background, {
    clientX: 8 + plan.pan * 12,
    clientY: 8 + plan.pan * 6,
    button: 0,
    pointerId: 4,
  });

  let drag: FrameStat = { frames: 0, firstMs: 0, medianMs: 0, commits: 0, actualMs: 0 };
  if (node) {
    fireEvent.pointerDown(node, { clientX: 0, clientY: 0, button: 0, pointerId: 5 });
    drag = collectFrames(plan.drag, stats, (index) => {
      fireEvent.pointerMove(node, {
        clientX: 16 + index * 10,
        clientY: 4,
        button: 0,
        pointerId: 5,
      });
    });
    fireEvent.pointerUp(node, {
      clientX: 16 + plan.drag * 10,
      clientY: 4,
      button: 0,
      pointerId: 5,
    });
  }

  cleanup();
  restoreViewport();
  return {
    renderMs,
    domElements,
    mountedNodes,
    mountedEdges,
    heapRetainedBytes: heap.bytes,
    zoom,
    pan,
    drag,
    selectionActualMs,
    selectionCommits,
  };
}

function collectFrames(frames: number, stats: { commits: number; actual: number }, step: (index: number) => void): FrameStat {
  const durations: number[] = [];
  stats.commits = 0;
  stats.actual = 0;
  for (let index = 0; index < frames; index += 1) {
    const start = performance.now();
    step(index);
    durations.push(performance.now() - start);
  }
  return {
    frames: durations.length,
    firstMs: durations[0] ?? 0,
    medianMs: median(durations),
    commits: stats.commits,
    actualMs: stats.actual,
  };
}

function measureSize(n: number): SizeResult {
  const diagram = generateDiagram(n);
  const payload = JSON.stringify(diagram);
  const load = measure(n, () => {
    parseDiagram(payload);
  });
  const validate = measure(n, () => {
    validateDiagram(diagram);
  });
  const layout = measure(n, () => {
    layoutDiagram(diagram);
  });
  const laidOut = layoutDiagram(diagram);
  const movedId = laidOut.nodes[0]?.id;
  const dragCompute = measure(n, () => {
    if (!movedId) return;
    const origin = laidOut.nodes[0];
    moveNodes(diagram, laidOut, { [movedId]: { x: origin.x + 48, y: origin.y + 12 } });
  });
  const heap = retainedBytes(() => layoutDiagram(diagram));
  const kept = heap.value as LayoutResult;

  const ids = diagram.nodes.map((node) => node.id);
  const scc = measure(Math.min(n, 1000), () => {
    stronglyConnectedComponents(ids, diagram.edges);
  });
  const components = stronglyConnectedComponents(ids, diagram.edges);
  const levels = measure(Math.min(n, 1000), () => {
    componentLevels(components, diagram.edges);
  });
  const route = measure(Math.min(n, 1000), () => {
    routeEdges(kept.nodes, diagram.edges);
  });
  const overlap = measure(Math.min(n, 1000), () => {
    anyNodesOverlap(kept.nodes);
  });

  const chain = chainDiagram(n);
  const chainIds = chain.nodes.map((node) => node.id);
  const chainScc = measure(n >= 5000 ? 5000 : n, () => {
    stronglyConnectedComponents(chainIds, chain.edges);
  });
  const chainLayout = measure(n >= 5000 ? 5000 : n, () => {
    layoutDiagram(chain);
  });

  // eslint-disable-next-line no-console
  console.log(
    `[bench] n=${n} load=${load.ms.toFixed(1)} validate=${validate.ms.toFixed(1)} layout=${layout.ms.toFixed(1)} chain=${chainLayout.ms.toFixed(1)} dragCompute=${dragCompute.ms.toFixed(1)}`,
  );

  const react = measureReact(diagram);
  // eslint-disable-next-line no-console
  console.log(
    `[bench] n=${n} render=${react.renderMs.toFixed(1)} dom=${react.domElements} zoom=${react.zoom.medianMs.toFixed(2)} pan=${react.pan.medianMs.toFixed(2)} drag=${react.drag.medianMs.toFixed(2)} select=${react.selectionActualMs.toFixed(1)}`,
  );

  return {
    nodes: n,
    edges: diagram.edges.length,
    samples: { layout: layout.samples, chain: chainLayout.samples },
    loadMs: load.ms,
    validateMs: validate.ms,
    layoutMs: layout.ms,
    dragComputeMs: dragCompute.ms,
    heapRetainedBytes: heap.bytes,
    overlapAfterLayout: anyNodesOverlap(kept.nodes),
    diagnostics: {
      sccMs: scc.ms,
      levelsMs: levels.ms,
      routeMs: route.ms,
      overlapScanMs: overlap.ms,
      chainLayoutMs: chainLayout.ms,
      chainSccMs: chainScc.ms,
    },
    react,
  };
}

const results: SizeResult[] = [];

describe("JsonFlow performance suite", () => {
  afterAll(() => {
    const label = process.env.BENCH_LABEL ?? "latest";
    const payload = {
      label,
      capturedAt: new Date().toISOString(),
      runtime: {
        node: process.version,
        platform: process.platform,
        arch: process.arch,
        gcExposed: typeof (globalThis as { gc?: () => void }).gc === "function",
      },
      scenario: {
        direction: "LR",
        edgeFactor: EDGE_FACTOR,
        viewport: VIEWPORT,
        notes: [
          "Times are medians after one warmup, in milliseconds.",
          "loadMs is parseDiagram of a JSON payload (parse + validate + normalize).",
          "layoutMs includes validation, SCC, placement, overlap resolution and routing.",
          "dragComputeMs is one moveNodes of a single node, without DOM.",
          "React times run in jsdom: they measure reconciliation, not browser paint.",
          "clientWidth/clientHeight are stubbed to 800×600 so viewport-aware code can run.",
          "Chain diagnostics use a pure DAG and are not the official scenario.",
        ],
      },
      results,
    };
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
    const latestPath = resolve(root, "docs/performance/runs", `${label}.json`);
    mkdirSync(dirname(latestPath), { recursive: true });
    writeFileSync(latestPath, `${JSON.stringify(payload, null, 2)}\n`);
    if (label === "baseline") {
      const baselinePath = resolve(root, "docs/performance/baseline.json");
      try {
        writeFileSync(baselinePath, `${JSON.stringify(payload, null, 2)}\n`, { flag: "wx" });
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "EEXIST") throw error;
        // eslint-disable-next-line no-console
        console.log("[bench] baseline.json already exists and was left untouched");
      }
    }
    // eslint-disable-next-line no-console
    console.log(`[bench] wrote ${latestPath}`);
  });

  it.each(SIZES)("measures %i nodes", (n) => {
    const result = measureSize(n);
    results.push(result);
    expect(result.nodes).toBe(n);
    expect(result.edges).toBe(Math.floor(n * EDGE_FACTOR));
    expect(result.overlapAfterLayout).toBe(false);
  });
});
