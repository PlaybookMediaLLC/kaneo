import { useTranslation } from "react-i18next";
import {
  Checkbox,
  Field,
  FieldLabel,
  Input,
  Label,
  Textarea,
} from "../../ui/upstream";
import { clampNumber, QA_CHANNEL_KEY, QA_CHANNELS } from "./qa-constants";
import { QaScorecardToggles } from "./qa-scorecard-toggles";
import type { ScorecardFormDraft } from "./qa-types";

export interface QaScorecardMetaFieldsProps {
  id: string;
  draft: ScorecardFormDraft;
  nameError?: string;
  onChange: (patch: Partial<ScorecardFormDraft>) => void;
}

export function QaScorecardMetaFields({
  id,
  draft,
  nameError,
  onChange,
}: QaScorecardMetaFieldsProps) {
  const { t } = useTranslation("quills");
  const toggleChannel = (channel: string, checked: boolean) => {
    const next = checked
      ? [...draft.channels, channel]
      : draft.channels.filter((c) => c !== channel);
    onChange({ channels: next });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <Field invalid={Boolean(nameError)}>
          <FieldLabel htmlFor={`${id}-name`}>
            {t("qa-releases.qa.scorecardDialog.nameLabel")}
          </FieldLabel>
          <Input
            id={`${id}-name`}
            maxLength={120}
            aria-invalid={Boolean(nameError)}
            placeholder={t("qa-releases.qa.scorecardDialog.namePlaceholder")}
            value={draft.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
          {nameError ? (
            <p role="alert" className="text-xs text-destructive">
              {nameError}
            </p>
          ) : null}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-threshold`}>
            {t("qa-releases.qa.scorecardDialog.passThresholdLabel")}
          </FieldLabel>
          <Input
            id={`${id}-threshold`}
            type="number"
            min={0}
            max={100}
            value={draft.passThreshold}
            onChange={(e) =>
              onChange({
                passThreshold: clampNumber(Number(e.target.value), 0, 100),
              })
            }
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-description`}>
          {t("qa-releases.qa.scorecardDialog.descriptionLabel")}
        </FieldLabel>
        <Textarea
          id={`${id}-description`}
          rows={2}
          maxLength={1000}
          placeholder={t(
            "qa-releases.qa.scorecardDialog.descriptionPlaceholder",
          )}
          value={draft.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </Field>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          {t("qa-releases.qa.scorecardDialog.channelsLabel")}
        </p>
        <div className="flex flex-wrap gap-3">
          {QA_CHANNELS.map((channel) => (
            <div key={channel} className="flex items-center gap-1.5 text-xs">
              <Checkbox
                id={`${id}-channel-${channel}`}
                checked={draft.channels.includes(channel)}
                onCheckedChange={(checked) =>
                  toggleChannel(channel, checked === true)
                }
              />
              <Label
                htmlFor={`${id}-channel-${channel}`}
                className="cursor-pointer text-xs font-normal"
              >
                {t(QA_CHANNEL_KEY[channel])}
              </Label>
            </div>
          ))}
        </div>
      </div>
      <QaScorecardToggles
        id={id}
        autoGrade={draft.autoGrade}
        enabled={draft.enabled}
        onAutoGradeChange={(autoGrade) => onChange({ autoGrade })}
        onEnabledChange={(enabled) => onChange({ enabled })}
      />
    </div>
  );
}
