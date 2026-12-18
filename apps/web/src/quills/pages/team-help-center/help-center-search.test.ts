import { describe, expect, it } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../api/team/get-help-center-article.fixture";
import {
  groupAndSortArticles,
  helpCenterSearchSchema,
  uniqueAuthors,
} from "./help-center-search";

const base = getHelpCenterArticleFixture.ok();
const articles = [
  {
    ...base,
    id: "a1",
    title: "First",
    status: "draft" as const,
    position: 2,
    viewCount: 10,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-03T00:00:00.000Z",
    category: { id: "c2", urlId: 2, slug: "billing", name: "Billing" },
    author: { id: "p1", name: "Ada", avatarUrl: null },
  },
  {
    ...base,
    id: "a2",
    title: "Second",
    status: "published" as const,
    position: 0,
    viewCount: 50,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    category: { id: "c1", urlId: 1, slug: "account", name: "Account" },
    author: { id: "p2", name: "Ben", avatarUrl: null },
  },
  {
    ...base,
    id: "a3",
    title: "Third",
    status: "published" as const,
    position: null,
    viewCount: 5,
    createdAt: "2026-01-03T00:00:00.000Z",
    updatedAt: "2026-01-05T00:00:00.000Z",
    category: { id: "c1", urlId: 1, slug: "account", name: "Account" },
    author: { id: "p1", name: "Ada", avatarUrl: null },
  },
];

const labels = {
  all: "Articles",
  draft: "Draft",
  published: "Published",
  scheduled: "Scheduled",
};

describe("help-center-search", () => {
  it("parses valid search params and drops invalid values safely", () => {
    expect(
      helpCenterSearchSchema.parse({
        categoryId: "c1",
        status: "draft",
        deleted: true,
        q: "reset",
        tab: "redirects",
      }),
    ).toEqual({
      categoryId: "c1",
      status: "draft",
      deleted: true,
      q: "reset",
      tab: "redirects",
    });
    expect(
      helpCenterSearchSchema.parse({ status: "bogus", tab: "unknown" }),
    ).toEqual({
      categoryId: undefined,
      status: undefined,
      deleted: undefined,
      q: undefined,
      tab: undefined,
    });
  });

  it("sorts by updated, views, newest, oldest, and manual position", () => {
    const order = (
      orderBy: "updated" | "views" | "newest" | "oldest" | "manual",
    ) =>
      groupAndSortArticles(articles, {
        groupBy: "none",
        orderBy,
        labels,
      })[0]!.items.map((item) => item.id);
    expect(order("updated")).toEqual(["a3", "a1", "a2"]);
    expect(order("views")).toEqual(["a2", "a1", "a3"]);
    expect(order("newest")).toEqual(["a3", "a2", "a1"]);
    expect(order("oldest")).toEqual(["a1", "a2", "a3"]);
    expect(order("manual")).toEqual(["a2", "a1", "a3"]);
  });

  it("groups by category or status and filters by author", () => {
    const byCat = groupAndSortArticles(articles, {
      groupBy: "category",
      orderBy: "updated",
      labels,
    });
    expect(byCat.map((g) => [g.label, g.items.length])).toEqual([
      ["Account", 2],
      ["Billing", 1],
    ]);
    const byStatus = groupAndSortArticles(articles, {
      groupBy: "status",
      orderBy: "updated",
      authorId: "p1",
      labels,
    });
    expect(byStatus.map((g) => [g.id, g.items.map((i) => i.id)])).toEqual([
      ["published", ["a3"]],
      ["draft", ["a1"]],
    ]);
    expect(uniqueAuthors(articles)).toEqual([
      { id: "p1", name: "Ada" },
      { id: "p2", name: "Ben" },
    ]);
  });
});
