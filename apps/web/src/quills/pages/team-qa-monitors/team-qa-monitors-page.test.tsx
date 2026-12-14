import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect } from "vite-plus/test";
import { getQaMetricsFixture } from "../../api/team/get-qa-metrics.fixture";
import { listQaEvaluationsFixture } from "../../api/team/list-qa-evaluations.fixture";
import { listQaScorecardsFixture } from "../../api/team/list-qa-scorecards.fixture";
import { reviewQaEvaluationFixture } from "../../api/team/review-qa-evaluation.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { meta } from "./meta";
import { TeamQaMonitorsPage } from "./team-qa-monitors-page";

const sampleEvaluation = {
  id: "eval_1",
  scorecardId: "sc_1",
  conversationId: "conv_1",
  channel: "email",
  evaluatorType: "ai" as const,
  evaluatorPrincipalId: null,
  overallScore: 68,
  passed: false,
  flagged: true,
  reviewStatus: "open" as const,
  criteriaScores: [],
  summary: "Refund policy missed",
  evalCaseId: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const sampleScorecard = {
  id: "sc_1",
  name: "Billing Quality",
  description: null,
  channels: ["email"],
  passThreshold: 80,
  autoGrade: true,
  enabled: true,
  createdByPrincipalId: null,
  criteria: [
    {
      id: "accuracy",
      name: "Accuracy",
      description: "",
      weight: 100,
      passThreshold: 80,
    },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

let api: ReturnType<typeof mockApi>;
const prepareReady = () => {
  api = mockApi();
  api.reply(
    getQaMetricsFixture.ok({
      totalEvaluations: 1,
      passRate: 0,
      averageScore: 68,
      flaggedCount: 1,
    }),
  );
  api.reply(listQaEvaluationsFixture.ok({ items: [sampleEvaluation] }));
  api.reply(listQaScorecardsFixture.ok({ items: [sampleScorecard] }));
};

describe("TeamQaMonitorsPage", () => {
  describePageContract(meta, TeamQaMonitorsPage, {
    loading: {
      prepare: () => {
        api = mockApi();
        api.defer(() => undefined);
        api.defer(() => undefined);
        api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        api = mockApi();
        api.fail();
        api.fail();
        api.fail();
      },
    },
    empty: {
      prepare: () => {
        api = mockApi();
        api.reply(getQaMetricsFixture.ok());
        api.reply(listQaEvaluationsFixture.ok({ items: [] }));
        api.reply(listQaScorecardsFixture.ok({ items: [] }));
      },
    },
    ready: {
      prepare: prepareReady,
      assert: async (view) => {
        expect(
          await view.findByText("Refund policy missed"),
        ).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        prepareReady();
        api.reply(
          reviewQaEvaluationFixture.ok({
            ...sampleEvaluation,
            reviewStatus: "reviewed",
          }),
        );
        api.reply(
          listQaEvaluationsFixture.ok({
            items: [{ ...sampleEvaluation, reviewStatus: "reviewed" }],
          }),
        );
        api.reply(getQaMetricsFixture.ok({ totalEvaluations: 1 }));
      },
      act: async (view) => {
        fireEvent.click(
          await view.findByRole("button", { name: "Mark reviewed" }),
        );
      },
      assert: async (view) => {
        await waitFor(() =>
          expect(api.calls("reviewQuillsQaEvaluation")).toHaveLength(1),
        );
        expect(await view.findByText("Reviewed")).toBeInTheDocument();
      },
    },
  });
});
