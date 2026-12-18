import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Input, Label, StatusBadge, Switch } from "../../../ui/upstream";
import type {
  MessagingChannelSpec,
  NonSecretFieldKey,
  SecretFieldKey,
} from "../channel-helpers";

export type NonSecretState = Record<NonSecretFieldKey, string>;
export type SecretState = Record<SecretFieldKey, string>;

export interface MessagingChannelDialogFieldsProps {
  spec: MessagingChannelSpec;
  hasCredentials: boolean;
  enabled: boolean;
  nonSecrets: NonSecretState;
  secrets: SecretState;
  disabled: boolean;
  validationError: string | null;
  onEnabledChange: (enabled: boolean) => void;
  onNonSecretChange: (key: NonSecretFieldKey, value: string) => void;
  onSecretChange: (key: SecretFieldKey, value: string) => void;
}

export function MessagingChannelDialogFields({
  spec,
  hasCredentials,
  enabled,
  nonSecrets,
  secrets,
  disabled,
  validationError,
  onEnabledChange,
  onNonSecretChange,
  onSecretChange,
}: MessagingChannelDialogFieldsProps) {
  const { t } = useTranslation("quills");
  const id = useId();

  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
        <div>
          <p className="text-sm font-medium">
            {t("channels-admin.messaging.dialog.enabledLabel")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("channels-admin.messaging.dialog.enabledDescription")}
          </p>
        </div>
        <Switch
          aria-label={t("channels-admin.messaging.dialog.enabledLabel")}
          checked={enabled}
          disabled={disabled}
          onCheckedChange={onEnabledChange}
        />
      </div>

      {spec.nonSecretFields.map((field) => (
        <div key={field.key} className="space-y-1.5">
          <Label htmlFor={`${id}-${field.key}`}>{t(field.labelKey)}</Label>
          <Input
            id={`${id}-${field.key}`}
            disabled={disabled}
            value={nonSecrets[field.key]}
            placeholder={t(field.placeholderKey)}
            onChange={(e) => onNonSecretChange(field.key, e.target.value)}
          />
        </div>
      ))}

      <div className="space-y-3 border-t border-border pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {t("channels-admin.common.credentialsWriteOnlyHint")}
          </p>
          <StatusBadge tone={hasCredentials ? "success" : "neutral"}>
            {hasCredentials
              ? t("channels-admin.common.credentialsConfigured")
              : t("channels-admin.common.credentialsMissing")}
          </StatusBadge>
        </div>
        {spec.secretFields.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <Label htmlFor={`${id}-${field.key}`}>{t(field.labelKey)}</Label>
            <Input
              id={`${id}-${field.key}`}
              type="password"
              autoComplete="new-password"
              disabled={disabled}
              value={secrets[field.key]}
              placeholder={t(field.placeholderKey)}
              onChange={(e) => onSecretChange(field.key, e.target.value)}
            />
          </div>
        ))}
        {validationError ? (
          <p className="text-xs text-destructive">{validationError}</p>
        ) : null}
      </div>
    </>
  );
}
