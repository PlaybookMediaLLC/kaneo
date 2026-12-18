import { expect, it } from "vite-plus/test";
import { dropOrder, shiftOrder } from "./rule-order";
const ids = ["a", "b", "c", "d", "e"];
it("places a dropped rule at its destination while retaining every other ID once", () => {
  expect(dropOrder(ids, "e", "b")).toEqual(["a", "e", "b", "c", "d"]);
  expect(dropOrder(ids, "b", "d")).toEqual(["a", "c", "d", "b", "e"]);
  expect(dropOrder(ids, "missing", "a")).toBeNull();
  expect(dropOrder(ids, "b", "b")).toBeNull();
  expect(ids).toEqual(["a", "b", "c", "d", "e"]);
});
it("moves separate groups one position without inverting or duplicating selections", () => {
  const selection = new Set(["b", "c", "e"]);
  expect(shiftOrder(ids, selection, -1)).toEqual(["b", "c", "a", "e", "d"]);
  expect(shiftOrder(ids, selection, 1)).toEqual(["a", "d", "b", "c", "e"]);
  expect(shiftOrder(ids, new Set(["d", "e"]), 1)).toBeNull();
  expect(shiftOrder(ids, new Set(["a"]), -1)).toBeNull();
  expect(shiftOrder(ids, new Set(["gone"]), 1)).toBeNull();
});
