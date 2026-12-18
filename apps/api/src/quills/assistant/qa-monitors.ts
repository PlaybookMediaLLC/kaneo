import { scoreConversationRubric } from "@quills/ai/qa";
import { and, asc, desc, eq, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  qaEvaluations,
  qaScorecards,
} from "../../database/quills/schema/qa-monitors";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import {
  findConversation,
  uniqueConflict,
} from "../support/conversation-model";
import { convertEvaluationToEvalCase } from "./qa-monitors-ops";
import {
  MAX_QA_SCORECARDS,
  addToEvalBody,
  addToEvalResponse,
  buildQaMetricsResponse,
  createEvaluationBody,
  createScorecardBody,
  evaluationColumns,
  evaluationParams,
  listEvaluationsQuery,
  mapRubricBreakdownToStored,
  qaEvaluationSchema,
  qaMetricsQuery,
  qaMetricsResponse,
  qaScorecardSchema,
  requireScorecard,
  reviewEvaluationBody,
  scorecardColumns,
  scorecardParams,
  updateScorecardBody,
  validateScorecardCriteria,
} from "./qa-monitors-schema";

const duplicateName = uniqueConflict(
  "A QA scorecard with this name already exists",
);

const listScorecards = defineQuillsRoute({
  method: "get",
  path: "/assistant/qa/scorecards",
  operationId: "listQuillsQaScorecards",
  summary: "List QA monitoring scorecards",
  description: "Lists up to 50 workspace QA scorecards sorted by name.",
  action: "read",
  response: z.object({ items: z.array(qaScorecardSchema) }),
  responseDescription: "Configured QA scorecards",
  handler: async ({ db }) => ({
    items: await db
      .select(scorecardColumns)
      .from(qaScorecards)
      .orderBy(asc(qaScorecards.name))
      .limit(MAX_QA_SCORECARDS),
  }),
});

const createScorecard = defineQuillsRoute({
  method: "post",
  path: "/assistant/qa/scorecards",
  operationId: "createQuillsQaScorecard",
  summary: "Create a QA monitoring scorecard",
  description: "Creates a custom QA scorecard (max 50 per workspace).",
  action: "manage_settings",
  body: createScorecardBody,
  response: qaScorecardSchema,
  responseDescription: "The created QA scorecard",
  errors: { 409: "Duplicate scorecard name or workspace limit reached" },
  event: (_input, result) => ({
    type: "qa_scorecard.created",
    entityType: "qa_scorecard",
    entityId: result.id,
    payload: { name: result.name },
  }),
  handler: async ({ db, actor, body }) => {
    if ((await db.$count(qaScorecards)) >= MAX_QA_SCORECARDS) {
      throw new HTTPException(409, {
        message: `A workspace has at most ${MAX_QA_SCORECARDS} QA scorecards`,
      });
    }
    const criteria = validateScorecardCriteria(body.criteria);
    const [created] = await db
      .insert(qaScorecards)
      .values({
        name: body.name,
        description: body.description ?? null,
        channels: body.channels,
        criteria,
        passThreshold: body.passThreshold,
        autoGrade: body.autoGrade,
        enabled: body.enabled,
        createdByPrincipalId: actor.principalId,
      })
      .returning(scorecardColumns)
      .catch(duplicateName);
    return created!;
  },
});

const updateScorecard = defineQuillsRoute({
  method: "patch",
  path: "/assistant/qa/scorecards/{scorecardId}",
  operationId: "updateQuillsQaScorecard",
  summary: "Update a QA monitoring scorecard",
  description: "Updates one or more fields on an existing QA scorecard.",
  action: "manage_settings",
  params: scorecardParams,
  body: updateScorecardBody,
  response: qaScorecardSchema,
  responseDescription: "The updated QA scorecard",
  errors: { 404: "QA scorecard not found", 409: "Duplicate scorecard name" },
  event: ({ params }, result) => ({
    type: "qa_scorecard.updated",
    entityType: "qa_scorecard",
    entityId: params.scorecardId,
    payload: { name: result.name },
  }),
  handler: async ({ db, params, body }) => {
    const criteria = body.criteria
      ? validateScorecardCriteria(body.criteria)
      : undefined;
    const [updated] = await db
      .update(qaScorecards)
      .set({
        name: body.name,
        description: body.description,
        channels: body.channels,
        criteria,
        passThreshold: body.passThreshold,
        autoGrade: body.autoGrade,
        enabled: body.enabled,
        updatedAt: new Date(),
      })
      .where(eq(qaScorecards.id, params.scorecardId))
      .returning(scorecardColumns)
      .catch(duplicateName);
    if (!updated) {
      throw new HTTPException(404, { message: "QA scorecard not found" });
    }
    return updated;
  },
});

const deleteScorecard = defineQuillsRoute({
  method: "delete",
  path: "/assistant/qa/scorecards/{scorecardId}",
  operationId: "deleteQuillsQaScorecard",
  summary: "Delete a QA monitoring scorecard",
  description: "Permanently deletes a QA scorecard and its evaluations.",
  action: "manage_settings",
  params: scorecardParams,
  response: z.object({ id: z.string() }),
  responseDescription: "Deleted QA scorecard ID",
  errors: { 404: "QA scorecard not found" },
  event: ({ params }) => ({
    type: "qa_scorecard.deleted",
    entityType: "qa_scorecard",
    entityId: params.scorecardId,
  }),
  handler: async ({ db, params }) => {
    const [deleted] = await db
      .delete(qaScorecards)
      .where(eq(qaScorecards.id, params.scorecardId))
      .returning({ id: qaScorecards.id });
    if (!deleted) {
      throw new HTTPException(404, { message: "QA scorecard not found" });
    }
    return deleted;
  },
});

const listEvaluations = defineQuillsRoute({
  method: "get",
  path: "/assistant/qa/evaluations",
  operationId: "listQuillsQaEvaluations",
  summary: "List QA conversation evaluations",
  description:
    "Lists recent QA evaluations filtered by status, channel, or scorecard.",
  action: "read",
  query: listEvaluationsQuery,
  response: z.object({ items: z.array(qaEvaluationSchema) }),
  responseDescription: "Matching QA evaluations",
  handler: async ({ db, query }) => {
    const filters: SQL[] = [];
    if (query.flagged !== undefined) {
      filters.push(eq(qaEvaluations.flagged, query.flagged === "true"));
    }
    if (query.reviewStatus) {
      filters.push(eq(qaEvaluations.reviewStatus, query.reviewStatus));
    }
    if (query.channel) filters.push(eq(qaEvaluations.channel, query.channel));
    if (query.scorecardId) {
      filters.push(eq(qaEvaluations.scorecardId, query.scorecardId));
    }
    const items = await db
      .select(evaluationColumns)
      .from(qaEvaluations)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(qaEvaluations.createdAt), desc(qaEvaluations.id))
      .limit(query.limit);
    return { items };
  },
});

const createEvaluation = defineQuillsRoute({
  method: "post",
  path: "/assistant/qa/evaluations",
  operationId: "createQuillsQaEvaluation",
  summary: "Create a QA evaluation for a conversation",
  description:
    "Grades a workspace conversation against a workspace QA scorecard.",
  action: "update",
  body: createEvaluationBody,
  response: qaEvaluationSchema,
  responseDescription: "The recorded QA evaluation",
  errors: { 404: "Conversation or QA scorecard not found" },
  event: (_input, result) => ({
    type: "qa_evaluation.created",
    entityType: "qa_evaluation",
    entityId: result.id,
    payload: {
      conversationId: result.conversationId,
      scorecardId: result.scorecardId,
      passed: String(result.passed),
      flagged: String(result.flagged),
    },
  }),
  handler: async ({ db, actor, body }) => {
    const conversation = await findConversation(db, body.conversationId);
    const scorecard = await requireScorecard(db, body.scorecardId);
    const scored = scoreConversationRubric(
      scorecard.criteria,
      body.scores,
      scorecard.passThreshold,
    );
    const [created] = await db
      .insert(qaEvaluations)
      .values({
        scorecardId: scorecard.id,
        conversationId: conversation.id,
        channel: conversation.channel,
        evaluatorType: body.evaluatorType,
        evaluatorPrincipalId: actor.principalId,
        overallScore: Math.round(scored.overallScore),
        passed: scored.passed,
        flagged: scored.flaggedForReview,
        reviewStatus: "open",
        criteriaScores: mapRubricBreakdownToStored(scored),
        summary: body.summary ?? null,
      })
      .returning(evaluationColumns);
    return created!;
  },
});

const reviewEvaluation = defineQuillsRoute({
  method: "post",
  path: "/assistant/qa/evaluations/{evaluationId}/review",
  operationId: "reviewQuillsQaEvaluation",
  summary: "Mark a QA evaluation as reviewed or dismissed",
  description: "Updates the review status of a QA evaluation.",
  action: "update",
  params: evaluationParams,
  body: reviewEvaluationBody,
  response: qaEvaluationSchema,
  responseDescription: "The updated QA evaluation",
  errors: { 404: "QA evaluation not found" },
  event: ({ params }, result) => ({
    type: "qa_evaluation.updated",
    entityType: "qa_evaluation",
    entityId: params.evaluationId,
    payload: { reviewStatus: result.reviewStatus },
  }),
  handler: async ({ db, params, body }) => {
    const [updated] = await db
      .update(qaEvaluations)
      .set({ reviewStatus: body.reviewStatus, updatedAt: new Date() })
      .where(eq(qaEvaluations.id, params.evaluationId))
      .returning(evaluationColumns);
    if (!updated) {
      throw new HTTPException(404, { message: "QA evaluation not found" });
    }
    return updated;
  },
});

const addEvaluationToEvalSuite = defineQuillsRoute({
  method: "post",
  path: "/assistant/qa/evaluations/{evaluationId}/add-to-eval",
  operationId: "addQuillsQaEvaluationToEvalSuite",
  summary: "Convert a QA evaluation into an eval-suite regression case",
  description:
    "Builds and stores a regression eval case and marks the evaluation added_to_eval.",
  action: "manage_settings",
  params: evaluationParams,
  body: addToEvalBody,
  response: addToEvalResponse,
  responseDescription: "Updated QA evaluation and regression case metadata",
  errors: { 404: "QA evaluation, scorecard, or conversation not found" },
  event: ({ params }, result) => ({
    type: "qa_evaluation.updated",
    entityType: "qa_evaluation",
    entityId: params.evaluationId,
    payload: {
      reviewStatus: result.evaluation.reviewStatus,
      evalCaseId: result.evalCaseId,
    },
  }),
  handler: ({ db, params, body }) =>
    convertEvaluationToEvalCase(db, params.evaluationId, body),
});

const getQaMetrics = defineQuillsRoute({
  method: "get",
  path: "/assistant/qa/metrics",
  operationId: "getQuillsQaMetrics",
  summary: "Get aggregated QA metrics across channels and criteria",
  description:
    "Computes pass rate, average score, and breakdowns over recent evaluations.",
  action: "read",
  query: qaMetricsQuery,
  response: qaMetricsResponse,
  responseDescription: "Aggregated QA evaluation metrics",
  handler: async ({ db, query }) => {
    const filters: SQL[] = [];
    if (query.channel) filters.push(eq(qaEvaluations.channel, query.channel));
    if (query.scorecardId) {
      filters.push(eq(qaEvaluations.scorecardId, query.scorecardId));
    }
    const rows = await db
      .select({
        channel: qaEvaluations.channel,
        overallScore: qaEvaluations.overallScore,
        passed: qaEvaluations.passed,
        flagged: qaEvaluations.flagged,
        criteriaScores: qaEvaluations.criteriaScores,
      })
      .from(qaEvaluations)
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(qaEvaluations.createdAt), desc(qaEvaluations.id))
      .limit(query.limit);
    return buildQaMetricsResponse(rows);
  },
});

export const qaMonitorsRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listScorecards)
  .openapi(...createScorecard)
  .openapi(...updateScorecard)
  .openapi(...deleteScorecard)
  .openapi(...listEvaluations)
  .openapi(...createEvaluation)
  .openapi(...reviewEvaluation)
  .openapi(...addEvaluationToEvalSuite)
  .openapi(...getQaMetrics);

export default qaMonitorsRouter;
