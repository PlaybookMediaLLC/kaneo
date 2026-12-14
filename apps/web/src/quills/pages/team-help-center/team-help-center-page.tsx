import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ListHeader } from "../../ui/inbox/list-header";
import { PageFrame } from "../../ui/page-frame";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../ui/upstream";
import { HcArticlesTab } from "./parts/hc-articles-tab";
import { HcFreshnessTab } from "./parts/hc-freshness-tab";
import { HcInsightsTab } from "./parts/hc-insights-tab";
import { HcSettingsTab } from "./parts/hc-settings-tab";
import { HcTranslationsTab } from "./parts/hc-translations-tab";

type HelpCenterTab =
  | "articles"
  | "translations"
  | "insights"
  | "freshness"
  | "settings";

export interface TeamHelpCenterPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function TeamHelpCenterPage({ workspaceId }: TeamHelpCenterPageProps) {
  const { t } = useTranslation("quills");
  const [tab, setTab] = useState<HelpCenterTab>("articles");

  return (
    <PageFrame titleKey="content-admin.hc.title" variant="app" landmark={false}>
      <ListHeader title={t("content-admin.hc.title")} />
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as HelpCenterTab)}
        >
          <TabsList>
            <TabsTab value="articles">
              {t("content-admin.hc.tabs.articles")}
            </TabsTab>
            <TabsTab value="translations">
              {t("content-admin.hc.tabs.translations")}
            </TabsTab>
            <TabsTab value="insights">
              {t("content-admin.hc.tabs.insights")}
            </TabsTab>
            <TabsTab value="freshness">
              {t("content-admin.hc.tabs.freshness")}
            </TabsTab>
            <TabsTab value="settings">
              {t("content-admin.hc.tabs.settings")}
            </TabsTab>
          </TabsList>

          <TabsPanel value="articles" className="pt-4">
            {tab === "articles" ? (
              <HcArticlesTab workspaceId={workspaceId} />
            ) : null}
          </TabsPanel>
          <TabsPanel value="translations" className="pt-4">
            {tab === "translations" ? (
              <HcTranslationsTab workspaceId={workspaceId} />
            ) : null}
          </TabsPanel>
          <TabsPanel value="insights" className="pt-4">
            {tab === "insights" ? (
              <HcInsightsTab workspaceId={workspaceId} />
            ) : null}
          </TabsPanel>
          <TabsPanel value="freshness" className="pt-4">
            {tab === "freshness" ? (
              <HcFreshnessTab workspaceId={workspaceId} />
            ) : null}
          </TabsPanel>
          <TabsPanel value="settings" className="pt-4">
            {tab === "settings" ? (
              <HcSettingsTab workspaceId={workspaceId} />
            ) : null}
          </TabsPanel>
        </Tabs>
      </div>
    </PageFrame>
  );
}
