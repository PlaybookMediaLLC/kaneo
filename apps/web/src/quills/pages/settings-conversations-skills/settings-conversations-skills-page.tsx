import { useTranslation } from "react-i18next";
import { PageFrame } from "../../ui/page-frame";
import { SettingsPage } from "../../ui/upstream";
import { SkillsPanel } from "./skills-panel";
export interface SettingsConversationsSkillsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function SettingsConversationsSkillsPage({
  workspaceId,
}: SettingsConversationsSkillsPageProps) {
  const { t } = useTranslation("quills");
  return (
    <PageFrame titleKey="ai-studio.skills.title" variant="app" landmark={false}>
      <SettingsPage
        title={t("ai-studio.skills.title")}
        description={t("ai-studio.skills.description")}
      >
        <SkillsPanel workspaceId={workspaceId} />
      </SettingsPage>
    </PageFrame>
  );
}
