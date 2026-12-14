import { FileText, PhoneForwarded } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, StatusBadge } from "../../../ui/upstream";
import {
  VOICE_STATUS_LABEL_KEYS,
  formatDuration,
  formatTimestamp,
  isHandoffEligible,
  voiceStatusTone,
} from "../channel-helpers";
import type { VoiceSessionItem } from "../channel-types";

export interface VoiceSessionsTableProps {
  items: readonly VoiceSessionItem[];
  handingOffId: string | null;
  onSelectSession: (sessionId: string) => void;
  onHandoff: (sessionId: string) => void;
}

export function VoiceSessionsTable({
  items,
  handingOffId,
  onSelectSession,
  onHandoff,
}: VoiceSessionsTableProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-border bg-muted/40 text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-medium">
              {t("channels-admin.voice.sessions.colStatus")}
            </th>
            <th className="px-4 py-2.5 font-medium">
              {t("channels-admin.voice.sessions.colCaller")}
            </th>
            <th className="px-4 py-2.5 font-medium">
              {t("channels-admin.voice.sessions.colDuration")}
            </th>
            <th className="px-4 py-2.5 font-medium">
              {t("channels-admin.voice.sessions.colStarted")}
            </th>
            <th className="px-4 py-2.5 text-right font-medium">
              {t("channels-admin.voice.sessions.colActions")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((session) => (
            <tr key={session.id}>
              <td className="px-4 py-3">
                <StatusBadge tone={voiceStatusTone(session.status)}>
                  {t(VOICE_STATUS_LABEL_KEYS[session.status])}
                </StatusBadge>
              </td>
              <td className="px-4 py-3 font-mono">
                {t("channels-admin.voice.sessions.callerPair", {
                  from: session.fromNumber,
                  to: session.toNumber,
                })}
              </td>
              <td className="px-4 py-3 font-mono tabular-nums">
                {formatDuration(session.durationSecs)}
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {formatTimestamp(session.startedAt)}
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onSelectSession(session.id)}
                  >
                    <FileText aria-hidden="true" className="size-3.5" />
                    {t("channels-admin.voice.sessions.viewTranscript")}
                  </Button>
                  {isHandoffEligible(session.status) ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={handingOffId === session.id}
                      onClick={() => onHandoff(session.id)}
                    >
                      <PhoneForwarded aria-hidden="true" className="size-3.5" />
                      {handingOffId === session.id
                        ? t("channels-admin.voice.sessions.handingOff")
                        : t("channels-admin.voice.sessions.handoff")}
                    </Button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
