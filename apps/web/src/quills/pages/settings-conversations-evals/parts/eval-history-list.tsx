import { FlaskConical } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EvalRunItem } from "../eval-run.type";
import {
  Badge,
  SettingsCard,
  SettingsEmpty,
  SettingsRow,
  SettingsSection,
  StatusBadge,
  cn,
} from "../../../ui/upstream";

const CHANNEL_KEY: Record<string, string> = {
  all: "ai-studio.evals.channels.all",
  messenger: "ai-studio.evals.channels.messenger",
  email: "ai-studio.evals.channels.email",
  widget: "ai-studio.evals.channels.widget",
};

export interface EvalHistoryListProps {
  runs: EvalRunItem[];
  selectedId: string | null;
  onSelect: (runId: string) => void;
}

function formatTimestamp(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

export function EvalHistoryList({
  runs,
  selectedId,
  onSelect,
}: EvalHistoryListProps) {
  const { t } = useTranslation("quills");

  return (
    <SettingsSection
      title={t("ai-studio.evals.historyTitle")}
      description={t("ai-studio.evals.historyDescription")}
    >
      <SettingsCard>
        {runs.length === 0 ? (
          <SettingsEmpty
            icon={<FlaskConical aria-hidden="true" />}
            title={t("ai-studio.evals.emptyTitle")}
            description={t("ai-studio.evals.emptyDescription")}
          />
        ) : (
          runs.map((run) => {
            const active = run.id === selectedId;
            return (
              <button
                key={run.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(run.id)}
                className={cn(
                  "block w-full text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active && "bg-muted/60",
                )}
              >
                <SettingsRow
                  title={t("ai-studio.evals.casesSummary", {
                    passed: run.passedCases,
                    total: run.totalCases,
                  })}
                  description={`${formatTimestamp(run.createdAt)} · ${t("ai-studio.evals.digestLabel", { digest: run.promptDigest.slice(0, 12) })}`}
                  badge={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        tone={run.passed ? "success" : "destructive"}
                      >
                        {run.passed
                          ? t("ai-studio.evals.passed")
                          : t("ai-studio.evals.failed")}
                      </StatusBadge>
                      <Badge variant="outline">
                        {CHANNEL_KEY[run.channel]
                          ? t(CHANNEL_KEY[run.channel])
                          : run.channel}
                      </Badge>
                    </div>
                  }
                />
              </button>
            );
          })
        )}
      </SettingsCard>
    </SettingsSection>
  );
}
