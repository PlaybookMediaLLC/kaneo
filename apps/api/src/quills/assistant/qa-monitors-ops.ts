// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { buildEvalCaseFromQaEvaluation } from "@quills/ai/qa";
import { eq } from "drizzle-orm";
import { qaEvaluations } from "../../database/quills/schema/qa-monitors";
import type { Database } from "../framework/define-route";
import { findConversation } from "../support/conversation-model";
import {
  appendEvalCaseToSettings,
  evaluationColumns,
  loadConversationSnippet,
  requireEvaluationForUpdate,
  requireScorecard,
} from "./qa-monitors-schema";

export async function convertEvaluationToEvalCase(
  db: Database,
  evaluationId: (typeof qaEvaluations.$inferSelect)["id"],
  body: { expectedBehavior?: string; tags?: string[] },
) {
  const evaluation = await requireEvaluationForUpdate(db, evaluationId);
  const scorecard = await requireScorecard(db, evaluation.scorecardId);
  const conversation = await findConversation(db, evaluation.conversationId);
  const snippet = await loadConversationSnippet(
    db,
    conversation.id,
    conversation.subject,
  );
  const evalCase = buildEvalCaseFromQaEvaluation({
    evaluationId: evaluation.id,
    conversationId: evaluation.conversationId,
    channel: evaluation.channel,
    customerPrompt: snippet.customerPrompt,
    assistantReply: snippet.assistantReply,
    criteria: scorecard.criteria,
    scores: evaluation.criteriaScores.map((item) => ({
      criterionId: item.criterionId,
      score: item.score,
      passed: item.passed,
      rationale: item.reason ?? "",
    })),
    overallPassThreshold: scorecard.passThreshold,
    expectedBehavior: body.expectedBehavior,
    tags: body.tags,
  });
  await appendEvalCaseToSettings(db, evalCase);
  const [updated] = await db
    .update(qaEvaluations)
    .set({
      reviewStatus: "added_to_eval",
      evalCaseId: evalCase.caseKey,
      updatedAt: new Date(),
    })
    .where(eq(qaEvaluations.id, evaluation.id))
    .returning(evaluationColumns);
  return {
    evaluation: updated!,
    evalCaseId: evalCase.caseKey,
    caseKey: evalCase.caseKey,
    name: evalCase.name,
  };
}
