import { Archive, Pencil, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SlaPolicy } from "./sla-types";
import {
  Badge,
  Button,
  SettingsRow,
  StatusBadge,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../../ui/upstream";
import { formatDurationSecs } from "./sla-duration";

export interface SlaPolicyRowProps {
  policy: SlaPolicy;
  canManage: boolean;
  restoring: boolean;
  onEdit: (policy: SlaPolicy) => void;
  onArchive: (policy: SlaPolicy) => void;
  onRestore: (policy: SlaPolicy) => void;
}

const TARGET_KEYS = {
  firstResponse: "support-ops.slas.targets.firstResponse",
  nextResponse: "support-ops.slas.targets.nextResponse",
  timeToClose: "support-ops.slas.targets.timeToClose",
  timeToResolve: "support-ops.slas.targets.timeToResolve",
} as const;

type SlaTargetKey = keyof typeof TARGET_KEYS;

function PolicyTargetsSummary({ policy }: { policy: SlaPolicy }) {
  const { t } = useTranslation("quills");
  const targets: { key: SlaTargetKey; secs: number }[] = (
    [
      { key: "firstResponse", secs: policy.firstResponseTargetSecs },
      { key: "nextResponse", secs: policy.nextResponseTargetSecs },
      { key: "timeToClose", secs: policy.timeToCloseTargetSecs },
      { key: "timeToResolve", secs: policy.timeToResolveTargetSecs },
    ] as const
  ).filter(
    (item): item is { key: SlaTargetKey; secs: number } => item.secs != null,
  );

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5">
        {targets.length === 0 ? (
          <span className="text-xs text-muted-foreground">
            {t("support-ops.slas.noTargets")}
          </span>
        ) : (
          targets.map((item) => (
            <Badge key={item.key} variant="secondary" size="sm">
              {t("support-ops.slas.targetSummary", {
                label: t(TARGET_KEYS[item.key]),
                duration: formatDurationSecs(item.secs),
              })}
            </Badge>
          ))
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {policy.pauseOnSnooze ? (
          <Badge variant="outline" size="sm">
            {t("support-ops.slas.badges.pauseSnooze")}
          </Badge>
        ) : null}
        {policy.pauseOnPending ? (
          <Badge variant="outline" size="sm">
            {t("support-ops.slas.badges.pausePending")}
          </Badge>
        ) : null}
        {policy.usedByWorkflows.map((wf) => (
          <StatusBadge
            key={wf.id}
            tone={wf.status === "live" ? "warning" : "neutral"}
          >
            {wf.status === "live"
              ? t("support-ops.slas.badges.usedByWorkflowLive", {
                  name: wf.name,
                })
              : t("support-ops.slas.badges.usedByWorkflow", { name: wf.name })}
          </StatusBadge>
        ))}
      </div>
    </div>
  );
}

export function SlaPolicyRow({
  policy,
  canManage,
  restoring,
  onEdit,
  onArchive,
  onRestore,
}: SlaPolicyRowProps) {
  const { t } = useTranslation("quills");
  const isArchived = policy.archivedAt !== null;
  const liveWorkflows = policy.usedByWorkflows.filter(
    (wf) => wf.status === "live",
  );
  const blockedMessage = liveWorkflows.length
    ? t("support-ops.slas.archiveBlockedLive", {
        names: liveWorkflows.map((wf) => wf.name).join(", "),
      })
    : null;

  return (
    <SettingsRow
      stack
      title={policy.name}
      badge={
        isArchived ? (
          <StatusBadge tone="neutral">
            {t("support-ops.slas.badges.archived")}
          </StatusBadge>
        ) : null
      }
      description={<PolicyTargetsSummary policy={policy} />}
    >
      {canManage && isArchived ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={restoring}
          onClick={() => onRestore(policy)}
        >
          <RotateCcw className="size-3.5" />
          {restoring
            ? t("support-ops.slas.restoring")
            : t("support-ops.slas.restore")}
        </Button>
      ) : null}
      {canManage && !isArchived ? (
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onEdit(policy)}
          >
            <Pencil className="size-3.5" />
            {t("support-ops.common.edit")}
          </Button>
          {blockedMessage ? (
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex" />}>
                <Button type="button" size="sm" variant="ghost" disabled>
                  <Archive className="size-3.5" />
                  {t("support-ops.slas.archive")}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{blockedMessage}</TooltipContent>
            </Tooltip>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onArchive(policy)}
            >
              <Archive className="size-3.5" />
              {t("support-ops.slas.archive")}
            </Button>
          )}
        </div>
      ) : null}
    </SettingsRow>
  );
}
