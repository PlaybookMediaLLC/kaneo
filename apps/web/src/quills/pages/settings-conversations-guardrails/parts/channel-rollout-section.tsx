import { Link } from "@tanstack/react-router";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ASSISTANT_CHANNELS,
  type AssistantChannel,
  type AssistantChannelConfig,
} from "../../../api/team/assistant-channels";
import type { PortalProblem } from "../../../core/types";
import {
  useListAssistantChannels,
  useUpdateAssistantChannelMode,
} from "../../../hooks/team/use-assistant-channels";
import { useListEvalRuns } from "../../../hooks/team/use-eval-runs";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  SettingsCard,
  SettingsSection,
  toast,
} from "../../../ui/upstream";
import { ChannelRow } from "./channel-row";

export interface ChannelRolloutSectionProps {
  workspaceId: string;
}

export function ChannelRolloutSection({
  workspaceId,
}: ChannelRolloutSectionProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const channelsQuery = useListAssistantChannels(
    { param: { workspaceId } },
    team.viewer,
  );
  const evalsQuery = useListEvalRuns({ param: { workspaceId } }, team.viewer);
  const updateChannel = useUpdateAssistantChannelMode(team.viewer);
  const [savingChannel, setSavingChannel] = useState<AssistantChannel | null>(
    null,
  );
  const [gateBlockedError, setGateBlockedError] = useState(false);

  const latestEval = evalsQuery.data?.items[0] ?? null;
  const evalPassed = Boolean(latestEval?.passed);
  const byChannel = new Map(
    (channelsQuery.data?.channels ?? []).map((item) => [item.channel, item]),
  );
  const channels: AssistantChannelConfig[] = ASSISTANT_CHANNELS.map(
    (channel) =>
      byChannel.get(channel) ?? {
        channel,
        mode: "off",
        confidenceThreshold: 0.75,
      },
  );

  const handleSave = async (next: AssistantChannelConfig) => {
    setSavingChannel(next.channel);
    setGateBlockedError(false);
    try {
      await updateChannel.mutateAsync({
        param: { workspaceId },
        json: next,
      });
      toast.success(t("ai-studio.guardrails.channels.saved"));
    } catch (error) {
      const kind = (error as Partial<PortalProblem> | null)?.kind;
      if (kind === "conflict") {
        setGateBlockedError(true);
        toast.error(t("ai-studio.guardrails.channels.autoBlockedError"));
      } else {
        toast.error(t("ai-studio.common.saveFailed"));
      }
    } finally {
      setSavingChannel(null);
    }
  };

  return (
    <SettingsSection
      title={t("ai-studio.guardrails.channels.title")}
      description={t("ai-studio.guardrails.channels.description")}
    >
      <Alert variant={!evalPassed || gateBlockedError ? "warning" : "success"}>
        {evalPassed && !gateBlockedError ? (
          <ShieldCheck aria-hidden="true" className="size-4" />
        ) : (
          <ShieldAlert aria-hidden="true" className="size-4" />
        )}
        <AlertTitle>
          {evalPassed && !gateBlockedError
            ? t("ai-studio.guardrails.channels.evalGateUnlocked")
            : t("ai-studio.guardrails.channels.evalGateBlocked")}
        </AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {gateBlockedError
              ? t("ai-studio.guardrails.channels.autoBlockedError")
              : evalPassed
                ? t("ai-studio.guardrails.channels.evalGateUnlockedDetail")
                : t("ai-studio.guardrails.channels.evalGateBlockedDetail")}
          </span>
          <Button
            size="sm"
            variant="outline"
            render={
              <Link
                to={teamHref(workspaceId, "/settings/conversations/evals")}
              />
            }
          >
            {t("ai-studio.guardrails.channels.openEvals")}
          </Button>
        </AlertDescription>
      </Alert>

      <TeamStateView
        loading={channelsQuery.isPending}
        problem={channelsQuery.error}
        onRetry={() => void channelsQuery.refetch()}
      >
        <SettingsCard>
          {channels.map((config) => (
            <ChannelRow
              key={config.channel}
              config={config}
              canManage={canManage}
              evalPassed={evalPassed}
              saving={savingChannel === config.channel}
              onSave={handleSave}
            />
          ))}
        </SettingsCard>
      </TeamStateView>
    </SettingsSection>
  );
}
