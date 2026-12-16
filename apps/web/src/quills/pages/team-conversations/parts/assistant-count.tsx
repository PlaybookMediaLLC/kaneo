import { useTranslation } from "react-i18next";
import { useFetchAssistantInboxCounts } from "../../../hooks/team/use-fetch-assistant-inbox-counts";
import { useTeamRuntime } from "../../../team/runtime";

export interface AssistantCountProps {
  workspaceId: string;
  filter: string;
}

export function AssistantCount({ workspaceId, filter }: AssistantCountProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const counts = useFetchAssistantInboxCounts(
    { param: { workspaceId } },
    viewer,
  );
  const key =
    filter === "ai-pending"
      ? "pending"
      : filter === "ai-resolved"
        ? "resolved"
        : "escalated";
  return (
    <span className="ms-auto text-xs tabular-nums text-muted-foreground">
      {counts.isError
        ? t("team-conversations.agent.noCounts")
        : (counts.data?.[key] ?? "…")}
    </span>
  );
}
