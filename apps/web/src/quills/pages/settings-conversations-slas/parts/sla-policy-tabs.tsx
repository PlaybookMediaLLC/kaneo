import { Clock } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  SettingsCard,
  SettingsEmpty,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from "../../../ui/upstream";
import { SlaPolicyRow } from "../sla-policy-row";
import type { SlaPolicy } from "../sla-types";

export interface SlaPolicyTabsProps {
  activePolicies: readonly SlaPolicy[];
  archivedPolicies: readonly SlaPolicy[];
  canManage: boolean;
  restoring: boolean;
  onEdit: (policy: SlaPolicy) => void;
  onArchive: (policy: SlaPolicy) => void;
  onRestore: (policy: SlaPolicy) => void;
}

export function SlaPolicyTabs({
  activePolicies,
  archivedPolicies,
  canManage,
  restoring,
  onEdit,
  onArchive,
  onRestore,
}: SlaPolicyTabsProps) {
  const { t } = useTranslation("quills");
  const [tab, setTab] = useState<"active" | "archived">("active");
  const renderList = (items: readonly SlaPolicy[], archived: boolean) => (
    <SettingsCard>
      {items.length === 0 ? (
        <SettingsEmpty
          icon={<Clock />}
          title={t(
            archived
              ? "support-ops.slas.emptyArchivedTitle"
              : "support-ops.slas.emptyActiveTitle",
          )}
          description={t(
            archived
              ? "support-ops.slas.emptyArchivedDescription"
              : "support-ops.slas.emptyActiveDescription",
          )}
        />
      ) : (
        items.map((policy) => (
          <SlaPolicyRow
            key={policy.id}
            policy={policy}
            canManage={canManage}
            restoring={restoring}
            onEdit={onEdit}
            onArchive={onArchive}
            onRestore={onRestore}
          />
        ))
      )}
    </SettingsCard>
  );

  return (
    <Tabs
      value={tab}
      onValueChange={(next) => setTab(next as "active" | "archived")}
    >
      <TabsList>
        <TabsTab value="active">
          {t("support-ops.slas.tabs.active", { count: activePolicies.length })}
        </TabsTab>
        <TabsTab value="archived">
          {t("support-ops.slas.tabs.archived", {
            count: archivedPolicies.length,
          })}
        </TabsTab>
      </TabsList>
      <TabsPanel value="active" className="pt-3">
        {renderList(activePolicies, false)}
      </TabsPanel>
      <TabsPanel value="archived" className="pt-3">
        {renderList(archivedPolicies, true)}
      </TabsPanel>
    </Tabs>
  );
}
