import { PhoneCall, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useHandoffVoiceSession } from "../../../hooks/team/use-handoff-voice-session";
import { useListVoiceSessions } from "../../../hooks/team/use-list-voice-sessions";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsCard,
  SettingsEmpty,
  SettingsSection,
  toast,
} from "../../../ui/upstream";
import {
  VOICE_STATUS_LABEL_KEYS,
  VOICE_STATUS_OPTIONS,
} from "../channel-helpers";
import type { VoiceCallStatus } from "../channel-types";
import { VoiceSessionsTable } from "./voice-sessions-table";
import { VoiceTranscriptDrawer } from "./voice-transcript-drawer";

export interface VoiceSessionsPanelProps {
  workspaceId: string;
}

export function VoiceSessionsPanel({ workspaceId }: VoiceSessionsPanelProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [handingOffId, setHandingOffId] = useState<string | null>(null);

  const sessionsQuery = useListVoiceSessions(
    {
      param: { workspaceId },
      query:
        statusFilter === "all"
          ? { limit: "50" }
          : { status: statusFilter as VoiceCallStatus, limit: "50" },
    },
    team.viewer,
  );
  const handoff = useHandoffVoiceSession(team.viewer);
  const items = sessionsQuery.data?.items ?? [];

  const filterOptions = [
    { value: "all", label: t("channels-admin.voice.sessions.allStatuses") },
    ...VOICE_STATUS_OPTIONS.map((status) => ({
      value: status,
      label: t(VOICE_STATUS_LABEL_KEYS[status]),
    })),
  ];

  const handleHandoff = async (sessionId: string) => {
    setHandingOffId(sessionId);
    try {
      await handoff.mutateAsync({
        param: { workspaceId, sessionId },
        json: {},
      });
      toast.success(t("channels-admin.voice.sessions.handedOff"));
    } catch {
      toast.error(t("channels-admin.voice.sessions.handoffFailed"));
    } finally {
      setHandingOffId(null);
    }
  };

  return (
    <SettingsSection
      title={t("channels-admin.voice.sessions.title")}
      description={t("channels-admin.voice.sessions.description")}
      action={
        <div className="flex items-center gap-2">
          <Select
            items={filterOptions}
            value={statusFilter}
            onValueChange={(value) => {
              if (value) setStatusFilter(value);
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-36"
              aria-label={t("channels-admin.voice.sessions.filterLabel")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {filterOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void sessionsQuery.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            {t("channels-admin.common.refresh")}
          </Button>
        </div>
      }
    >
      <TeamStateView
        loading={sessionsQuery.isPending}
        problem={sessionsQuery.error}
        onRetry={() => void sessionsQuery.refetch()}
      >
        <SettingsCard>
          {items.length === 0 ? (
            <div role="status">
              <SettingsEmpty
                icon={<PhoneCall aria-hidden="true" />}
                title={t("channels-admin.voice.sessions.emptyTitle")}
                description={t(
                  "channels-admin.voice.sessions.emptyDescription",
                )}
              />
            </div>
          ) : (
            <VoiceSessionsTable
              items={items}
              handingOffId={handingOffId}
              onSelectSession={setActiveSessionId}
              onHandoff={(sessionId) => void handleHandoff(sessionId)}
            />
          )}
        </SettingsCard>
      </TeamStateView>
      <VoiceTranscriptDrawer
        workspaceId={workspaceId}
        sessionId={activeSessionId}
        onClose={() => setActiveSessionId(null)}
      />
    </SettingsSection>
  );
}
