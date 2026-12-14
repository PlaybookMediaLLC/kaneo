import { PhoneForwarded } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGetVoiceSession } from "../../../hooks/team/use-get-voice-session";
import { useHandoffVoiceSession } from "../../../hooks/team/use-handoff-voice-session";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetPanel,
  SheetTitle,
  StatusBadge,
  toast,
} from "../../../ui/upstream";
import {
  VOICE_STATUS_LABEL_KEYS,
  formatDuration,
  isHandoffEligible,
  voiceStatusTone,
} from "../channel-helpers";
import { VoiceTranscriptList } from "./voice-transcript-list";

export interface VoiceTranscriptDrawerProps {
  workspaceId: string;
  sessionId: string | null;
  onClose: () => void;
}

export function VoiceTranscriptDrawer({
  workspaceId,
  sessionId,
  onClose,
}: VoiceTranscriptDrawerProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const detailQuery = useGetVoiceSession(
    { param: { workspaceId, sessionId: sessionId ?? "" } },
    team.viewer,
  );
  const handoff = useHandoffVoiceSession(team.viewer);
  const detail = detailQuery.data;

  const handleHandoff = async () => {
    if (!sessionId) return;
    try {
      await handoff.mutateAsync({
        param: { workspaceId, sessionId },
        json: {},
      });
      toast.success(t("channels-admin.voice.sessions.handedOff"));
    } catch {
      toast.error(t("channels-admin.voice.sessions.handoffFailed"));
    }
  };

  return (
    <Sheet
      open={Boolean(sessionId)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="max-w-lg">
        <SheetHeader>
          <SheetTitle>
            {t("channels-admin.voice.sessions.drawer.title")}
          </SheetTitle>
          {detail ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <StatusBadge tone={voiceStatusTone(detail.status)}>
                {t(VOICE_STATUS_LABEL_KEYS[detail.status])}
              </StatusBadge>
              <span>
                {t("channels-admin.voice.sessions.drawer.description", {
                  from: detail.fromNumber,
                  to: detail.toNumber,
                  duration: formatDuration(detail.durationSecs),
                })}
              </span>
            </div>
          ) : null}
        </SheetHeader>
        <SheetPanel>
          <TeamStateView
            loading={detailQuery.isPending}
            problem={detailQuery.error}
            onRetry={() => void detailQuery.refetch()}
          >
            {detail ? (
              <div className="space-y-4">
                {detail.handoffReason ? (
                  <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    {t("channels-admin.voice.sessions.drawer.handoffReason", {
                      reason: detail.handoffReason,
                    })}
                  </p>
                ) : null}
                {isHandoffEligible(detail.status) ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={handoff.isPending}
                    onClick={() => void handleHandoff()}
                  >
                    <PhoneForwarded aria-hidden="true" className="size-3.5" />
                    {handoff.isPending
                      ? t("channels-admin.voice.sessions.handingOff")
                      : t("channels-admin.voice.sessions.handoff")}
                  </Button>
                ) : null}
                <VoiceTranscriptList messages={detail.messages} />
              </div>
            ) : null}
          </TeamStateView>
        </SheetPanel>
      </SheetContent>
    </Sheet>
  );
}
