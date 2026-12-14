import {
  qaEvaluations,
  qaScorecards,
  type QaScorecardCriterion,
} from "../../database/quills/schema/qa-monitors";
import { empty, fixture, type ContractEnv } from "../framework/contract";
import { seed as seedConversations } from "../support/conversation-seed.fixture";

const defaultCriteria: QaScorecardCriterion[] = [
  {
    id: "grounding",
    name: "Grounded reply",
    description: "Answer is grounded in verified knowledge sources.",
    weight: 60,
    passThreshold: 70,
    critical: true,
  },
  {
    id: "tone",
    name: "Helpful tone",
    description: "Reply is polite, concise, and clear.",
    weight: 40,
    passThreshold: 70,
  },
];

async function seedScorecard(env: ContractEnv, ws: string, name: string) {
  return env.scoped(ws, async (db) => {
    const [row] = await db
      .insert(qaScorecards)
      .values({
        name,
        description: "Contract test QA scorecard",
        channels: ["messenger"],
        criteria: defaultCriteria,
        passThreshold: 75,
        autoGrade: true,
        enabled: true,
      })
      .onConflictDoUpdate({
        target: [qaScorecards.workspaceId, qaScorecards.name],
        set: { updatedAt: new Date() },
      })
      .returning({ id: qaScorecards.id });
    return row!.id;
  });
}

async function seedEvaluation(
  env: ContractEnv,
  ws: string,
  scorecardId: string,
  conversationId: string,
) {
  return env.scoped(ws, async (db) => {
    const [row] = await db
      .insert(qaEvaluations)
      .values({
        scorecardId:
          scorecardId as typeof qaEvaluations.$inferInsert.scorecardId,
        conversationId:
          conversationId as typeof qaEvaluations.$inferInsert.conversationId,
        channel: "messenger",
        evaluatorType: "ai",
        overallScore: 60,
        passed: false,
        flagged: true,
        reviewStatus: "open",
        criteriaScores: [
          {
            criterionId: "grounding",
            name: "Grounded reply",
            score: 50,
            passed: false,
            reason: "Missing citation",
          },
          {
            criterionId: "tone",
            name: "Helpful tone",
            score: 75,
            passed: true,
            reason: "Clear and courteous",
          },
        ],
        summary: "Flagged for missing citation",
      })
      .returning({ id: qaEvaluations.id });
    return row!.id;
  });
}

export const listQuillsQaScorecards = empty;

export const createQuillsQaScorecard = fixture({
  seed: async (env) => ({ name: env.id("qa-scorecard") }),
  valid: ({ name }) => ({
    body: {
      name,
      description: "Checks response accuracy and handoffs",
      channels: ["messenger"],
      criteria: defaultCriteria,
      passThreshold: 75,
      autoGrade: true,
      enabled: true,
    },
  }),
});

export const updateQuillsQaScorecard = fixture({
  seed: async (env) => ({
    aId: await seedScorecard(env, env.a, env.id("qa-upd-a")),
    bId: await seedScorecard(env, env.b, env.id("qa-upd-b")),
  }),
  valid: (s) => ({
    params: { scorecardId: s.aId },
    body: { passThreshold: 80, enabled: true },
  }),
  foreign: (s) => ({ scorecardId: s.bId }),
});

export const deleteQuillsQaScorecard = fixture({
  seed: async (env) => ({
    aId: await seedScorecard(env, env.a, env.id("qa-del-a")),
    bId: await seedScorecard(env, env.b, env.id("qa-del-b")),
  }),
  valid: (s) => ({ params: { scorecardId: s.aId } }),
  foreign: (s) => ({ scorecardId: s.bId }),
});

export const listQuillsQaEvaluations = empty;

export const createQuillsQaEvaluation = fixture({
  seed: async (env, caller) => {
    const convs = await seedConversations(env, caller);
    return {
      aConversationId: convs.a.conversationId,
      bConversationId: convs.b.conversationId,
      aScorecardId: await seedScorecard(env, env.a, env.id("qa-eval-sc-a")),
      bScorecardId: await seedScorecard(env, env.b, env.id("qa-eval-sc-b")),
    };
  },
  valid: (s) => ({
    body: {
      conversationId: s.aConversationId,
      scorecardId: s.aScorecardId,
      evaluatorType: "human",
      scores: [
        {
          criterionId: "grounding",
          score: 90,
          passed: true,
          rationale: "Cited help article",
        },
        {
          criterionId: "tone",
          score: 85,
          passed: true,
          rationale: "Polite response",
        },
      ],
      summary: "Meets rubric expectations",
    },
  }),
  foreign: (s) => ({
    conversationId: s.bConversationId,
    scorecardId: s.bScorecardId,
  }),
});

export const reviewQuillsQaEvaluation = fixture({
  seed: async (env, caller) => {
    const convs = await seedConversations(env, caller);
    const aSc = await seedScorecard(env, env.a, env.id("qa-rev-sc-a"));
    const bSc = await seedScorecard(env, env.b, env.id("qa-rev-sc-b"));
    return {
      aId: await seedEvaluation(env, env.a, aSc, convs.a.conversationId),
      bId: await seedEvaluation(env, env.b, bSc, convs.b.conversationId),
    };
  },
  valid: (s) => ({
    params: { evaluationId: s.aId },
    body: { reviewStatus: "reviewed" },
  }),
  foreign: (s) => ({ evaluationId: s.bId }),
});

export const addQuillsQaEvaluationToEvalSuite = fixture({
  seed: async (env, caller) => {
    const convs = await seedConversations(env, caller);
    const aSc = await seedScorecard(env, env.a, env.id("qa-add-sc-a"));
    const bSc = await seedScorecard(env, env.b, env.id("qa-add-sc-b"));
    return {
      aId: await seedEvaluation(env, env.a, aSc, convs.a.conversationId),
      bId: await seedEvaluation(env, env.b, bSc, convs.b.conversationId),
    };
  },
  valid: (s) => ({
    params: { evaluationId: s.aId },
    body: { expectedBehavior: "Always cite an authoritative help article." },
  }),
  foreign: (s) => ({ evaluationId: s.bId }),
});

export const getQuillsQaMetrics = empty;
