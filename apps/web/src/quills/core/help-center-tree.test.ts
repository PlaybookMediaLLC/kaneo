import { describe, expect, it } from "vite-plus/test";
import {
  buildCategoryTree,
  canPlaceCategory,
  categorySubtreeIds,
  flattenCategoryTree,
  isCategoryPublicInTree,
} from "./help-center-tree";

const sample = [
  { id: "c3", parentId: "c2", name: "Grandchild", position: 0, isPublic: true },
  { id: "c2", parentId: "c1", name: "Child", position: 0, isPublic: true },
  { id: "c1", parentId: null, name: "Root A", position: 1, isPublic: true },
  { id: "c0", parentId: null, name: "Root B", position: 0, isPublic: false },
];

describe("help-center-tree", () => {
  it("builds a sorted nested tree and flattens with depth", () => {
    const tree = buildCategoryTree(sample);
    expect(tree.map((node) => node.category.id)).toEqual(["c0", "c1"]);
    const flat = flattenCategoryTree(tree);
    expect(flat.map((item) => [item.category.id, item.depth])).toEqual([
      ["c0", 0],
      ["c1", 0],
      ["c2", 1],
      ["c3", 2],
    ]);
  });

  it("computes subtree IDs including self and all descendants", () => {
    expect([...categorySubtreeIds(sample, "c1")].sort()).toEqual([
      "c1",
      "c2",
      "c3",
    ]);
    expect([...categorySubtreeIds(sample, "c0")]).toEqual(["c0"]);
  });

  it("rejects cycles, missing parents, and placements exceeding depth 3", () => {
    expect(canPlaceCategory(sample, "c1", "c1")).toBe(false);
    expect(canPlaceCategory(sample, "c1", "c3")).toBe(false);
    expect(canPlaceCategory(sample, "c0", "missing")).toBe(false);
    // Placing a new node under a depth-2 grandchild would make depth 4.
    expect(canPlaceCategory(sample, null, "c3")).toBe(false);
    // Placing a new node under a depth-1 child makes depth 3 (allowed).
    expect(canPlaceCategory(sample, null, "c2")).toBe(true);
    // Moving c2 (height 1) under c0 (depth 0) makes depth 3 (allowed).
    expect(canPlaceCategory(sample, "c2", "c0")).toBe(true);
    // Moving c1 (height 2) under c0 (depth 0) would make depth 4 (rejected).
    expect(canPlaceCategory(sample, "c1", "c0")).toBe(false);
  });

  it("checks inherited non-public visibility along ancestors", () => {
    const nested = [
      ...sample,
      {
        id: "c4",
        parentId: "c0",
        name: "Under private",
        position: 0,
        isPublic: true,
      },
    ];
    expect(isCategoryPublicInTree(nested, "c3")).toBe(true);
    expect(isCategoryPublicInTree(nested, "c0")).toBe(false);
    expect(isCategoryPublicInTree(nested, "c4")).toBe(false);
  });
});
