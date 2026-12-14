import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { SettingsCard, SettingsRow, Switch } from "../../../ui/upstream";
import type { GetVoiceConfigResponse } from "../channel-types";
import { VoiceCredentialsFields } from "./voice-credentials-fields";
import { VoiceProviderFields } from "./voice-provider-fields";
import { WebhookUrlField } from "./webhook-url-field";

const voiceConfigSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(["twilio", "sip", "webrtc"]),
  phoneNumber: z.string(),
  sipDomain: z.string(),
  handoffNumber: z.string(),
  greetingText: z.string().trim().min(1).max(2000),
  accountSid: z.string(),
  authToken: z.string(),
  apiKey: z.string(),
});

export type VoiceConfigValues = z.infer<typeof voiceConfigSchema>;

function toFormValues(config: GetVoiceConfigResponse): VoiceConfigValues {
  return {
    enabled: config.enabled,
    provider: config.provider,
    phoneNumber: config.phoneNumber ?? "",
    sipDomain: config.sipDomain ?? "",
    handoffNumber: config.handoffNumber ?? "",
    greetingText: config.greetingText,
    accountSid: "",
    authToken: "",
    apiKey: "",
  };
}

const VOICE_STRING_FIELDS = [
  "phoneNumber",
  "sipDomain",
  "handoffNumber",
  "greetingText",
  "accountSid",
  "authToken",
  "apiKey",
] as const;

function applyVoicePatch(
  form: UseFormReturn<VoiceConfigValues>,
  patch: Partial<VoiceConfigValues>,
) {
  if (patch.enabled !== undefined)
    form.setValue("enabled", patch.enabled, { shouldDirty: true });
  if (patch.provider !== undefined)
    form.setValue("provider", patch.provider, { shouldDirty: true });
  for (const field of VOICE_STRING_FIELDS) {
    const value = patch[field];
    if (value !== undefined) form.setValue(field, value, { shouldDirty: true });
  }
}

export interface VoiceConfigFormProps {
  config: GetVoiceConfigResponse;
  canManage: boolean;
  onSubmit: (values: VoiceConfigValues) => Promise<PortalProblem | void>;
}

export function VoiceConfigForm({
  config,
  canManage,
  onSubmit,
}: VoiceConfigFormProps) {
  const { t } = useTranslation("quills");
  const initial = toFormValues(config);

  return (
    <PortalForm
      schema={voiceConfigSchema}
      defaultValues={initial}
      values={initial}
      submitKey="channels-admin.common.save"
      className="max-w-none gap-4 py-0 [&_button[type=submit]]:self-end"
      onSubmit={onSubmit}
    >
      {(form) => {
        const values = form.watch();
        const disabled = !canManage || form.formState.isSubmitting;
        return (
          <SettingsCard>
            <SettingsRow
              title={t("channels-admin.voice.enabledLabel")}
              description={t("channels-admin.voice.enabledDescription")}
            >
              <Switch
                aria-label={t("channels-admin.voice.enabledLabel")}
                checked={values.enabled}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  form.setValue("enabled", checked, { shouldDirty: true })
                }
              />
            </SettingsRow>
            <VoiceProviderFields
              values={{
                provider: values.provider,
                phoneNumber: values.phoneNumber,
                sipDomain: values.sipDomain,
                handoffNumber: values.handoffNumber,
                greetingText: values.greetingText,
              }}
              errors={{
                phoneNumber: form.formState.errors.phoneNumber?.message,
                greetingText: form.formState.errors.greetingText?.message,
              }}
              disabled={disabled}
              onChange={(next) => applyVoicePatch(form, next)}
            />
            <VoiceCredentialsFields
              hasCredentials={config.hasCredentials}
              values={{
                accountSid: values.accountSid,
                authToken: values.authToken,
                apiKey: values.apiKey,
              }}
              disabled={disabled}
              onChange={(next) => applyVoicePatch(form, next)}
            />
            <div className="p-4">
              <WebhookUrlField path={config.webhookUrl} />
            </div>
          </SettingsCard>
        );
      }}
    </PortalForm>
  );
}
