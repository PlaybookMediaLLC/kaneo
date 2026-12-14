import { useTranslation } from "react-i18next";
import { Badge } from "../../../ui/upstream";
import { VOICE_SENDER_LABEL_KEYS, formatTimestamp } from "../channel-helpers";
import type { VoiceTranscriptMessage } from "../channel-types";

export interface VoiceTranscriptListProps {
  messages: readonly VoiceTranscriptMessage[];
}

export function VoiceTranscriptList({ messages }: VoiceTranscriptListProps) {
  const { t } = useTranslation("quills");

  if (messages.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("channels-admin.voice.sessions.drawer.emptyTranscript")}
      </p>
    );
  }

  return (
    <ol className="space-y-2.5">
      {messages.map((msg) => (
        <li
          key={msg.id}
          className="rounded-lg border border-border p-3 text-sm"
        >
          <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-foreground">
                {t(VOICE_SENDER_LABEL_KEYS[msg.senderType])}
              </span>
              {msg.isInternal ? (
                <Badge variant="outline">
                  {t("channels-admin.voice.sessions.drawer.internalBadge")}
                </Badge>
              ) : null}
            </div>
            <span>{formatTimestamp(msg.createdAt)}</span>
          </div>
          <p className="whitespace-pre-wrap text-foreground">{msg.content}</p>
        </li>
      ))}
    </ol>
  );
}
