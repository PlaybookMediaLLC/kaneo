import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageFrame } from "../../ui/page-frame";
import {
  SettingsPage,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from "../../ui/upstream";
import { MessagingChannelsTab } from "./parts/messaging-channels-tab";
import { VoiceConfigTab } from "./parts/voice-config-tab";

export interface SettingsConversationsChannelsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function SettingsConversationsChannelsPage({
  workspaceId,
}: SettingsConversationsChannelsPageProps) {
  const { t } = useTranslation("quills");
  const [tab, setTab] = useState("voice");

  return (
    <PageFrame
      titleKey="channels-admin.page.title"
      variant="app"
      landmark={false}
    >
      <SettingsPage
        title={t("channels-admin.page.title")}
        description={t("channels-admin.page.description")}
      >
        <Tabs
          value={tab}
          onValueChange={(value) => {
            if (typeof value === "string") setTab(value);
          }}
        >
          <TabsList>
            <TabsTab value="voice">{t("channels-admin.tabs.voice")}</TabsTab>
            <TabsTab value="messaging">
              {t("channels-admin.tabs.messaging")}
            </TabsTab>
          </TabsList>
          <TabsPanel value="voice" className="pt-4">
            <VoiceConfigTab workspaceId={workspaceId} />
          </TabsPanel>
          <TabsPanel value="messaging" className="pt-4">
            <MessagingChannelsTab workspaceId={workspaceId} />
          </TabsPanel>
        </Tabs>
      </SettingsPage>
    </PageFrame>
  );
}
