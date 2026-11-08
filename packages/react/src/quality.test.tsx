import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { JsonFlow, type Diagram, type EditorApi } from "./index.js";

afterEach(() => cleanup());

const sample: Diagram = {
  nodes: [
    { id: "a", label: "A", x: 20, y: 20, width: 80, height: 40 },
    { id: "b", label: "B", x: 200, y: 20, width: 80, height: 40 },
  ],
  edges: [{ id: "e", from: "a", to: "b" }],
};

function wideDiagram(): Diagram {
  const count = 240;
  return {
    direction: "LR",
    nodes: Array.from({ length: count }, (_, index) => ({
      id: `n${index}`,
      label: `N${index}`,
      width: 80,
      height: 40,
    })),
    edges: Array.from({ length: count - 1 }, (_, index) => ({
      id: `e${index}`,
      from: `n${index}`,
      to: `n${index + 1}`,
    })),
  };
}

function withViewport<T>(run: () => T): T {
  const proto = HTMLElement.prototype;
  const width = Object.getOwnPropertyDescriptor(proto, "clientWidth");
  const height = Object.getOwnPropertyDescriptor(proto, "clientHeight");
  Object.defineProperty(proto, "clientWidth", { configurable: true, get: () => 800 });
  Object.defineProperty(proto, "clientHeight", { configurable: true, get: () => 600 });
  try {
    return run();
  } finally {
    if (width) Object.defineProperty(proto, "clientWidth", width);
    else Reflect.deleteProperty(proto, "clientWidth");
    if (height) Object.defineProperty(proto, "clientHeight", height);
    else Reflect.deleteProperty(proto, "clientHeight");
  }
}

class Boundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return <div data-testid="boundary-error">erreur</div>;
    return this.props.children;
  }
}

describe("qualité du rendu", () => {
  it("retire les écouteurs de pointeur au démontage", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const view = render(<JsonFlow data={sample} />);
    const added = add.mock.calls.filter((call) => call[0] === "pointermove").length;
    view.unmount();
    const removed = remove.mock.calls.filter((call) => call[0] === "pointermove").length;
    add.mockRestore();
    remove.mockRestore();
    expect(added).toBeGreaterThan(0);
    expect(removed).toBe(added);
  });

  it("garde la même API éditeur après un zoom", () => {
    const editorRef = { current: null as EditorApi | null };
    render(<JsonFlow data={sample} editorRef={editorRef} />);
    const api = editorRef.current;
    fireEvent.wheel(screen.getByTestId("jsonflow-root"), { deltaY: -40, clientX: 20, clientY: 20 });
    expect(editorRef.current).toBe(api);
    expect(typeof editorRef.current?.exportSvg).toBe("function");
  });

  it("expose un seul arrêt de tabulation et déplace la sélection au clavier", () => {
    render(<JsonFlow data={sample} />);
    const svg = screen.getByTestId("jsonflow-svg");
    expect(svg.getAttribute("role")).toBe("application");
    expect(svg.getAttribute("tabindex")).toBe("0");
    expect(document.querySelector('[data-node-id="a"]')?.getAttribute("tabindex")).toBe("-1");
    fireEvent.click(document.querySelector('[data-node-id="a"]')!);
    const before = Number(document.querySelector('[data-node-id="a"] rect')?.getAttribute("x"));
    fireEvent.keyDown(svg, { key: "ArrowRight" });
    expect(Number(document.querySelector('[data-node-id="a"] rect')?.getAttribute("x"))).toBe(before + 1);
  });

  it("affiche l'erreur de document quand l'hôte la prend en charge", () => {
    const onError = vi.fn();
    render(<JsonFlow data={{ nodes: [{ id: "a" }], edges: [] } as unknown as Diagram} onError={onError} />);
    expect(screen.getByTestId("jsonflow-error").textContent).toContain("label");
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("propage l'erreur de document si l'hôte ne la gère pas", () => {
    render(
      <Boundary>
        <JsonFlow data={{ nodes: [{ id: "a" }], edges: [] } as unknown as Diagram} />
      </Boundary>,
    );
    expect(screen.getByTestId("boundary-error")).toBeTruthy();
  });

  it("ne monte que la fenêtre visible et exporte pourtant tout le graphe", () => {
    withViewport(() => {
      const editorRef = { current: null as EditorApi | null };
      render(<JsonFlow data={wideDiagram()} editorRef={editorRef} />);
      const mounted = document.querySelectorAll("[data-node-id]").length;
      expect(mounted).toBeGreaterThan(0);
      expect(mounted).toBeLessThan(80);
      expect(document.querySelector('[data-node-id="n0"]')).toBeTruthy();
      expect(document.querySelector('[data-node-id="n239"]')).toBeNull();
      let svg = "";
      act(() => {
        svg = editorRef.current?.exportSvg() ?? "";
      });
      expect(svg).toContain('data-node-id="n239"');
      expect(document.querySelector('[data-node-id="n239"]')).toBeNull();
    });
  });
});
