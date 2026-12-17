import { Performance } from "./performance";
import { GuidanceSection } from "../settings-conversations-guardrails/parts/guidance-section";
import { SkillsPanel } from "../settings-conversations-skills/skills-panel";
import { ConnectorsPanel } from "../settings-conversations-connectors/connectors-panel";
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
          <div className="overflow-x-auto">
            <TabsList>
              <TabsTab value="sources">{t("ai-knowledge.sources")}</TabsTab>
              <TabsTab value="guidance">{t("ai-knowledge.guidance")}</TabsTab>
              <TabsTab value="performance">
                {t("ai-knowledge.performance")}
              </TabsTab>
              <TabsTab value="skills">{t("ai-studio.skills.title")}</TabsTab>
              <TabsTab value="connectors">
                {t("ai-studio.connectors.title")}
              </TabsTab>
            </TabsList>
          </div>
          <TabsPanel value="sources" className="space-y-5 pt-4">
            <Sources />
            <EmbeddingBackfill />
          </TabsPanel>
          <TabsPanel value="guidance" className="pt-4">
            <GuidanceSection workspaceId={workspaceId} />
          </TabsPanel>
          <TabsPanel value="performance" className="pt-4">
            <Performance />
          </TabsPanel>
          <TabsPanel value="skills" className="pt-4">
            <SkillsPanel workspaceId={workspaceId} />
          </TabsPanel>
          <TabsPanel value="connectors" className="pt-4">
            <ConnectorsPanel workspaceId={workspaceId} />
          </TabsPanel>
        </Tabs>
      </SettingsPage>
    </PageFrame>
  );
}
