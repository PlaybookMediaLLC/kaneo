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

function ReopenPolicySection({
  workspaceId,
  disabled,
}: {
  workspaceId: string;
  disabled: boolean;
}) {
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
      const res = await client["quills"][":workspaceId"]["support"][
        "reopen-policy"
      ].$get({ param: { workspaceId } });
      return res.ok ? res.json() : null;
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
  if (!reopen.data) return null;
  const windowLabel = t("settings-conversations.general.reopenWindowDays", {
    defaultValue: "Reopen window (days)",
  });
  const modeLabel = t("settings-conversations.general.afterWindowAction", {
    defaultValue: "Closed-thread reply handling",
  });
  return (
    <SettingsSection
      title={t("settings-conversations.general.reopenTitle", {
        defaultValue: "Reopen & auto-close policy",
      })}
    >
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
          description={t(
            "settings-conversations.general.reopenWindowDaysText",
            {
              defaultValue:
                "Replies within this window reopen the resolved thread; later replies spawn a linked follow-up.",
            },
          )}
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

function NotificationDefaultsSection({
  workspaceId,
  disabled,
}: {
  workspaceId: string;
  disabled: boolean;
}) {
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
      const res = await client["quills"][":workspaceId"]["settings"][
        "notification-defaults"
      ].$get({ param: { workspaceId } });
      return res.ok ? res.json() : null;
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
  if (!notifDefaults.data) return null;
  const digestLabel = t("settings-conversations.general.defaultDigest", {
    defaultValue: "Default teammate email digest",
  });
  return (
    <SettingsSection
      title={t("settings-conversations.general.notifDefaultsTitle", {
        defaultValue: "Workspace notification defaults",
      })}
    >
      <SettingsCard>
        <SettingsRow
          title={digestLabel}
          description={t("settings-conversations.general.defaultDigestText", {
            defaultValue:
              "Applies to teammates who have not customized their digest schedule. Urgent alerts still send immediately.",
          })}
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

/** Reopen window policy (#311) and workspace notification defaults (#321). */
export function ReopenAndNotificationsSection({
  workspaceId,
  disabled,
}: {
  workspaceId: string;
  disabled: boolean;
}) {
  return (
    <>
      <ReopenPolicySection workspaceId={workspaceId} disabled={disabled} />
      <NotificationDefaultsSection
        workspaceId={workspaceId}
        disabled={disabled}
      />
    </>
  );
}
