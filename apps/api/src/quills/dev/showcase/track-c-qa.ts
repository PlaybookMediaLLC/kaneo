import { createId } from "@kaneo/ids";
import {
  buildEvalCaseFromQaEvaluation,
  scoreConversationRubric,
} from "@quills/ai/qa";
import { desc, sql } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import {
  settings,
  type StoredAssistantConfig,
} from "../../../database/quills/schema/auth";
import { conversations } from "../../../database/quills/schema/conversation";
import {
  qaEvaluations,
  qaScorecards,
  type QaCriterionScore,
  type QaScorecard,
} from "../../../database/quills/schema/qa-monitors";
import { QA_SCORECARD_SEEDS } from "./track-c-content";
import { QA_EVAL_PROFILES, type QaEvalProfile } from "./track-c-qa-data";

const DAY = 86_400_000;
const HOUR = 3_600_000;

async function appendSeededEvalCases(
  db: Database,
  evalCases: ReturnType<typeof buildEvalCaseFromQaEvaluation>[],
) {
  if (!evalCases.length) return;
  const [row] = await db
    .select({ config: settings.assistantConfig })
    .from(settings)
    .limit(1);
  if (!row) return;
  const existing = (row.config ?? {}) as StoredAssistantConfig & {
    qaEvalCases?: Array<{ caseKey: string } & Record<string, unknown>>;
  };
  const existingKeys = new Set(
    Array.isArray(existing.qaEvalCases)
      ? existing.qaEvalCases.map((c) => c.caseKey)
      : [],
  );
  const additions = evalCases.filter((c) => !existingKeys.has(c.caseKey));
  if (!additions.length) return;
  const nextCases = [
    ...(Array.isArray(existing.qaEvalCases) ? existing.qaEvalCases : []),
    ...additions,
  ].slice(-200);
  await db.update(settings).set({
    assistantConfig: {
      ...existing,
      qaEvalCases: nextCases,
    } as StoredAssistantConfig,
    assistantConfigRevision: sql`${settings.assistantConfigRevision} + 1`,
  });
}

async function ensureQaScorecards(db: Database, actor: QuillsActor) {
  const existingCards = await db.select().from(qaScorecards);
  const cardByName = new Map(existingCards.map((c) => [c.name, c]));
  const missingCards = QA_SCORECARD_SEEDS.filter(
    (c) => !cardByName.has(c.name),
  );
  if (missingCards.length) {
    const inserted = await db
      .insert(qaScorecards)
      .values(
        missingCards.map((c) => ({
          name: c.name,
          description: c.description,
          channels: c.channels,
          criteria: c.criteria,
          passThreshold: c.passThreshold,
          autoGrade: true,
          enabled: true,
          createdByPrincipalId: actor.principalId,
        })),
      )
      .returning();
    for (const row of inserted) cardByName.set(row.name, row);
  }
  return {
    orderedCards: QA_SCORECARD_SEEDS.map((s) => cardByName.get(s.name)!),
    createdCount: missingCards.length,
  };
}

function scoreEvalProfile(profile: QaEvalProfile, card: QaScorecard) {
  const rawScores = card.criteria.map((criterion, cIdx) => {
    const score = profile.scores[cIdx] ?? 80;
    return {
      criterionId: criterion.id,
      score,
      passed: score >= criterion.passThreshold,
      rationale: profile.rationales[cIdx] ?? "Evaluated against rubric.",
    };
  });
  const scored = scoreConversationRubric(
    card.criteria,
    rawScores,
    card.passThreshold,
  );
  const criteriaScores: QaCriterionScore[] = scored.breakdown.map((b) => ({
    criterionId: b.criterionId,
    name: b.name,
    score: Math.round(b.score),
    passed: b.passed,
    reason: b.rationale,
  }));
  return { rawScores, scored, criteriaScores };
}

function buildQaEvalEntry(
  profile: QaEvalProfile,
  card: QaScorecard,
  conv: {
    id: typeof conversations.$inferSelect.id;
    channel: string;
    subject: string | null;
  },
  actorId: QuillsActor["principalId"],
  createdAt: Date,
) {
  const evalId = createId("qa_evaluation");
  const { rawScores, scored, criteriaScores } = scoreEvalProfile(profile, card);
  const evalCase =
    profile.reviewStatus === "added_to_eval"
      ? buildEvalCaseFromQaEvaluation({
          evaluationId: evalId,
          conversationId: conv.id,
          channel: conv.channel,
          customerPrompt:
            conv.subject ?? "Customer billing or technical question",
          assistantReply: profile.summary,
          criteria: card.criteria,
          scores: rawScores,
          overallPassThreshold: card.passThreshold,
        })
      : null;
  const overallScore = Math.round(scored.overallScore);
  const row: typeof qaEvaluations.$inferInsert = {
    id: evalId,
    scorecardId: card.id,
    conversationId: conv.id,
    channel: conv.channel,
    evaluatorType: profile.evaluatorType,
    evaluatorPrincipalId: actorId,
    overallScore,
    passed: scored.passed,
    flagged: scored.flaggedForReview,
    reviewStatus: profile.reviewStatus,
    criteriaScores,
    summary: profile.summary,
    evalCaseId: evalCase?.caseKey ?? null,
    createdAt,
    updatedAt: createdAt,
  };
  const flaggedRef = scored.flaggedForReview
    ? {
        id: evalId,
        score: overallScore,
        channel: conv.channel,
        summary: profile.summary,
      }
    : null;
  return { row, evalCase, flaggedRef };
}

export async function seedQaMonitors(db: Database, actor: QuillsActor) {
  const { orderedCards, createdCount } = await ensureQaScorecards(db, actor);
  if ((await db.$count(qaEvaluations)) > 0) {
    return {
      qaScorecards: createdCount,
      qaEvaluations: 0,
      seededEvalRefs: [] as Array<{
        id: string;
        score: number;
        channel: string;
        summary: string;
      }>,
    };
  }
  const convs = await db
    .select({
      id: conversations.id,
      channel: conversations.channel,
      subject: conversations.subject,
    })
    .from(conversations)
    .orderBy(desc(conversations.lastMessageAt))
    .limit(20);
  if (!convs.length) {
    return { qaScorecards: createdCount, qaEvaluations: 0, seededEvalRefs: [] };
  }

  const now = Date.now();
  const entries = QA_EVAL_PROFILES.map((profile, idx) =>
    buildQaEvalEntry(
      profile,
      orderedCards[profile.scorecardIdx]!,
      convs[idx % convs.length]!,
      actor.principalId,
      new Date(now - profile.daysAgo * DAY - (idx % 6) * HOUR),
    ),
  );
  await db.insert(qaEvaluations).values(entries.map((e) => e.row));
  const evalCases = entries
    .map((e) => e.evalCase)
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  await appendSeededEvalCases(db, evalCases);
  const seededEvalRefs = entries
    .map((e) => e.flaggedRef)
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  return {
    qaScorecards: createdCount,
    qaEvaluations: entries.length,
    seededEvalRefs,
  };
}
