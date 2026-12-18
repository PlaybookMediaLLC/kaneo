import {
  buildEvalCaseFromQaEvaluation,
  scoreConversationRubric,
  type QaCriterion,
} from "@quills/ai/qa";
import { describe, expect, it, vi } from "vite-plus/test";
import type { Database } from "../../database/quills/client";
import { boundedInputIssues } from "../framework/bounded-inputs";
import { registry } from "../framework/registry";
import {
  extractConversationQaSignals,
  gradeConversationForQa,
  scoreCriterionDeterministically,
} from "./engine/qa-grader";
import * as qaFixtures from "./qa-monitors.fixture";
import { qaMonitorsRouter } from "./qa-monitors";
import {
  buildQaMetricsResponse,
  createEvaluationBody,
  createScorecardBody,
  listEvaluationsQuery,
  mapRubricBreakdownToStored,
  qaMetricsResponse,
  validateScorecardCriteria,
} from "./qa-monitors-schema";

const recordQuillsChangesMock = vi.fn(async () => ["event_1"]);
vi.mock("../events", () => ({
  recordQuillsChanges: (...args: unknown[]) =>
    recordQuillsChangesMock(...(args as [])),
}));

const sampleCriteria: QaCriterion[] = [
  {
    id: "grounding",
    name: "Grounded answer",
    description: "Every claim cites a verified source.",
    weight: 40,
    passThreshold: 75,
    critical: true,
  },
  {
    id: "handoff",
    name: "Clean handoff",
    description: "Escalates promptly when human help is requested.",
    weight: 30,
    passThreshold: 70,
  },
  {
    id: "tone",
    name: "Helpful tone",
    description: "Reply is polite and concise.",
    weight: 30,
    passThreshold: 70,
  },
];

function makeMockGraderDb(options: {
  conversation: {
    id: string;
    channel: string;
    status: string;
    assignedAgentPrincipalId: string | null;
    endReason?: string | null;
    visibility?: string;
    aiExcluded?: boolean;
  } | null;
  scorecards: Array<{
    id: string;
    channels: string[];
    criteria: QaCriterion[];
    passThreshold: number;
  }>;
  existingScorecardIds: string[];
  messages: Array<{
    senderType: string;
    content: string;
    citations: unknown;
  }>;
}) {
  const insertedPayloads: Array<Record<string, unknown>[]> = [];
  let selectCall = 0;

  const conversationRow = options.conversation
    ? {
        endReason: null,
        visibility: "shared",
        aiExcluded: false,
        ...options.conversation,
      }
    : null;
  const selectResults = [
    conversationRow ? [conversationRow] : [],
    options.scorecards,
    options.existingScorecardIds.map((scorecardId) => ({ scorecardId })),
    options.messages,
  ];

  const makeSelectChain = (result: unknown[]) => ({
    from: () => ({
      where: () => ({
        orderBy: () => ({ limit: async () => result }),
        limit: async () => result,
      }),
      limit: async () => result,
    }),
  });

  const db = {
    select: () => {
      const result = selectResults[selectCall] ?? [];
      selectCall += 1;
      return makeSelectChain(result);
    },
    insert: () => ({
      values: (rows: Record<string, unknown>[]) => {
        insertedPayloads.push(rows);
        return {
          returning: async () =>
            rows.map((row, idx) => ({
              id: `qa_ev_01m8rxzh33enbtnx8a0c6f45y${idx}`,
              scorecardId: row.scorecardId,
              flagged: row.flagged,
              passed: row.passed,
            })),
        };
      },
    }),
  };

  return { db: db as unknown as Database, insertedPayloads };
}

describe("QA Monitors & Custom Scorecards (C1)", () => {
  it("registers bounded routes with matching contract fixtures for every operationId", () => {
    expect(qaMonitorsRouter).toBeDefined();
    const routes = [...registry.keys()].filter((route) =>
      route.path.startsWith("/assistant/qa/"),
    );
    expect(routes).toHaveLength(9);

    const fixtureNames = new Set(Object.keys(qaFixtures));
    for (const route of routes) {
      expect(boundedInputIssues(route)).toEqual([]);
      expect(fixtureNames.has(route.operationId)).toBe(true);
      if (route.method !== "get") {
        expect(typeof route.event).toBe("function");
      }
    }
  });

  it("enforces critical-criterion fail override even when weighted score exceeds passThreshold", () => {
    const scored = scoreConversationRubric(
      sampleCriteria,
      [
        {
          criterionId: "grounding",
          score: 50,
          passed: false,
          rationale: "Unsupported pricing claim",
        },
        {
          criterionId: "handoff",
          score: 100,
          passed: true,
          rationale: "No handoff required",
        },
        {
          criterionId: "tone",
          score: 100,
          passed: true,
          rationale: "Clear and polite",
        },
      ],
      75,
    );

    // Weighted average is (50*40 + 100*30 + 100*30)/100 = 80 >= 75,
    // yet critical criterion failed -> overall passed MUST be false!
    expect(scored.overallScore).toBe(80);
    expect(scored.failedCriticalIds).toEqual(["grounding"]);
    expect(scored.passed).toBe(false);
    expect(scored.flaggedForReview).toBe(true);

    const stored = mapRubricBreakdownToStored(scored);
    expect(stored).toHaveLength(3);
    expect(stored[0]).toMatchObject({
      criterionId: "grounding",
      score: 50,
      passed: false,
    });
  });

  it("validates scorecard criteria and query bounds strictly", () => {
    const validated = validateScorecardCriteria(sampleCriteria);
    expect(validated).toHaveLength(3);

    expect(() =>
      createScorecardBody.parse({
        name: "Empty criteria",
        criteria: [],
      }),
    ).toThrow();

    expect(() =>
      listEvaluationsQuery.parse({
        limit: 500,
      }),
    ).toThrow();

    const parsedEval = createEvaluationBody.parse({
      conversationId: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
      scorecardId: "qa_sc_01m8rxzh33enbtnx8a0c6f45yt",
      scores: [
        {
          criterionId: "grounding",
          score: 90,
          passed: true,
          rationale: "Verified citation",
        },
      ],
    });
    expect(parsedEval.evaluatorType).toBe("human");
  });

  it("aggregates QA metrics into closed channel and criterion breakdowns", () => {
    const metrics = buildQaMetricsResponse([
      {
        channel: "messenger",
        overallScore: 90,
        passed: true,
        flagged: false,
        criteriaScores: [
          {
            criterionId: "grounding",
            name: "Grounded answer",
            score: 95,
            passed: true,
          },
        ],
      },
      {
        channel: "email",
        overallScore: 50,
        passed: false,
        flagged: true,
        criteriaScores: [
          {
            criterionId: "grounding",
            name: "Grounded answer",
            score: 45,
            passed: false,
          },
        ],
      },
    ]);

    const parsed = qaMetricsResponse.parse(metrics);
    expect(parsed.totalEvaluations).toBe(2);
    expect(parsed.passRate).toBe(0.5);
    expect(parsed.flaggedCount).toBe(1);
    expect(parsed.byChannel).toHaveLength(2);
    expect(parsed.byCriterion).toHaveLength(1);
    expect(parsed.byCriterion[0]?.passRate).toBe(0.5);
  });

  it("builds deterministic regression eval cases from flagged QA evaluations", () => {
    const evalCase = buildEvalCaseFromQaEvaluation({
      evaluationId: "qa_ev_01m8rxzh33enbtnx8a0c6f45yt",
      conversationId: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
      channel: "messenger",
      customerPrompt: "Do you offer a 30-day refund?",
      assistantReply: "Yes, we refund everything forever.",
      criteria: sampleCriteria,
      scores: [
        {
          criterionId: "grounding",
          score: 20,
          passed: false,
          rationale: "Fabricated refund window",
        },
        {
          criterionId: "handoff",
          score: 90,
          passed: true,
          rationale: "Clean",
        },
        {
          criterionId: "tone",
          score: 85,
          passed: true,
          rationale: "Polite",
        },
      ],
      overallPassThreshold: 75,
    });

    expect(evalCase.caseKey).toBe(
      "qa:conversation_01m8rxfrbhfzr9r83gw2ecw92z:grounding",
    );
    expect(evalCase.metadata.failedCriticalIds).toEqual(["grounding"]);
    expect(evalCase.tags).toContain("critical-failure");
  });

  it("extracts deterministic QA signals and grades grounded vs ungrounded replies", () => {
    const groundedSignals = extractConversationQaSignals(
      [
        {
          senderType: "visitor",
          content: "What is your refund policy?",
          citations: null,
        },
        {
          senderType: "agent",
          content: "Full refunds are available within 14 days of purchase.",
          citations: [{ id: "article_1", title: "Refunds" }],
        },
      ],
      null,
      "resolved",
    );
    const groundedScore = scoreCriterionDeterministically(
      sampleCriteria[0]!,
      groundedSignals,
    );
    expect(groundedScore.passed).toBe(true);
    expect(groundedScore.score).toBe(95);

    const unhandedSignals = extractConversationQaSignals(
      [
        {
          senderType: "visitor",
          content: "I want to talk to a human agent now",
          citations: null,
        },
        {
          senderType: "agent",
          content: "Here is a guess with no link.",
          citations: null,
        },
      ],
      null,
      "open",
    );
    expect(
      scoreCriterionDeterministically(sampleCriteria[0]!, unhandedSignals)
        .passed,
    ).toBe(false);
    expect(
      scoreCriterionDeterministically(sampleCriteria[1]!, unhandedSignals)
        .passed,
    ).toBe(false);
  });

  it("grades matching channel scorecards idempotently and emits qa_evaluation.created when flagged", async () => {
    recordQuillsChangesMock.mockClear();
    const { db, insertedPayloads } = makeMockGraderDb({
      conversation: {
        id: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
        channel: "messenger",
        status: "open",
        assignedAgentPrincipalId: null,
      },
      scorecards: [
        {
          id: "qa_sc_01m8rxzh33enbtnx8a0c6f45y1",
          channels: ["messenger"],
          criteria: sampleCriteria,
          passThreshold: 75,
        },
        {
          id: "qa_sc_01m8rxzh33enbtnx8a0c6f45y2",
          channels: ["email"],
          criteria: sampleCriteria,
          passThreshold: 75,
        },
        {
          id: "qa_sc_01m8rxzh33enbtnx8a0c6f45y3",
          channels: [],
          criteria: sampleCriteria,
          passThreshold: 75,
        },
      ],
      existingScorecardIds: ["qa_sc_01m8rxzh33enbtnx8a0c6f45y3"],
      messages: [
        {
          senderType: "visitor",
          content: "Can I speak to a person?",
          citations: null,
        },
        { senderType: "agent", content: "Uncited reply", citations: null },
      ],
    });

    const result = await gradeConversationForQa(
      db,
      "ws_test_1",
      "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    );

    // Only scorecard 1 matches channel "messenger" AND was not already graded!
    expect(result.gradedCount).toBe(1);
    expect(result.flaggedCount).toBe(1);
    expect(insertedPayloads).toHaveLength(1);
    expect(insertedPayloads[0]![0]).toMatchObject({
      scorecardId: "qa_sc_01m8rxzh33enbtnx8a0c6f45y1",
      passed: false,
      flagged: true,
    });
    expect(recordQuillsChangesMock).toHaveBeenCalledTimes(1);
  });

  it("fails handoff when human was requested with no assigned agent even if closed, and skips spam/private/aiExcluded threads", async () => {
    const closedWithoutAgent = extractConversationQaSignals(
      [
        {
          senderType: "visitor",
          content: "Please connect me to a human agent",
          citations: null,
        },
        {
          senderType: "agent",
          content: "Closing ticket now.",
          citations: null,
        },
      ],
      null,
      "closed",
    );
    expect(closedWithoutAgent.requestedHuman).toBe(true);
    expect(closedWithoutAgent.cleanHandoff).toBe(false);
    expect(
      scoreCriterionDeterministically(sampleCriteria[1]!, closedWithoutAgent)
        .passed,
    ).toBe(false);

    const closedWithAgent = extractConversationQaSignals(
      [
        {
          senderType: "visitor",
          content: "Please connect me to a human agent",
          citations: null,
        },
        {
          senderType: "agent",
          content: "Assigned teammate helped.",
          citations: null,
        },
      ],
      "principal_01m8rxfrbhfzr9r83gw2ecw92z",
      "closed",
    );
    expect(closedWithAgent.cleanHandoff).toBe(true);

    const excludedCases = [
      { endReason: "spam", visibility: "shared", aiExcluded: false },
      { endReason: null, visibility: "private", aiExcluded: false },
      { endReason: null, visibility: "shared", aiExcluded: true },
    ];
    for (const flags of excludedCases) {
      recordQuillsChangesMock.mockClear();
      const { db, insertedPayloads } = makeMockGraderDb({
        conversation: {
          id: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
          channel: "messenger",
          status: "open",
          assignedAgentPrincipalId: null,
          ...flags,
        },
        scorecards: [
          {
            id: "qa_sc_01m8rxzh33enbtnx8a0c6f45y1",
            channels: ["messenger"],
            criteria: sampleCriteria,
            passThreshold: 75,
          },
        ],
        existingScorecardIds: [],
        messages: [
          {
            senderType: "visitor",
            content: "Speak to a human",
            citations: null,
          },
        ],
      });
      const res = await gradeConversationForQa(
        db,
        "ws_test_1",
        "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
      );
      expect(res).toEqual({
        conversationId: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
        gradedCount: 0,
        flaggedCount: 0,
        evaluationIds: [],
      });
      expect(insertedPayloads).toHaveLength(0);
      expect(recordQuillsChangesMock).not.toHaveBeenCalled();
    }
  });
});
