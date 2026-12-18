import { keyedItems } from "./keyed-items";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { clockTime } from "../../core/short-date";
import { useListWorkflowRunEvents } from "../../hooks/team/use-list-workflow-run-events";
import { useListWorkflowRuns } from "../../hooks/team/use-list-workflow-runs";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { TeamStateView } from "../../team/team-state-view";
import { Button, cn } from "../../ui/upstream";
import { WORKFLOW_RUN_STATE_KEYS } from "../settings-conversations-workflows/workflow-labels";
import { actionName, type Translate } from "./rule-labels";

export interface RuleRunsProps {
  workflowId: string;
}

const outcomes = new Map(Object.entries(WORKFLOW_RUN_STATE_KEYS));
const events = new Map([
  ["started", "automation.events.started"],
  ["completed", "automation.events.completed"],
  ["halted", "automation.events.halted"],
  ["denied", "automation.events.denied"],
  ["failed", "automation.events.failed"],
]);

function eventLabel(kind: string, t: Translate) {
  const [event, type] = kind.split(":");
  if (type && event === "action") return actionName(type, t);
  if (type && event === "unchanged")
    return t("automation.events.unchanged", { name: actionName(type, t) });
  const key = events.get(kind);
  return key ? t(key) : kind;
}

export function RuleRuns({ workflowId }: RuleRunsProps) {
  const { t, i18n } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const [selected, setSelected] = useState("");
  const runs = useListWorkflowRuns(
    { param: { workspaceId, workflowId }, query: { limit: "50" } },
    viewer,
  );
  const runId = runs.data?.runs.find((run) => run.id === selected)?.id ?? "";
  const timeline = useListWorkflowRunEvents(
    { param: { workspaceId, runId } },
    viewer,
  );
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={runs.isFetching}
        onClick={() => void runs.refetch()}
      >
        {t("automation.refresh")}
      </Button>
      <TeamStateView
        loading={runs.isPending}
        problem={runs.error}
        onRetry={() => void runs.refetch()}
        empty={!runs.data?.runs.length}
        emptyDescription={t("support-ops.workflows.inspector.runsEmpty")}
      >
        <p className="mb-2 text-xs text-muted-foreground">
          {t("automation.recentRuns")}
        </p>
        <ol className="divide-y">
          {runs.data?.runs.map((run) => {
            const active = run.id === runId;
            const Chevron = active ? ChevronDown : ChevronRight;
            const outcome = outcomes.get(run.state);
            return (
              <li key={run.id} className="py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-expanded={active}
                    onClick={() => setSelected(active ? "" : run.id)}
                  >
                    <Chevron />
                    <time dateTime={run.startedAt}>
                      {new Date(run.startedAt).toLocaleString(i18n.language)}
                    </time>
                    <span
                      className={cn(
                        run.state === "interrupted" && "text-destructive",
                      )}
                    >
                      {outcome ? t(outcome) : run.state}
                    </span>
                  </Button>
                  {run.conversationId && (
                    <Link
                      className="ms-auto text-xs underline underline-offset-4"
                      to={teamHref(
                        workspaceId,
                        "/conversations/" +
                          encodeURIComponent(run.conversationId),
                      )}
                    >
                      {t("automation.openConversation")}
                    </Link>
                  )}
                </div>
                {active && renderTimeline(timeline, t, i18n.language)}
              </li>
            );
          })}
        </ol>
      </TeamStateView>
    </>
  );
}

function renderTimeline(
  timeline: ReturnType<typeof useListWorkflowRunEvents>,
  t: Translate,
  language: string,
) {
  return (
    <TeamStateView
      loading={timeline.isPending}
      problem={timeline.error}
      onRetry={() => void timeline.refetch()}
      empty={!timeline.data?.events.length}
      emptyDescription={t("support-ops.workflows.inspector.eventsEmpty")}
    >
      <ol
        aria-label={t("support-ops.workflows.inspector.eventsTitle")}
        className="ms-4 my-2 space-y-2 border-s ps-4"
      >
        {keyedItems(timeline.data?.events ?? []).map(
          ({ item: { kind, at }, key }) => (
            <li key={key} className="flex flex-wrap items-center gap-3 text-sm">
              <time
                dateTime={at}
                className="text-xs text-muted-foreground tabular-nums"
              >
                {clockTime(at, language)}
              </time>
              <span
                className={cn(
                  (kind === "denied" || kind === "failed") &&
                    "text-destructive",
                )}
              >
                {eventLabel(kind, t)}
              </span>
            </li>
          ),
        )}
      </ol>
    </TeamStateView>
  );
}
