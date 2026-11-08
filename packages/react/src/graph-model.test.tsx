/** @vitest-environment jsdom */
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { JsonFlow, type Diagram } from "./index.js";

afterEach(() => cleanup());

describe("ATDD React: modèle de graphe", () => {
  it("conserve une position explicite, cadre le groupe et omet la flèche non orientée", () => {
    const diagram: Diagram = {
      groups: [{ id: "net", label: "Réseau" }],
      nodes: [
        {
          id: "a",
          label: "A",
          x: 80,
          y: 80,
          width: 100,
          height: 40,
          group: "net",
          subgraph: { nodes: [{ id: "inner", label: "Inner" }], edges: [] },
        },
        { id: "b", label: "B", x: 280, y: 80, width: 100, height: 40 },
      ],
      edges: [
        { id: "u", from: "a", to: "b", directed: false },
        { id: "d", from: "b", to: "a" },
      ],
    };
    render(<JsonFlow data={diagram} />);

    const undirected = document.querySelector('[data-edge-id="u"] path');
    const directed = document.querySelector('[data-edge-id="d"] path');
    expect(undirected?.getAttribute("marker-end")).toBeNull();
    expect(directed?.getAttribute("marker-end")).toContain("jsonflow-arrow");
    expect(document.querySelector('[data-group-id="net"]')).toBeTruthy();
    expect(document.querySelector('[data-node-id="a"]')?.getAttribute("data-has-subgraph")).toBe(
      "true",
    );
    const rect = document.querySelector('[data-node-id="a"] rect');
    expect(rect?.getAttribute("x")).toBe("80");
    expect(rect?.getAttribute("y")).toBe("80");
  });
});
