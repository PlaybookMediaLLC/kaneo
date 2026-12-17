import { useTranslation } from "react-i18next";
import { useGetAssistantSettings } from "../../hooks/team/use-get-assistant-settings";
import { useRequestEmbeddingBackfill } from "../../hooks/team/use-request-embedding-backfill";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { Button } from "../../ui/upstream";
export function EmbeddingBackfill() {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const settings = useGetAssistantSettings({ param: { workspaceId } }, viewer);
  const request = useRequestEmbeddingBackfill(viewer);
  return (
    <TeamStateView
      problem={settings.error}
      loading={settings.isPending}
      onRetry={() => void settings.refetch()}
    >
      {settings.data?.embeddingsConfigured ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            loading={request.isPending}
            onClick={() => request.mutate({ param: { workspaceId } })}
          >
            {t("ai-knowledge.embed")}
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {request.isError
              ? t("ai-knowledge.embedError")
              : request.isSuccess
                ? t("ai-knowledge.queued")
                : t("ai-knowledge.backfill")}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("ai-knowledge.noModel")}
        </p>
      )}
    </TeamStateView>
  );
}
