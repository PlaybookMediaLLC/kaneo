import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Input, Label, StatusBadge } from "../../../ui/upstream";

export interface VoiceCredentialsValues {
  accountSid: string;
  authToken: string;
  apiKey: string;
}

export interface VoiceCredentialsFieldsProps {
  hasCredentials: boolean;
  values: VoiceCredentialsValues;
  disabled: boolean;
  onChange: (next: VoiceCredentialsValues) => void;
}

export function VoiceCredentialsFields({
  hasCredentials,
  values,
  disabled,
  onChange,
}: VoiceCredentialsFieldsProps) {
  const { t } = useTranslation("quills");
  const id = useId();

  return (
    <div className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {t("channels-admin.voice.credentialsTitle")}
        </p>
        <StatusBadge tone={hasCredentials ? "success" : "neutral"}>
          {hasCredentials
            ? t("channels-admin.common.credentialsConfigured")
            : t("channels-admin.common.credentialsMissing")}
        </StatusBadge>
      </div>
      <p className="text-xs text-muted-foreground">
        {t("channels-admin.common.credentialsWriteOnlyHint")}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-sid`}>
            {t("channels-admin.voice.accountSidLabel")}
          </Label>
          <Input
            id={`${id}-sid`}
            autoComplete="off"
            disabled={disabled}
            value={values.accountSid}
            placeholder={t("channels-admin.voice.accountSidPlaceholder")}
            onChange={(e) =>
              onChange({ ...values, accountSid: e.target.value })
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-auth`}>
            {t("channels-admin.voice.authTokenLabel")}
          </Label>
          <Input
            id={`${id}-auth`}
            type="password"
            autoComplete="new-password"
            disabled={disabled}
            value={values.authToken}
            placeholder={t("channels-admin.voice.authTokenPlaceholder")}
            onChange={(e) => onChange({ ...values, authToken: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-key`}>
            {t("channels-admin.voice.apiKeyLabel")}
          </Label>
          <Input
            id={`${id}-key`}
            type="password"
            autoComplete="new-password"
            disabled={disabled}
            value={values.apiKey}
            placeholder={t("channels-admin.voice.apiKeyPlaceholder")}
            onChange={(e) => onChange({ ...values, apiKey: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
