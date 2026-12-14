import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../../core/types";
import { useGetVoiceConfig } from "../../../hooks/team/use-get-voice-config";
import { useUpdateVoiceConfig } from "../../../hooks/team/use-update-voice-config";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { SettingsNote, SettingsSection, toast } from "../../../ui/upstream";
import type { UpdateVoiceConfigRequest } from "../channel-types";
import { VoiceConfigForm, type VoiceConfigValues } from "./voice-config-form";
import { VoiceSessionsPanel } from "./voice-sessions-panel";
import { VoiceWebrtcCard } from "./voice-webrtc-card";

function buildVoiceConfigPayload(
  values: VoiceConfigValues,
): UpdateVoiceConfigRequest["json"] {
  const payload: UpdateVoiceConfigRequest["json"] = {
    provider: values.provider,
    enabled: values.enabled,
    phoneNumber: values.phoneNumber.trim() || null,
    sipDomain: values.sipDomain.trim() || null,
    handoffNumber: values.handoffNumber.trim() || null,
  };
  const greeting = values.greetingText.trim();
  if (greeting) payload.greetingText = greeting;
  if (values.accountSid.trim()) payload.accountSid = values.accountSid.trim();
  if (values.authToken.trim()) payload.authToken = values.authToken.trim();
  if (values.apiKey.trim()) payload.apiKey = values.apiKey.trim();
  return payload;
}

export interface VoiceConfigTabProps {
  workspaceId: string;
}

export function VoiceConfigTab({ workspaceId }: VoiceConfigTabProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const configQuery = useGetVoiceConfig(
    { param: { workspaceId } },
    team.viewer,
  );
  const updateConfig = useUpdateVoiceConfig(team.viewer);

  const handleSave = async (
    values: VoiceConfigValues,
  ): Promise<PortalProblem | void> => {
    if (!canManage) return;
    try {
      await updateConfig.mutateAsync({
        param: { workspaceId },
        json: buildVoiceConfigPayload(values),
      });
      toast.success(t("channels-admin.voice.saved"));
    } catch (error) {
      const problem = error as Partial<PortalProblem> | null;
      if (problem?.kind === "invalid") return problem as PortalProblem;
      toast.error(
        problem?.kind === "conflict"
          ? t("channels-admin.common.encryptionNotConfigured")
          : t("channels-admin.common.saveFailed"),
      );
    }
  };

  return (
    <div className="space-y-8">
      <SettingsSection
        title={t("channels-admin.voice.configTitle")}
        description={t("channels-admin.voice.configDescription")}
      >
        {!canManage ? (
          <SettingsNote>{t("channels-admin.common.readOnlyHint")}</SettingsNote>
        ) : null}
        <TeamStateView
          loading={configQuery.isPending}
          problem={configQuery.error}
          onRetry={() => void configQuery.refetch()}
        >
          {configQuery.data ? (
            <VoiceConfigForm
              config={configQuery.data}
              canManage={canManage}
              onSubmit={handleSave}
            />
          ) : null}
        </TeamStateView>
      </SettingsSection>
      <VoiceWebrtcCard workspaceId={workspaceId} />
      <VoiceSessionsPanel workspaceId={workspaceId} />
    </div>
  );
}
