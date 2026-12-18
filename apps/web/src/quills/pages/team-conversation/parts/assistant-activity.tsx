import { useTranslation } from "react-i18next";
import { useGetConversationAssistantActivity } from "../../../hooks/team/use-get-conversation-assistant-activity";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { PanelSection } from "../../../ui/inbox/panel-section";
import { AssistantSources } from "./assistant-sources";

export interface AssistantActivityProps {
  workspaceId: string;
  conversationId: string;
}

const states = {
  active: "team-conversations.agent.waiting",
  resolved_assumed: "team-conversations.agent.resolved",
  resolved_confirmed: "team-conversations.agent.resolved",
  handed_off: "team-conversations.agent.escalated",
  abandoned: "team-conversations.agent.ended",
};

const handoffReasons = new Map([
  ["customer_requested", "team-conversations.agent.reasons.customer_requested"],
  ["explicit_request", "team-conversations.agent.reasons.explicit_request"],
  ["low_confidence", "team-conversations.agent.reasons.low_confidence"],
  ["repetition", "team-conversations.agent.reasons.repetition"],
  ["frustration", "team-conversations.agent.reasons.frustration"],
  ["capability_limit", "team-conversations.agent.reasons.capability_limit"],
  ["safety", "team-conversations.agent.reasons.safety"],
  ["system_error", "team-conversations.agent.reasons.system_error"],
  ["rate_limit", "team-conversations.agent.reasons.rate_limit"],
  ["restricted_topic", "team-conversations.agent.reasons.restricted_topic"],
  ["cannot_answer", "team-conversations.agent.reasons.cannot_answer"],
  [
    "awaiting_confirmation",
    "team-conversations.agent.reasons.awaiting_confirmation",
  ],
]);

export function AssistantActivity({
  workspaceId,
  conversationId,
}: AssistantActivityProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const query = useGetConversationAssistantActivity(
    { param: { workspaceId, conversationId } },
    viewer,
  );
  const activity = query.data?.activity;
  const reason = activity?.handoffReason;
  return (
    <PanelSection title={t("team-conversations.agent.title")}>
      <TeamStateView
        loading={query.isPending}
        problem={query.error}
        onRetry={() => void query.refetch()}
      >
        {activity && (
          <div className="space-y-2 text-xs text-muted-foreground">
            <p role="status" className="font-medium text-foreground">
              {t(
                activity.answering
                  ? "team-conversations.agent.answering"
                  : activity.outcome === "active" && !activity.answeredAt
                    ? "team-conversations.agent.review"
                    : states[activity.outcome],
              )}
            </p>
            {reason && (
              <p>
                {t("team-conversations.agent.reason", {
                  reason: t(
                    handoffReasons.get(reason) ??
                      "team-conversations.agent.reasons.other",
                  ),
                })}
              </p>
            )}
            {activity.rating !== null && (
              <p>
                {t("team-conversations.agent.rating", {
                  rating: activity.rating,
                })}
              </p>
            )}
            {activity.sources.length > 0 && (
              <div>
                <p>{t("team-conversations.agent.sources")}</p>
                <AssistantSources sources={activity.sources} />
              </div>
            )}
          </div>
        )}
      </TeamStateView>
    </PanelSection>
  );
}
