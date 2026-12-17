import { useTranslation } from "react-i18next";
import { PageFrame } from "../../ui/page-frame";
import { SettingsPage } from "../../ui/upstream";
import { ConnectorsPanel } from "./connectors-panel";
export interface SettingsConversationsConnectorsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function SettingsConversationsConnectorsPage({
  workspaceId,
}: SettingsConversationsConnectorsPageProps) {
  const { t } = useTranslation("quills");
  return (
    <PageFrame
      titleKey="ai-studio.connectors.title"
      variant="app"
      landmark={false}
    >
      <SettingsPage
        title={t("ai-studio.connectors.title")}
        description={t("ai-studio.connectors.description")}
      >
        <ConnectorsPanel workspaceId={workspaceId} />
      </SettingsPage>
    </PageFrame>
  );
}
