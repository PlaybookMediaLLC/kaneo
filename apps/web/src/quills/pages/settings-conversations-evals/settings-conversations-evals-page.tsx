import { Play } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListAssistantEvalRuns } from "../../hooks/team/use-list-assistant-eval-runs";
import { useRunAssistantEval } from "../../hooks/team/use-run-assistant-eval";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import {
  Button,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsPage,
  SettingsSection,
  toast,
} from "../../ui/upstream";
import type { EvalChannel } from "./eval-run.type";
import { EvalCasesTable } from "./parts/eval-cases-table";
import { EvalHistoryList } from "./parts/eval-history-list";
import { EvalScoreCards } from "./parts/eval-score-cards";
import { EvalStatusBanner } from "./parts/eval-status-banner";

export interface SettingsConversationsEvalsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

const CHANNEL_KEY: Record<EvalChannel, string> = {
  all: "ai-studio.evals.channels.all",
  messenger: "ai-studio.evals.channels.messenger",
  email: "ai-studio.evals.channels.email",
  widget: "ai-studio.evals.channels.widget",
};

const CHANNELS: readonly EvalChannel[] = [
  "all",
  "messenger",
  "email",
  "widget",
];

export function SettingsConversationsEvalsPage({
  workspaceId,
}: SettingsConversationsEvalsPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const [channel, setChannel] = useState<EvalChannel>("all");
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  const runsQuery = useListAssistantEvalRuns(
    { param: { workspaceId } },
    team.viewer,
  );
  const runEval = useRunAssistantEval(team.viewer);

  const runs = runsQuery.data?.items ?? [];
  const latest = runs[0] ?? null;
  const activeRun =
    runs.find((item) => item.id === selectedRunId) ?? latest ?? null;

  const channelOptions = CHANNELS.map((value) => ({
    value,
    label: t(CHANNEL_KEY[value]),
  }));

  const handleRun = async () => {
    try {
      const created = await runEval.mutateAsync({
        param: { workspaceId },
        json: { channel },
      });
      setSelectedRunId(created.id);
      toast.success(t("ai-studio.evals.runSucceeded"));
    } catch {
      toast.error(t("ai-studio.common.saveFailed"));
    }
  };

  return (
    <PageFrame titleKey="ai-studio.evals.title" variant="app" landmark={false}>
      <SettingsPage
        title={t("ai-studio.evals.title")}
        description={t("ai-studio.evals.description")}
        actions={
          <div className="flex items-center gap-2">
            <Select
              items={channelOptions}
              value={channel}
              disabled={!canManage || runEval.isPending}
              onValueChange={(value) => {
                if (value) setChannel(value as EvalChannel);
              }}
            >
              <SelectTrigger
                size="sm"
                className="w-36"
                aria-label={t("ai-studio.evals.channelLabel")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {channelOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              disabled={!canManage || runEval.isPending}
              onClick={() => void handleRun()}
            >
              <Play className="size-3.5" aria-hidden="true" />
              {runEval.isPending
                ? t("ai-studio.evals.running")
                : t("ai-studio.evals.runButton")}
            </Button>
          </div>
        }
      >
        <TeamStateView
          loading={runsQuery.isPending}
          problem={runsQuery.error}
          onRetry={() => void runsQuery.refetch()}
        >
          <EvalStatusBanner latest={latest} />
          {activeRun ? (
            <>
              <SettingsSection title={t("ai-studio.evals.scoresTitle")}>
                <EvalScoreCards run={activeRun} />
              </SettingsSection>
              <EvalCasesTable details={activeRun.details} />
            </>
          ) : null}
          <EvalHistoryList
            runs={runs}
            selectedId={activeRun?.id ?? null}
            onSelect={setSelectedRunId}
          />
        </TeamStateView>
      </SettingsPage>
    </PageFrame>
  );
}
