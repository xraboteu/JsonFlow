/** @vitest-environment jsdom */
import React, { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  JsonFlow,
  withNodePositions,
  type Diagram,
  type EditorApi,
  type NodePositions,
  type NodeRendererProps,
} from "./index.js";

afterEach(() => cleanup());

const sample: Diagram = {
  direction: "LR",
  nodes: [
    { id: "api", label: "API", type: "service" },
    { id: "db", label: "PostgreSQL", type: "database" },
  ],
  edges: [{ id: "e1", from: "api", to: "db", label: "EF Core" }],
};

function nodeX(id: string): number {
  const rect = document.querySelector(`[data-node-id="${id}"] rect`);
  return Number(rect?.getAttribute("x"));
}

function drag(target: Element, fromX: number, fromY: number, toX: number, toY: number, init: Record<string, unknown> = {}) {
  const down = { clientX: fromX, clientY: fromY, button: 0, pointerId: 1, ...init };
  fireEvent.pointerDown(target, down);
  fireEvent.pointerMove(target, { ...down, clientX: toX, clientY: toY });
  fireEvent.pointerUp(target, { ...down, clientX: toX, clientY: toY });
}

describe("ATDD éditeur: déplacement", () => {
  it("déplace un nœud, suit l'arête et ne mute pas le document", () => {
    const source = structuredClone(sample);
    const onPositionsChange = vi.fn();
    render(<JsonFlow data={source} onPositionsChange={onPositionsChange} />);
    const root = screen.getByTestId("jsonflow-root");
    const generation = root.getAttribute("data-layout-generation");
    const pathBefore = document.querySelector('[data-edge-id="e1"] path')?.getAttribute("d");
    const before = nodeX("api");
    drag(document.querySelector('[data-node-id="api"]')!, 20, 20, 60, 20);

    expect(nodeX("api")).toBe(before + 40);
    expect(document.querySelector('[data-edge-id="e1"] path')?.getAttribute("d")).not.toBe(pathBefore);
    expect(source).toEqual(sample);
    expect(onPositionsChange).toHaveBeenCalledTimes(1);
    expect(root.getAttribute("data-layout-generation")).toBe(generation);
  });

  it("déplace toute la sélection du même delta", () => {
    render(<JsonFlow data={sample} />);
    fireEvent.click(document.querySelector('[data-node-id="api"]')!);
    fireEvent.click(document.querySelector('[data-node-id="db"]')!, { ctrlKey: true });
    expect(screen.getByTestId("jsonflow-svg").getAttribute("data-selected-ids")).toBe("api,db");
    const apiBefore = nodeX("api");
    const dbBefore = nodeX("db");
    drag(document.querySelector('[data-node-id="db"]')!, 10, 10, 46, 28);
    expect(nodeX("api") - apiBefore).toBe(36);
    expect(nodeX("db") - dbBefore).toBe(36);
    expect(nodeX("db") - dbBefore).toBe(nodeX("api") - apiBefore);
  });

  it("n'appelle pas le rendu des nœuds pendant le geste", () => {
    let renders = 0;
    const Box = (_props: NodeRendererProps) => {
      renders += 1;
      return <rect width={40} height={20} fill="#fff" />;
    };
    const diagram: Diagram = {
      nodes: [{ id: "n", label: "N", type: "box", x: 10, y: 10, width: 40, height: 20 }],
      edges: [],
    };
    const editorRef = { current: null as EditorApi | null };
    render(
      <JsonFlow
        data={diagram}
        editorRef={editorRef}
        nodeRenderers={{ box: Box }}
        defaultSelectedNodeId="n"
      />,
    );
    const mounted = renders;
    const node = document.querySelector('[data-node-id="n"]')!;
    fireEvent.pointerDown(node, { clientX: 0, clientY: 0, button: 0, pointerId: 1 });
    fireEvent.pointerMove(node, { clientX: 20, clientY: 0, button: 0, pointerId: 1 });
    fireEvent.pointerMove(node, { clientX: 35, clientY: 8, button: 0, pointerId: 1 });
    expect(renders).toBe(mounted);
    fireEvent.pointerUp(node, { clientX: 35, clientY: 8, button: 0, pointerId: 1 });
    expect(renders).toBeGreaterThan(mounted);
    expect(editorRef.current?.getPositions().n).toEqual({ x: 45, y: 18 });
  });
});

describe("ATDD éditeur: sélection, zoom, pan", () => {
  it("sélectionne au rectangle avec Shift et efface avec Échap", () => {
    render(<JsonFlow data={sample} />);
    const background = screen.getByTestId("jsonflow-background");
    fireEvent.pointerDown(background, { clientX: 0, clientY: 0, button: 0, pointerId: 1, shiftKey: true });
    fireEvent.pointerMove(background, { clientX: 2000, clientY: 2000, pointerId: 1 });
    expect(screen.getByTestId("jsonflow-marquee").getAttribute("visibility")).toBe("visible");
    fireEvent.pointerUp(background, { clientX: 2000, clientY: 2000, pointerId: 1 });
    const ids = screen.getByTestId("jsonflow-svg").getAttribute("data-selected-ids")?.split(",") ?? [];
    expect(ids).toEqual(expect.arrayContaining(["api", "db"]));
    expect(ids).toHaveLength(2);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "Escape" });
    expect(screen.getByTestId("jsonflow-svg").getAttribute("data-selected")).toBe("");
  });

  it("zoome autour du pointeur, pan, fit et reset", () => {
    const editorRef = { current: null as EditorApi | null };
    render(
      <div style={{ width: 400, height: 300 }}>
        <JsonFlow data={sample} editorRef={editorRef} />
      </div>,
    );
    const svg = screen.getByTestId("jsonflow-svg");
    const generation = screen.getByTestId("jsonflow-root").getAttribute("data-layout-generation");
    fireEvent.wheel(screen.getByTestId("jsonflow-root"), { deltaY: -120, clientX: 80, clientY: 40 });
    expect(Number(svg.getAttribute("data-scale"))).toBeGreaterThan(1);
    expect(Number(svg.getAttribute("data-tx"))).not.toBe(0);
    expect(screen.getByTestId("jsonflow-root").getAttribute("data-layout-generation")).toBe(generation);

    cleanup();
    render(<JsonFlow data={sample} editorRef={editorRef} />);
    drag(screen.getByTestId("jsonflow-background"), 5, 8, 35, 23);
    const panned = screen.getByTestId("jsonflow-svg");
    expect(Number(panned.getAttribute("data-tx"))).toBe(30);
    expect(Number(panned.getAttribute("data-ty"))).toBe(15);
    editorRef.current?.fitView();
    editorRef.current?.resetView();
    expect(Number(screen.getByTestId("jsonflow-svg").getAttribute("data-scale"))).toBe(1);
    expect(Number(screen.getByTestId("jsonflow-svg").getAttribute("data-tx"))).toBe(0);
    expect(Number(screen.getByTestId("jsonflow-svg").getAttribute("data-ty"))).toBe(0);
  });
});

describe("ATDD éditeur: historique, lecture seule, persistance, grille", () => {
  it("annule et rétablit un déplacement au clavier et via l'API", () => {
    const editorRef = { current: null as EditorApi | null };
    render(<JsonFlow data={sample} editorRef={editorRef} />);
    fireEvent.click(document.querySelector('[data-node-id="api"]')!);
    const before = nodeX("api");
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "ArrowRight" });
    expect(nodeX("api")).toBe(before + 1);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "z", ctrlKey: true });
    expect(nodeX("api")).toBe(before);
    expect(editorRef.current?.canRedo()).toBe(true);
    act(() => {
      editorRef.current?.redo();
    });
    expect(nodeX("api")).toBe(before + 1);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "a", ctrlKey: true });
    expect(screen.getByTestId("jsonflow-svg").getAttribute("data-selected-ids")?.split(",")).toEqual([
      "api",
      "db",
    ]);
    expect(editorRef.current?.canUndo()).toBe(true);
  });

  it("ignore le déplacement en lecture seule et garde la navigation", () => {
    const onPositionsChange = vi.fn();
    render(<JsonFlow data={sample} readOnly onPositionsChange={onPositionsChange} />);
    const before = nodeX("api");
    drag(document.querySelector('[data-node-id="api"]')!, 0, 0, 80, 0);
    fireEvent.click(document.querySelector('[data-node-id="api"]')!);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "ArrowRight" });
    expect(nodeX("api")).toBe(before);
    expect(onPositionsChange).not.toHaveBeenCalled();
    expect(screen.getByTestId("jsonflow-svg").getAttribute("data-selected")).toBe("api");
    expect(screen.getByTestId("jsonflow-root").getAttribute("data-readonly")).toBe("true");
    fireEvent.wheel(screen.getByTestId("jsonflow-root"), { deltaY: -50, clientX: 20, clientY: 20 });
    expect(Number(screen.getByTestId("jsonflow-svg").getAttribute("data-scale"))).toBeGreaterThan(1);
  });

  it("retrouve les positions quand l'hôte les réinjecte", () => {
    const source = structuredClone(sample);
    let stored: Diagram = source;
    const onPositionsChange = (next: NodePositions) => {
      stored = withNodePositions(stored, next);
    };
    const { unmount } = render(<JsonFlow data={source} onPositionsChange={onPositionsChange} />);
    drag(document.querySelector('[data-node-id="api"]')!, 0, 0, 50, 0);
    const persisted = stored.nodes.find((node) => node.id === "api")?.x;
    expect(source.nodes[0].x).toBeUndefined();
    expect(persisted).toBe(nodeX("api"));
    unmount();
    render(<JsonFlow data={stored} />);
    expect(nodeX("api")).toBe(persisted);
  });

  it("affiche la grille et accroche le nœud au pas", () => {
    const { rerender } = render(<JsonFlow data={sample} />);
    expect(screen.queryByTestId("jsonflow-grid")).toBeNull();
    rerender(<JsonFlow data={sample} showGrid snapToGrid gridSize={20} />);
    expect(screen.getByTestId("jsonflow-grid")).toBeTruthy();
    const before = nodeX("api");
    drag(document.querySelector('[data-node-id="api"]')!, 0, 0, 30, 0);
    expect(nodeX("api")).toBe(Math.round((before + 30) / 20) * 20);
  });
});
