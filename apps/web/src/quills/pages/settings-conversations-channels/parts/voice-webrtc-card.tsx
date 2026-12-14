import { Radio } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCreateVoiceWebrtcToken } from "../../../hooks/team/use-create-voice-webrtc-token";
import {
  Button,
  Input,
  Label,
  SettingsCard,
  SettingsSection,
  StatusBadge,
  toast,
} from "../../../ui/upstream";
import { formatTimestamp } from "../channel-helpers";
import type { CreateVoiceWebrtcTokenResponse } from "../channel-types";

export interface VoiceWebrtcCardProps {
  workspaceId: string;
}

export function VoiceWebrtcCard({ workspaceId }: VoiceWebrtcCardProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [roomLabel, setRoomLabel] = useState("");
  const [session, setSession] = useState<CreateVoiceWebrtcTokenResponse | null>(
    null,
  );
  const createToken = useCreateVoiceWebrtcToken();

  const handleGenerate = async () => {
    try {
      const trimmed = roomLabel.trim();
      const result = await createToken.mutateAsync({
        param: { workspaceId },
        json: trimmed ? { roomLabel: trimmed } : {},
      });
      setSession(result);
      toast.success(t("channels-admin.voice.webrtc.generated"));
    } catch {
      toast.error(t("channels-admin.voice.webrtc.failed"));
    }
  };

  return (
    <SettingsSection
      title={t("channels-admin.voice.webrtc.title")}
      description={t("channels-admin.voice.webrtc.description")}
    >
      <SettingsCard>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor={`${id}-room`}>
              {t("channels-admin.voice.webrtc.roomLabel")}
            </Label>
            <Input
              id={`${id}-room`}
              value={roomLabel}
              disabled={createToken.isPending}
              placeholder={t(
                "channels-admin.voice.webrtc.roomLabelPlaceholder",
              )}
              onChange={(e) => setRoomLabel(e.target.value)}
            />
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={createToken.isPending}
            onClick={() => void handleGenerate()}
          >
            <Radio aria-hidden="true" className="size-3.5" />
            {createToken.isPending
              ? t("channels-admin.voice.webrtc.generating")
              : t("channels-admin.voice.webrtc.generateButton")}
          </Button>
        </div>

        {session ? (
          <div className="space-y-3 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge tone="success">
                {t("channels-admin.voice.webrtc.tokenActiveBadge")}
              </StatusBadge>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span>{t("channels-admin.voice.webrtc.expiresAt")}</span>
                <span className="font-mono">
                  {formatTimestamp(session.expiresAt)}
                </span>
              </span>
            </div>
            <dl className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                <dt className="text-muted-foreground">
                  {t("channels-admin.voice.webrtc.roomId")}
                </dt>
                <dd className="mt-1 break-all font-mono text-foreground">
                  {session.roomName}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                <dt className="text-muted-foreground">
                  {t("channels-admin.voice.webrtc.iceServers")}
                </dt>
                <dd className="mt-1 space-y-0.5 font-mono text-foreground">
                  {session.iceServers.flatMap((server) =>
                    server.urls.map((url) => (
                      <div key={url} className="break-all">
                        {url}
                      </div>
                    )),
                  )}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </SettingsCard>
    </SettingsSection>
  );
}
