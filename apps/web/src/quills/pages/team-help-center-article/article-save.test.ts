import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../api/team/get-help-center-article.fixture";
import {
  buildArticlePatch,
  draftFromArticle,
  slugErrorFromProblem,
  validateArticleDraft,
} from "./article-save";

describe("article-save", () => {
  it("uses the unmet query only for a new article and keeps the selected category", () => {
    expect(draftFromArticle(null, "cat", "How to reset")).toMatchObject({
      title: "How to reset",
      categoryId: "cat",
      content: "",
    });
    expect(
      draftFromArticle(
        getHelpCenterArticleFixture.ok({ title: "Existing" }),
        "cat",
        "How to reset",
      ).title,
    ).toBe("Existing");
  });
  it("rejects empty title, empty content, and malformed slugs", () => {
    expect(
      validateArticleDraft({
        title: " ",
        slug: "",
        description: "",
        categoryId: "",
        content: "Body",
      })?.field,
    ).toBe("title");
    expect(
      validateArticleDraft({
        title: "Guide",
        slug: "",
        description: "",
        categoryId: "",
        content: "   ",
      })?.field,
    ).toBe("content");
    expect(
      validateArticleDraft({
        title: "Guide",
        slug: "Bad Slug!",
        description: "",
        categoryId: "",
        content: "Body",
      })?.field,
    ).toBe("slug");
    expect(
      validateArticleDraft({
        title: "Guide",
        slug: "good-slug-2",
        description: "",
        categoryId: "",
        content: "Body",
      }),
    ).toBeNull();
  });

  it("builds a minimal patch and returns null when unchanged", () => {
    const stored = getHelpCenterArticleFixture.ok({
      title: "Original",
      slug: "original",
      description: null,
      content: "Body",
    });
    const draft = draftFromArticle(stored);
    expect(buildArticlePatch(stored, draft)).toBeNull();
    expect(
      buildArticlePatch(stored, {
        ...draft,
        title: "Updated",
        description: "Sum",
      }),
    ).toEqual({ title: "Updated", description: "Sum" });
  });

  it("extracts slug validation and conflict errors from API problems", () => {
    expect(
      slugErrorFromProblem({
        kind: "conflict",
        issues: [{ path: "slug", message: "The slug is taken" }],
      }),
    ).toBe("The slug is taken");
    expect(
      slugErrorFromProblem({
        kind: "invalid",
        issues: [{ path: "slug", message: "Use lowercase letters" }],
      }),
    ).toBe("Use lowercase letters");
    expect(slugErrorFromProblem({ kind: "noAccess" })).toBeNull();
  });
});
