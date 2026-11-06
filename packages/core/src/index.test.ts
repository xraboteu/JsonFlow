import { describe, expect, it } from "vitest";
import { JsonFlowValidationError, layoutDiagram, validateDiagram } from "./index.js";

describe("JsonFlow core", () => {
  it("lays out LR", () => {
    const r = layoutDiagram({
      direction: "LR",
      nodes: [
        { id: "a", label: "API" },
        { id: "b", label: "DB", type: "database" },
      ],
      edges: [{ from: "a", to: "b" }],
    });
    expect(r.nodes[1].x).toBeGreaterThan(r.nodes[0].x);
  });

  it("rejects unknown references", () =>
    expect(() =>
      validateDiagram({ nodes: [{ id: "a", label: "A" }], edges: [{ from: "a", to: "x" }] }),
    ).toThrow(JsonFlowValidationError));

  it("accepts optional lines and grows node height", () => {
    const r = layoutDiagram({
      nodes: [{ id: "t", label: "public.orders", type: "database", lines: ["id bigint PK", "customer_id FK"] }],
      edges: [],
    });
    expect(r.nodes[0].lines).toEqual(["id bigint PK", "customer_id FK"]);
    expect(r.nodes[0].height).toBeGreaterThan(64);
  });

  it("rejects invalid lines", () =>
    expect(() =>
      validateDiagram({
        nodes: [{ id: "a", label: "A", lines: [1 as unknown as string] }],
        edges: [],
      }),
    ).toThrow(/lines must be an array of strings/));
});
