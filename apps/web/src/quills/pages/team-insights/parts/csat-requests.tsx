import { useTranslation } from "react-i18next";
import { useGetCsatSettings } from "../../../hooks/team/use-get-csat-settings";
import { useSetCsatSettings } from "../../../hooks/team/use-set-csat-settings";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { SettingSwitchRow } from "../../../ui/setting-switch-row";
import { SettingsCard } from "../../../ui/upstream";

export type CsatRequestsProps = { workspaceId: string };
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
            onCheckedChange={async (enabled) => {
              await save.mutateAsync({
                param: { workspaceId },
                json: { ...current, enabled },
              });
            }}
          />
        </SettingsCard>
      )}
    </TeamStateView>
  );
}
