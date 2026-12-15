import { describe, expect, it } from "vite-plus/test";
import { selectRange, toggleSelection } from "./help-center-selection";

describe("help-center-selection", () => {
  it("toggles single items cleanly", () => {
    const s1 = toggleSelection(new Set(), "a1");
    expect([...s1]).toEqual(["a1"]);
    const s2 = toggleSelection(s1, "a1");
    expect([...s2]).toEqual([]);
  });

  it("selects contiguous ranges in either direction with Shift", () => {
    const ids = ["a1", "a2", "a3", "a4"];
    expect([...selectRange(new Set(["a2"]), ids, "a2", "a4")].sort()).toEqual([
      "a2",
      "a3",
      "a4",
    ]);
    expect([...selectRange(new Set(["a4"]), ids, "a4", "a1")].sort()).toEqual([
      "a1",
      "a2",
      "a3",
      "a4",
    ]);
    expect([...selectRange(new Set(), ids, null, "a3")]).toEqual(["a3"]);
  });
});
