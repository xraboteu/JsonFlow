import { describe, expect, it } from "vitest";
import { dragDelta, keyboardDelta, snapCoord } from "./snap.js";

describe("snap", () => {
  it("aligne un déplacement sur la grille à partir du nœud", () => {
    expect(snapCoord(52, 20)).toBe(60);
    expect(dragDelta({ x: 0, y: 0 }, { x: 30, y: 4 }, { x: 32, y: 40 }, 20)).toEqual({
      x: 28,
      y: 0,
    });
  });

  it("avance d'un pas clavier, ou jusqu'à la ligne suivante", () => {
    expect(keyboardDelta(32, 1, false, 20, 1)).toBe(1);
    expect(keyboardDelta(32, 1, true, 20, 1)).toBe(8);
    expect(keyboardDelta(40, 1, true, 20, 1)).toBe(20);
    expect(keyboardDelta(40, -1, true, 20, 2)).toBe(-40);
  });
});
