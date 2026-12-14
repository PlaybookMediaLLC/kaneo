import {
  ArrowDown,
  ArrowUp,
  Pause,
  Play,
  Trash2,
  Workflow as WorkflowIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  AutomationWorkflow,
  WorkflowEffectiveness,
  WorkflowTriggerType,
} from "./workflow-api-types";
import { WORKFLOW_STATUS_KEYS, WORKFLOW_TRIGGER_KEYS } from "./workflow-labels";
import {
  Badge,
  Button,
  SettingsCard,
  SettingsEmpty,
  StatusBadge,
  cn,
  type StatusTone,
} from "../../ui/upstream";

export interface WorkflowListPanelProps {
  workflows: readonly AutomationWorkflow[];
  selectedId: string | null;
  effectiveness?: WorkflowEffectiveness;
  effectivenessDays: number;
  canManage: boolean;
  busy: boolean;
  onSelect: (workflowId: string) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onPublish: (workflow: AutomationWorkflow) => void;
  onPause: (workflow: AutomationWorkflow) => void;
  onDelete: (workflow: AutomationWorkflow) => void;
  onDaysChange: (days: number) => void;
}

const STATUS_TONE: Record<AutomationWorkflow["status"], StatusTone> = {
  live: "success",
  paused: "warning",
  draft: "neutral",
};

function EffectivenessSummaryStrip({
  effectiveness,
  days,
  onDaysChange,
}: {
  effectiveness?: WorkflowEffectiveness;
  days: number;
  onDaysChange: (days: number) => void;
}) {
  const { t } = useTranslation("quills");
  const totals = (effectiveness?.workflows ?? []).reduce(
    (acc, item) => ({
      started: acc.started + item.started,
      completed: acc.completed + item.completed,
      interrupted: acc.interrupted + item.interrupted,
    }),
    { started: 0, completed: 0, interrupted: 0 },
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/25 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-muted-foreground">
          {t("support-ops.workflows.effectiveness.title")}
        </span>
        <Badge variant="secondary" size="sm">
          {t("support-ops.workflows.effectiveness.started", {
            count: totals.started,
          })}
        </Badge>
        <StatusBadge tone="success">
          {t("support-ops.workflows.effectiveness.completed", {
            count: totals.completed,
          })}
        </StatusBadge>
        <StatusBadge tone={totals.interrupted > 0 ? "destructive" : "neutral"}>
          {t("support-ops.workflows.effectiveness.interrupted", {
            count: totals.interrupted,
          })}
        </StatusBadge>
      </div>
      <div className="flex items-center gap-1">
        {[7, 30, 90].map((windowDays) => (
          <Button
            key={windowDays}
            type="button"
            size="xs"
            variant={days === windowDays ? "secondary" : "ghost"}
            onClick={() => onDaysChange(windowDays)}
          >
            {t("support-ops.workflows.effectiveness.daysShort", {
              days: windowDays,
            })}
          </Button>
        ))}
      </div>
    </div>
  );
}

function WorkflowRowActions({
  workflow,
  index,
  total,
  busy,
  onMove,
  onPublish,
  onPause,
  onDelete,
}: {
  workflow: AutomationWorkflow;
  index: number;
  total: number;
  busy: boolean;
  onMove: (direction: -1 | 1) => void;
  onPublish: () => void;
  onPause: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        aria-label={t("support-ops.workflows.moveUp")}
        disabled={busy || index === 0}
        onClick={() => onMove(-1)}
      >
        <ArrowUp className="size-3.5" />
      </Button>
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        aria-label={t("support-ops.workflows.moveDown")}
        disabled={busy || index === total - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown className="size-3.5" />
      </Button>
      {workflow.status === "live" ? (
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={onPause}
        >
          <Pause className="size-3" />
          {t("support-ops.workflows.pause")}
        </Button>
      ) : (
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={onPublish}
        >
          <Play className="size-3" />
          {t("support-ops.workflows.publish")}
        </Button>
      )}
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        aria-label={t("support-ops.common.delete")}
        disabled={busy}
        onClick={onDelete}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  );
}

function WorkflowListItem({
  workflow,
  index,
  total,
  selected,
  stats,
  canManage,
  busy,
  onSelect,
  onMove,
  onPublish,
  onPause,
  onDelete,
}: {
  workflow: AutomationWorkflow;
  index: number;
  total: number;
  selected: boolean;
  stats?: { started: number; completed: number; interrupted: number };
  canManage: boolean;
  busy: boolean;
  onSelect: () => void;
  onMove: (direction: -1 | 1) => void;
  onPublish: () => void;
  onPause: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation("quills");
  const triggerKey =
    WORKFLOW_TRIGGER_KEYS[workflow.triggerType as WorkflowTriggerType];
  const triggerLabel = triggerKey ? t(triggerKey) : workflow.triggerType;

  return (
    <div
      className={cn(
        "flex flex-col gap-2 px-3.5 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between",
        selected && "bg-accent/50",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 flex-col items-start gap-1 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-medium">{workflow.name}</span>
          <StatusBadge tone={STATUS_TONE[workflow.status]}>
            {t(WORKFLOW_STATUS_KEYS[workflow.status])}
          </StatusBadge>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{triggerLabel}</span>
          {stats ? (
            <span>
              {t("support-ops.workflows.effectiveness.runRatio", {
                completed: stats.completed,
                started: stats.started,
              })}
            </span>
          ) : null}
        </div>
      </button>
      {canManage ? (
        <WorkflowRowActions
          workflow={workflow}
          index={index}
          total={total}
          busy={busy}
          onMove={onMove}
          onPublish={onPublish}
          onPause={onPause}
          onDelete={onDelete}
        />
      ) : null}
    </div>
  );
}

export function WorkflowListPanel({
  workflows,
  selectedId,
  effectiveness,
  effectivenessDays,
  canManage,
  busy,
  onSelect,
  onMove,
  onPublish,
  onPause,
  onDelete,
  onDaysChange,
}: WorkflowListPanelProps) {
  const { t } = useTranslation("quills");
  const statsById = new Map(
    (effectiveness?.workflows ?? []).map((item) => [item.workflowId, item]),
  );

  return (
    <div className="space-y-3">
      <EffectivenessSummaryStrip
        effectiveness={effectiveness}
        days={effectivenessDays}
        onDaysChange={onDaysChange}
      />
      <SettingsCard>
        {workflows.length === 0 ? (
          <SettingsEmpty
            icon={<WorkflowIcon />}
            title={t("support-ops.workflows.listEmptyTitle")}
            description={t("support-ops.workflows.listEmptyDescription")}
          />
        ) : (
          workflows.map((workflow, index) => (
            <WorkflowListItem
              key={workflow.id}
              workflow={workflow}
              index={index}
              total={workflows.length}
              selected={workflow.id === selectedId}
              stats={statsById.get(workflow.id)}
              canManage={canManage}
              busy={busy}
              onSelect={() => onSelect(workflow.id)}
              onMove={(dir) => onMove(index, dir)}
              onPublish={() => onPublish(workflow)}
              onPause={() => onPause(workflow)}
              onDelete={() => onDelete(workflow)}
            />
          ))
        )}
      </SettingsCard>
    </div>
  );
}
