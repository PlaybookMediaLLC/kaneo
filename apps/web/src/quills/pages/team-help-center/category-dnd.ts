import { arrayMove } from "@dnd-kit/sortable";
import {
  canPlaceCategory,
  type CategoryTreeNodeLike,
} from "../../core/help-center-tree";

export type HelpCenterDragItem =
  | { type: "category"; id: string; parentId: string | null; label: string }
  | { type: "article"; id: string; categoryId: string; label: string }
  | { type: "category-nest"; categoryId: string; label: string }
  | { type: "root-drop" };

export type HelpCenterDropAction =
  | {
      kind: "reorderCategories";
      parentId: string | null;
      categoryIds: string[];
    }
  | {
      kind: "reparentCategory";
      categoryId: string;
      parentId: string | null;
    }
  | {
      kind: "moveArticle";
      articleId: string;
      categoryId: string;
    }
  | {
      kind: "reorderArticles";
      categoryId: string;
      articleIds: string[];
    };

function reorderSiblingCategories(
  categories: readonly CategoryTreeNodeLike[],
  parentId: string | null,
  activeId: string,
  overId: string,
): HelpCenterDropAction | null {
  const siblings = categories
    .filter((item) => item.parentId === parentId)
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
    .map((item) => item.id);
  const from = siblings.indexOf(activeId);
  const to = siblings.indexOf(overId);
  if (from === -1 || to === -1 || from === to) return null;
  return {
    kind: "reorderCategories",
    parentId,
    categoryIds: arrayMove(siblings, from, to),
  };
}

function reparentIfAllowed(
  categories: readonly CategoryTreeNodeLike[],
  categoryId: string,
  parentId: string | null,
): HelpCenterDropAction | null {
  return canPlaceCategory(categories, categoryId, parentId)
    ? { kind: "reparentCategory", categoryId, parentId }
    : null;
}

function resolveCategoryDrop(
  categories: readonly CategoryTreeNodeLike[],
  active: Extract<HelpCenterDragItem, { type: "category" }>,
  over: HelpCenterDragItem,
): HelpCenterDropAction | null {
  if (over.type === "root-drop") {
    return active.parentId === null
      ? null
      : reparentIfAllowed(categories, active.id, null);
  }
  if (over.type === "category-nest") {
    if (over.categoryId === active.id || over.categoryId === active.parentId) {
      return null;
    }
    return reparentIfAllowed(categories, active.id, over.categoryId);
  }
  if (over.type !== "category" || active.id === over.id) return null;
  if (active.parentId === over.parentId) {
    return reorderSiblingCategories(
      categories,
      active.parentId,
      active.id,
      over.id,
    );
  }
  return reparentIfAllowed(categories, active.id, over.id);
}

function resolveArticleDrop(
  active: Extract<HelpCenterDragItem, { type: "article" }>,
  over: HelpCenterDragItem,
  orderedCategoryArticleIds: readonly string[],
  activeCategoryId: string | undefined,
  canReorderArticles: boolean,
): HelpCenterDropAction | null {
  if (over.type === "category" || over.type === "category-nest") {
    const targetId = over.type === "category" ? over.id : over.categoryId;
    return targetId === active.categoryId
      ? null
      : { kind: "moveArticle", articleId: active.id, categoryId: targetId };
  }
  if (over.type !== "article" || !canReorderArticles || !activeCategoryId) {
    return null;
  }
  const from = orderedCategoryArticleIds.indexOf(active.id);
  const to = orderedCategoryArticleIds.indexOf(over.id);
  if (from === -1 || to === -1 || from === to) return null;
  return {
    kind: "reorderArticles",
    categoryId: activeCategoryId,
    articleIds: arrayMove([...orderedCategoryArticleIds], from, to),
  };
}

/** Shifts one article up (-1) or down (+1) in its category order and returns the drop action. */
export function shiftArticleOrder(
  orderedIds: readonly string[],
  categoryId: string | undefined,
  articleId: string,
  delta: -1 | 1,
): HelpCenterDropAction | null {
  if (!categoryId) return null;
  const idx = orderedIds.indexOf(articleId);
  const target = idx + delta;
  if (idx === -1 || target < 0 || target >= orderedIds.length) return null;
  return {
    kind: "reorderArticles",
    categoryId,
    articleIds: arrayMove([...orderedIds], idx, target),
  };
}

/** Computes the exact mutation to run for a Help Center drag-and-drop event, or null for no-op/invalid drops. */
export function resolveHelpCenterDrop(input: {
  categories: readonly CategoryTreeNodeLike[];
  orderedCategoryArticleIds: readonly string[];
  activeCategoryId?: string;
  canReorderArticles: boolean;
  active: HelpCenterDragItem | undefined;
  over: HelpCenterDragItem | undefined;
}): HelpCenterDropAction | null {
  const { active, over } = input;
  if (!active || !over) return null;
  if (active.type === "category") {
    return resolveCategoryDrop(input.categories, active, over);
  }
  if (active.type === "article") {
    return resolveArticleDrop(
      active,
      over,
      input.orderedCategoryArticleIds,
      input.activeCategoryId,
      input.canReorderArticles,
    );
  }
  return null;
}
