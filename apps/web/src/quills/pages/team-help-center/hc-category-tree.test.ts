import { describe, expect, it } from "vite-plus/test";
import {
  flattenCategoryTree,
  reorderedSiblingIds,
  type HelpCenterCategoryItem,
} from "./hc-category-tree";

const makeCategory = (
  id: string,
  parentId: string | null,
  position: number,
): HelpCenterCategoryItem => ({
  id,
  urlId: position + 1,
  parentId,
  slug: id,
  name: id,
  description: null,
  icon: null,
  isPublic: true,
  segmentIds: [],
  position,
  createdAt: "2026-11-18T14:32:05.000Z",
  updatedAt: "2026-11-18T14:32:05.000Z",
  deletedAt: null,
  articleCount: 0,
  publishedArticleCount: 0,
  recursiveArticleCount: 0,
  recursivePublishedArticleCount: 0,
});

describe("hc-category-tree", () => {
  it("flattens nested categories with depth and sibling bounds", () => {
    const flat = flattenCategoryTree([
      makeCategory("a", null, 0),
      makeCategory("a1", "a", 0),
      makeCategory("b", null, 1),
    ]);
    expect(flat.map((n) => [n.category.id, n.depth])).toEqual([
      ["a", 0],
      ["a1", 1],
      ["b", 0],
    ]);
  });

  it("computes reordered sibling IDs for move up and down", () => {
    const list = [makeCategory("a", null, 0), makeCategory("b", null, 1)];
    expect(reorderedSiblingIds(list, "b", -1)).toEqual({
      parentId: null,
      categoryIds: ["b", "a"],
    });
    expect(reorderedSiblingIds(list, "a", -1)).toBeNull();
  });
});
