import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import type { CategoryTreeItem as TreeNode } from "../../../core/help-center-tree";
import { CategoryTreeItem } from "./category-tree-item";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface CategoryTreeBranchProps {
  parentId?: string | null;
  nodes: readonly TreeNode<Category>[];
  collapsed: ReadonlySet<string>;
  selectedCategoryId?: string;
  showTrash: boolean;
  showRedirects: boolean;
  canManage: boolean;
  onSelectCategory: (categoryId: string) => void;
  onToggleCollapse: (categoryId: string) => void;
  onCreateCategory: (parentId: string | null) => void;
  onEditCategory: (category: Category) => void;
  onDeleteCategory: (category: Category) => void;
  onReorderSiblings: (parentId: string | null, ids: string[]) => void;
  onMoveToRoot: (categoryId: string) => void;
}

function shiftSiblingIds(ids: readonly string[], index: number, delta: -1 | 1) {
  const target = index + delta;
  if (target < 0 || target >= ids.length) return null;
  const next = [...ids];
  const [moved] = next.splice(index, 1);
  if (!moved) return null;
  next.splice(target, 0, moved);
  return next;
}

/** Recursive sortable branch of Help Center categories in the left sidebar. */
export function CategoryTreeBranch(props: CategoryTreeBranchProps) {
  const ids = props.nodes.map((node) => node.category.id);
  const parentId =
    props.parentId !== undefined
      ? props.parentId
      : (props.nodes[0]?.category.parentId ?? null);
  const shift = (index: number, delta: -1 | 1) => {
    const next = shiftSiblingIds(ids, index, delta);
    if (next) props.onReorderSiblings(parentId, next);
  };

  return (
    <SortableContext
      items={ids.map((id) => `cat:${id}`)}
      strategy={verticalListSortingStrategy}
    >
      <div className="grid gap-0.5">
        {props.nodes.map((node, index) => (
          <div key={node.category.id}>
            <CategoryTreeItem
              category={node.category}
              depth={node.depth}
              hasChildren={node.children.length > 0}
              collapsed={props.collapsed.has(node.category.id)}
              selected={
                !props.showTrash &&
                !props.showRedirects &&
                props.selectedCategoryId === node.category.id
              }
              canManage={props.canManage}
              canMoveUp={index > 0}
              canMoveDown={index < nodesLength(props.nodes) - 1}
              onSelect={() => props.onSelectCategory(node.category.id)}
              onToggleCollapse={() => props.onToggleCollapse(node.category.id)}
              onEdit={() => props.onEditCategory(node.category)}
              onAddSubcategory={() => props.onCreateCategory(node.category.id)}
              onMoveUp={() => shift(index, -1)}
              onMoveDown={() => shift(index, 1)}
              onMoveToRoot={() => props.onMoveToRoot(node.category.id)}
              onDelete={() => props.onDeleteCategory(node.category)}
            />
            {node.children.length > 0 &&
            !props.collapsed.has(node.category.id) ? (
              <CategoryTreeBranch
                {...props}
                parentId={node.category.id}
                nodes={node.children}
              />
            ) : null}
          </div>
        ))}
      </div>
    </SortableContext>
  );
}

const nodesLength = (nodes: readonly TreeNode<Category>[]) => nodes.length;
