import { useTranslation } from "react-i18next";
import { useGetCsatSettings } from "../../../hooks/team/use-get-csat-settings";
import { useSetCsatSettings } from "../../../hooks/team/use-set-csat-settings";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { SettingSwitchRow } from "../../../ui/setting-switch-row";
import { Input, SettingsCard, SettingsRow, toast } from "../../../ui/upstream";

function CsatNumberRow({
  title,
  description,
  min,
  max,
  defaultValue,
  fallback,
  onSave,
}: {
  title: string;
  description: string;
  min: number;
  max: number;
  defaultValue: number;
  fallback: number;
  onSave: (value: number) => void;
}) {
  return (
    <SettingsRow title={title} description={description}>
      <Input
        type="number"
        aria-label={title}
        min={min}
        max={max}
        className="w-24"
        defaultValue={defaultValue}
        onBlur={(e) => {
          const raw = e.target.value.trim();
          const parsed = raw === "" ? fallback : Math.round(Number(raw));
          const val = Number.isNaN(parsed)
            ? fallback
            : Math.min(max, Math.max(min, parsed));
          onSave(val);
        }}
      />
    </SettingsRow>
  );
}

function CsatThresholdControls({
  current,
  onPatch,
}: {
  current: {
    samplingRate?: number;
    cooldownDays?: number;
    delayMinutes?: number;
    excludeTrivialUnderMessages?: number;
    lowScoreThreshold?: number;
    autoCreateFollowUpOnLow?: boolean;
  };
  onPatch: (next: Record<string, unknown>) => Promise<void>;
}) {
  const { t } = useTranslation("quills");
  return (
    <>
      <CsatNumberRow
        title={t("insights.csat.samplingRate", {
          defaultValue: "Sampling rate (%)",
        })}
        description={t("insights.csat.samplingRateText", {
          defaultValue:
            "Percentage of eligible closed conversations that receive a CSAT survey (0–100).",
        })}
        min={0}
        max={100}
        defaultValue={current.samplingRate ?? 100}
        fallback={100}
        onSave={(samplingRate) => void onPatch({ samplingRate })}
      />
      <CsatNumberRow
        title={t("insights.csat.cooldownDays", {
          defaultValue: "Customer cooldown (days)",
        })}
        description={t("insights.csat.cooldownDaysText", {
          defaultValue:
            "Minimum days between CSAT surveys sent to the same customer (0–90).",
        })}
        min={0}
        max={90}
        defaultValue={current.cooldownDays ?? 14}
        fallback={0}
        onSave={(cooldownDays) => void onPatch({ cooldownDays })}
      />
      <CsatNumberRow
        title={t("insights.csat.delayMinutes", {
          defaultValue: "Send delay (minutes)",
        })}
        description={t("insights.csat.delayMinutesText", {
          defaultValue:
            "Wait before emailing a CSAT survey after a conversation closes.",
        })}
        min={0}
        max={1440}
        defaultValue={current.delayMinutes ?? 0}
        fallback={0}
        onSave={(delayMinutes) => void onPatch({ delayMinutes })}
      />
      <CsatNumberRow
        title={t("insights.csat.excludeTrivial", {
          defaultValue: "Minimum messages",
        })}
        description={t("insights.csat.excludeTrivialText", {
          defaultValue:
            "Skip CSAT for trivial threads with fewer than this many messages (0–10).",
        })}
        min={0}
        max={10}
        defaultValue={current.excludeTrivialUnderMessages ?? 2}
        fallback={0}
        onSave={(excludeTrivialUnderMessages) =>
          void onPatch({ excludeTrivialUnderMessages })
        }
      />
      <CsatNumberRow
        title={t("insights.csat.lowScoreThreshold", {
          defaultValue: "Low-score threshold",
        })}
        description={t("insights.csat.lowScoreThresholdText", {
          defaultValue:
            "Ratings at or below this score trigger low-CSAT alerts and follow-up (1–3).",
        })}
        min={1}
        max={3}
        defaultValue={current.lowScoreThreshold ?? 2}
        fallback={2}
        onSave={(lowScoreThreshold) => void onPatch({ lowScoreThreshold })}
      />
      <SettingSwitchRow
        title={t("insights.csat.autoFollowUp", {
          defaultValue: "Auto-create follow-up ticket on low CSAT",
        })}
        description={t("insights.csat.autoFollowUpText", {
          defaultValue:
            "Automatically open a high-priority follow-up ticket when a customer submits a low rating.",
        })}
        checked={current.autoCreateFollowUpOnLow ?? true}
        onCheckedChange={(autoCreateFollowUpOnLow) =>
          onPatch({ autoCreateFollowUpOnLow })
        }
      />
    </>
  );
}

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

  const patch = async (next: Record<string, unknown>) => {
    if (!current) return;
    try {
      await save.mutateAsync({
        param: { workspaceId },
        json: { ...current, ...next },
      });
    } catch {
      toast.error(
        t("insights.csat.saveFailed", {
          defaultValue: "Could not save CSAT settings.",
        }),
      );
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
