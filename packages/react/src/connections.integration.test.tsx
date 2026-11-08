/** @vitest-environment jsdom */
import React, { useRef, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  JsonFlow,
  type ConnectionCandidate,
  type Diagram,
  type EditorApi,
  type JsonFlowEvent,
} from "./index.js";

afterEach(() => cleanup());

function linked(edges: Diagram["edges"] = []): Diagram {
  return {
    nodes: [
      {
        id: "a",
        label: "A",
        x: 40,
        y: 40,
        width: 140,
        height: 80,
        ports: [
          { id: "in", side: "left", position: 0.5, kind: "input", type: "event" },
          { id: "out", side: "right", position: 0.35, kind: "output", type: "event" },
          { id: "cmd", side: "right", position: 0.75, kind: "output", type: "command" },
          { id: "top", side: "top", position: 0.5, kind: "bidirectional", type: "event" },
          { id: "bottom", side: "bottom", position: 0.5, kind: "output", type: "event" },
        ],
      },
      {
        id: "b",
        label: "B",
        x: 320,
        y: 40,
        width: 140,
        height: 80,
        ports: [
          { id: "in", side: "left", position: 0.35, kind: "input", type: "event" },
          { id: "cmd", side: "left", position: 0.75, kind: "input", type: "command" },
          { id: "out", side: "right", position: 0.5, kind: "output", type: "event" },
          { id: "top", side: "top", position: 0.5, kind: "input", type: "event" },
          { id: "bottom", side: "bottom", position: 0.5, kind: "bidirectional", type: "event" },
        ],
      },
    ],
    edges,
  };
}

function port(nodeId: string, portId: string): Element {
  const element = document.querySelector(`[data-port-node="${nodeId}"][data-port-id="${portId}"]`);
  if (!element) throw new Error(`missing port ${nodeId}.${portId}`);
  return element;
}

function center(nodeId: string, portId: string): { x: number; y: number } {
  const circle = port(nodeId, portId).querySelector("circle");
  return {
    x: Number(circle?.getAttribute("cx")),
    y: Number(circle?.getAttribute("cy")),
  };
}

function gesture(from: Element, to: Element, steps: Element[] = []) {
  fireEvent.pointerDown(from, { clientX: 0, clientY: 0, button: 0, pointerId: 1 });
  fireEvent.pointerMove(from, { clientX: 36, clientY: 12, button: 0, pointerId: 1 });
  for (const step of steps) {
    fireEvent.pointerMove(step, { clientX: 48, clientY: 16, button: 0, pointerId: 1 });
  }
  fireEvent.pointerUp(to, { clientX: 64, clientY: 20, button: 0, pointerId: 1 });
}

function nodeX(id: string): number {
  const rect = document.querySelector(`[data-node-id="${id}"] rect`);
  return Number(rect?.getAttribute("x"));
}

describe("ATDD connexions: ports et création", () => {
  it("place les ports sur les quatre côtés et crée un lien orienté", () => {
    const source = linked();
    const snapshot = structuredClone(source);
    const events: JsonFlowEvent[] = [];
    render(<JsonFlow data={source} onEditorEvent={(event) => events.push(event)} />);

    expect(port("a", "top").getAttribute("data-port-side")).toBe("top");
    expect(port("a", "out").getAttribute("data-port-side")).toBe("right");
    expect(port("a", "bottom").getAttribute("data-port-side")).toBe("bottom");
    expect(port("a", "in").getAttribute("data-port-side")).toBe("left");
    expect(port("a", "out").getAttribute("data-port-kind")).toBe("output");
    expect(port("a", "in").getAttribute("data-port-kind")).toBe("input");
    expect(center("a", "top")).toEqual({ x: 110, y: 40 });
    expect(center("a", "out")).toEqual({ x: 180, y: 68 });
    expect(center("a", "bottom")).toEqual({ x: 110, y: 120 });
    expect(center("a", "in")).toEqual({ x: 40, y: 80 });

    const before = nodeX("a");
    gesture(port("a", "out"), port("b", "in"));
    const edge = document.querySelector("[data-edge-id]");
    expect(edge?.getAttribute("data-directed")).toBe("true");
    expect(edge?.querySelector("path:not([data-edge-hit])")?.getAttribute("marker-end")).toContain(
      "jsonflow-arrow",
    );
    expect(nodeX("a")).toBe(before);
    expect(source).toEqual(snapshot);
    expect(events.map((event) => event.type)).toEqual(["edgecreate", "graphchange", "historychange"]);
    const created = events[0];
    const change = events[1];
    if (created.type !== "edgecreate" || change.type !== "graphchange") throw new Error("event");
    expect(created.edge).toMatchObject({ from: "a", fromPort: "out", to: "b", toPort: "in" });
    expect(change.reason).toBe("create");
    expect(change.edges).toHaveLength(1);
    expect(screen.getByTestId("jsonflow-connection-preview").getAttribute("visibility")).toBe("hidden");
  });

  it("prévisualise le lien et signale une cible invalide", () => {
    const events: JsonFlowEvent[] = [];
    render(<JsonFlow data={linked()} onEditorEvent={(event) => events.push(event)} />);
    fireEvent.pointerDown(port("a", "out"), { clientX: 0, clientY: 0, button: 0, pointerId: 1 });
    fireEvent.pointerMove(port("a", "out"), { clientX: 40, clientY: 8, button: 0, pointerId: 1 });
    const preview = screen.getByTestId("jsonflow-connection-preview");
    expect(preview.getAttribute("visibility")).toBe("visible");
    expect(preview.getAttribute("d") ?? "").toMatch(/^M/);
    expect(preview.getAttribute("d")).toContain("L");

    fireEvent.pointerMove(port("b", "out"), { clientX: 48, clientY: 10, button: 0, pointerId: 1 });
    expect(preview.getAttribute("data-valid")).toBe("false");
    fireEvent.pointerUp(port("b", "out"), { clientX: 48, clientY: 10, button: 0, pointerId: 1 });
    expect(document.querySelector("[data-edge-id]")).toBeNull();
    expect(events[0]).toMatchObject({ type: "connectionreject" });
    if (events[0].type === "connectionreject") {
      expect(events[0].issues.map((issue) => issue.code)).toContain("port-kind");
    }
  });
});

describe("ATDD connexions: refus, multiplicité, cycles et hôte", () => {
  it("refuse un port inexistant et n'ajoute rien", () => {
    const events: JsonFlowEvent[] = [];
    const editorRef = { current: null as EditorApi | null };
    render(<JsonFlow data={linked()} editorRef={editorRef} onEditorEvent={(event) => events.push(event)} />);
    const draft: ConnectionCandidate = { from: "a", fromPort: "absent", to: "b", toPort: "in" };
    expect(editorRef.current?.connect(draft)).toBe(false);
    expect(editorRef.current?.connect({ from: "a", fromPort: "out", to: "missing", toPort: "in" })).toBe(
      false,
    );
    expect(document.querySelector("[data-edge-id]")).toBeNull();
    expect(events.filter((event) => event.type === "connectionreject")).toHaveLength(2);
    expect(events.some((event) => event.type === "graphchange")).toBe(false);
  });

  it("autorise deux liens distincts et refuse le doublon", () => {
    const events: JsonFlowEvent[] = [];
    render(<JsonFlow data={linked()} onEditorEvent={(event) => events.push(event)} />);
    gesture(port("a", "out"), port("b", "in"));
    gesture(port("a", "cmd"), port("b", "cmd"));
    expect(document.querySelectorAll("[data-edge-id]")).toHaveLength(2);
    const before = events.length;
    gesture(port("a", "out"), port("b", "in"));
    expect(document.querySelectorAll("[data-edge-id]")).toHaveLength(2);
    expect(events.slice(before).some((event) => event.type === "connectionreject")).toBe(true);
    const rejected = events.slice(before).find((event) => event.type === "connectionreject");
    if (rejected?.type === "connectionreject") {
      expect(rejected.issues.map((issue) => issue.code)).toContain("duplicate");
    }
  });

  it("refuse un cycle lorsque la politique l'interdit et l'accepte sinon", () => {
    const current = linked([{ id: "ab", from: "a", fromPort: "out", to: "b", toPort: "in" }]);
    const { rerender } = render(
      <JsonFlow data={current} connectionPolicy={{ allowCycles: false }} />,
    );
    const events: JsonFlowEvent[] = [];
    rerender(
      <JsonFlow
        data={current}
        connectionPolicy={{ allowCycles: false }}
        onEditorEvent={(event) => events.push(event)}
      />,
    );
    gesture(port("b", "out"), port("a", "in"));
    expect(document.querySelectorAll("[data-edge-id]")).toHaveLength(1);
    expect(events.some((event) => event.type === "connectionreject")).toBe(true);

    cleanup();
    render(<JsonFlow data={current} />);
    gesture(port("b", "out"), port("a", "in"));
    expect(document.querySelectorAll("[data-edge-id]")).toHaveLength(2);
  });

  it("applique une règle fournie par l'application hôte", () => {
    const events: JsonFlowEvent[] = [];
    render(
      <JsonFlow
        data={linked()}
        connectionRules={[() => "refusé par l'hôte"]}
        onEditorEvent={(event) => events.push(event)}
      />,
    );
    gesture(port("a", "out"), port("b", "in"));
    expect(document.querySelector("[data-edge-id]")).toBeNull();
    const rejected = events.find((event) => event.type === "connectionreject");
    if (rejected?.type !== "connectionreject") throw new Error("reject");
    expect(rejected.issues[0]).toMatchObject({ code: "host", message: "refusé par l'hôte" });
  });
});

describe("ATDD connexions: suppression, reconnexion, historique et style", () => {
  const seeded = linked([
    {
      id: "e1",
      from: "a",
      fromPort: "out",
      to: "b",
      toPort: "in",
      style: { stroke: "#0f766e", strokeWidth: 3 },
    },
  ]);

  it("supprime le lien sélectionné puis le restaure", () => {
    const events: JsonFlowEvent[] = [];
    const editorRef = { current: null as EditorApi | null };
    render(<JsonFlow data={seeded} editorRef={editorRef} onEditorEvent={(event) => events.push(event)} />);
    const hit = document.querySelector('[data-edge-id="e1"] [data-edge-hit]');
    expect(hit).toBeTruthy();
    fireEvent.pointerDown(hit!, { clientX: 1, clientY: 1, button: 0, pointerId: 1 });
    fireEvent.pointerUp(hit!, { clientX: 1, clientY: 1, button: 0, pointerId: 1 });
    expect(screen.getByTestId("jsonflow-svg").getAttribute("data-selected-edge")).toBe("e1");
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "Delete" });
    expect(document.querySelector('[data-edge-id="e1"]')).toBeNull();
    expect(events.some((event) => event.type === "edgedelete")).toBe(true);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "z", ctrlKey: true });
    expect(document.querySelector('[data-edge-id="e1"]')).toBeTruthy();
    expect(editorRef.current?.canRedo()).toBe(true);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "y", ctrlKey: true });
    expect(document.querySelector('[data-edge-id="e1"]')).toBeNull();
  });

  it("reconnecte l'extrémité cible", () => {
    const events: JsonFlowEvent[] = [];
    render(<JsonFlow data={seeded} onEditorEvent={(event) => events.push(event)} />);
    const handle = document.querySelector('[data-edge-id="e1"] [data-edge-end="to"]');
    expect(handle).toBeTruthy();
    gesture(handle!, port("b", "cmd"));
    const reconnected = events.find((event) => event.type === "edgereconnect");
    if (reconnected?.type !== "edgereconnect") throw new Error("reconnect");
    expect(reconnected.endpoint).toBe("to");
    expect(reconnected.previous.toPort).toBe("in");
    expect(reconnected.edge.toPort).toBe("cmd");
    expect(reconnected.edge.fromPort).toBe("out");
  });

  it("annule la connexion avant le déplacement qui l'a précédée", () => {
    const editorRef = { current: null as EditorApi | null };
    render(<JsonFlow data={linked()} editorRef={editorRef} />);
    const origin = nodeX("a");
    fireEvent.pointerDown(document.querySelector('[data-node-id="a"]')!, {
      clientX: 80,
      clientY: 70,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerMove(document.querySelector('[data-node-id="a"]')!, {
      clientX: 120,
      clientY: 70,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerUp(document.querySelector('[data-node-id="a"]')!, {
      clientX: 120,
      clientY: 70,
      button: 0,
      pointerId: 1,
    });
    expect(nodeX("a")).toBe(origin + 40);
    gesture(port("a", "out"), port("b", "in"));
    expect(document.querySelectorAll("[data-edge-id]")).toHaveLength(1);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "z", ctrlKey: true });
    expect(document.querySelector("[data-edge-id]")).toBeNull();
    expect(nodeX("a")).toBe(origin + 40);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "z", ctrlKey: true });
    expect(nodeX("a")).toBe(origin);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "y", ctrlKey: true });
    expect(nodeX("a")).toBe(origin + 40);
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "y", ctrlKey: true });
    expect(document.querySelectorAll("[data-edge-id]")).toHaveLength(1);
    expect(editorRef.current?.getEdges()).toHaveLength(1);
  });

  it("laisse l'hôte synchroniser son document, y compris après undo", () => {
    let latest = linked();
    function Host() {
      const [doc, setDoc] = useState(latest);
      const editorRef = useRef<EditorApi | null>(null);
      latest = doc;
      return (
        <JsonFlow
          data={doc}
          editorRef={editorRef}
          onEditorEvent={(event) => {
            if (event.type === "graphchange") setDoc(event.diagram);
          }}
        />
      );
    }
    render(<Host />);
    gesture(port("a", "out"), port("b", "in"));
    expect(latest.edges).toHaveLength(1);
    expect(latest.edges[0]).toMatchObject({ from: "a", fromPort: "out", to: "b", toPort: "in" });
    const root = screen.getByTestId("jsonflow-root");
    fireEvent.keyDown(root.querySelector("svg")!, { key: "z", ctrlKey: true });
    expect(latest.edges).toEqual([]);
    expect(document.querySelector("[data-edge-id]")).toBeNull();
  });

  it("suit le nœud déplacé et applique le style du lien", () => {
    render(<JsonFlow data={seeded} />);
    const path = () =>
      document.querySelector('[data-edge-id="e1"] path:not([data-edge-hit])')?.getAttribute("d");
    const before = path();
    const stroke = document.querySelector('[data-edge-id="e1"] path:not([data-edge-hit])');
    expect(stroke?.getAttribute("stroke")).toBe("#0f766e");
    expect(stroke?.getAttribute("stroke-width")).toBe("3");
    fireEvent.pointerDown(document.querySelector('[data-node-id="a"]')!, {
      clientX: 70,
      clientY: 70,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerMove(document.querySelector('[data-node-id="a"]')!, {
      clientX: 110,
      clientY: 70,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerUp(document.querySelector('[data-node-id="a"]')!, {
      clientX: 110,
      clientY: 70,
      button: 0,
      pointerId: 1,
    });
    expect(path()).not.toBe(before);
  });

  it("crée un lien sans flèche", () => {
    render(<JsonFlow data={linked()} connectionDirected={false} />);
    gesture(port("a", "in"), port("b", "in"));
    expect(document.querySelector("[data-edge-id]")?.getAttribute("data-directed")).toBe("false");
    expect(
      document.querySelector("[data-edge-id] path:not([data-edge-hit])")?.getAttribute("marker-end"),
    ).toBeNull();
  });

  it("n'édite pas les liens en lecture seule", () => {
    const events: JsonFlowEvent[] = [];
    const editorRef = { current: null as EditorApi | null };
    render(
      <JsonFlow data={seeded} readOnly editorRef={editorRef} onEditorEvent={(event) => events.push(event)} />,
    );
    gesture(port("a", "cmd"), port("b", "cmd"));
    fireEvent.keyDown(screen.getByTestId("jsonflow-svg"), { key: "Delete" });
    expect(editorRef.current?.connect({ from: "a", fromPort: "cmd", to: "b", toPort: "cmd" })).toBe(false);
    expect(document.querySelectorAll("[data-edge-id]")).toHaveLength(1);
    expect(events.some((event) => event.type === "graphchange")).toBe(false);
  });
});
