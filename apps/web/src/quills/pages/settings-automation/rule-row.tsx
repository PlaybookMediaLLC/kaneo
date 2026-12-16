import { useSortable } from "@dnd-kit/sortable";
import { ArrowDown, ArrowUp, Eye, GripVertical, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useRowLink } from "../../ui/inbox/use-row-link";
import {
  Checkbox,
  cn,
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuShortcut,
  RowActionsMenu,
} from "../../ui/upstream";
import { graphToBlocks } from "../settings-automation-rule/graph-builder";
import { ruleSummary } from "../settings-automation-rule/rule-labels";
import type { RuleOptions } from "../settings-automation-rule/rule-options";
import { RuleStatus } from "../settings-automation-rule/rule-status";
import type { AutomationWorkflow } from "../settings-conversations-workflows/workflow-api-types";
import { RuleOutcomes, type RuleOutcomesProps } from "./rule-outcomes";

export interface RuleRowProps {
  rule: AutomationWorkflow;
  position: number;
  total: number;
  counts: RuleOutcomesProps["counts"];
  options: RuleOptions;
  href: string;
  active: boolean;
  selected: boolean;
  busy: boolean;
  deleting?: boolean;
  onActive: () => void;
  onOpen: () => void;
  onPeek: () => void;
  onToggle: (shift: boolean) => void;
  onMove: (direction: 1 | -1) => void;
  onDelete: () => void;
}

export function RuleRow(props: RuleRowProps) {
  const { t } = useTranslation("quills");
  const { rule, position, total, busy, onOpen } = props;
  const drag = useSortable({ id: rule.id, disabled: busy || total < 2 });
  const link = useRowLink(onOpen, props.active);
  const summary = ruleSummary(
    rule.triggerType,
    graphToBlocks(rule.graph)?.blocks,
    props.options,
    t,
  );
  const actions = rowActions(props, t);
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <li
          onFocusCapture={props.onActive}
          ref={drag.setNodeRef}
          className={cn(
            "group flex min-w-0 items-center gap-2 border-s-2 border-transparent px-1 py-3 text-sm hover:bg-accent/40",
            props.active && "border-primary bg-accent/50",
            drag.isDragging && "opacity-50",
            drag.isOver && "ring-1 ring-ring ring-inset",
          )}
        >
          <button
            type="button"
            ref={drag.setActivatorNodeRef}
            {...drag.attributes}
            {...drag.listeners}
            disabled={busy || total < 2}
            aria-label={t("automation.drag", { name: rule.name })}
            className="flex size-7 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing disabled:cursor-default"
          >
            <GripVertical className="size-4" />
          </button>
          <span className="text-xs text-muted-foreground tabular-nums">
            {position}
          </span>
          <Checkbox
            checked={props.selected}
            aria-label={t("automation.select", { name: rule.name })}
            disabled={busy}
            onClick={(e) => props.onToggle(e.shiftKey)}
          />
          <div className="grid min-w-0 flex-1 items-center gap-1 ps-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4">
            <a
              {...link}
              href={props.href}
              className="min-w-0 space-y-1 rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="min-w-0 truncate font-medium">
                  {rule.name}
                </span>
                <RuleStatus status={rule.status} />
              </div>
              <p
                className="truncate text-xs text-muted-foreground"
                title={summary}
              >
                {summary}
              </p>
            </a>
            {/* A successful delete invalidates runs before the refreshed list removes this row. */}
            {!props.deleting && (
              <RuleOutcomes workflowId={rule.id} counts={props.counts} />
            )}
          </div>
          <RowActionsMenu
            label={t("automation.options", { name: rule.name })}
            actions={actions}
          />
        </li>
      </ContextMenuTrigger>
      <ContextMenuContent>
        {actions.map((action) => (
          <ContextMenuItem
            key={action.id}
            disabled={action.disabled}
            variant={action.destructive ? "destructive" : "default"}
            onClick={action.onSelect}
          >
            {action.label}
            <ContextMenuShortcut>{action.shortcut}</ContextMenuShortcut>
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}

function rowActions(props: RuleRowProps, t: (key: string) => string) {
  const { onMove, onPeek, onDelete, position, total, busy } = props;
  return [
    {
      id: "peek",
      label: t("automation.peek"),
      icon: Eye,
      onSelect: onPeek,
      shortcut: t("automation.space"),
    },
    {
      id: "up",
      label: t("support-ops.workflows.moveUp"),
      icon: ArrowUp,
      disabled: busy || position === 1,
      onSelect: () => onMove(-1),
      shortcut: "Alt ↑",
    },
    {
      id: "down",
      label: t("support-ops.workflows.moveDown"),
      icon: ArrowDown,
      disabled: busy || position === total,
      onSelect: () => onMove(1),
      shortcut: "Alt ↓",
    },
    {
      id: "delete",
      label: t("automation.delete"),
      icon: Trash2,
      destructive: true,
      disabled: busy,
      onSelect: onDelete,
      shortcut: t("automation.deleteKey"),
    },
  ];
}
