import { describe, expect, it, vi } from "vite-plus/test";
import { diffAssistantReleaseFixture } from "../../api/team/diff-assistant-release.fixture";
import { getAssistantReleaseFixture } from "../../api/team/get-assistant-release.fixture";
import { runAssistantReleaseEvalFixture } from "../../api/team/run-assistant-release-eval.fixture";
import { renderComponent } from "../../test/render";
import { ReleaseDetailInspector } from "./release-detail-inspector";
import type { AssistantReleaseSummary } from "./release-types";

const release: AssistantReleaseSummary = {
  id: "rel_2",
  version: 2,
  name: "Support update",
  notes: "Tightens refund guidance",
  status: "draft",
  rolloutPercent: 0,
  snapshotDigest: "abcdef1234567890abcdef",
  evalRunId: "eval_1",
  parentReleaseId: "rel_1",
  createdByPrincipalId: null,
  publishedByPrincipalId: null,
  publishedAt: "2026-01-02T00:00:00.000Z",
  rolledBackAt: "2026-01-03T00:00:00.000Z",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("ReleaseDetailInspector", () => {
  it("renders release metadata, snapshot summary, and latest eval summary", () => {
    const detail = getAssistantReleaseFixture.ok({
      id: "rel_2",
      snapshotSummary: {
        schemaVersion: 1,
        skillCount: 3,
        guidanceRuleCount: 2,
        declineTopicCount: 1,
        channelCount: 4,
        skills: [],
        guidanceRules: [],
        declineTopics: [],
        channels: [],
      },
    });
    const latestEval = runAssistantReleaseEvalFixture.ok({
      releaseId: "rel_2",
      passed: true,
      results: {
        totalCases: 10,
        passedCases: 9,
        groundingScore: 0.92,
        escalationScore: 0.88,
        declineScore: 1,
        details: [],
      },
    });

    const view = renderComponent(
      <ReleaseDetailInspector
        release={release}
        detail={detail}
        diff={diffAssistantReleaseFixture.ok({ hasChanges: false })}
        diffLoading={false}
        diffProblem={null}
        latestEval={latestEval}
        allReleases={[release]}
        evalState="passed"
        canManage
        runningEval={false}
        promoting={false}
        rollingBack={false}
        onRetryDiff={vi.fn()}
        onRunEval={vi.fn()}
        onPromote={vi.fn()}
        onRollback={vi.fn(async () => undefined)}
      />,
    );

    expect(view.getByText("v2 — Support update")).toBeInTheDocument();
    expect(view.getByText("Tightens refund guidance")).toBeInTheDocument();
    expect(view.getByText("Snapshotted configuration")).toBeInTheDocument();
    expect(view.getByText("3 skills")).toBeInTheDocument();
    expect(
      view.getByText(/Latest eval: 9\/10 cases passed/i),
    ).toBeInTheDocument();
  });
});
