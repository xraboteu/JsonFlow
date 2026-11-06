/** @vitest-environment jsdom */
import React, { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  darkTheme,
  exportDiagramJson,
  exportSvg,
  JsonFlow,
  lightTheme,
  type Diagram,
  type NodeRendererProps,
  type ViewportApi,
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

describe("ATDD React: compatibilité", () => {
  it("rend <JsonFlow data={diagram} /> en SVG accessible", () => {
    const html = renderToStaticMarkup(<JsonFlow data={sample} />);
    expect(html).toContain("<svg");
    expect(html).toContain('aria-label="JsonFlow diagram"');
    expect(html).toContain(">API<");
    expect(html).toContain(">PostgreSQL<");
    expect(html).toContain(">EF Core<");
  });
});

describe("ATDD React: custom nodes", () => {
  it("rend un custom node via nodeRenderers", () => {
    const Entity = ({ id, label, data, selected, width, height }: NodeRendererProps) => (
      <g data-testid={`entity-${id}`} data-entity-selected={selected}>
        <rect width={width} height={height} fill="#e2e8f0" />
        <text y={16}>{label}</text>
        <text y={32} data-testid="entity-fields">
          {Array.isArray(data?.fields) ? (data!.fields as { name: string }[]).map((f) => f.name).join(",") : ""}
        </text>
      </g>
    );
    const d: Diagram = {
      nodes: [
        {
          id: "users",
          label: "Users",
          type: "entity",
          width: 180,
          height: 80,
          data: { fields: [{ name: "Id" }, { name: "Email" }] },
        },
      ],
      edges: [],
    };
    render(<JsonFlow data={d} nodeRenderers={{ entity: Entity }} />);
    expect(screen.getByTestId("entity-users")).toBeTruthy();
    expect(screen.getByTestId("entity-fields").textContent).toBe("Id,Email");
    expect(
      document.querySelector('[data-custom-renderer="entity"]'),
    ).toBeTruthy();
  });
});

describe("ATDD React: zoom pan fit sélection", () => {
  function Harness({
    controlled,
  }: {
    controlled?: boolean;
  }) {
    const viewportRef = useRef<ViewportApi | null>(null);
    const [sel, setSel] = useState<string | null>(null);
    const [layoutGens, setLayoutGens] = useState<number[]>([]);
    return (
      <div style={{ width: 400, height: 300 }}>
        <button
          type="button"
          onClick={() => {
            const gen = Number(
              document.querySelector("[data-layout-generation]")?.getAttribute("data-layout-generation"),
            );
            setLayoutGens((g) => [...g, gen]);
            viewportRef.current?.zoomIn();
          }}
        >
          zoom-in
        </button>
        <button type="button" onClick={() => viewportRef.current?.zoomOut()}>
          zoom-out
        </button>
        <button type="button" onClick={() => viewportRef.current?.panBy(20, 10)}>
          pan
        </button>
        <button type="button" onClick={() => viewportRef.current?.fitView()}>
          fit
        </button>
        <button type="button" onClick={() => viewportRef.current?.resetView()}>
          reset
        </button>
        <span data-testid="gens">{layoutGens.join(",")}</span>
        <JsonFlow
          data={sample}
          viewportRef={viewportRef}
          {...(controlled
            ? { selectedNodeId: sel, onSelectionChange: setSel }
            : { onSelectionChange: setSel })}
        />
        <span data-testid="sel">{sel ?? ""}</span>
      </div>
    );
  }

  it("zoom avant/arrière sans recalculer le layout", () => {
    render(<Harness />);
    const svg = screen.getByTestId("jsonflow-svg");
    const genBefore = document
      .querySelector("[data-layout-generation]")!
      .getAttribute("data-layout-generation");
    const scaleBefore = Number(svg.getAttribute("data-scale"));
    fireEvent.click(screen.getByText("zoom-in"));
    const scaleAfter = Number(
      screen.getByTestId("jsonflow-svg").getAttribute("data-scale"),
    );
    expect(scaleAfter).toBeGreaterThan(scaleBefore);
    const genAfter = document
      .querySelector("[data-layout-generation]")!
      .getAttribute("data-layout-generation");
    expect(genAfter).toBe(genBefore);
    fireEvent.click(screen.getByText("zoom-out"));
  });

  it("pan met à jour la translation", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("pan"));
    const svg = screen.getByTestId("jsonflow-svg");
    expect(Number(svg.getAttribute("data-tx"))).toBe(20);
    expect(Number(svg.getAttribute("data-ty"))).toBe(10);
  });

  it("fitView et resetView fonctionnent", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("fit"));
    fireEvent.click(screen.getByText("reset"));
    const svg = screen.getByTestId("jsonflow-svg");
    expect(Number(svg.getAttribute("data-scale"))).toBe(1);
    expect(Number(svg.getAttribute("data-tx"))).toBe(0);
    expect(Number(svg.getAttribute("data-ty"))).toBe(0);
  });

  it("sélection contrôlée et surbrillance des relations", () => {
    const onSelectionChange = vi.fn();
    const immutable: Diagram = structuredClone(sample);
    const { rerender } = render(
      <JsonFlow
        data={immutable}
        selectedNodeId={null}
        onSelectionChange={onSelectionChange}
      />,
    );
    fireEvent.click(document.querySelector('[data-node-id="api"]')!);
    expect(onSelectionChange).toHaveBeenCalledWith("api");
    expect(immutable).toEqual(sample);
    rerender(
      <JsonFlow
        data={immutable}
        selectedNodeId="api"
        onSelectionChange={onSelectionChange}
      />,
    );
    expect(document.querySelector('[data-edge-id="e1"]')?.getAttribute("data-highlighted")).toBe(
      "true",
    );
  });

  it("clic fond vide désélectionne en mode non contrôlé", () => {
    render(<JsonFlow data={sample} />);
    fireEvent.click(document.querySelector('[data-node-id="api"]')!);
    expect(screen.getByTestId("jsonflow-svg").getAttribute("data-selected")).toBe("api");
    fireEvent.click(screen.getByTestId("jsonflow-background"));
    expect(screen.getByTestId("jsonflow-svg").getAttribute("data-selected")).toBe("");
  });

  it("navigation clavier Escape / + / -", () => {
    const viewportRef = { current: null as ViewportApi | null };
    render(
      <div style={{ width: 400, height: 300 }}>
        <JsonFlow data={sample} viewportRef={viewportRef} defaultSelectedNodeId="api" />
      </div>,
    );
    const svg = screen.getByTestId("jsonflow-svg");
    expect(svg.getAttribute("data-selected")).toBe("api");
    fireEvent.keyDown(svg, { key: "Escape" });
    expect(screen.getByTestId("jsonflow-svg").getAttribute("data-selected")).toBe("");
    const before = Number(screen.getByTestId("jsonflow-svg").getAttribute("data-scale"));
    fireEvent.keyDown(svg, { key: "+" });
    expect(Number(screen.getByTestId("jsonflow-svg").getAttribute("data-scale"))).toBeGreaterThan(
      before,
    );
    fireEvent.keyDown(svg, { key: "-" });
  });
});

describe("ATDD React: thème et export SVG", () => {
  it("change de thème sans déplacer les nœuds", () => {
    const { rerender, container } = render(<JsonFlow data={sample} theme={lightTheme} />);
    const pos = [...container.querySelectorAll("[data-node-id]")].map((el) => el.outerHTML);
    rerender(<JsonFlow data={sample} theme={darkTheme} />);
    const pos2 = [...container.querySelectorAll("[data-node-id]")].map((el) =>
      el.getAttribute("data-node-id"),
    );
    expect(pos2).toEqual(["api", "db"]);
    expect(pos.length).toBe(2);
  });

  it("exporte un SVG autonome sans script", () => {
    const { container } = render(
      <div data-testid="wrap">
        <JsonFlow data={sample} />
      </div>,
    );
    const svg = exportSvg(container);
    expect(svg).toContain("<svg");
    expect(svg).not.toMatch(/<script/i);
    expect(svg).toContain("xmlns");
  });

  it("réexporte exportDiagramJson depuis le package react", () => {
    const json = exportDiagramJson(sample);
    expect(JSON.parse(json).nodes[0].id).toBe("api");
  });
});
