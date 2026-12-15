import { describe, expect, it } from "vite-plus/test";
import { resolveHelpCenterDrop } from "./category-dnd";

const categories = [
  { id: "c1", parentId: null, name: "Getting started", position: 0 },
  { id: "c2", parentId: null, name: "Billing", position: 1 },
  { id: "c3", parentId: "c1", name: "Setup", position: 0 },
  { id: "c4", parentId: "c3", name: "SSO", position: 0 },
];

describe("resolveHelpCenterDrop", () => {
  it("reorders sibling categories under the same parent", () => {
    expect(
      resolveHelpCenterDrop({
        categories,
        orderedCategoryArticleIds: [],
        canReorderArticles: false,
        active: {
          type: "category",
          id: "c2",
          parentId: null,
          label: "Billing",
        },
        over: {
          type: "category",
          id: "c1",
          parentId: null,
          label: "Getting started",
        },
      }),
    ).toEqual({
      kind: "reorderCategories",
      parentId: null,
      categoryIds: ["c2", "c1"],
    });
  });

  it("nests a category under another while refusing cycles and depth > 3", () => {
    expect(
      resolveHelpCenterDrop({
        categories,
        orderedCategoryArticleIds: [],
        canReorderArticles: false,
        active: {
          type: "category",
          id: "c2",
          parentId: null,
          label: "Billing",
        },
        over: { type: "category-nest", categoryId: "c3", label: "Setup" },
      }),
    ).toEqual({
      kind: "reparentCategory",
      categoryId: "c2",
      parentId: "c3",
    });
    // Depth 4 refused
    expect(
      resolveHelpCenterDrop({
        categories,
        orderedCategoryArticleIds: [],
        canReorderArticles: false,
        active: {
          type: "category",
          id: "c2",
          parentId: null,
          label: "Billing",
        },
        over: { type: "category-nest", categoryId: "c4", label: "SSO" },
      }),
    ).toBeNull();
    // Cycle refused
    expect(
      resolveHelpCenterDrop({
        categories,
        orderedCategoryArticleIds: [],
        canReorderArticles: false,
        active: {
          type: "category",
          id: "c1",
          parentId: null,
          label: "Getting started",
        },
        over: { type: "category-nest", categoryId: "c3", label: "Setup" },
      }),
    ).toBeNull();
  });

  it("moves an article onto a different category and reorders within a single category", () => {
    expect(
      resolveHelpCenterDrop({
        categories,
        orderedCategoryArticleIds: ["a1", "a2"],
        activeCategoryId: "c1",
        canReorderArticles: true,
        active: { type: "article", id: "a1", categoryId: "c1", label: "One" },
        over: { type: "category", id: "c2", parentId: null, label: "Billing" },
      }),
    ).toEqual({ kind: "moveArticle", articleId: "a1", categoryId: "c2" });

    expect(
      resolveHelpCenterDrop({
        categories,
        orderedCategoryArticleIds: ["a1", "a2", "a3"],
        activeCategoryId: "c1",
        canReorderArticles: true,
        active: { type: "article", id: "a3", categoryId: "c1", label: "Three" },
        over: { type: "article", id: "a1", categoryId: "c1", label: "One" },
      }),
    ).toEqual({
      kind: "reorderArticles",
      categoryId: "c1",
      articleIds: ["a3", "a1", "a2"],
    });
  });
});
