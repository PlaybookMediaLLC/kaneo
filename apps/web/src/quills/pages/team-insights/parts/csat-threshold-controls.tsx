import { useTranslation } from "react-i18next";
import { SettingSwitchRow } from "../../../ui/setting-switch-row";
import { Input, SettingsRow } from "../../../ui/upstream";

export interface CsatThresholdControlsProps {
  current: {
    samplingRate?: number;
    cooldownDays?: number;
    delayMinutes?: number;
    excludeTrivialUnderMessages?: number;
    lowScoreThreshold?: number;
    autoCreateFollowUpOnLow?: boolean;
  };
  onPatch: (next: Record<string, unknown>) => Promise<void>;
}

const NUMERIC_FIELDS = [
  {
    field: "samplingRate",
    titleKey: "insights.csat.samplingRate",
    descKey: "insights.csat.samplingRateText",
    min: 0,
    max: 100,
    defaultNum: 100,
    fallback: 100,
  },
  {
    field: "cooldownDays",
    titleKey: "insights.csat.cooldownDays",
    descKey: "insights.csat.cooldownDaysText",
    min: 0,
    max: 90,
    defaultNum: 14,
    fallback: 0,
  },
  {
    field: "delayMinutes",
    titleKey: "insights.csat.delayMinutes",
    descKey: "insights.csat.delayMinutesText",
    min: 0,
    max: 1440,
    defaultNum: 0,
    fallback: 0,
  },
  {
    field: "excludeTrivialUnderMessages",
    titleKey: "insights.csat.excludeTrivial",
    descKey: "insights.csat.excludeTrivialText",
    min: 0,
    max: 10,
    defaultNum: 2,
    fallback: 0,
  },
  {
    field: "lowScoreThreshold",
    titleKey: "insights.csat.lowScoreThreshold",
    descKey: "insights.csat.lowScoreThresholdText",
    min: 1,
    max: 3,
    defaultNum: 2,
    fallback: 2,
  },
] as const;

export function CsatThresholdControls({
  current,
  onPatch,
}: CsatThresholdControlsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      {NUMERIC_FIELDS.map((cfg) => {
        const title = t(cfg.titleKey);
        return (
          <SettingsRow
            key={cfg.field}
            title={title}
            description={t(cfg.descKey)}
          >
            <Input
              type="number"
              aria-label={title}
              min={cfg.min}
              max={cfg.max}
              className="w-24"
              defaultValue={current[cfg.field] ?? cfg.defaultNum}
              onBlur={(e) => {
                const raw = e.target.value.trim();
                const parsed =
                  raw === "" ? cfg.fallback : Math.round(Number(raw));
                const val = Number.isNaN(parsed)
                  ? cfg.fallback
                  : Math.min(cfg.max, Math.max(cfg.min, parsed));
                void onPatch({ [cfg.field]: val });
              }}
            />
          </SettingsRow>
        );
      })}
      <SettingSwitchRow
        title={t("insights.csat.autoFollowUp")}
        description={t("insights.csat.autoFollowUpText")}
        checked={current.autoCreateFollowUpOnLow ?? true}
        onCheckedChange={(autoCreateFollowUpOnLow) =>
          onPatch({ autoCreateFollowUpOnLow })
        }
      />
    </>
  );
}
