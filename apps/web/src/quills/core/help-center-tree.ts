/** Matches backend MAX_DEPTH in apps/api/src/quills/content/help-center/categories.ts. */
export const MAX_CATEGORY_DEPTH = 3;

export interface CategoryTreeNodeLike {
  id: string;
  parentId: string | null;
  name: string;
  position: number;
  isPublic?: boolean;
}

export interface CategoryTreeItem<T extends CategoryTreeNodeLike> {
  category: T;
  depth: number;
  children: CategoryTreeItem<T>[];
}

export interface FlatCategoryItem<T extends CategoryTreeNodeLike> {
  category: T;
  depth: number;
}

function compareCategories(
  left: CategoryTreeNodeLike,
  right: CategoryTreeNodeLike,
): number {
  if (left.position !== right.position) return left.position - right.position;
  const byName = left.name.localeCompare(right.name);
  if (byName !== 0) return byName;
  return left.id.localeCompare(right.id);
}

/** Builds a nested category tree sorted by position, name, then id. Orphaned nodes promote to root. */
export function buildCategoryTree<T extends CategoryTreeNodeLike>(
  categories: readonly T[],
): CategoryTreeItem<T>[] {
  const sorted = [...categories].sort(compareCategories);
  const byId = new Set(sorted.map((item) => item.id));
  const childrenMap = new Map<string | null, T[]>();
  for (const item of sorted) {
    const key = item.parentId && byId.has(item.parentId) ? item.parentId : null;
    const list = childrenMap.get(key) ?? [];
    list.push(item);
    childrenMap.set(key, list);
  }
  const visited = new Set<string>();
  const build = (
    parentId: string | null,
    depth: number,
  ): CategoryTreeItem<T>[] =>
    (childrenMap.get(parentId) ?? []).flatMap((category) => {
      if (visited.has(category.id)) return [];
      visited.add(category.id);
      return [
        {
          category,
          depth,
          children: build(category.id, depth + 1),
        },
      ];
    });
  return build(null, 0);
}

/** Flattens a category tree in display order while preserving each node's depth (0..2). */
export function flattenCategoryTree<T extends CategoryTreeNodeLike>(
  tree: readonly CategoryTreeItem<T>[],
): FlatCategoryItem<T>[] {
  const out: FlatCategoryItem<T>[] = [];
  const walk = (nodes: readonly CategoryTreeItem<T>[]) => {
    for (const node of nodes) {
      out.push({ category: node.category, depth: node.depth });
      walk(node.children);
    }
  };
  walk(tree);
  return out;
}

/** Returns the set of `rootId` plus all descendant category IDs (safe against cycles). */
export function categorySubtreeIds(
  categories: readonly Pick<CategoryTreeNodeLike, "id" | "parentId">[],
  rootId: string,
): Set<string> {
  const out = new Set<string>([rootId]);
  const stack = [rootId];
  while (stack.length) {
    const current = stack.pop()!;
    for (const item of categories) {
      if (item.parentId === current && !out.has(item.id)) {
        out.add(item.id);
        stack.push(item.id);
      }
    }
  }
  return out;
}

function subtreeHeight(
  categories: readonly Pick<CategoryTreeNodeLike, "id" | "parentId">[],
  id: string,
  seen = new Set<string>(),
): number {
  if (seen.has(id)) return 0;
  seen.add(id);
  let max = 0;
  for (const child of categories) {
    if (child.parentId === id) {
      max = Math.max(max, subtreeHeight(categories, child.id, seen) + 1);
    }
  }
  return max;
}

function ancestorDepth(
  categories: readonly Pick<CategoryTreeNodeLike, "id" | "parentId">[],
  id: string,
): number {
  let depth = 0;
  let current = categories.find((item) => item.id === id);
  const seen = new Set<string>();
  while (current?.parentId && !seen.has(current.id)) {
    seen.add(current.id);
    current = categories.find((item) => item.id === current!.parentId);
    if (current) depth += 1;
  }
  return depth;
}

/** Mirrors backend checkPlacement: prevents cycles and enforces MAX_CATEGORY_DEPTH (3). */
export function canPlaceCategory(
  categories: readonly Pick<CategoryTreeNodeLike, "id" | "parentId">[],
  movingId: string | null,
  targetParentId: string | null,
): boolean {
  const below = movingId ? subtreeHeight(categories, movingId) : 0;
  if (targetParentId === null) return below + 1 <= MAX_CATEGORY_DEPTH;
  if (movingId && categorySubtreeIds(categories, movingId).has(targetParentId))
    return false;
  if (!categories.some((item) => item.id === targetParentId)) return false;
  return (
    ancestorDepth(categories, targetParentId) + 1 + below < MAX_CATEGORY_DEPTH
  );
}

/** True only when the category and all of its ancestors are public. */
export function isCategoryPublicInTree(
  categories: readonly Pick<
    CategoryTreeNodeLike,
    "id" | "parentId" | "isPublic"
  >[],
  categoryId: string,
): boolean {
  let current = categories.find((item) => item.id === categoryId);
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    if (current.isPublic === false) return false;
    seen.add(current.id);
    current = current.parentId
      ? categories.find((item) => item.id === current!.parentId)
      : undefined;
  }
  return true;
}
