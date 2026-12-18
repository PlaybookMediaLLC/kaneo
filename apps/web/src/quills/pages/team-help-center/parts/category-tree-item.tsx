import { useDroppable } from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  GripVertical,
  Lock,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import { MAX_CATEGORY_DEPTH } from "../../../core/help-center-tree";
import { IconButton } from "../../../ui/inbox/icon-button";
import { cn, RowActionsMenu } from "../../../ui/upstream";
import type { HelpCenterDragItem } from "../category-dnd";
import { buildCategoryRowActions } from "../category-tree-actions";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

const depthPadding = ["ps-2", "ps-5", "ps-8"] as const;

export interface CategoryTreeItemProps {
  category: Category;
  depth: number;
  hasChildren: boolean;
  collapsed: boolean;
  selected: boolean;
  canManage: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSelect: () => void;
  onToggleCollapse: () => void;
  onEdit: () => void;
  onAddSubcategory: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveToRoot: () => void;
  onDelete: () => void;
}

function categoryRowClass(
  depth: number,
  selected: boolean,
  dragging: boolean,
  highlighted: boolean,
): string {
  return cn(
    "group flex items-center gap-1 rounded-md pe-1 py-1 text-sm transition-colors",
    depthPadding[Math.min(depth, 2)],
    selected
      ? "bg-accent text-accent-foreground font-medium"
      : "hover:bg-accent/50",
    dragging && "opacity-40",
    highlighted && "ring-1 ring-ring bg-accent/60",
  );
}

/** One draggable/droppable category row in the Help Center sidebar tree. */
export function CategoryTreeItem(props: CategoryTreeItemProps) {
  const { t } = useTranslation("quills");
  const { category, depth } = props;
  const sortable = useSortable({
    id: `cat:${category.id}`,
    data: {
      type: "category",
      id: category.id,
      parentId: category.parentId,
      label: category.name,
    } satisfies HelpCenterDragItem,
    disabled: { draggable: !props.canManage, droppable: false },
  });
  const nestDrop = useDroppable({
    id: `nest:${category.id}`,
    data: {
      type: "category-nest",
      categoryId: category.id,
      label: category.name,
    } satisfies HelpCenterDragItem,
    disabled: !props.canManage || depth >= MAX_CATEGORY_DEPTH - 1,
  });
  const actions = buildCategoryRowActions(
    { ...props, hasParent: Boolean(category.parentId) },
    t,
  );
  const toggleLabel = t(
    props.collapsed
      ? "team-help-center.categoryTree.expand"
      : "team-help-center.categoryTree.collapse",
    { name: category.name },
  );

  return (
    <div
      ref={sortable.setNodeRef}
      className={categoryRowClass(
        depth,
        props.selected,
        sortable.isDragging,
        sortable.isOver || nestDrop.isOver,
      )}
    >
      {props.canManage ? (
        <button
          type="button"
          ref={sortable.setActivatorNodeRef}
          {...sortable.attributes}
          {...sortable.listeners}
          aria-label={t("team-help-center.categoryTree.drag", {
            name: category.name,
          })}
          className="cursor-grab text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
        >
          <GripVertical aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
      {props.hasChildren ? (
        <IconButton
          className="size-5"
          label={toggleLabel}
          aria-expanded={!props.collapsed}
          onClick={props.onToggleCollapse}
        >
          {props.collapsed ? (
            <ChevronRight aria-hidden="true" className="size-3.5" />
          ) : (
            <ChevronDown aria-hidden="true" className="size-3.5" />
          )}
        </IconButton>
      ) : (
        <span className="size-5 shrink-0" aria-hidden="true" />
      )}
      <button
        type="button"
        ref={nestDrop.setNodeRef}
        aria-current={props.selected ? "page" : undefined}
        onClick={props.onSelect}
        className="flex min-w-0 flex-1 items-center gap-1.5 rounded-sm text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Folder
          aria-hidden="true"
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        <span className="min-w-0 flex-1 truncate">{category.name}</span>
        {!category.isPublic ? (
          <Lock
            aria-label={t("team-help-center.categoryTree.private")}
            className="size-3 shrink-0 text-muted-foreground"
          />
        ) : null}
        <span className="shrink-0 text-xs text-muted-foreground">
          {category.recursiveArticleCount}
        </span>
      </button>
      {actions.length ? (
        <RowActionsMenu
          label={t("team-help-center.categoryMenu.actions", {
            name: category.name,
          })}
          actions={actions}
        />
      ) : null}
    </div>
  );
}
