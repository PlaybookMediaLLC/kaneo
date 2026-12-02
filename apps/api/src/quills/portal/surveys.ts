import { and, desc, eq, notExists, sql, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../openapi";
import {
  SURVEY_TYPES,
  surveyResponses,
  surveys,
} from "../../database/quills/schema/surveys";
import { defineQuillsRoute } from "../framework/define-route";
import { checkAnswer, SCALES } from "../feedback/surveys-rules";
import {
  principalOf,
  title,
  viewerFor,
  type Customer,
  type Viewer,
} from "./feedback/viewer";

// Customer survey routes, declared with audience "portal" here and "widget" in ../widget/surveys.
// Only a signed-in portal customer or an identified widget visitor sees a survey. A survey with
// target segments shows only to a member of one of them (user_segments, live segments only).

/** An active survey that aims at the viewer. */
function aimedAt(viewer: Viewer): SQL {
  return and(
    eq(surveys.status, "active"),
    viewer.segmentIds.length
      ? sql`(${surveys.targetSegmentIds} is null or ${surveys.targetSegmentIds} ?| ${sql.param(viewer.segmentIds)}::text[])`
      : sql`${surveys.targetSegmentIds} is null`,
  )!;
}

const activeSurvey = z
  .object({
    id: z.string().openapi({
      description: "Survey ID",
      example: "survey_01m8rxmftrfzvv1wbzjbvzvrhy",
    }),
    type: z.enum(SURVEY_TYPES).openapi({
      description:
        "Survey kind: nps (score 0-10), csat (score 1-5), ces (score 1-7), pmf (product-market fit, one of the options), poll (one of the options) or open (a written answer)",
      example: "nps",
    }),
    question: z.string().openapi({
      description: "Question to show",
      example: "How likely are you to recommend us to a friend?",
    }),
    options: z.array(z.string()).openapi({
      description: "Answers to choose from for pmf and poll surveys",
      example: [
        "Very disappointed",
        "Somewhat disappointed",
        "Not disappointed",
      ],
    }),
    scale: z
      .object({
        min: z
          .number()
          .openapi({ description: "Lowest allowed score", example: 0 }),
        max: z
          .number()
          .openapi({ description: "Highest allowed score", example: 10 }),
      })
      .nullable()
      .openapi({ description: "The score scale; null for pmf, poll and open" }),
  })
  .openapi("QuillsCustomerSurvey", {
    description: "An active survey that aims at the caller, with its questions",
  });
const notFound = () => new HTTPException(404, { message: "Survey not found" });

export const surveyRoutes = (audience: Customer) =>
  apiRouter()
    .openapi(
      ...defineQuillsRoute({
        audience,
        method: "get",
        path: `/${audience}/surveys/active`,
        operationId: `getQuills${title(audience)}ActiveSurvey`,
        summary: "Get the survey that waits for the caller",
        description: `Returns the most recently activated survey that aims at the caller (no target segments, or a segment the caller is in) and that the caller did not answer, or null. Only a signed-in portal customer or an identified widget visitor gets a survey; an anonymous widget visitor gets null. ${
          audience === "portal"
            ? "The caller authenticates with their session cookie."
            : "Send the widget session token as `Authorization: Bearer <token>`."
        }`,
        action: "read",
        response: z.object({
          survey: activeSurvey.nullable().openapi({
            description: "The survey to show. Null: none waits for the caller.",
          }),
        }),
        responseDescription: "The survey, or null",
        handler: async ({ db, caller }) => {
          const viewer = await viewerFor(db, audience, caller);
          if (!viewer.signedIn) return { survey: null };
          const me = viewer.principalId;
          const unanswered = me
            ? notExists(
                db
                  .select({ one: sql`1` })
                  .from(surveyResponses)
                  .where(
                    and(
                      eq(surveyResponses.surveyId, surveys.id),
                      eq(surveyResponses.principalId, me),
                    ),
                  ),
              )
            : undefined;
          // ponytail: updated_at stands in for the activation time (see feedback/surveys.ts).
          const [row] = await db
            .select({
              id: surveys.id,
              type: surveys.type,
              question: surveys.question,
              options: surveys.options,
            })
            .from(surveys)
            .where(and(aimedAt(viewer), unanswered))
            .orderBy(desc(surveys.updatedAt), desc(surveys.id))
            .limit(1);
          return {
            survey: row ? { ...row, scale: SCALES[row.type] ?? null } : null,
          };
        },
      }),
    )
    .openapi(
      ...defineQuillsRoute({
        audience,
        ensureCustomer: audience === "portal",
        method: "post",
        path: `/${audience}/surveys/{surveyId}/responses`,
        operationId: `submitQuills${title(audience)}SurveyResponse`,
        summary: "Answer a survey",
        description: `Records the caller's answer to an active survey that aims at them. One answer per person and survey. NPS takes a score of 0-10, CSAT 1-5 and CES 1-7; PMF and poll take one of the survey's options; open takes a comment. The comment is optional for the other types. Only a signed-in portal customer or an identified widget visitor answers. Records a survey.responded event. Limited to 30 requests per 10 minutes per client IP and workspace. ${
          audience === "portal"
            ? "The caller authenticates with their session cookie; the first write creates their customer profile in the workspace."
            : "Send the widget session token as `Authorization: Bearer <token>`."
        }`,
        action: "create",
        rateLimit: { limit: 30, windowSeconds: 600 },
        params: z.object({
          surveyId: flexibleToTypeIdSchema("survey").openapi({
            description: "Survey ID (TypeID or UUID)",
            example: "survey_01m8rxmftrfzvv1wbzjbvzvrhy",
          }),
        }),
        body: z.object({
          score: z.number().int().min(0).max(10).optional().openapi({
            description:
              "Score within the survey's scale; required for nps, csat and ces, not allowed for other types",
            example: 9,
          }),
          choice: z.string().trim().min(1).max(200).optional().openapi({
            description:
              "One of the survey's options; required for pmf and poll, not allowed for other types",
            example: "Very disappointed",
          }),
          comment: z.string().trim().max(2000).optional().openapi({
            description:
              "Written answer; required for an open survey, optional for the others",
            example: "Fast and easy to use.",
          }),
        }),
        response: z.object({
          surveyId: z.string().openapi({
            description: "ID of the answered survey",
            example: "survey_01m8rxmftrfzvv1wbzjbvzvrhy",
          }),
        }),
        responseDescription: "The answered survey",
        errors: {
          400: "The answer does not fit the survey type: a score outside its scale, a choice that is not an option, or a missing open answer",
          404: "No active survey with this ID aims at the caller, the caller is not signed in or identified, or the portal or widget is off",
          409: "The caller already answered this survey",
        },
        event: ({ params }) => ({
          type: "survey.responded",
          entityType: "survey",
          entityId: params.surveyId,
        }),
        handler: async ({ db, caller, params, body }) => {
          const viewer = await viewerFor(db, audience, caller);
          if (!viewer.signedIn) throw notFound();
          // The share lock waits for a close or an edit in progress, then reads the status again.
          const [found] = await db
            .select({ type: surveys.type, options: surveys.options })
            .from(surveys)
            .where(and(eq(surveys.id, params.surveyId), aimedAt(viewer)))
            .for("share");
          if (!found) throw notFound();
          const answer = checkAnswer(found, body);
          // The unique (survey, principal) index decides between two parallel answers.
          const [row] = await db
            .insert(surveyResponses)
            .values({
              surveyId: params.surveyId,
              principalId: principalOf(viewer),
              ...answer,
            })
            .onConflictDoNothing()
            .returning({ id: surveyResponses.id });
          if (!row)
            throw new HTTPException(409, {
              message: "You already answered this survey",
            });
          return { surveyId: params.surveyId };
        },
      }),
    );

export default surveyRoutes("portal");
