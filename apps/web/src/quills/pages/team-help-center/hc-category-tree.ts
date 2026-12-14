import type { ListHelpCenterCategoriesResponse } from "../../api/team/list-help-center-categories";

export type HelpCenterCategoryItem =
  ListHelpCenterCategoriesResponse["categories"][number];

export interface CategoryTreeNode {
  category: HelpCenterCategoryItem;
  depth: number;
  siblingIndex: number;
  siblingCount: number;
}

export function flattenCategoryTree(
  categories: HelpCenterCategoryItem[],
): CategoryTreeNode[] {
  const byParent = new Map<string | null, HelpCenterCategoryItem[]>();
  const ids = new Set(categories.map((cat) => cat.id));
  for (const cat of categories) {
    const parent = cat.parentId && ids.has(cat.parentId) ? cat.parentId : null;
    const list = byParent.get(parent) ?? [];
    list.push(cat);
    byParent.set(parent, list);
  }
  const result: CategoryTreeNode[] = [];
  const visit = (parentId: string | null, depth: number) => {
    const children = byParent.get(parentId) ?? [];
    children.forEach((category, siblingIndex) => {
      result.push({
        category,
        depth,
        siblingIndex,
        siblingCount: children.length,
      });
      if (depth < 2) visit(category.id, depth + 1);
    });
  };
  visit(null, 0);
  return result;
}

export function reorderedSiblingIds(
  categories: HelpCenterCategoryItem[],
  categoryId: string,
  direction: -1 | 1,
): { parentId: string | null; categoryIds: string[] } | null {
  const target = categories.find((c) => c.id === categoryId);
  if (!target) return null;
  const siblings = categories
    .filter((c) => c.parentId === target.parentId)
    .map((c) => c.id);
  const index = siblings.indexOf(categoryId);
  const swapIndex = index + direction;
  if (index < 0 || swapIndex < 0 || swapIndex >= siblings.length) return null;
  const next = [...siblings];
  const current = next[index];
  next[index] = next[swapIndex];
  next[swapIndex] = current;
  return { parentId: target.parentId, categoryIds: next };
}
