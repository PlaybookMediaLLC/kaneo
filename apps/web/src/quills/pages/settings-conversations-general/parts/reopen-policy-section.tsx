import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import { SettingSelect } from "../../../ui/setting-select";
import {
  Input,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  toast,
} from "../../../ui/upstream";

export interface ReopenPolicySectionProps {
  workspaceId: string;
  disabled: boolean;
}

export function ReopenPolicySection({
  workspaceId,
  disabled,
}: ReopenPolicySectionProps) {
  const { t } = useTranslation("quills");
  const qc = useQueryClient();
  const reopenKey = [
    "quills",
    workspaceId,
    "support",
    "reopen-policy",
  ] as const;
  const reopen = useQuery({
    queryKey: reopenKey,
    queryFn: async () => {
      try {
        const res = await client["quills"][":workspaceId"]["support"][
          "reopen-policy"
        ].$get({ param: { workspaceId } });
        return res.ok ? res.json() : null;
      } catch {
        return null;
      }
    },
  });
  const saveReopen = async (patch: {
    mode?: "always" | "within_days" | "never_link_new";
    windowDays?: number;
    autoCloseAfterDays?: number;
  }) => {
    if (!reopen.data) return;
    const res = await client["quills"][":workspaceId"]["support"][
      "reopen-policy"
    ].$put({
      param: { workspaceId },
      json: { ...reopen.data, ...patch },
    });
    if (!res.ok) return void toast.error("Could not update reopen policy.");
    await qc.invalidateQueries({ queryKey: reopenKey });
  };
  if (!reopen.data?.mode) return null;
  const windowLabel = t("settings-conversations.general.reopenWindowDays");
  const modeLabel = t("settings-conversations.general.afterWindowAction");
  return (
    <SettingsSection title={t("settings-conversations.general.reopenTitle")}>
      <SettingsCard>
        <SettingsRow title={modeLabel}>
          <SettingSelect
            label={modeLabel}
            value={reopen.data.mode}
            disabled={disabled}
            options={[
              {
                value: "within_days",
                label: "Reopen within window, else follow-up",
              },
              { value: "always", label: "Always reopen thread" },
              {
                value: "never_link_new",
                label: "Always create linked follow-up",
              },
            ]}
            onValueChange={(next) =>
              saveReopen({
                mode: next as "always" | "within_days" | "never_link_new",
              })
            }
          />
        </SettingsRow>
        <SettingsRow
          title={windowLabel}
          description={t("settings-conversations.general.reopenWindowDaysText")}
        >
          <Input
            type="number"
            aria-label={windowLabel}
            min={1}
            max={90}
            className="w-24"
            disabled={disabled}
            key={reopen.data.windowDays}
            defaultValue={reopen.data.windowDays}
            onBlur={(e) => {
              const raw = Number(e.target.value);
              const days = Number.isFinite(raw)
                ? Math.min(90, Math.max(1, Math.round(raw)))
                : reopen.data!.windowDays;
              if (days !== reopen.data!.windowDays) {
                void saveReopen({ windowDays: days });
              }
            }}
          />
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  );
}
