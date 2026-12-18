import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Field,
  FieldLabel,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
} from "../../../ui/upstream";
import {
  ASSISTANT_CHANNEL_MODES,
  CHANNEL_COPY_KEYS,
  CHANNEL_MODE_LABEL_KEYS,
} from "../guardrails-channels";
import type {
  AssistantChannelConfig,
  AssistantChannelMode,
} from "../guardrails.type";

export interface ChannelRowProps {
  config: AssistantChannelConfig;
  canManage: boolean;
  evalPassed: boolean;
  saving: boolean;
  onSave: (next: AssistantChannelConfig) => Promise<void>;
}

export function ChannelRow({
  config,
  canManage,
  evalPassed,
  saving,
  onSave,
}: ChannelRowProps) {
  const { t } = useTranslation("quills");
  const [mode, setMode] = useState<AssistantChannelMode>(config.mode);
  const [threshold, setThreshold] = useState<number>(
    config.confidenceThreshold,
  );

  useEffect(() => {
    setMode(config.mode);
    setThreshold(config.confidenceThreshold);
  }, [config.mode, config.confidenceThreshold]);

  const dirty =
    mode !== config.mode ||
    Math.abs(threshold - config.confidenceThreshold) > 0.001;
  const percent = Math.round(threshold * 100);
  const copy = CHANNEL_COPY_KEYS[config.channel];
  const channelTitle = t(copy.title);
  const modeOptions = ASSISTANT_CHANNEL_MODES.map((value) => ({
    value,
    label: t(CHANNEL_MODE_LABEL_KEYS[value]),
  }));

  return (
    <div className="space-y-3 px-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium">{channelTitle}</p>
          <p className="text-xs text-muted-foreground">{t(copy.description)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            items={modeOptions}
            value={mode}
            disabled={!canManage || saving}
            onValueChange={(value) => {
              if (value === "off" || value === "draft" || value === "auto") {
                setMode(value);
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-40"
              aria-label={`${channelTitle} ${t("ai-studio.guardrails.channels.mode")}`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {modeOptions.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    disabled={option.value === "auto" && !evalPassed}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            variant={dirty ? "default" : "outline"}
            disabled={!canManage || !dirty || saving}
            onClick={() =>
              void onSave({
                channel: config.channel,
                mode,
                confidenceThreshold: Number(threshold.toFixed(2)),
              })
            }
          >
            {saving ? t("ai-studio.common.saving") : t("ai-studio.common.save")}
          </Button>
        </div>
      </div>
      <Field className="gap-1">
        <div className="flex w-full items-center justify-between text-xs">
          <FieldLabel className="text-xs font-normal">
            {t("ai-studio.guardrails.channels.confidence")}
          </FieldLabel>
          <span className="font-mono font-medium tabular-nums">
            {t("ai-studio.guardrails.channels.confidenceValue", { percent })}
          </span>
        </div>
        <Slider
          min={0.5}
          max={0.99}
          step={0.01}
          largeStep={0.05}
          thumbAlignment="center"
          disabled={!canManage || saving}
          value={threshold}
          onValueChange={(value) =>
            setThreshold(Array.isArray(value) ? (value[0] ?? threshold) : value)
          }
        />
        <p className="text-xs text-muted-foreground">
          {t("ai-studio.guardrails.channels.confidenceHelp")}
        </p>
      </Field>
    </div>
  );
}
