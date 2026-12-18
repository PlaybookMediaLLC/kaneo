import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import { useTranslation } from "react-i18next";
import type { RuleListProps } from "./rule-list";
import { RuleRow } from "./rule-row";
import type { useRuleOrder } from "./use-rule-order";

export interface RuleRowsProps extends Pick<
  RuleListProps,
  "rules" | "counts" | "options"
> {
  order: ReturnType<typeof useRuleOrder>;
  start: number;
  total: number;
  activeId: string | null;
  dragging?: string;
  setDragging: (id?: string) => void;
  href: (id: string) => string;
  onActive: (id: string) => void;
  onOpen: (id: string) => void;
  onPeek: (id: string) => void;
}

export function RuleRows({
  rules,
  counts,
  options,
  order,
  start,
  total,
  activeId,
  dragging,
  setDragging,
  href,
  onActive,
  onOpen,
  onPeek,
}: RuleRowsProps) {
  const { t } = useTranslation("quills");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={({ active }) => setDragging(String(active.id))}
      onDragCancel={() => setDragging(undefined)}
      onDragEnd={({ active, over }) => {
        setDragging(undefined);
        if (over) {
          order.drop(String(active.id), String(over.id));
          onActive(String(active.id));
        }
      }}
    >
      <SortableContext items={rules} strategy={verticalListSortingStrategy}>
        <ol
          start={start + 1}
          aria-label={t("automation.runOrder")}
          className="divide-y border-y"
        >
          {rules.map((rule, i) => (
            <RuleRow
              key={rule.id}
              rule={rule}
              position={start + i + 1}
              total={total}
              counts={counts.find((item) => item.workflowId === rule.id)}
              options={options}
              href={href(rule.id)}
              active={activeId === rule.id}
              selected={order.selection.selected.has(rule.id)}
              busy={order.busy}
              deleting={order.target === rule.id}
              onActive={() => onActive(rule.id)}
              onOpen={() => onOpen(rule.id)}
              onPeek={() => onPeek(rule.id)}
              onToggle={(shift) => {
                onActive(rule.id);
                order.selection.toggle(rule.id, shift);
              }}
              onMove={(direction) => {
                onActive(rule.id);
                order.move(rule.id, direction);
              }}
              onDelete={() => order.ask(rule.id)}
            />
          ))}
        </ol>
      </SortableContext>
      <DragOverlay dropAnimation={null}>
        {dragging && (
          <div className="truncate rounded-lg border bg-popover px-4 py-3 text-sm shadow-md">
            {rules.find((rule) => rule.id === dragging)?.name}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
