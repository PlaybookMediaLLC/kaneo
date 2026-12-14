import { act, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";
import { addQaEvaluationToEvalSuiteFixture } from "../../api/team/add-qa-evaluation-to-eval-suite.fixture";
import { getQaMetricsFixture } from "../../api/team/get-qa-metrics.fixture";
import { listQaEvaluationsFixture } from "../../api/team/list-qa-evaluations.fixture";
import { listQaScorecardsFixture } from "../../api/team/list-qa-scorecards.fixture";
import { reviewQaEvaluationFixture } from "../../api/team/review-qa-evaluation.fixture";
import { TeamRuntimeProvider } from "../../team/runtime";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useQaMonitorsPage } from "./use-qa-monitors-page";

function wrapper({ children }: { children: ReactNode }) {
  return (
    <TeamRuntimeProvider
      value={{
        workspaceId: "ws_1",
        viewer: { kind: "user", id: "user_1" },
        permissions: {
          read: true,
          create: true,
          update: true,
          delete: true,
          manageSettings: true,
          viewRevenue: true,
        },
      }}
    >
      {children}
    </TeamRuntimeProvider>
  );
}

describe("useQaMonitorsPage", () => {
  it("loads QA data and runs review and add-to-eval mutations", async () => {
    const api = mockApi();
    api.reply(getQaMetricsFixture.ok({ totalEvaluations: 1 }));
    api.reply(
      listQaEvaluationsFixture.ok({
        items: [
          {
            id: "eval_1",
            scorecardId: "sc_1",
            conversationId: "conv_1",
            channel: "email",
            evaluatorType: "ai",
            evaluatorPrincipalId: null,
            overallScore: 70,
            passed: false,
            flagged: true,
            reviewStatus: "open",
            criteriaScores: [],
            summary: null,
            evalCaseId: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );
    api.reply(
      listQaScorecardsFixture.ok({
        items: [
          {
            id: "sc_1",
            name: "Support QA",
            description: null,
            channels: [],
            passThreshold: 80,
            autoGrade: true,
            enabled: true,
            createdByPrincipalId: null,
            criteria: [],
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      }),
    );

    const hook = renderQuillsHook(() => useQaMonitorsPage("ws_1"), {
      initialProps: undefined,
      wrapper,
    });

    await waitFor(() =>
      expect(hook.result.current.scorecardNameById.get("sc_1")).toBe(
        "Support QA",
      ),
    );

    api.reply(
      reviewQaEvaluationFixture.ok({ id: "eval_1", reviewStatus: "reviewed" }),
    );
    api.reply(listQaEvaluationsFixture.ok({ items: [] }));
    api.reply(getQaMetricsFixture.ok({ totalEvaluations: 1 }));

    await act(() => hook.result.current.handleReview("eval_1", "reviewed"));
    expect(api.calls("reviewQuillsQaEvaluation")).toHaveLength(1);

    api.reply(
      addQaEvaluationToEvalSuiteFixture.ok({
        caseKey: "case_99",
      }),
    );
    api.reply(listQaEvaluationsFixture.ok({ items: [] }));
    api.reply(getQaMetricsFixture.ok({ totalEvaluations: 1 }));

    await act(() => hook.result.current.handleAddToEval("eval_1"));
    expect(api.calls("addQuillsQaEvaluationToEvalSuite")).toHaveLength(1);
  });
});
