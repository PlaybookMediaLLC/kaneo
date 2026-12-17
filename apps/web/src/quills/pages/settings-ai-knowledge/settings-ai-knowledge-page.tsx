import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { PageFrame } from "../../ui/page-frame";
import {
  SettingsPage,
  Tabs,
  TabsList,
  TabsTab,
  TabsPanel,
} from "../../ui/upstream";
import { Sources } from "./sources";
import { EmbeddingBackfill } from "./embedding-backfill";

export interface SettingsAiKnowledgePageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}
export function SettingsAiKnowledgePage({
  workspaceId,
}: SettingsAiKnowledgePageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  if (team.permissionsLoading) return null;
  if (!team.permissions.manageSettings || team.workspaceId !== workspaceId)
    return <p role="alert">{t("team.denied")}</p>;
  return (
    <PageFrame titleKey="ai-knowledge.title" variant="app" landmark={false}>
      <SettingsPage
        key={JSON.stringify([workspaceId, team.viewer.id])}
        title={t("ai-knowledge.title")}
        description={t("ai-knowledge.description")}
      >
        <Tabs defaultValue="sources">
          <TabsList>
            <TabsTab value="sources">{t("ai-knowledge.sources")}</TabsTab>
          </TabsList>
          <TabsPanel value="sources" className="space-y-5 pt-4">
            <Sources />
            <EmbeddingBackfill />
          </TabsPanel>
        </Tabs>
      </SettingsPage>
    </PageFrame>
  );
}
