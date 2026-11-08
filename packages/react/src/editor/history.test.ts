import { describe, expect, it } from "vitest";
import { createHistory, pushHistory, redoHistory, undoHistory } from "./history.js";

const same = (a: number, b: number) => a === b;

describe("historique", () => {
  it("annule et rétablit une valeur", () => {
    let history = pushHistory(createHistory(0), 1, same);
    history = pushHistory(history, 2, same);
    expect(history.present).toBe(2);
    history = undoHistory(history);
    expect(history.present).toBe(1);
    history = undoHistory(history);
    expect(history.present).toBe(0);
    expect(undoHistory(history)).toBe(history);
    history = redoHistory(history);
    expect(history.present).toBe(1);
  });

  it("ignore un push identique et oublie le futur après une nouvelle édition", () => {
    let history = pushHistory(createHistory(1), 1, same);
    history = pushHistory(history, 2, same);
    history = undoHistory(history);
    history = pushHistory(history, 4, same);
    expect(history.present).toBe(4);
    expect(history.future).toEqual([]);
    expect(redoHistory(history)).toBe(history);
  });
});
