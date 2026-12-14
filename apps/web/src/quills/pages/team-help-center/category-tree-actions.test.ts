import { describe, expect, it, vi } from "vite-plus/test";
import { buildCategoryRowActions } from "./category-tree-actions";

const noop = vi.fn();
const t = ((key: string) => key) as never;

describe("buildCategoryRowActions", () => {
  it("returns empty actions for read-only users and enforces max depth", () => {
    expect(
      buildCategoryRowActions(
        {
          depth: 0,
          hasParent: false,
          canManage: false,
          canMoveUp: false,
          canMoveDown: false,
          onEdit: noop,
          onAddSubcategory: noop,
          onMoveUp: noop,
          onMoveDown: noop,
          onMoveToRoot: noop,
          onDelete: noop,
        },
        t,
      ),
    ).toEqual([]);

    const deep = buildCategoryRowActions(
      {
        depth: 2,
        hasParent: true,
        canManage: true,
        canMoveUp: true,
        canMoveDown: false,
        onEdit: noop,
        onAddSubcategory: noop,
        onMoveUp: noop,
        onMoveDown: noop,
        onMoveToRoot: noop,
        onDelete: noop,
      },
      t,
    );
    expect(deep.map((a) => a.id)).toEqual([
      "edit",
      "move-up",
      "move-root",
      "delete",
    ]);
  });
});
