import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../../ui/upstream";
import {
  VOICE_PROVIDER_LABEL_KEYS,
  VOICE_PROVIDER_OPTIONS,
} from "../channel-helpers";
import type { VoiceProvider } from "../channel-types";

export interface VoiceProviderValues {
  provider: VoiceProvider;
  phoneNumber: string;
  sipDomain: string;
  handoffNumber: string;
  greetingText: string;
}

export interface VoiceProviderErrors {
  phoneNumber?: string;
  greetingText?: string;
}

export interface VoiceProviderFieldsProps {
  values: VoiceProviderValues;
  errors?: VoiceProviderErrors;
  disabled: boolean;
  onChange: (next: VoiceProviderValues) => void;
}

export function VoiceProviderFields({
  values,
  errors,
  disabled,
  onChange,
}: VoiceProviderFieldsProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const providerOptions = VOICE_PROVIDER_OPTIONS.map((value) => ({
    value,
    label: t(VOICE_PROVIDER_LABEL_KEYS[value]),
  }));

  return (
    <>
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-provider`}>
            {t("channels-admin.voice.providerLabel")}
          </Label>
          <Select
            items={providerOptions}
            value={values.provider}
            disabled={disabled}
            onValueChange={(value) => {
              if (value)
                onChange({ ...values, provider: value as VoiceProvider });
            }}
          >
            <SelectTrigger id={`${id}-provider`} size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {providerOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-phone`}>
            {t("channels-admin.voice.phoneNumberLabel")}
          </Label>
          <Input
            id={`${id}-phone`}
            disabled={disabled}
            aria-invalid={Boolean(errors?.phoneNumber)}
            value={values.phoneNumber}
            placeholder={t("channels-admin.voice.phoneNumberPlaceholder")}
            onChange={(e) =>
              onChange({ ...values, phoneNumber: e.target.value })
            }
          />
          {errors?.phoneNumber ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.phoneNumber}
            </p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-sip`}>
            {t("channels-admin.voice.sipDomainLabel")}
          </Label>
          <Input
            id={`${id}-sip`}
            disabled={disabled}
            value={values.sipDomain}
            placeholder={t("channels-admin.voice.sipDomainPlaceholder")}
            onChange={(e) => onChange({ ...values, sipDomain: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-handoff`}>
            {t("channels-admin.voice.handoffNumberLabel")}
          </Label>
          <Input
            id={`${id}-handoff`}
            disabled={disabled}
            value={values.handoffNumber}
            placeholder={t("channels-admin.voice.handoffNumberPlaceholder")}
            onChange={(e) =>
              onChange({ ...values, handoffNumber: e.target.value })
            }
          />
          <p className="text-xs text-muted-foreground">
            {t("channels-admin.voice.handoffNumberHelp")}
          </p>
        </div>
      </div>
      <div className="space-y-1.5 p-4">
        <Label htmlFor={`${id}-greeting`}>
          {t("channels-admin.voice.greetingLabel")}
        </Label>
        <Textarea
          id={`${id}-greeting`}
          rows={3}
          disabled={disabled}
          aria-invalid={Boolean(errors?.greetingText)}
          value={values.greetingText}
          placeholder={t("channels-admin.voice.greetingPlaceholder")}
          onChange={(e) =>
            onChange({ ...values, greetingText: e.target.value })
          }
        />
        {errors?.greetingText ? (
          <p role="alert" className="text-xs text-destructive">
            {errors.greetingText}
          </p>
        ) : null}
      </div>
    </>
  );
}
