import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import { SettingSelect } from "../../../ui/setting-select";
import {
  SettingsCard,
  SettingsRow,
  SettingsSection,
  toast,
} from "../../../ui/upstream";

export interface NotificationDefaultsSectionProps {
  workspaceId: string;
  disabled: boolean;
}

export function NotificationDefaultsSection({
  workspaceId,
  disabled,
}: NotificationDefaultsSectionProps) {
  const { t } = useTranslation("quills");
  const qc = useQueryClient();
  const notifKey = [
    "quills",
    workspaceId,
    "settings",
    "notification-defaults",
  ] as const;
  const notifDefaults = useQuery({
    queryKey: notifKey,
    queryFn: async () => {
      try {
        const res = await client["quills"][":workspaceId"]["settings"][
          "notification-defaults"
        ].$get({ param: { workspaceId } });
        return res.ok ? res.json() : null;
      } catch {
        return null;
      }
    },
  });
  const saveNotif = async (digestFrequency: "off" | "hourly" | "daily") => {
    const res = await client["quills"][":workspaceId"]["settings"][
      "notification-defaults"
    ].$put({
      param: { workspaceId },
      json: {
        digestFrequency,
        matrix: notifDefaults.data?.matrix ?? [],
      },
    });
    if (!res.ok) {
      toast.error("Could not update notification defaults.");
      return;
    }
    await qc.invalidateQueries({ queryKey: notifKey });
  };
  if (!notifDefaults.data?.digestFrequency) return null;
  const digestLabel = t("settings-conversations.general.defaultDigest");
  return (
    <SettingsSection
      title={t("settings-conversations.general.notifDefaultsTitle")}
    >
      <SettingsCard>
        <SettingsRow
          title={digestLabel}
          description={t("settings-conversations.general.defaultDigestText")}
        >
          <SettingSelect
            label={digestLabel}
            value={notifDefaults.data.digestFrequency}
            disabled={disabled}
            options={[
              { value: "off", label: "Instant (off)" },
              { value: "hourly", label: "Hourly digest" },
              { value: "daily", label: "Daily digest" },
            ]}
            onValueChange={(next) =>
              saveNotif(next as "off" | "hourly" | "daily")
            }
          />
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  );
}
