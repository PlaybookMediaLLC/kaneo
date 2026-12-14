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
import { ChannelRolloutSection } from "./parts/channel-rollout-section";
import { DeclineTopicsSection } from "./parts/decline-topics-section";
import { GuidanceSection } from "./parts/guidance-section";

export interface SettingsConversationsGuardrailsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function SettingsConversationsGuardrailsPage({
  workspaceId,
}: SettingsConversationsGuardrailsPageProps) {
  const { t } = useTranslation("quills");
  const [tab, setTab] = useState("channels");

  return (
    <PageFrame
      titleKey="ai-studio.guardrails.title"
      variant="app"
      landmark={false}
    >
      <SettingsPage
        title={t("ai-studio.guardrails.title")}
        description={t("ai-studio.guardrails.description")}
      >
        <Tabs
          value={tab}
          onValueChange={(value) => {
            if (typeof value === "string") setTab(value);
          }}
        >
          <TabsList>
            <TabsTab value="channels">
              {t("ai-studio.guardrails.tabs.channels")}
            </TabsTab>
            <TabsTab value="guidance">
              {t("ai-studio.guardrails.tabs.guidance")}
            </TabsTab>
            <TabsTab value="decline">
              {t("ai-studio.guardrails.tabs.decline")}
            </TabsTab>
          </TabsList>
          <TabsPanel value="channels" className="pt-4">
            <ChannelRolloutSection workspaceId={workspaceId} />
          </TabsPanel>
          <TabsPanel value="guidance" className="pt-4">
            <GuidanceSection workspaceId={workspaceId} />
          </TabsPanel>
          <TabsPanel value="decline" className="pt-4">
            <DeclineTopicsSection workspaceId={workspaceId} />
          </TabsPanel>
        </Tabs>
      </SettingsPage>
    </PageFrame>
  );
}
