import { History, PlayCircle, RotateCcw, Terminal } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useListWorkflowRunEvents } from "../../hooks/team/use-list-workflow-run-events";
import { useListWorkflowRuns } from "../../hooks/team/use-list-workflow-runs";
import { useListWorkflowVersions } from "../../hooks/team/use-list-workflow-versions";
import { usePreviewWorkflow } from "../../hooks/team/use-preview-workflow";
import { useRestoreWorkflowVersion } from "../../hooks/team/use-restore-workflow-version";
import { useTeamRuntime } from "../../team/runtime";
import {
  WORKFLOW_ACTION_TYPE_KEYS,
  WORKFLOW_RUN_STATE_KEYS,
} from "./workflow-labels";
import {
  Badge,
  Button,
  Input,
  Label,
  Spinner,
  StatusBadge,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  cn,
  toast,
} from "../../ui/upstream";

export interface WorkflowInspectorTabsProps {
  workspaceId: string;
  workflowId: string;
  canManage: boolean;
  onVersionRestored: () => void;
}

function formatPreviewActionDetail(action: {
  principalId?: string;
  teamId?: string;
  tagId?: string;
  priority?: string;
  seconds?: number;
}) {
  return (
    action.principalId ??
    action.teamId ??
    action.tagId ??
    action.priority ??
    (action.seconds ? `${action.seconds}s` : "")
  );
}

function resolveLabel(
  keys: Record<string, string>,
  value: string,
  t: (key: string) => string,
) {
  const key = keys[value];
  return key ? t(key) : value;
}

function PreviewTabPanel({
  workspaceId,
  workflowId,
}: {
  workspaceId: string;
  workflowId: string;
}) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const conversationInputId = useId();
  const [conversationId, setConversationId] = useState("");
  const [submittedId, setSubmittedId] = useState("");
  const previewQuery = usePreviewWorkflow(
    {
      param: { workspaceId, workflowId },
      query: { conversationId: submittedId },
    },
    team.viewer,
  );
  const previewing = previewQuery.isFetching;
  const result = previewQuery.data ?? null;

  useEffect(() => {
    if (previewQuery.isError) {
      toast.error(t("support-ops.workflows.inspector.previewFailed"));
    }
  }, [previewQuery.isError, previewQuery.errorUpdatedAt, t]);

  const runPreview = () => {
    const trimmed = conversationId.trim();
    if (!trimmed) return;
    if (trimmed === submittedId) void previewQuery.refetch();
    else setSubmittedId(trimmed);
  };

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">
        {t("support-ops.workflows.inspector.previewDescription")}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-60 flex-1 space-y-1">
          <Label htmlFor={conversationInputId} className="text-xs">
            {t("support-ops.workflows.inspector.conversationIdLabel")}
          </Label>
          <Input
            id={conversationInputId}
            size="sm"
            value={conversationId}
            placeholder={t(
              "support-ops.workflows.inspector.conversationIdPlaceholder",
            )}
            onChange={(e) => setConversationId(e.target.value)}
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={!conversationId.trim() || previewing}
          loading={previewing}
          onClick={() => void runPreview()}
        >
          <PlayCircle className="size-3.5" />
          {previewing
            ? t("support-ops.workflows.inspector.previewing")
            : t("support-ops.workflows.inspector.runPreview")}
        </Button>
      </div>
      {result ? (
        <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium">
              {t("support-ops.workflows.inspector.previewResult")}
            </span>
            <StatusBadge
              tone={result.status === "completed" ? "success" : "warning"}
            >
              {result.status === "completed"
                ? t("support-ops.workflows.inspector.previewCompleted")
                : t("support-ops.workflows.inspector.previewHalted")}
            </StatusBadge>
          </div>
          {result.actions.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {t("support-ops.workflows.inspector.previewNoActions")}
            </p>
          ) : (
            <ul className="space-y-1">
              {result.actions.map((action) => {
                const detail = formatPreviewActionDetail(action);
                return (
                  <li
                    key={`${action.type}:${detail}`}
                    className="flex items-center gap-2 text-xs"
                  >
                    <Badge variant="outline" size="sm">
                      {resolveLabel(WORKFLOW_ACTION_TYPE_KEYS, action.type, t)}
                    </Badge>
                    <span className="font-mono text-muted-foreground">
                      {detail}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function VersionsTabPanel({
  workspaceId,
  workflowId,
  canManage,
  onVersionRestored,
}: WorkflowInspectorTabsProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const versionsQuery = useListWorkflowVersions(
    { param: { workspaceId, workflowId } },
    team.viewer,
  );
  const restoreMutation = useRestoreWorkflowVersion(team.viewer);

  const handleRestore = async (versionId: string) => {
    try {
      await restoreMutation.mutateAsync({
        param: { workspaceId, workflowId, versionId },
      });
      toast.success(t("support-ops.workflows.toast.restored"));
      onVersionRestored();
    } catch {
      toast.error(t("support-ops.workflows.toast.failed"));
    }
  };

  if (versionsQuery.isPending)
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  const versions = versionsQuery.data?.versions ?? [];
  if (versions.length === 0)
    return (
      <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
        {t("support-ops.workflows.inspector.versionsEmpty")}
      </p>
    );

  return (
    <div className="divide-y rounded-xl border bg-card">
      {versions.map((version) => (
        <div
          key={version.id}
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{version.name}</span>
              <Badge variant="outline" size="sm">
                {t("support-ops.workflows.inspector.versionMeta", {
                  nodes: version.nodeCount,
                  edges: version.edgeCount,
                })}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("support-ops.workflows.inspector.versionAuthorMeta", {
                author: version.createdByName
                  ? t("support-ops.workflows.inspector.versionAuthor", {
                      author: version.createdByName,
                    })
                  : t("support-ops.workflows.inspector.versionAuthorUnknown"),
                date: new Date(version.createdAt).toLocaleString(),
              })}
            </p>
          </div>
          {canManage ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={restoreMutation.isPending}
              onClick={() => void handleRestore(version.id)}
            >
              <RotateCcw className="size-3" />
              {restoreMutation.isPending
                ? t("support-ops.workflows.inspector.restoringVersion")
                : t("support-ops.workflows.inspector.restoreVersion")}
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function RunsTabPanel({
  workspaceId,
  workflowId,
}: {
  workspaceId: string;
  workflowId: string;
}) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const runsQuery = useListWorkflowRuns(
    { param: { workspaceId, workflowId }, query: { limit: "25" } },
    team.viewer,
  );
  const eventsQuery = useListWorkflowRunEvents(
    { param: { workspaceId, runId: selectedRunId ?? "" } },
    team.viewer,
  );

  if (runsQuery.isPending)
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  const runs = runsQuery.data?.runs ?? [];
  if (runs.length === 0)
    return (
      <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
        {t("support-ops.workflows.inspector.runsEmpty")}
      </p>
    );

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="divide-y rounded-xl border bg-card">
        {runs.map((run) => (
          <button
            key={run.id}
            type="button"
            onClick={() => setSelectedRunId(run.id)}
            className={cn(
              "flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-accent/50",
              selectedRunId === run.id && "bg-accent/60",
            )}
          >
            <div className="min-w-0 space-y-0.5">
              <p className="truncate font-mono text-xs">{run.id}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(run.startedAt).toLocaleString()}
              </p>
            </div>
            <StatusBadge
              tone={
                run.state === "done"
                  ? "success"
                  : run.state === "interrupted"
                    ? "destructive"
                    : "neutral"
              }
            >
              {resolveLabel(WORKFLOW_RUN_STATE_KEYS, run.state, t)}
            </StatusBadge>
          </button>
        ))}
      </div>
      <div className="rounded-xl border bg-card p-3.5">
        <p className="mb-2 text-xs font-semibold">
          {t("support-ops.workflows.inspector.eventsTitle")}
        </p>
        {!selectedRunId ? (
          <p className="text-xs text-muted-foreground">
            {t("support-ops.workflows.inspector.runSelectHint")}
          </p>
        ) : eventsQuery.isPending ? (
          <Spinner />
        ) : (eventsQuery.data?.events ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("support-ops.workflows.inspector.eventsEmpty")}
          </p>
        ) : (
          <ol className="space-y-1.5 border-l pl-3">
            {(eventsQuery.data?.events ?? []).map((event) => (
              <li key={`${event.at}:${event.kind}`} className="text-xs">
                <span className="font-mono font-medium">{event.kind}</span>
                <span className="ml-2 text-xs text-muted-foreground">
                  {new Date(event.at).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

export function WorkflowInspectorTabs(props: WorkflowInspectorTabsProps) {
  const { t } = useTranslation("quills");
  const [tab, setTab] = useState("preview");
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList>
        <TabsTab value="preview">
          <PlayCircle className="size-3.5" />
          {t("support-ops.workflows.inspector.previewTab")}
        </TabsTab>
        <TabsTab value="versions">
          <History className="size-3.5" />
          {t("support-ops.workflows.inspector.versionsTab")}
        </TabsTab>
        <TabsTab value="runs">
          <Terminal className="size-3.5" />
          {t("support-ops.workflows.inspector.runsTab")}
        </TabsTab>
      </TabsList>
      <TabsPanel value="preview" className="pt-3">
        <PreviewTabPanel
          workspaceId={props.workspaceId}
          workflowId={props.workflowId}
        />
      </TabsPanel>
      <TabsPanel value="versions" className="pt-3">
        <VersionsTabPanel {...props} />
      </TabsPanel>
      <TabsPanel value="runs" className="pt-3">
        <RunsTabPanel
          workspaceId={props.workspaceId}
          workflowId={props.workflowId}
        />
      </TabsPanel>
    </Tabs>
  );
}
