import { useTranslation } from "react-i18next";
import { useGetCsatSettings } from "../../../hooks/team/use-get-csat-settings";
import { useSetCsatSettings } from "../../../hooks/team/use-set-csat-settings";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { SettingSwitchRow } from "../../../ui/setting-switch-row";
import { SettingsCard, toast } from "../../../ui/upstream";
import { CsatThresholdControls } from "./csat-threshold-controls";

export interface CsatRequestsProps {
  workspaceId: string;
}

export function CsatRequests({ workspaceId }: CsatRequestsProps) {
  const { t } = useTranslation("quills");
  const { viewer, permissions } = useTeamRuntime();
  const query = useGetCsatSettings(
    { param: { workspaceId: permissions.manageSettings ? workspaceId : "" } },
    viewer,
  );
  const save = useSetCsatSettings(viewer);
  const current = query.data;
  if (!permissions.manageSettings) return null;

  const patch = async (next: Record<string, unknown>) => {
    if (!current) return;
    try {
      await save.mutateAsync({
        param: { workspaceId },
        json: { ...current, ...next },
      });
    } catch {
      toast.error(t("insights.csat.saveFailed"));
    }
  };

  return (
    <TeamStateView
      loading={query.isPending}
      problem={query.error}
      onRetry={() => void query.refetch()}
    >
      {current && (
        <SettingsCard>
          <SettingSwitchRow
            title={t("insights.csat.enable")}
            description={t("insights.csat.enableText")}
            checked={current.enabled}
            onCheckedChange={(enabled) => patch({ enabled })}
          />
          {current.enabled ? (
            <CsatThresholdControls current={current} onPatch={patch} />
          ) : null}
        </SettingsCard>
      )}
    </TeamStateView>
  );
}
