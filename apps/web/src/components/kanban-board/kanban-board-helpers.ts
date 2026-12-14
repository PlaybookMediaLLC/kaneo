import {
  type DropAnimation,
  defaultDropAnimationSideEffects,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { EASE_OUT_CSS } from "@/lib/motion";
import type { ProjectWithTasks } from "@/types/project";

export const BOARD_DROP_ANIMATION: DropAnimation = {
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: "0.8",
      },
    },
  }),
  duration: 250,
  easing: EASE_OUT_CSS,
};

export function findActiveTask(
  columns: ProjectWithTasks["columns"],
  activeId: UniqueIdentifier | null,
) {
  if (!activeId) return null;
  for (const col of columns) {
    const found = col.tasks.find((task) => task.id === activeId);
    if (found) return found;
  }
  return null;
}
