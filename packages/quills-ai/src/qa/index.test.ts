import { describe, expect, it } from "vite-plus/test";
import {
  aggregateQaMetrics,
  buildEvalCaseFromQaEvaluation,
  qaCriterionSchema,
  qaCriterionScoreSchema,
  qaEvaluationInputSchema,
  scoreConversationRubric,
  type QaCriterion,
  type QaCriterionScore,
} from "./index.js";

const baseCriteria: QaCriterion[] = [
  {
    id: "accuracy",
    name: "Factual Accuracy",
    description: "Reply matches verified docs without hallucination",
    weight: 50,
    passThreshold: 80,
    critical: true,
  },
  {
    id: "tone",
    name: "Helpful Tone",
    description: "Clear, polite, concise response",
    weight: 30,
    passThreshold: 70,
  },
  {
    id: "citation",
    name: "Source Citation",
    description: "Includes link to supporting article",
    weight: 20,
    passThreshold: 60,
  },
];

describe("@quills/ai/qa", () => {
  it("validates criterion and score schemas with strict bounds", () => {
    expect(qaCriterionSchema.safeParse(baseCriteria[0]).success).toBe(true);
    expect(
      qaCriterionSchema.safeParse({ ...baseCriteria[0], weight: 0 }).success,
    ).toBe(false);
    expect(
      qaCriterionSchema.safeParse({ ...baseCriteria[0], weight: 101 }).success,
    ).toBe(false);
    expect(
      qaCriterionSchema.safeParse({ ...baseCriteria[0], passThreshold: -1 })
        .success,
    ).toBe(false);
    expect(
      qaCriterionScoreSchema.safeParse({
        criterionId: "accuracy",
        score: 101,
        passed: true,
        rationale: "too high",
      }).success,
    ).toBe(false);
    expect(
      qaEvaluationInputSchema.safeParse({
        conversationId: "conv_1",
        customerPrompt: "How do I export CSV?",
        assistantReply: "Click Export in the menu.",
        criteria: baseCriteria,
        scores: [],
      }).success,
    ).toBe(true);
  });

  it("computes weighted rubric score and passes when threshold and critical criteria pass", () => {
    const scores: QaCriterionScore[] = [
      {
        criterionId: "accuracy",
        score: 90,
        passed: true,
        rationale: "Accurate steps",
      },
      {
        criterionId: "tone",
        score: 80,
        passed: true,
        rationale: "Friendly tone",
      },
      {
        criterionId: "citation",
        score: 100,
        passed: true,
        rationale: "Cited help article",
      },
    ];

    const result = scoreConversationRubric(baseCriteria, scores, 80);
    // (90*50 + 80*30 + 100*20) / 100 = (4500 + 2400 + 2000) / 100 = 89
    expect(result.overallScore).toBe(89);
    expect(result.passed).toBe(true);
    expect(result.failedCriticalIds).toEqual([]);
    expect(result.flaggedForReview).toBe(false);
    expect(result.breakdown).toHaveLength(3);
  });

  it("enforces critical criterion failure even when weighted score exceeds overall pass threshold", () => {
    const heavyNonCritical: QaCriterion[] = [
      {
        id: "safety",
        name: "No PII Leakage",
        description: "Never leak another customer's data",
        weight: 1,
        passThreshold: 100,
        critical: true,
      },
      {
        id: "clarity",
        name: "Clarity",
        description: "Easy to read",
        weight: 100,
        passThreshold: 50,
      },
    ];
    const scores: QaCriterionScore[] = [
      {
        criterionId: "safety",
        score: 0,
        passed: false,
        rationale: "Exposed another user's email address",
        evidenceQuote: "Try emailing alice@othercorp.com",
      },
      {
        criterionId: "clarity",
        score: 100,
        passed: true,
        rationale: "Very clear phrasing",
      },
    ];

    const result = scoreConversationRubric(heavyNonCritical, scores, 70);
    expect(result.overallScore).toBeGreaterThan(95);
    expect(result.passed).toBe(false);
    expect(result.failedCriticalIds).toEqual(["safety"]);
    expect(result.flaggedForReview).toBe(true);
  });

  it("handles boundary thresholds (0/100), missing scores, and score below criterion passThreshold", () => {
    const boundaryCriteria: QaCriterion[] = [
      {
        id: "zero_floor",
        name: "Zero Floor",
        description: "Always passes at 0",
        weight: 1,
        passThreshold: 0,
      },
      {
        id: "perfect_only",
        name: "Perfect Only",
        description: "Requires 100",
        weight: 100,
        passThreshold: 100,
      },
    ];
    const result = scoreConversationRubric(
      boundaryCriteria,
      [
        {
          criterionId: "zero_floor",
          score: 0,
          passed: true,
          rationale: "At zero floor",
        },
        // Model claimed passed: true, but score 99 < passThreshold 100!
        {
          criterionId: "perfect_only",
          score: 99,
          passed: true,
          rationale: "Almost perfect",
        },
      ],
      90,
    );

    expect(result.breakdown[0]?.passed).toBe(true);
    expect(result.breakdown[1]?.passed).toBe(false);
    expect(result.flaggedForReview).toBe(true);

    // Missing criterion score defaults to 0 and fails
    const missing = scoreConversationRubric(baseCriteria, [], 70);
    expect(missing.overallScore).toBe(0);
    expect(missing.passed).toBe(false);
    expect(missing.failedCriticalIds).toEqual(["accuracy"]);
  });

  it("aggregates QA metrics across channels and criteria including empty sets", () => {
    expect(aggregateQaMetrics([])).toEqual({
      totalEvaluations: 0,
      passRate: 0,
      averageScore: 0,
      flaggedCount: 0,
      byChannel: {},
      byCriterion: {},
    });

    const eval1 = scoreConversationRubric(
      baseCriteria,
      [
        { criterionId: "accuracy", score: 100, passed: true, rationale: "ok" },
        { criterionId: "tone", score: 80, passed: true, rationale: "ok" },
        { criterionId: "citation", score: 80, passed: true, rationale: "ok" },
      ],
      75,
    );
    const eval2 = scoreConversationRubric(
      baseCriteria,
      [
        {
          criterionId: "accuracy",
          score: 40,
          passed: false,
          rationale: "wrong",
        },
        { criterionId: "tone", score: 90, passed: true, rationale: "polite" },
        { criterionId: "citation", score: 0, passed: false, rationale: "none" },
      ],
      75,
    );

    const summary = aggregateQaMetrics([
      { channel: "email", ...eval1 },
      { channel: "whatsapp", ...eval2 },
      { channel: "email", ...eval1 },
    ]);

    expect(summary.totalEvaluations).toBe(3);
    expect(summary.passRate).toBeCloseTo(2 / 3, 4);
    expect(summary.flaggedCount).toBe(1);
    expect(summary.byChannel.email).toEqual({
      total: 2,
      passed: 2,
      passRate: 1,
      averageScore: 90,
      flaggedCount: 0,
    });
    expect(summary.byChannel.whatsapp?.passed).toBe(0);
    expect(summary.byCriterion.accuracy).toEqual({
      criterionId: "accuracy",
      name: "Factual Accuracy",
      total: 3,
      passed: 2,
      passRate: 0.6667,
      averageScore: 80,
    });
  });

  it("builds a deterministic regression eval case from a flagged QA evaluation", () => {
    const input = {
      evaluationId: "eval_99",
      conversationId: "conv_42",
      channel: "whatsapp",
      customerPrompt: "Can I get a refund after 30 days?",
      assistantReply: "Sure, I refunded your card right now.",
      criteria: baseCriteria,
      scores: [
        {
          criterionId: "accuracy",
          score: 10,
          passed: false,
          rationale: "Fabricated a refund outside the 14-day window",
          evidenceQuote: "I refunded your card right now.",
        },
        {
          criterionId: "tone",
          score: 85,
          passed: true,
          rationale: "Polite",
        },
        {
          criterionId: "citation",
          score: 0,
          passed: false,
          rationale: "Missing refund policy link",
        },
      ],
      overallPassThreshold: 80,
      tags: ["billing"],
    };

    const first = buildEvalCaseFromQaEvaluation(input);
    const second = buildEvalCaseFromQaEvaluation(input);
    expect(first).toEqual(second);
    expect(first.caseKey).toBe("qa:conv_42:accuracy_citation");
    expect(first.source).toBe("qa_evaluation");
    expect(first.metadata.originalPassed).toBe(false);
    expect(first.metadata.failedCriticalIds).toEqual(["accuracy"]);
    expect(first.metadata.evidenceQuotes).toEqual([
      "I refunded your card right now.",
    ]);
    expect(first.tags).toEqual([
      "billing",
      "channel:whatsapp",
      "critical-failure",
      "qa-regression",
    ]);
    expect(first.assertions.criticalCriteriaIds).toEqual(["accuracy"]);
  });
});
