import { describe, expect, it } from "vitest";
import { idsInRect, mergeSelection, primaryId, toggleId } from "./selection.js";

describe("sélection", () => {
  it("bascule un id et garde le dernier comme primaire", () => {
    expect(toggleId(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "a")).toEqual(["b"]);
    expect(primaryId(["a", "b"])).toBe("b");
    expect(primaryId([])).toBeNull();
  });

  it("sélectionne les nœuds qui coupent le rectangle", () => {
    const nodes = [
      { id: "a", x: 0, y: 0, width: 40, height: 20 },
      { id: "b", x: 200, y: 200, width: 40, height: 20 },
    ];
    expect(idsInRect(nodes, 10, 10, 30, 40)).toEqual(["a"]);
    expect(idsInRect(nodes, 50, 50, 60, 60)).toEqual([]);
    expect(mergeSelection(["a"], ["b"], true)).toEqual(["a", "b"]);
    expect(mergeSelection(["a"], ["b"], false)).toEqual(["b"]);
  });
});
