import { describe, expect, it } from "vitest";
import { clientToWorld, contentBox, zoomAt } from "./coordinates.js";

describe("coordonnées écran / SVG", () => {
  it("convertit un point écran en coordonnées monde", () => {
    expect(
      clientToWorld(150, 90, { left: 10, top: 20 }, { scale: 2, tx: 30, ty: 10 }),
    ).toEqual({ x: 55, y: 30 });
  });

  it("zoome en gardant le point sous le pointeur", () => {
    const before = { scale: 1, tx: 0, ty: 0 };
    const after = zoomAt(before, 2, 80, 40, { left: 0, top: 0 }, 0.2, 4);
    const worldBefore = clientToWorld(80, 40, { left: 0, top: 0 }, before);
    const worldAfter = clientToWorld(80, 40, { left: 0, top: 0 }, after);
    expect(after.scale).toBe(2);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y);
  });

  it("borne le zoom", () => {
    expect(zoomAt({ scale: 1, tx: 0, ty: 0 }, 10, 0, 0, { left: 0, top: 0 }, 0.2, 4).scale).toBe(
      4,
    );
  });

  it("reprend la boîte du layout quand le contenu est dans le cadre", () => {
    const box = contentBox({
      width: 400,
      height: 220,
      nodes: [{ id: "a", label: "A", x: 32, y: 32, width: 100, height: 40, ports: [] }],
      edges: [],
    });
    expect(box).toEqual({ minX: 0, minY: 0, width: 400, height: 220 });
  });
});
