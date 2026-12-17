import { useTranslation } from "react-i18next";
import { teamHref } from "../../../team/team-href";
import { useSetEmailAutoAck } from "../../../hooks/team/use-set-email-auto-ack";
import { useTeamRuntime } from "../../../team/runtime";
import { SettingSwitchRow } from "../../../ui/setting-switch-row";

export type AutoAckToggleProps = { workspaceId: string; autoAck: boolean };
export function AutoAckToggle({ workspaceId, autoAck }: AutoAckToggleProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const locked = !team.permissions.manageSettings;
  const setAutoAck = useSetEmailAutoAck(team.viewer);
  const param = { workspaceId };
  return (
    <>
      <SettingSwitchRow
        title={t("settings-conversations.general.autoAck")}
        description={t("settings-conversations.general.autoAckText")}
        checked={autoAck}
        disabled={locked}
        onCheckedChange={async (enabled) => {
          await setAutoAck.mutateAsync({ param, json: { enabled } });
        }}
      />
      {!locked && (
        <div className="px-4 pb-3 text-sm">
          <a
            className="underline"
            href={teamHref(
              workspaceId,
              "/settings/conversations/email#auto-ack",
            )}
          >
            {t("settings-conversations.email.autoAck.configure")}
          </a>
        </div>
      )}
    </>
  );
}
