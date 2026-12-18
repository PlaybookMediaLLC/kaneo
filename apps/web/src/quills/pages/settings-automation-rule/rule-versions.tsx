import type { PortalProblem } from "../../core/types";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListWorkflowVersions } from "../../hooks/team/use-list-workflow-versions";
import { useRestoreWorkflowVersion } from "../../hooks/team/use-restore-workflow-version";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PortalSheetContent } from "../../ui/portal-sheet-content";
import {
  ConfirmDialog,
  RowActionsMenu,
  Sheet,
  SheetHeader,
  SheetTitle,
  SheetPanel,
  toast,
} from "../../ui/upstream";
import type { WorkflowVersion } from "../settings-conversations-workflows/workflow-api-types";
import { triggerLabel, type Translate } from "./rule-labels";

export interface RuleVersionsProps {
  workflowId: string;
  canRestore: boolean;
  isCurrent: () => Promise<boolean | null>;
  onClose: () => void;
  onRestored: () => void;
  onDenied: (problem: PortalProblem) => void;
}

export function RuleVersions({
  workflowId,
  canRestore,
  isCurrent,
  onClose,
  onRestored,
  onDenied,
}: RuleVersionsProps) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const param = { workspaceId, workflowId };
  const list = useListWorkflowVersions({ param }, viewer);
  const { restore, chosen, setChosen, date, stale, setStale, busy, confirm } =
    useRestore({
      workflowId,
      canRestore,
      isCurrent,
      onClose,
      onRestored,
      onDenied,
    });
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <PortalSheetContent>
        <SheetHeader>
          <SheetTitle>
            {t("support-ops.workflows.inspector.versionsTab")}
          </SheetTitle>
        </SheetHeader>
        <SheetPanel>
          <p className="mb-4 text-sm text-muted-foreground">
            {canRestore
              ? t("automation.versionHelp")
              : t("automation.restoreLocked")}
          </p>
          {stale && !canRestore && (
            <p role="alert">{t("automation.changed")}</p>
          )}
          <TeamStateView
            loading={list.isPending}
            problem={list.error}
            onRetry={() => void list.refetch()}
            empty={!list.data?.versions.length}
            emptyDescription={t(
              "support-ops.workflows.inspector.versionsEmpty",
            )}
          >
            <ol className="divide-y">
              {list.data?.versions.map((version) => (
                <li key={version.id} className="flex items-start gap-2 py-4">
                  {renderVersion(version, date(version), t)}{" "}
                  {canRestore && (
                    <RowActionsMenu
                      label={t("automation.versionOptions", {
                        date: date(version),
                      })}
                      actions={[
                        {
                          id: "restore",
                          label: t(
                            "support-ops.workflows.inspector.restoreVersion",
                          ),
                          icon: RotateCcw,
                          onSelect: () => {
                            setStale(false);
                            restore.reset();
                            setChosen(version);
                          },
                        },
                      ]}
                    />
                  )}
                </li>
              ))}
            </ol>
          </TeamStateView>
          {chosen && canRestore && (
            <ConfirmDialog
              open
              onOpenChange={(open) => {
                if (!open && !busy) setChosen(undefined);
              }}
              title={t("automation.restoreTitle")}
              description={t("automation.restoreHelp", {
                name: chosen.name,
                date: date(chosen),
              })}
              pending={busy}
              confirmDisabled={stale}
              onConfirm={() => void confirm()}
              confirmLabel={t("support-ops.workflows.inspector.restoreVersion")}
            >
              {stale && <p role="alert">{t("automation.changed")}</p>}
              <TeamStateView problem={restore.error}>{null}</TeamStateView>
            </ConfirmDialog>
          )}
        </SheetPanel>
      </PortalSheetContent>
    </Sheet>
  );
}

function renderVersion(version: WorkflowVersion, date: string, t: Translate) {
  return (
    <div className="min-w-0 flex-1 space-y-1 text-xs text-muted-foreground">
      <p className="text-sm font-semibold text-foreground wrap-anywhere">
        {version.name}
      </p>
      <p>{triggerLabel(version.triggerType, t)}</p>
      <p>
        {t("support-ops.workflows.inspector.versionMeta", {
          nodes: version.nodeCount,
          edges: version.edgeCount,
        })}
      </p>
      <p>
        {version.createdByName
          ? t("support-ops.workflows.inspector.versionAuthor", {
              author: version.createdByName,
            })
          : t("support-ops.workflows.inspector.versionAuthorUnknown")}
      </p>
      <time dateTime={version.createdAt}>{date}</time>
    </div>
  );
}

function useRestore({
  workflowId,
  canRestore,
  isCurrent,
  onClose,
  onRestored,
  onDenied,
}: RuleVersionsProps) {
  const { t, i18n } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const param = { workspaceId, workflowId };
  const restore = useRestoreWorkflowVersion(viewer);
  const [chosen, setChosen] = useState<WorkflowVersion>();
  const date = (version: WorkflowVersion) =>
    new Date(version.createdAt).toLocaleString(i18n.language);
  const [checking, setChecking] = useState(false);
  const [stale, setStale] = useState(false);
  const busy = restore.isPending || checking;
  async function confirm() {
    if (!chosen || !canRestore || busy) return;
    setChecking(true);
    const current = await isCurrent();
    setChecking(false);
    if (current === null) {
      setChosen(undefined);
      onClose();
      return;
    }
    if (!current) {
      setStale(true);
      return;
    }
    restore.mutate(
      { param: { ...param, versionId: chosen.id } },
      {
        onError: (problem) => {
          if (problem.kind === "noAccess" || problem.kind === "authRequired")
            onDenied(problem);
        },
        onSuccess: () => {
          toast.success(t("automation.restored"));
          onRestored();
        },
      },
    );
  }
  return { restore, chosen, setChosen, date, stale, setStale, busy, confirm };
}
