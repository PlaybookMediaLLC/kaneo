import { and, eq, isNull, or } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../../../openapi";
import { helpCenterArticleFeedback } from "../../../../database/quills/schema/kb";
import { defineQuillsRoute } from "../../../framework/define-route";
import { notFound, openHelpCenter } from "./visibility";
import { recordVote, voteEvent, voteResult } from "./votes";

// Visitor feedback on public articles (portal audience, sign-in optional).

const vote = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  // A signed-in visitor gets a customer profile, so their vote stays one vote.
  ensureCustomer: true,
  rateLimit: { limit: 30, windowSeconds: 600 },
  method: "post",
  path: "/hc/articles/{articleId}/feedback",
  operationId: "recordQuillsPublicArticleFeedback",
  summary: "Record a visitor's helpful or not-helpful vote on a public article",
  description:
    "Records a visitor's vote on an article they can see (published, public, past the segment gates, in the default locale). Anyone can call it, signed in or not, when the portal and its help center are on and the visitor passes the portal's access rules. A signed-in visitor gets a customer profile if needed and has one vote per article: the same value again changes nothing, and a changed vote moves the counts and clears its reason. Each anonymous vote is a new vote. Updates the article's helpful counts, which are not public. Records a `help_center.article_feedback_recorded` event when the vote changed. Rate limited to 30 requests per 10 minutes per client IP address and workspace.",
  action: "create",
  params: z.object({
    articleId: flexibleToTypeIdSchema("article").openapi({
      description: "Article ID: an `article_` TypeID or its UUID",
      example: "article_01jd3t2v4w6x8y0z2a4b6c8d0e",
    }),
  }),
  body: z.object({
    helpful: z.boolean().openapi({
      description: "True for a helpful vote, false for not helpful",
    }),
  }),
  response: voteResult,
  responseDescription: "The vote",
  errors: {
    404: "The help center or portal is off, the visitor fails the portal's access rules, or the article is not visible to the visitor",
    409: "A concurrent vote by the same visitor; retry",
  },
  event: voteEvent,
  handler: async ({ db, caller, params, body }) =>
    recordVote(
      db,
      await openHelpCenter(db, caller, "portal", undefined),
      params.articleId,
      caller.principalId,
      body.helpful,
    ),
});

const reason = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  rateLimit: { limit: 10, windowSeconds: 600 },
  method: "post",
  path: "/hc/feedback/{feedbackId}/reason",
  operationId: "submitQuillsPublicArticleFeedbackReason",
  summary: "Add a reason to a visitor's not-helpful vote",
  description:
    "Adds a free-text reason to a not-helpful article vote, once per vote; a reason is never replaced. No sign-in is needed when the portal and its help center are on and the visitor passes the portal's access rules. An anonymous vote takes a reason from whoever holds its ID; a signed-in visitor's vote only from that visitor. Records a `help_center.article_feedback_reason_added` event. Rate limited to 10 requests per 10 minutes per client IP address and workspace.",
  action: "create",
  params: z.object({
    feedbackId: flexibleToTypeIdSchema("kb_article_feedback").openapi({
      description:
        "ID of the not-helpful vote, as returned when the vote was recorded",
      example: "kb_article_feedback_01jd3k8m2q5r7t9v1w3x5y7z9k",
    }),
  }),
  body: z.object({
    reason: z.string().trim().min(1).max(1000).openapi({
      description:
        "Why the article did not help, 1 to 1,000 characters after trimming. Visible to teammates only.",
      example: "The steps don't match the current settings page.",
    }),
  }),
  response: z.object({
    feedbackId: z.string().openapi({
      description: "ID of the vote that took the reason",
      example: "kb_article_feedback_01jd3k8m2q5r7t9v1w3x5y7z9k",
    }),
    articleId: z.string().openapi({
      description: "ID of the voted article",
      example: "article_01jd3k8m2q5r7t9v1w3x5y7z9m",
    }),
  }),
  responseDescription: "The vote that took the reason",
  errors: {
    404: "Help center not found, or no not-helpful vote of the caller with this ID awaits a reason (it has one already, was helpful, or belongs to another visitor)",
  },
  event: (_input, result) => ({
    type: "help_center.article_feedback_reason_added",
    entityType: "article",
    entityId: result.articleId,
  }),
  handler: async ({ db, caller, params, body }) => {
    await openHelpCenter(db, caller, "portal", undefined);
    const f = helpCenterArticleFeedback;
    // The guard is in the write, so a reason lands once and never replaces another.
    const [row] = await db
      .update(f)
      .set({ reason: body.reason })
      .where(
        and(
          eq(f.id, params.feedbackId),
          eq(f.helpful, false),
          isNull(f.reason),
          caller.principalId
            ? or(isNull(f.principalId), eq(f.principalId, caller.principalId))
            : isNull(f.principalId),
        ),
      )
      .returning({ feedbackId: f.id, articleId: f.articleId });
    if (!row) throw notFound("Vote awaiting a reason");
    return row;
  },
});

export default apiRouter()
  .openapi(...vote)
  .openapi(...reason);
