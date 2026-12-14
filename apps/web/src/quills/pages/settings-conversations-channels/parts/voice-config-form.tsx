import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  GetVoiceConfigResponse,
  UpdateVoiceConfigRequest,
} from "../../../api/team/voice-channel";
import type { PortalProblem } from "../../../core/types";
import { useUpdateVoiceConfig } from "../../../hooks/team/use-voice-channel";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  SettingsCard,
  SettingsNote,
  SettingsRow,
  SettingsSection,
  Switch,
  toast,
} from "../../../ui/upstream";
import {
  VoiceCredentialsFields,
  type VoiceCredentialsValues,
} from "./voice-credentials-fields";
import {
  VoiceProviderFields,
  type VoiceProviderValues,
} from "./voice-provider-fields";
import { WebhookUrlField } from "./webhook-url-field";

const EMPTY_CREDS: VoiceCredentialsValues = {
  accountSid: "",
  authToken: "",
  apiKey: "",
};

function toProviderValues(config: GetVoiceConfigResponse): VoiceProviderValues {
  return {
    provider: config.provider,
    phoneNumber: config.phoneNumber ?? "",
    sipDomain: config.sipDomain ?? "",
    handoffNumber: config.handoffNumber ?? "",
    greetingText: config.greetingText,
  };
}

function buildPayload(
  enabled: boolean,
  fields: VoiceProviderValues,
  creds: VoiceCredentialsValues,
): UpdateVoiceConfigRequest["json"] {
  const payload: UpdateVoiceConfigRequest["json"] = {
    provider: fields.provider,
    enabled,
    phoneNumber: fields.phoneNumber.trim() || null,
    sipDomain: fields.sipDomain.trim() || null,
    handoffNumber: fields.handoffNumber.trim() || null,
  };
  const greeting = fields.greetingText.trim();
  if (greeting) payload.greetingText = greeting;
  if (creds.accountSid.trim()) payload.accountSid = creds.accountSid.trim();
  if (creds.authToken.trim()) payload.authToken = creds.authToken.trim();
  if (creds.apiKey.trim()) payload.apiKey = creds.apiKey.trim();
  return payload;
}

export interface VoiceConfigFormProps {
  workspaceId: string;
  config: GetVoiceConfigResponse;
}

export function VoiceConfigForm({ workspaceId, config }: VoiceConfigFormProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const updateConfig = useUpdateVoiceConfig(team.viewer);

  const [enabled, setEnabled] = useState(config.enabled);
  const [fields, setFields] = useState<VoiceProviderValues>(() =>
    toProviderValues(config),
  );
  const [creds, setCreds] = useState<VoiceCredentialsValues>(EMPTY_CREDS);

  useEffect(() => {
    setEnabled(config.enabled);
    setFields(toProviderValues(config));
  }, [config]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateConfig.mutateAsync({
        param: { workspaceId },
        json: buildPayload(enabled, fields, creds),
      });
      setCreds(EMPTY_CREDS);
      toast.success(t("channels-admin.voice.saved"));
    } catch (error) {
      const kind = (error as Partial<PortalProblem> | null)?.kind;
      toast.error(
        kind === "conflict"
          ? t("channels-admin.common.encryptionNotConfigured")
          : t("channels-admin.common.saveFailed"),
      );
    }
  };

  const disabled = !canManage || updateConfig.isPending;

  return (
    <SettingsSection
      title={t("channels-admin.voice.configTitle")}
      description={t("channels-admin.voice.configDescription")}
    >
      {!canManage ? (
        <SettingsNote>{t("channels-admin.common.readOnlyHint")}</SettingsNote>
      ) : null}
      <form onSubmit={(e) => void handleSubmit(e)}>
        <SettingsCard>
          <SettingsRow
            title={t("channels-admin.voice.enabledLabel")}
            description={t("channels-admin.voice.enabledDescription")}
          >
            <Switch
              aria-label={t("channels-admin.voice.enabledLabel")}
              checked={enabled}
              disabled={disabled}
              onCheckedChange={setEnabled}
            />
          </SettingsRow>
          <VoiceProviderFields
            values={fields}
            disabled={disabled}
            onChange={setFields}
          />
          <VoiceCredentialsFields
            hasCredentials={config.hasCredentials}
            values={creds}
            disabled={disabled}
            onChange={setCreds}
          />
          <div className="p-4">
            <WebhookUrlField path={config.webhookUrl} />
          </div>
          <div className="flex justify-end px-4 py-3">
            <Button type="submit" size="sm" disabled={disabled}>
              {updateConfig.isPending
                ? t("channels-admin.common.saving")
                : t("channels-admin.common.save")}
            </Button>
          </div>
        </SettingsCard>
      </form>
    </SettingsSection>
  );
}
