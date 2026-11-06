import { describe, expect, it } from "vitest";
import {
  anyNodesOverlap,
  exportDiagramJson,
  JsonFlowValidationError,
  layoutDiagram,
  normalizeDiagram,
  validateDiagram,
  type Diagram,
} from "./index.js";
import { v012Architecture } from "./__fixtures__/v012-sample.js";

function expectNoOverlap(diagram: Diagram, options?: Parameters<typeof layoutDiagram>[1]) {
  const r = layoutDiagram(diagram, options);
  expect(anyNodesOverlap(r.nodes)).toBe(false);
  return r;
}

describe("ATDD: compatibilité v0.1.2", () => {
  it("charge et layout un diagramme v0.1.2", () => {
    expect(() => validateDiagram(v012Architecture)).not.toThrow();
    const r = layoutDiagram(v012Architecture);
    expect(r.nodes).toHaveLength(4);
    for (const n of r.nodes) {
      expect(typeof n.x).toBe("number");
      expect(typeof n.y).toBe("number");
      expect(n.width).toBeGreaterThan(0);
      expect(n.height).toBeGreaterThan(0);
    }
    for (const e of r.edges) {
      expect(e.points.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("préserve les exports publics historiques", async () => {
    const mod = await import("./index.js");
    expect(mod.validateDiagram).toBeTypeOf("function");
    expect(mod.layoutDiagram).toBeTypeOf("function");
    expect(mod.JsonFlowValidationError).toBeTypeOf("function");
  });
});

describe("ATDD: ports", () => {
  const withPorts: Diagram = {
    direction: "LR",
    nodes: [
      {
        id: "a",
        label: "A",
        ports: [
          { id: "out", side: "right", position: 0.5 },
          { id: "in", side: "left", position: 0.5 },
        ],
      },
      {
        id: "b",
        label: "B",
        ports: [
          { id: "in", side: "left", position: 0.5 },
          { id: "out", side: "right", position: 0.5 },
        ],
      },
    ],
    edges: [{ id: "r1", from: "a", fromPort: "out", to: "b", toPort: "in" }],
  };

  it("valide des ports valides", () => {
    expect(() => validateDiagram(withPorts)).not.toThrow();
  });

  it("rejette un port inexistant", () => {
    expect(() =>
      validateDiagram({
        nodes: [{ id: "a", label: "A", ports: [{ id: "out", side: "right" }] }, { id: "b", label: "B" }],
        edges: [{ from: "a", fromPort: "missing", to: "b" }],
      }),
    ).toThrow(JsonFlowValidationError);
    try {
      validateDiagram({
        nodes: [{ id: "a", label: "A", ports: [{ id: "out", side: "right" }] }, { id: "b", label: "B" }],
        edges: [{ from: "a", fromPort: "missing", to: "b" }],
      });
    } catch (e) {
      expect(String(e)).toMatch(/missing|fromPort|port/i);
    }
  });

  it("relie une relation à deux ports précis", () => {
    const r = layoutDiagram(withPorts);
    const a = r.nodes.find((n) => n.id === "a")!;
    const b = r.nodes.find((n) => n.id === "b")!;
    const out = a.ports.find((p) => p.id === "out")!;
    const inn = b.ports.find((p) => p.id === "in")!;
    const edge = r.edges.find((e) => e.id === "r1")!;
    expect(edge.points[0]).toEqual({ x: out.x, y: out.y });
    expect(edge.points[edge.points.length - 1]).toEqual({ x: inn.x, y: inn.y });
  });

  it("supporte plusieurs relations sur un même port", () => {
    const d: Diagram = {
      nodes: [
        {
          id: "a",
          label: "A",
          ports: [{ id: "out", side: "right" }],
        },
        { id: "b", label: "B", ports: [{ id: "in1", side: "left" }, { id: "in2", side: "left", position: 0.2 }] },
        { id: "c", label: "C", ports: [{ id: "in", side: "left" }] },
      ],
      edges: [
        { id: "e1", from: "a", fromPort: "out", to: "b", toPort: "in1" },
        { id: "e2", from: "a", fromPort: "out", to: "c", toPort: "in" },
      ],
    };
    const r = layoutDiagram(d);
    const out = r.nodes.find((n) => n.id === "a")!.ports.find((p) => p.id === "out")!;
    const e1 = r.edges.find((e) => e.id === "e1")!;
    const e2 = r.edges.find((e) => e.id === "e2")!;
    expect(e1.points[0]).toEqual({ x: out.x, y: out.y });
    expect(e2.points[0]).toEqual({ x: out.x, y: out.y });
  });

  it("reste compatible sans ports", () => {
    const r = layoutDiagram({
      nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }],
      edges: [{ from: "a", to: "b" }],
    });
    expect(r.edges[0].points.length).toBeGreaterThanOrEqual(2);
  });
});

describe("ATDD: dimensions dynamiques", () => {
  it("place des nœuds de tailles différentes sans chevauchement", () => {
    const r = expectNoOverlap({
      direction: "LR",
      nodes: [
        { id: "a", label: "A", width: 80, height: 40 },
        { id: "b", label: "B", width: 300, height: 200 },
        { id: "c", label: "C", width: 120, height: 90 },
      ],
      edges: [{ from: "a", to: "b" }, { from: "b", to: "c" }],
    });
    expect(r.nodes.find((n) => n.id === "b")!.width).toBe(300);
    expect(r.nodes.find((n) => n.id === "b")!.height).toBe(200);
  });

  it("accepte measuredSizes sans DOM", () => {
    const r = layoutDiagram(
      {
        nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }],
        edges: [{ from: "a", to: "b" }],
      },
      { measuredSizes: { a: { width: 220, height: 140 } } },
    );
    expect(r.nodes.find((n) => n.id === "a")!.width).toBe(220);
    expect(r.nodes.find((n) => n.id === "a")!.height).toBe(140);
    expect(anyNodesOverlap(r.nodes)).toBe(false);
  });

  it("respecte un gap configurable", () => {
    const r = layoutDiagram(
      {
        direction: "LR",
        nodes: [
          { id: "a", label: "A", width: 100, height: 50 },
          { id: "b", label: "B", width: 100, height: 50 },
        ],
        edges: [{ from: "a", to: "b" }],
      },
      { gap: 100 },
    );
    const a = r.nodes.find((n) => n.id === "a")!;
    const b = r.nodes.find((n) => n.id === "b")!;
    expect(b.x).toBeGreaterThanOrEqual(a.x + a.width + 100);
  });
});

describe("ATDD: cycles et multi-arêtes", () => {
  it("gère une auto-relation", () => {
    const r = layoutDiagram({
      nodes: [{ id: "a", label: "A", width: 120, height: 60 }],
      edges: [{ id: "self", from: "a", to: "a", label: "self" }],
    });
    const e = r.edges.find((x) => x.id === "self")!;
    expect(e.points.length).toBeGreaterThanOrEqual(4);
  });

  it("distingue plusieurs relations entre deux nœuds", () => {
    const r = layoutDiagram({
      nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }],
      edges: [
        { id: "e1", from: "a", to: "b", label: "1" },
        { id: "e2", from: "a", to: "b", label: "2" },
      ],
    });
    const e1 = r.edges.find((e) => e.id === "e1")!;
    const e2 = r.edges.find((e) => e.id === "e2")!;
    expect(JSON.stringify(e1.points)).not.toEqual(JSON.stringify(e2.points));
  });

  it("layout un graphe cyclique de façon déterministe", () => {
    const d: Diagram = {
      nodes: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
        { id: "c", label: "C" },
      ],
      edges: [
        { from: "a", to: "b" },
        { from: "b", to: "c" },
        { from: "c", to: "a" },
      ],
    };
    const r1 = expectNoOverlap(d);
    const r2 = layoutDiagram(d);
    expect(r1.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y }))).toEqual(
      r2.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y })),
    );
  });

  it("layout un graphe déconnecté", () => {
    expectNoOverlap({
      nodes: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
        { id: "c", label: "C" },
        { id: "d", label: "D" },
      ],
      edges: [{ from: "a", to: "b" }, { from: "c", to: "d" }],
    });
  });

  it("gère un diagramme vide", () => {
    expect(() => validateDiagram({ nodes: [], edges: [] })).not.toThrow();
    const r = layoutDiagram({ nodes: [], edges: [] });
    expect(r.width).toBeGreaterThanOrEqual(0);
    expect(r.height).toBeGreaterThanOrEqual(0);
    expect(r.nodes).toEqual([]);
    expect(r.edges).toEqual([]);
  });
});

describe("ATDD: custom data opaque", () => {
  it("conserve data sans l'interpréter et sans concepts SQL", async () => {
    const d: Diagram = {
      nodes: [
        {
          id: "users",
          label: "Users",
          type: "entity",
          data: {
            fields: [{ name: "Id", type: "int", key: "PK" }],
            keys: ["Id"],
          },
        },
      ],
      edges: [],
    };
    validateDiagram(d);
    const r = layoutDiagram(d);
    expect(r.nodes[0].data).toEqual(d.nodes[0].data);
    const mod = await import("./index.js");
    expect("Table" in mod).toBe(false);
    expect("ForeignKey" in mod).toBe(false);
    expect("SqlColumn" in mod).toBe(false);
  });
});

describe("ATDD: export JSON", () => {
  it("exporte un JSON normalisé sans fonctions", () => {
    const d: Diagram = {
      direction: "TB",
      nodes: [
        {
          id: "a",
          label: "A",
          type: "entity",
          ports: [{ id: "p1", side: "right", position: 0.3 }],
          data: { kind: "entity" },
        },
      ],
      edges: [],
    };
    const json = exportDiagramJson(d);
    const parsed = JSON.parse(json) as Diagram;
    expect(parsed.nodes[0].ports?.[0].id).toBe("p1");
    expect(parsed.nodes[0].data).toEqual({ kind: "entity" });
    expect(json).not.toMatch(/function/i);
    expect(normalizeDiagram(d).nodes[0].id).toBe("a");
  });
});

describe("legacy smoke + lines (from main)", () => {
  it("lays out LR", () => {
    const r = layoutDiagram({
      direction: "LR",
      nodes: [
        { id: "a", label: "API" },
        { id: "b", label: "DB", type: "database" },
      ],
      edges: [{ from: "a", to: "b" }],
    });
    expect(r.nodes.find((n) => n.id === "b")!.x).toBeGreaterThan(
      r.nodes.find((n) => n.id === "a")!.x,
    );
  });

  it("rejects unknown references", () => {
    expect(() =>
      validateDiagram({ nodes: [{ id: "a", label: "A" }], edges: [{ from: "a", to: "x" }] }),
    ).toThrow(JsonFlowValidationError);
  });

  it("accepts optional lines and grows node height", () => {
    const r = layoutDiagram({
      nodes: [
        {
          id: "t",
          label: "public.orders",
          type: "database",
          lines: ["id bigint PK", "customer_id FK"],
        },
      ],
      edges: [],
    });
    expect(r.nodes[0].lines).toEqual(["id bigint PK", "customer_id FK"]);
    expect(r.nodes[0].height).toBeGreaterThan(64);
  });

  it("rejects invalid lines", () => {
    expect(() =>
      validateDiagram({
        nodes: [{ id: "a", label: "A", lines: [1 as unknown as string] }],
        edges: [],
      }),
    ).toThrow(/lines must be an array of strings/);
  });
});
