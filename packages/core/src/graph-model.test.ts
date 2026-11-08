import { describe, expect, it } from "vitest";
import {
  anyNodesOverlap,
  exportDiagramJson,
  JsonFlowValidationError,
  layoutDiagram,
  normalizeDiagram,
  parseDiagram,
  validateDiagram,
  type Diagram,
} from "./index.js";
import { v012Architecture } from "./__fixtures__/v012-sample.js";

const referencePositions = [
  { id: "api", x: 32, y: 32, width: 150, height: 64 },
  { id: "queue", x: 252, y: 32, width: 150, height: 64 },
  { id: "worker", x: 472, y: 32, width: 150, height: 64 },
  { id: "db", x: 692, y: 32, width: 150, height: 64 },
];

function issuesOf(input: unknown): string[] {
  try {
    validateDiagram(input);
  } catch (error) {
    expect(error).toBeInstanceOf(JsonFlowValidationError);
    return (error as JsonFlowValidationError).issues;
  }
  throw new Error("expected JsonFlowValidationError");
}

describe("ATDD: compatibilité du schéma et du layout automatique", () => {
  it("conserve le diagramme v0.1.2 et ses coordonnées de référence", () => {
    expect(() => validateDiagram(v012Architecture)).not.toThrow();
    const normalized = normalizeDiagram(v012Architecture);
    expect(normalized.edges.map((edge) => edge.id)).toEqual(["e0", "e1", "e2"]);
    const layout = layoutDiagram(v012Architecture);
    expect(layout.groups).toBeUndefined();
    expect(
      layout.nodes.map((node) => ({
        id: node.id,
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
      })),
    ).toEqual(referencePositions);
  });

  it("accepte une étiquette group sans tableau groups", () => {
    const diagram: Diagram = {
      nodes: [{ id: "a", label: "A", group: "module-libre" }],
      edges: [],
    };
    expect(() => validateDiagram(diagram)).not.toThrow();
    expect(layoutDiagram(diagram).groups).toBeUndefined();
    expect(normalizeDiagram(diagram).nodes[0].group).toBe("module-libre");
  });
});

describe("ATDD: identifiants de connexions", () => {
  const nodes = [
    { id: "a", label: "A" },
    { id: "b", label: "B" },
  ];

  it("conserve un id explicite et évite la collision avec e0", () => {
    const diagram: Diagram = {
      nodes,
      edges: [
        { from: "a", to: "b" },
        { id: "e0", from: "a", to: "b", label: "explicite" },
      ],
    };
    const ids = normalizeDiagram(diagram).edges.map((edge) => edge.id);
    expect(ids[1]).toBe("e0");
    expect(new Set(ids).size).toBe(2);
    expect(ids[0]).not.toBe("e0");
  });

  it("rejette un id d'arête dupliqué ou vide", () => {
    expect(
      issuesOf({
        nodes,
        edges: [
          { id: "rel", from: "a", to: "b" },
          { id: "rel", from: "b", to: "a" },
        ],
      }).join("\n"),
    ).toMatch(/Duplicate edge id: rel/);
    expect(
      issuesOf({
        nodes,
        edges: [{ id: "", from: "a", to: "b" }],
      }).join("\n"),
    ).toMatch(/edges\[0\]\.id must be a non-empty string/);
  });
});

describe("ATDD: ports d'entrée et de sortie", () => {
  const nodes = [
    {
      id: "a",
      label: "A",
      ports: [
        { id: "out", side: "right" as const, kind: "output" as const },
        { id: "in", side: "left" as const, kind: "input" as const },
      ],
    },
    {
      id: "b",
      label: "B",
      ports: [
        { id: "in", side: "left" as const, kind: "input" as const },
        { id: "out", side: "right" as const, kind: "output" as const },
        { id: "both", side: "top" as const, kind: "bidirectional" as const },
      ],
    },
  ];

  it("accepte une arête orientée de output vers input", () => {
    expect(() =>
      validateDiagram({
        nodes,
        edges: [{ from: "a", fromPort: "out", to: "b", toPort: "in" }],
      }),
    ).not.toThrow();
  });

  it("accepte un port sans kind", () => {
    expect(() =>
      validateDiagram({
        nodes: [
          { id: "a", label: "A", ports: [{ id: "p", side: "right" }] },
          { id: "b", label: "B" },
        ],
        edges: [{ from: "a", fromPort: "p", to: "b" }],
      }),
    ).not.toThrow();
  });

  it("rejette un flux orienté incompatible et un kind inconnu", () => {
    const messages = issuesOf({
      nodes,
      edges: [
        { from: "a", fromPort: "in", to: "b", toPort: "out" },
        { from: "b", fromPort: "both", to: "a", toPort: "in" },
      ],
    }).join("\n");
    expect(messages).toMatch(/fromPort "in"/);
    expect(messages).toMatch(/toPort "out"/);
    expect(messages).not.toMatch(/fromPort "both"/);

    expect(
      issuesOf({
        nodes: [
          {
            id: "a",
            label: "A",
            ports: [{ id: "p", side: "right", kind: "sideways" }],
          },
        ],
        edges: [],
      }).join("\n"),
    ).toMatch(/kind must be input, output or bidirectional/);
  });
});

describe("ATDD: connexions non orientées", () => {
  it("autorise une arête non orientée entre deux ports input", () => {
    const diagram: Diagram = {
      nodes: [
        {
          id: "a",
          label: "A",
          ports: [{ id: "in", side: "left", kind: "input" }],
        },
        {
          id: "b",
          label: "B",
          ports: [{ id: "in", side: "left", kind: "input" }],
        },
      ],
      edges: [
        {
          id: "lien",
          from: "a",
          fromPort: "in",
          to: "b",
          toPort: "in",
          directed: false,
        },
      ],
    };
    expect(() => validateDiagram(diagram)).not.toThrow();
    const edge = layoutDiagram(diagram).edges[0];
    expect(edge.directed).toBe(false);
    expect(edge.points.length).toBeGreaterThanOrEqual(2);
  });

  it("rejette directed qui n'est pas un booléen", () => {
    expect(
      issuesOf({
        nodes: [
          { id: "a", label: "A" },
          { id: "b", label: "B" },
        ],
        edges: [{ from: "a", to: "b", directed: "no" }],
      }).join("\n"),
    ).toMatch(/directed must be a boolean/);
  });
});

describe("ATDD: positions explicites", () => {
  it("conserve les coordonnées épinglées et écarte le nœud libre", () => {
    const diagram: Diagram = {
      nodes: [
        { id: "pin-a", label: "A", x: 40, y: 50, width: 100, height: 40 },
        { id: "pin-b", label: "B", x: 40, y: 120, width: 100, height: 40 },
        { id: "free", label: "Libre", width: 80, height: 40 },
      ],
      edges: [{ from: "pin-a", to: "free" }],
    };
    const layout = layoutDiagram(diagram);
    const pinA = layout.nodes.find((node) => node.id === "pin-a")!;
    const pinB = layout.nodes.find((node) => node.id === "pin-b")!;
    const free = layout.nodes.find((node) => node.id === "free")!;
    expect(pinA).toMatchObject({ x: 40, y: 50, width: 100, height: 40 });
    expect(pinB).toMatchObject({ x: 40, y: 120 });
    expect(free.x).toBeGreaterThanOrEqual(pinA.x + pinA.width + 70);
    expect(anyNodesOverlap(layout.nodes)).toBe(false);
  });

  it("rejette une position partielle, non finie, ou une dimension invalide", () => {
    expect(
      issuesOf({
        nodes: [{ id: "a", label: "A", x: 10 }],
        edges: [],
      }).join("\n"),
    ).toMatch(/must both be finite numbers/);
    expect(
      issuesOf({
        nodes: [{ id: "a", label: "A", x: Number.NaN, y: 0 }],
        edges: [],
      }).join("\n"),
    ).toMatch(/must both be finite numbers/);
    expect(
      issuesOf({
        nodes: [{ id: "a", label: "A", width: 0, height: -4 }],
        edges: [],
      }).join("\n"),
    ).toMatch(/width must be a finite number greater than 0/);
  });
});

describe("ATDD: métadonnées, groupes et sous-graphes", () => {
  const diagram: Diagram = {
    direction: "LR",
    data: { owner: "studio", tags: ["net"] },
    groups: [
      { id: "root", label: "Racine", data: { tier: 1 } },
      { id: "child", label: "Enfant", parentId: "root" },
    ],
    nodes: [
      {
        id: "a",
        label: "A",
        x: 80,
        y: 80,
        width: 120,
        height: 48,
        group: "child",
        data: { kind: "resource" },
        subgraph: {
          nodes: [{ id: "inner", label: "Inner", type: "service" }],
          edges: [],
          data: { nested: true },
        },
      },
    ],
    edges: [],
  };

  it("conserve data, groupes et sous-graphe au cycle parse / export", () => {
    const parsed = parseDiagram(exportDiagramJson(diagram));
    expect(parsed).toEqual(normalizeDiagram(diagram));
    expect(parsed.data).toEqual({ owner: "studio", tags: ["net"] });
    expect(parsed.nodes[0].data).toEqual({ kind: "resource" });
    expect(parsed.nodes[0].subgraph?.nodes[0].id).toBe("inner");
    expect(parsed.groups?.map((group) => group.id)).toEqual(["root", "child"]);
  });

  it("calcule des cadres imbriqués qui contiennent le nœud épinglé", () => {
    const layout = layoutDiagram(diagram);
    const node = layout.nodes[0];
    expect(node).toMatchObject({ x: 80, y: 80 });
    const child = layout.groups?.find((group) => group.id === "child");
    const root = layout.groups?.find((group) => group.id === "root");
    expect(child).toBeTruthy();
    expect(root).toBeTruthy();
    expect(child!.x).toBeLessThanOrEqual(node.x);
    expect(child!.y).toBeLessThanOrEqual(node.y);
    expect(child!.x + child!.width).toBeGreaterThanOrEqual(node.x + node.width);
    expect(child!.y + child!.height).toBeGreaterThanOrEqual(node.y + node.height);
    expect(root!.x).toBeLessThan(child!.x);
    expect(root!.y).toBeLessThan(child!.y);
    expect(root!.x + root!.width).toBeGreaterThan(child!.x + child!.width);
    expect(root!.y + root!.height).toBeGreaterThan(child!.y + child!.height);
    expect(child!.nodeIds).toEqual(["a"]);
    expect(root!.nodeIds).toEqual([]);
  });

  it("transporte data sur une arête sans l'interpréter", async () => {
    const withEdge: Diagram = {
      nodes: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
      ],
      edges: [{ id: "e", from: "a", to: "b", data: { relation: "depends_on" } }],
    };
    expect(parseDiagram(exportDiagramJson(withEdge)).edges[0].data).toEqual({
      relation: "depends_on",
    });
    const mod = await import("./index.js");
    expect("TerraformResource" in mod).toBe(false);
    expect("Table" in mod).toBe(false);
    expect("ForeignKey" in mod).toBe(false);
  });

  it("rejette un groupe inconnu, un cycle de groupes et un sous-graphe invalide", () => {
    expect(
      issuesOf({
        groups: [{ id: "g" }],
        nodes: [{ id: "a", label: "A", group: "missing" }],
        edges: [],
      }).join("\n"),
    ).toMatch(/group references unknown group: missing/);

    expect(
      issuesOf({
        groups: [
          { id: "a", parentId: "b" },
          { id: "b", parentId: "a" },
        ],
        nodes: [],
        edges: [],
      }).join("\n"),
    ).toMatch(/cycle/);

    const nested = issuesOf({
      nodes: [
        {
          id: "a",
          label: "A",
          subgraph: { nodes: [{ id: "inner" }], edges: [] },
        },
      ],
      edges: [],
    }).join("\n");
    expect(nested).toMatch(/subgraph/);
    expect(nested).toMatch(/label is required/);
  });

  it("rejette data qui n'est pas un objet simple", () => {
    expect(
      issuesOf({
        data: ["nope"],
        nodes: [],
        edges: [],
      }).join("\n"),
    ).toMatch(/diagram.data must be a plain object/);
    expect(
      issuesOf({
        nodes: [
          { id: "a", label: "A" },
          { id: "b", label: "B" },
        ],
        edges: [{ from: "a", to: "b", data: null }],
      }).join("\n"),
    ).toMatch(/edges\[0\]\.data must be a plain object/);
  });
});

describe("ATDD: désérialisation et graphes invalides", () => {
  it("parse une chaîne JSON et un objet déjà parsé", () => {
    const raw = JSON.stringify({
      nodes: [{ id: "a", label: "A", type: "service" }],
      edges: [],
    });
    expect(parseDiagram(raw).nodes[0]).toMatchObject({ id: "a", label: "A", type: "service" });
    expect(parseDiagram(JSON.parse(raw)).nodes[0].id).toBe("a");
  });

  it("rejette un JSON illisible, un document non objet et une référence inconnue", () => {
    expect(() => parseDiagram("{")).toThrow(JsonFlowValidationError);
    expect(issuesOf(null).join("\n")).toMatch(/Diagram must be an object/);
    expect(
      issuesOf({
        nodes: [{ id: "a", label: "A" }],
        edges: [{ from: "a", to: "absent" }],
      }).join("\n"),
    ).toMatch(/unknown node: absent/);
    expect(
      issuesOf({
        nodes: [{ id: "a", label: "A" }],
        edges: [{ from: "a", to: "a", type: "dotted" }],
      }).join("\n"),
    ).toMatch(/type must be solid or dashed/);
  });

  it("détecte une référence circulaire de sous-graphe", () => {
    const node: Diagram["nodes"][number] = { id: "a", label: "A" };
    const diagram: Diagram = { nodes: [node], edges: [] };
    node.subgraph = diagram;
    expect(issuesOf(diagram).join("\n")).toMatch(/circular subgraph/);
  });
});
