import { FileText, PhoneForwarded } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Button,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../ui/upstream";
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
    <Table className="text-left text-xs">
      <TableHeader className="bg-muted/40">
        <TableRow>
          <TableHead className="h-auto px-4 py-2.5">
            {t("channels-admin.voice.sessions.colStatus")}
          </TableHead>
          <TableHead className="h-auto px-4 py-2.5">
            {t("channels-admin.voice.sessions.colCaller")}
          </TableHead>
          <TableHead className="h-auto px-4 py-2.5">
            {t("channels-admin.voice.sessions.colDuration")}
          </TableHead>
          <TableHead className="h-auto px-4 py-2.5">
            {t("channels-admin.voice.sessions.colStarted")}
          </TableHead>
          <TableHead className="h-auto px-4 py-2.5 text-right">
            {t("channels-admin.voice.sessions.colActions")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((session) => (
          <TableRow key={session.id}>
            <TableCell className="px-4 py-3">
              <StatusBadge tone={voiceStatusTone(session.status)}>
                {t(VOICE_STATUS_LABEL_KEYS[session.status])}
              </StatusBadge>
            </TableCell>
            <TableCell className="px-4 py-3 font-mono">
              {t("channels-admin.voice.sessions.callerPair", {
                from: session.fromNumber,
                to: session.toNumber,
              })}
            </TableCell>
            <TableCell className="px-4 py-3 font-mono tabular-nums">
              {formatDuration(session.durationSecs)}
            </TableCell>
            <TableCell className="px-4 py-3 text-muted-foreground">
              {formatTimestamp(session.startedAt)}
            </TableCell>
            <TableCell className="px-4 py-3">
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
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
