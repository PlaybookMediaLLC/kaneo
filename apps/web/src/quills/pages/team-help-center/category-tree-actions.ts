import {
  ArrowDown,
  ArrowUp,
  CornerLeftUp,
  FolderPlus,
  Pencil,
  Trash2,
} from "lucide-react";
import type { useTranslation } from "react-i18next";
import { MAX_CATEGORY_DEPTH } from "../../core/help-center-tree";
import type { RowAction } from "../../ui/upstream";

export interface CategoryActionInput {
  depth: number;
  hasParent: boolean;
  canManage: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onEdit: () => void;
  onAddSubcategory: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveToRoot: () => void;
  onDelete: () => void;
}

/** Builds row overflow actions for a single category tree item. */
export function buildCategoryRowActions(
  input: CategoryActionInput,
  t: ReturnType<typeof useTranslation<"quills">>["t"],
): RowAction[] {
  if (!input.canManage) return [];
  const actions: RowAction[] = [
    {
      id: "edit",
      label: t("team-help-center.categoryMenu.edit"),
      icon: Pencil,
      onSelect: input.onEdit,
    },
  ];
  if (input.depth < MAX_CATEGORY_DEPTH - 1) {
    actions.push({
      id: "add-sub",
      label: t("team-help-center.categoryMenu.addSubcategory"),
      icon: FolderPlus,
      onSelect: input.onAddSubcategory,
    });
  }
  if (input.canMoveUp) {
    actions.push({
      id: "move-up",
      label: t("team-help-center.categoryMenu.moveUp"),
      icon: ArrowUp,
      onSelect: input.onMoveUp,
    });
  }
  if (input.canMoveDown) {
    actions.push({
      id: "move-down",
      label: t("team-help-center.categoryMenu.moveDown"),
      icon: ArrowDown,
      onSelect: input.onMoveDown,
    });
  }
  if (input.hasParent) {
    actions.push({
      id: "move-root",
      label: t("team-help-center.categoryMenu.moveToTop"),
      icon: CornerLeftUp,
      onSelect: input.onMoveToRoot,
    });
  }
  actions.push({
    id: "delete",
    label: t("team-help-center.categoryMenu.delete"),
    icon: Trash2,
    destructive: true,
    onSelect: input.onDelete,
  });
  return actions;
}
