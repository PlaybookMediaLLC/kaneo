import { expect, it } from "vite-plus/test";
import { toggleSelection } from "./selection";
it("selects a range in display order and can remove it", () => {
  const ids = ["d", "a", "c", "b"];
  expect(toggleSelection(ids, ["c"], "d", "c")).toEqual(["c", "d", "a"]);
  expect(toggleSelection(ids, ids, "c", "a")).toEqual(["d", "b"]);
  expect(toggleSelection(ids, ["a"], "missing", null)).toEqual(["a"]);
});
it("bounds Shift selection to one request", () => {
  const ids = Array.from({ length: 101 }, (_, i) => String(i));
  expect(toggleSelection(ids, [], "100", "0")).toEqual(ids.slice(0, 100));
});
