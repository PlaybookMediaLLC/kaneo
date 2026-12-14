import { useTranslation } from "react-i18next";
import type {
  AssistantReleaseSummary,
  DiffAssistantReleaseResponse,
  EvalAssistantReleaseResponse,
  GetAssistantReleaseResponse,
} from "../../api/team/assistant-releases";
import type { PortalProblem } from "../../core/types";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
} from "../../ui/upstream";
import { ReleaseDiffViewer } from "./release-diff-viewer";
import {
  EVAL_GATE_TONE,
  formatReleaseTime,
  RELEASE_STATUS_TONE,
  type ReleaseEvalGateState,
} from "./release-helpers";
import { ReleasePromoteControls } from "./release-promote-controls";

export interface ReleaseDetailInspectorProps {
  release: AssistantReleaseSummary;
  detail: GetAssistantReleaseResponse | undefined;
  diff: DiffAssistantReleaseResponse | undefined;
  diffLoading: boolean;
  diffProblem: PortalProblem | null;
  latestEval: EvalAssistantReleaseResponse | null;
  allReleases: AssistantReleaseSummary[];
  evalState: ReleaseEvalGateState;
  canManage: boolean;
  runningEval: boolean;
  promoting: boolean;
  rollingBack: boolean;
  onRetryDiff: () => void;
  onRunEval: (releaseId: string) => void;
  onPromote: (
    releaseId: string,
    targetStatus: "canary" | "live",
    rolloutPercent: 10 | 50 | 100,
  ) => void;
  onRollback: (releaseId: string) => Promise<void>;
}

function SnapshotSummaryBadges({
  summary,
}: {
  summary: GetAssistantReleaseResponse["snapshotSummary"];
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="outline">
        {t("qa-releases.releases.detail.skillsCount", {
          count: summary.skillCount,
        })}
      </Badge>
      <Badge variant="outline">
        {t("qa-releases.releases.detail.guidanceCount", {
          count: summary.guidanceRuleCount,
        })}
      </Badge>
      <Badge variant="outline">
        {t("qa-releases.releases.detail.declineCount", {
          count: summary.declineTopicCount,
        })}
      </Badge>
      <Badge variant="outline">
        {t("qa-releases.releases.detail.channelsCount", {
          count: summary.channelCount,
        })}
      </Badge>
    </div>
  );
}

export function ReleaseDetailInspector({
  release,
  detail,
  diff,
  diffLoading,
  diffProblem,
  latestEval,
  allReleases,
  evalState,
  canManage,
  runningEval,
  promoting,
  rollingBack,
  onRetryDiff,
  onRunEval,
  onPromote,
  onRollback,
}: ReleaseDetailInspectorProps) {
  const { t } = useTranslation("quills");
  const baseRelease = diff?.baseReleaseId
    ? allReleases.find((item) => item.id === diff.baseReleaseId)
    : null;
  const baseLabel = baseRelease
    ? `v${baseRelease.version} (${baseRelease.name})`
    : null;

  return (
    <Card>
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base font-medium">
            {t("qa-releases.releases.detail.title", {
              version: release.version,
              name: release.name,
            })}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge tone={RELEASE_STATUS_TONE[release.status]}>
              {t(`qa-releases.releases.statuses.${release.status}`)}
            </StatusBadge>
            <StatusBadge tone={EVAL_GATE_TONE[evalState]}>
              {t(`qa-releases.releases.evalGate.${evalState}`)}
            </StatusBadge>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-mono">
            {t("qa-releases.releases.detail.digestLabel")}:{" "}
            {release.snapshotDigest.slice(0, 16)}
          </span>
          <span>·</span>
          <span>
            {t("qa-releases.releases.detail.createdAt", {
              time: formatReleaseTime(release.createdAt),
            })}
          </span>
          {release.publishedAt ? (
            <>
              <span>·</span>
              <span>
                {t("qa-releases.releases.detail.publishedAt", {
                  time: formatReleaseTime(release.publishedAt),
                })}
              </span>
            </>
          ) : null}
        </div>
        {release.notes ? (
          <p className="text-sm text-foreground">{release.notes}</p>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        {detail?.snapshotSummary ? (
          <SnapshotSummaryBadges summary={detail.snapshotSummary} />
        ) : null}
        {latestEval && latestEval.releaseId === release.id ? (
          <p className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            {t("qa-releases.releases.detail.evalSummary", {
              passed: latestEval.results.passedCases,
              total: latestEval.results.totalCases,
              grounding: Math.round(latestEval.results.groundingScore * 100),
              escalation: Math.round(latestEval.results.escalationScore * 100),
              decline: Math.round(latestEval.results.declineScore * 100),
            })}
          </p>
        ) : null}
        <ReleasePromoteControls
          release={release}
          allReleases={allReleases}
          evalState={evalState}
          canManage={canManage}
          runningEval={runningEval}
          promoting={promoting}
          rollingBack={rollingBack}
          onRunEval={onRunEval}
          onPromote={onPromote}
          onRollback={onRollback}
        />
        <ReleaseDiffViewer
          diff={diff}
          baseVersionLabel={baseLabel}
          loading={diffLoading}
          problem={diffProblem}
          onRetry={onRetryDiff}
        />
      </CardContent>
    </Card>
  );
}
