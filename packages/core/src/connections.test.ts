import { describe, expect, it } from "vitest";
import {
  connectNodes,
  disconnectNodes,
  ensureEdgeIds,
  normalizeDiagram,
  reconnectNodes,
  validateConnection,
  validateDiagram,
  type Diagram,
} from "./index.js";

const diagram: Diagram = {
  nodes: [
    {
      id: "a",
      label: "A",
      data: { kind: "source" },
      ports: [
        { id: "in", side: "left", kind: "input", type: "event" },
        { id: "out", side: "right", kind: "output", type: "event" },
        { id: "cmd", side: "bottom", kind: "output", type: "command" },
      ],
    },
    {
      id: "b",
      label: "B",
      ports: [
        { id: "in", side: "left", kind: "input", type: "event" },
        { id: "cmd", side: "top", kind: "input", type: "command" },
        { id: "out", side: "right", kind: "output", type: "event" },
      ],
    },
    {
      id: "c",
      label: "C",
      ports: [
        { id: "in", side: "left", kind: "input", type: "event" },
        { id: "out", side: "right", kind: "output", type: "event" },
      ],
    },
  ],
  edges: [],
};

const link = {
  from: "a",
  fromPort: "out",
  to: "b",
  toPort: "in",
};

describe("ATDD connexions: validation structurelle", () => {
  it("accepte une arête orientée entre une sortie et une entrée", () => {
    expect(validateConnection(diagram, link)).toEqual({ ok: true, issues: [] });
  });

  it("refuse un nœud ou un port absent sans appeler la règle hôte", () => {
    let called = false;
    const missingNode = validateConnection(
      diagram,
      { from: "a", fromPort: "out", to: "ghost", toPort: "in" },
      { rules: [() => ((called = true), true)] },
    );
    expect(missingNode.ok).toBe(false);
    expect(missingNode.issues.map((issue) => issue.code)).toContain("missing-node");
    expect(called).toBe(false);

    const missingPort = validateConnection(diagram, {
      from: "a",
      fromPort: "missing",
      to: "b",
      toPort: "in",
    });
    expect(missingPort.ok).toBe(false);
    expect(missingPort.issues.map((issue) => issue.code)).toEqual(["missing-port"]);
    expect(missingPort.issues[0].message).toMatch(/missing/);
  });

  it("refuse un sens incompatible et l'ignore si l'arête n'est pas orientée", () => {
    const reversed = validateConnection(diagram, {
      from: "a",
      fromPort: "in",
      to: "b",
      toPort: "out",
    });
    expect(reversed.issues.map((issue) => issue.code)).toEqual(["port-kind", "port-kind"]);

    expect(
      validateConnection(diagram, {
        from: "a",
        fromPort: "in",
        to: "b",
        toPort: "in",
        directed: false,
      }).ok,
    ).toBe(true);
  });

  it("compare les types de ports seulement lorsque la politique le demande", () => {
    const mixed = { from: "a", fromPort: "cmd", to: "b", toPort: "in" };
    expect(validateConnection(diagram, mixed).ok).toBe(true);
    const strict = validateConnection(diagram, mixed, {
      policy: { requireMatchingPortTypes: true },
    });
    expect(strict.issues.map((issue) => issue.code)).toEqual(["port-type"]);
    expect(
      validateConnection(diagram, link, { policy: { requireMatchingPortTypes: true } }).ok,
    ).toBe(true);
  });

  it("laisse le diagramme source intact et conserve le type de port à la normalisation", () => {
    const source = structuredClone(diagram);
    const result = connectNodes(diagram, { ...link, label: "1:N", style: { stroke: "#0f766e" } });
    expect(diagram).toEqual(source);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.diagram.edges).toHaveLength(1);
    expect(result.diagram.nodes[0]).toBe(diagram.nodes[0]);
    expect(result.edge.id).toBe("e0");
    expect(result.edge.style).toEqual({ stroke: "#0f766e" });
    expect(() => validateDiagram(result.diagram)).not.toThrow();
    expect(normalizeDiagram(result.diagram).nodes[0].ports?.[1].type).toBe("event");
  });
});

describe("ATDD connexions: doublons, multiplicité et cycles", () => {
  function withEdge(extra: Diagram["edges"][number]): Diagram {
    return { ...diagram, edges: [extra] };
  }

  it("refuse le même couple de ports et accepte une autre paire", () => {
    const once = connectNodes(diagram, link);
    expect(once.ok).toBe(true);
    if (!once.ok) return;
    const duplicate = connectNodes(once.diagram, link);
    expect(duplicate.ok).toBe(false);
    if (duplicate.ok) return;
    expect(duplicate.issues.map((issue) => issue.code)).toEqual(["duplicate"]);

    const second = connectNodes(once.diagram, {
      from: "a",
      fromPort: "cmd",
      to: "b",
      toPort: "cmd",
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.diagram.edges).toHaveLength(2);
  });

  it("peut interdire toute arête supplémentaire entre deux nœuds", () => {
    const current = withEdge({ id: "e1", ...link });
    const result = validateConnection(
      current,
      { from: "a", fromPort: "cmd", to: "b", toPort: "cmd" },
      { policy: { allowMultiple: false } },
    );
    expect(result.issues.map((issue) => issue.code)).toEqual(["multiple"]);
  });

  it("autorise un doublon explicite et une boucle quand la politique le dit", () => {
    const current = withEdge({ id: "e1", ...link });
    expect(
      connectNodes(current, { id: "e2", ...link }, { policy: { allowDuplicates: true } }).ok,
    ).toBe(true);

    expect(
      validateConnection(
        diagram,
        { from: "a", fromPort: "out", to: "a", toPort: "in" },
        { policy: { allowCycles: false, allowSelfLoops: true } },
      ).ok,
    ).toBe(true);
    expect(
      validateConnection(diagram, { from: "a", fromPort: "out", to: "a", toPort: "in" }, {
        policy: { allowSelfLoops: false },
      }).issues.map((issue) => issue.code),
    ).toEqual(["self-loop"]);
  });

  it("détecte un cycle orienté seulement lorsque les cycles sont interdits", () => {
    const chain: Diagram = {
      ...diagram,
      edges: [
        { id: "ab", ...link },
        { id: "bc", from: "b", fromPort: "out", to: "c", toPort: "in" },
      ],
    };
    const closing = { from: "c", fromPort: "out", to: "a", toPort: "in" };
    expect(validateConnection(chain, closing).ok).toBe(true);
    const blocked = validateConnection(chain, closing, { policy: { allowCycles: false } });
    expect(blocked.issues.map((issue) => issue.code)).toEqual(["cycle"]);
    expect(validateDiagram(chain)).toBeUndefined();
  });

  it("ignore l'arête en cours de reconnexion lors du contrôle de doublon", () => {
    const current = withEdge({ id: "e1", from: "a", fromPort: "out", to: "b", toPort: "in" });
    const same = reconnectNodes(current, "e1", { to: "b", toPort: "in" }, { endpoint: "to" });
    expect(same.ok).toBe(true);
    if (!same.ok) return;
    expect(same.unchanged).toBe(true);

    const moved = reconnectNodes(current, "e1", { to: "b", toPort: "cmd" }, { endpoint: "to" });
    expect(moved.ok).toBe(true);
    if (!moved.ok || moved.unchanged) return;
    expect(moved.endpoint).toBe("to");
    expect(moved.edge.toPort).toBe("cmd");
    expect(moved.previous.toPort).toBe("in");
    expect(current.edges[0].toPort).toBe("in");
  });

  it("retire une arête par id et signale un id inconnu", () => {
    const current = withEdge({ id: "e1", ...link });
    const removed = disconnectNodes(current, "e1");
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.diagram.edges).toEqual([]);
    expect(current.edges).toHaveLength(1);
    expect(disconnectNodes(current, "absent").ok).toBe(false);
  });
});

describe("ATDD connexions: règles fournies par l'hôte", () => {
  it("lit les données opaques des nœuds et peut refuser avec son propre message", () => {
    let seen = "";
    const accepted = validateConnection(diagram, link, {
      rules: [
        ({ fromNode }) => {
          seen = String(fromNode.data?.kind);
          return true;
        },
      ],
    });
    expect(accepted.ok).toBe(true);
    expect(seen).toBe("source");

    const refused = validateConnection(diagram, link, {
      rules: [() => "already linked in the host model"],
    });
    expect(refused.issues).toEqual([
      { code: "host", message: "already linked in the host model" },
    ]);

    const coded = validateConnection(diagram, link, {
      rules: [() => ({ ok: false, code: "cardinality", message: "one owner" })],
    });
    expect(coded.issues[0]).toEqual({ code: "cardinality", message: "one owner" });
  });
});

describe("ATDD connexions: identifiants d'arêtes", () => {
  it("attribue un id stable aux arêtes qui n'en ont pas", () => {
    const edges = ensureEdgeIds([
      { from: "a", to: "b" },
      { id: "e0", from: "b", to: "c" },
    ]);
    expect(edges.map((edge) => edge.id)).toEqual(["e0_1", "e0"]);
    expect(ensureEdgeIds(edges)).toBe(edges);
  });

  it("rejette un type de port qui n'est pas une chaîne", () => {
    expect(() =>
      validateDiagram({
        nodes: [
          {
            id: "a",
            label: "A",
            ports: [{ id: "p", side: "right", type: 12 }],
          },
        ],
        edges: [],
      }),
    ).toThrow(/type must be a non-empty string/);
  });
});
