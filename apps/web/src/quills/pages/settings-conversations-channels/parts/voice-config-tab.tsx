import { useGetVoiceConfig } from "../../../hooks/team/use-voice-channel";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { VoiceConfigForm } from "./voice-config-form";
import { VoiceSessionsPanel } from "./voice-sessions-panel";
import { VoiceWebrtcCard } from "./voice-webrtc-card";

export interface VoiceConfigTabProps {
  workspaceId: string;
}

export function VoiceConfigTab({ workspaceId }: VoiceConfigTabProps) {
  const team = useTeamRuntime();
  const configQuery = useGetVoiceConfig(
    { param: { workspaceId } },
    team.viewer,
  );

  return (
    <div className="space-y-8">
      <TeamStateView
        loading={configQuery.isPending}
        problem={configQuery.error}
        onRetry={() => void configQuery.refetch()}
      >
        {configQuery.data ? (
          <VoiceConfigForm
            workspaceId={workspaceId}
            config={configQuery.data}
          />
        ) : null}
      </TeamStateView>
      <VoiceWebrtcCard workspaceId={workspaceId} />
      <VoiceSessionsPanel workspaceId={workspaceId} />
    </div>
  );
}
