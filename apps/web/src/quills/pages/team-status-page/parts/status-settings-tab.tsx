import { useTranslation } from "react-i18next";
import { useGetStatusSettings } from "../../../hooks/team/use-get-status-settings";
import { useUpdateStatusSettings } from "../../../hooks/team/use-update-status-settings";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { toast } from "../../../ui/upstream";
import { statusMutationErrorKey } from "../status-labels";
import { StatusSettingsCard } from "./status-settings-card";

export interface StatusSettingsTabProps {
  workspaceId: string;
}

export function StatusSettingsTab({ workspaceId }: StatusSettingsTabProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const settings = useGetStatusSettings({ param: { workspaceId } }, viewer);
  const updateSettings = useUpdateStatusSettings(viewer);

  return (
    <TeamStateView
      loading={settings.isLoading}
      problem={settings.error ?? null}
      onRetry={() => void settings.refetch()}
    >
      {settings.data ? (
        <StatusSettingsCard
          key={`${settings.data.enabled}:${settings.data.audience}`}
          settings={settings.data}
          busy={updateSettings.isPending}
          onSave={async (json) => {
            try {
              await updateSettings.mutateAsync({
                param: { workspaceId },
                json,
              });
              toast.success(t("content-admin.status.settings.saved"));
            } catch (err) {
              toast.error(
                t(
                  statusMutationErrorKey(
                    err,
                    "content-admin.common.saveFailed",
                  ),
                ),
              );
            }
          }}
        />
      ) : null}
    </TeamStateView>
  );
}
