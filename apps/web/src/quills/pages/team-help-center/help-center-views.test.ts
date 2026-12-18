import { describe, expect, it } from "vite-plus/test";
import { addSavedView, deleteSavedView } from "./help-center-views";

describe("help-center-views", () => {
  it("adds trimmed saved views and ignores blank names", () => {
    const added = addSavedView(
      [],
      {
        name: "  Published Billing  ",
        categoryId: "cat_1",
        status: "published",
        groupBy: "category",
        orderBy: "views",
      },
      "v1",
    );
    expect(added).toEqual([
      {
        id: "v1",
        name: "Published Billing",
        categoryId: "cat_1",
        status: "published",
        groupBy: "category",
        orderBy: "views",
      },
    ]);
    expect(
      addSavedView(
        added,
        { name: "   ", groupBy: "none", orderBy: "updated" },
        "v2",
      ),
    ).toHaveLength(1);
  });

  it("removes a saved view by ID", () => {
    const list = [
      {
        id: "v1",
        name: "A",
        groupBy: "none" as const,
        orderBy: "updated" as const,
      },
      {
        id: "v2",
        name: "B",
        groupBy: "status" as const,
        orderBy: "views" as const,
      },
    ];
    expect(deleteSavedView(list, "v1").map((v) => v.id)).toEqual(["v2"]);
  });
});
