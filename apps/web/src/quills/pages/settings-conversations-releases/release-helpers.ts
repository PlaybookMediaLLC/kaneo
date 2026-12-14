import type { StatusTone } from "../../ui/upstream";
import type {
  AssistantReleaseStatus,
  AssistantReleaseSummary,
} from "./release-types";

export type ReleaseEvalGateState = "passed" | "failed" | "stale" | "not_run";

export interface KnownEvalRun {
  id: string;
  passed: boolean;
  promptDigest: string;
}

export const RELEASE_STATUS_TONE: Record<AssistantReleaseStatus, StatusTone> = {
  draft: "neutral",
  canary: "warning",
  live: "success",
  rolled_back: "destructive",
  archived: "neutral",
};

export const RELEASE_STATUS_KEY: Record<AssistantReleaseStatus, string> = {
  draft: "qa-releases.releases.statuses.draft",
  canary: "qa-releases.releases.statuses.canary",
  live: "qa-releases.releases.statuses.live",
  rolled_back: "qa-releases.releases.statuses.rolled_back",
  archived: "qa-releases.releases.statuses.archived",
};

export const EVAL_GATE_TONE: Record<ReleaseEvalGateState, StatusTone> = {
  passed: "success",
  failed: "destructive",
  stale: "warning",
  not_run: "neutral",
};

export const EVAL_GATE_KEY: Record<ReleaseEvalGateState, string> = {
  passed: "qa-releases.releases.evalGate.passed",
  failed: "qa-releases.releases.evalGate.failed",
  stale: "qa-releases.releases.evalGate.stale",
  not_run: "qa-releases.releases.evalGate.not_run",
};

export function resolveEvalGateState(
  release: AssistantReleaseSummary,
  evalRunsById: Map<string, KnownEvalRun>,
): ReleaseEvalGateState {
  if (!release.evalRunId) return "not_run";
  const matched = evalRunsById.get(release.evalRunId);
  if (!matched) {
    return release.status === "live" || release.status === "canary"
      ? "passed"
      : "not_run";
  }
  if (matched.promptDigest !== release.snapshotDigest) return "stale";
  return matched.passed ? "passed" : "failed";
}

export function formatReleaseTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

export function canRollbackRelease(
  release: AssistantReleaseSummary,
  allReleases: readonly AssistantReleaseSummary[],
): boolean {
  if (release.status === "draft") return false;
  if (release.status === "live" || release.status === "canary") {
    return Boolean(
      release.parentReleaseId &&
      allReleases.some((item) => item.id === release.parentReleaseId),
    );
  }
  return true;
}
