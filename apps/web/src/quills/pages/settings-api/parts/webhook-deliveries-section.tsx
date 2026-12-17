import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { Button, SettingsSection } from "../../../ui/upstream";
import { WebhookManagement } from "./webhook-management";
export interface WebhookDeliveriesSectionProps {
  workspaceId: string;
  disabled?: boolean;
}
export function WebhookDeliveriesSection({
  workspaceId,
  disabled,
}: WebhookDeliveriesSectionProps) {
  const { t } = useTranslation("quills");
  const [loaded, setLoaded] = useState(false);
  const team = useTeamRuntime();
  if (
    !team.permissions.manageSettings ||
    team.permissionsLoading ||
    workspaceId !== team.workspaceId
  )
    return null;
  return (
    <SettingsSection
      title={t("settings-connections.api.webhooks.title")}
      description={t("settings-connections.api.webhooks.text")}
    >
      {loaded && !disabled ? (
        <WebhookManagement
          workspaceId={workspaceId}
          key={JSON.stringify([workspaceId, team.viewer.id])}
        />
      ) : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => setLoaded(true)}
        >
          {t("settings-connections.api.webhooks.load")}
        </Button>
      )}
    </SettingsSection>
  );
}
