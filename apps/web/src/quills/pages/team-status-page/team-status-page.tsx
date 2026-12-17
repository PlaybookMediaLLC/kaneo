import { useTeamRuntime } from "../../team/runtime";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ListHeader } from "../../ui/inbox/list-header";
import { PageFrame } from "../../ui/page-frame";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../ui/upstream";
import { StatusComponentsTab } from "./parts/status-components-tab";
import { StatusIncidentsTab } from "./parts/status-incidents-tab";
import { StatusSettingsTab } from "./parts/status-settings-tab";
import { StatusSubscribersTab } from "./parts/status-subscribers-tab";

type StatusConsoleTab = "incidents" | "components" | "subscribers" | "settings";

export interface TeamStatusPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function TeamStatusPage({ workspaceId, search }: TeamStatusPageProps) {
  const { t } = useTranslation("quills");
  const { permissions } = useTeamRuntime();
  const [tab, setTab] = useState<StatusConsoleTab>("incidents");

  return (
    <PageFrame
      titleKey="content-admin.status.title"
      variant="app"
      landmark={false}
    >
      <ListHeader title={t("content-admin.status.title")} />
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as StatusConsoleTab)}
        >
          <TabsList>
            <TabsTab value="incidents">
              {t("content-admin.status.tabs.incidents")}
            </TabsTab>
            <TabsTab value="components">
              {t("content-admin.status.tabs.components")}
            </TabsTab>
            <TabsTab value="subscribers">
              {t("content-admin.status.tabs.subscribers")}
            </TabsTab>
            <TabsTab value="settings">
              {t("content-admin.status.tabs.settings")}
            </TabsTab>
          </TabsList>

          <TabsPanel value="incidents" className="pt-4">
            {tab === "incidents" ? (
              <StatusIncidentsTab
                workspaceId={workspaceId}
                compose={permissions.create && search?.new === true}
              />
            ) : null}
          </TabsPanel>
          <TabsPanel value="components" className="pt-4">
            {tab === "components" ? (
              <StatusComponentsTab workspaceId={workspaceId} />
            ) : null}
          </TabsPanel>
          <TabsPanel value="subscribers" className="pt-4">
            {tab === "subscribers" ? (
              <StatusSubscribersTab workspaceId={workspaceId} />
            ) : null}
          </TabsPanel>
          <TabsPanel value="settings" className="pt-4">
            {tab === "settings" ? (
              <StatusSettingsTab workspaceId={workspaceId} />
            ) : null}
          </TabsPanel>
        </Tabs>
      </div>
    </PageFrame>
  );
}
