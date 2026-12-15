import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useState } from "react";
import type { ListHelpCenterCategoriesResponse } from "../../api/team/list-help-center-categories";
import {
  resolveHelpCenterDrop,
  type HelpCenterDragItem,
  type HelpCenterDropAction,
} from "./category-dnd";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

/** Sets up DnD sensors, active drag overlay label, and drop-action dispatch for HelpCenterWorkspace. */
export function useHelpCenterDnd(input: {
  categories: readonly Category[];
  orderedIds: readonly string[];
  selectedCategoryId?: string;
  canReorderArticles: boolean;
  onDropAction: (action: HelpCenterDropAction) => void;
}) {
  const [dragLabel, setDragLabel] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    const data = active.data.current as HelpCenterDragItem | undefined;
    setDragLabel(data && "label" in data ? data.label : null);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragLabel(null);
    const resolved = resolveHelpCenterDrop({
      categories: input.categories,
      orderedCategoryArticleIds: input.orderedIds,
      activeCategoryId: input.selectedCategoryId,
      canReorderArticles: input.canReorderArticles,
      active: active.data.current as HelpCenterDragItem | undefined,
      over: over?.data.current as HelpCenterDragItem | undefined,
    });
    if (resolved) input.onDropAction(resolved);
  };

  return {
    dragLabel,
    sensors,
    onDragStart,
    onDragCancel: () => setDragLabel(null),
    onDragEnd,
  };
}
