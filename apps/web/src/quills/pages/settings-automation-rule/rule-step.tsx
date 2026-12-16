import { ArrowDown, ArrowUp, Check, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  cn,
  ConfirmDialog,
  RowActionsMenu,
  type RowAction,
} from "../../ui/upstream";
import { WORKFLOW_NODE_TYPE_KEYS } from "../settings-conversations-workflows/workflow-labels";
import type { Block } from "./graph-builder";
import type { PreviewPath } from "./preview-path";

export interface RuleStepProps {
  block: Block;
  index: number;
  blocks: Block[];
  children: ReactNode;
  error?: string;
  preview?: PreviewPath;
  onChange?: (blocks: Block[]) => void;
}

function hasChildren(block: Block) {
  return (
    block.type === "branch" &&
    block.paths.some((path) => path.blocks.length > 0)
  );
}

export function RuleStep({
  block,
  index,
  children,
  blocks,
  error,
  preview,
  onChange,
}: RuleStepProps) {
  const { t } = useTranslation("quills");
  const [confirm, setConfirm] = useState(false);
  const move = (by: number) => {
    const next = blocks.slice();
    next.splice(index, 1);
    next.splice(index + by, 0, block);
    onChange?.(next);
  };
  const remove = () =>
    onChange?.(blocks.filter((item) => item.id !== block.id));
  const nested = hasChildren(block);
  const next = blocks[index + 1];
  const actions: RowAction[] = [
    {
      id: "up",
      label: t("support-ops.workflows.moveUp"),
      icon: ArrowUp,
      disabled: index === 0 || block.type === "branch",
      onSelect: () => move(-1),
    },
    {
      id: "down",
      label: t("support-ops.workflows.moveDown"),
      icon: ArrowDown,
      disabled: !next || next.type === "branch",
      onSelect: () => move(1),
    },
    {
      id: "delete",
      label: t("support-ops.workflows.dag.deleteNode"),
      icon: Trash2,
      destructive: true,
      onSelect: () => (nested ? setConfirm(true) : remove()),
    },
  ];
  const visited = preview?.visited.has(block.id);
  const stopped = preview?.stoppedAt === block.id;
  return (
    <li
      className={cn(
        "min-w-0 space-y-3 border-s-2 border-border ps-3 sm:ps-4",
        stepBorder(visited, stopped, error),
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">
          {t(WORKFLOW_NODE_TYPE_KEYS[block.type])}
        </h3>
        {visited && (
          <span
            className={cn(
              "flex items-center gap-1 text-xs text-success-foreground",
              stopped && "text-warning-foreground",
            )}
          >
            {!stopped && <Check className="size-3.5" />}
            {stopped ? t("automation.stopped") : t("automation.visited")}
          </span>
        )}
        {onChange && (
          <div className="ms-auto">
            <RowActionsMenu
              label={t("automation.stepOptions", { number: index + 1 })}
              actions={actions}
            />
          </div>
        )}
      </div>
      {children}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(error)}
        </p>
      )}
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={setConfirm}
          title={t("automation.deleteBranch")}
          description={t("automation.deleteBranchHelp")}
          confirmLabel={t("support-ops.workflows.dag.deleteNode")}
          onConfirm={remove}
        />
      )}
    </li>
  );
}

function stepBorder(visited?: boolean, stopped?: boolean, error?: string) {
  if (error) return "border-destructive";
  if (stopped) return "border-warning-foreground";
  return visited ? "border-success-foreground" : undefined;
}
