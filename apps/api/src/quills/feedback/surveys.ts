import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { SegmentId, SurveyId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { segments } from "../../database/quills/schema/segments";
import {
  SURVEY_TYPES,
  surveyResponses,
  surveys,
} from "../../database/quills/schema/surveys";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import { idList, page, pageQuery, someField } from "./schemas";
import { PMF_OPTIONS, summarize, type SurveyType } from "./surveys-rules";
import { notTest } from "./visibility";

// Teammate routes for in-app surveys (RFC 0003, D8). A survey starts as a draft, goes active
// once, and closes once. Only a draft can be deleted; responses stay with a closed survey.

type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const STATUSES = surveys.status.enumValues;
const typeNote =
  "Survey type. `nps`: Net Promoter Score, a 0-10 score. `csat`: customer satisfaction, a 1-5 score. `ces`: customer effort, a 1-7 score. `pmf`: product-market fit, one of three fixed answers. `poll`: one of the survey's own answers. `open`: a written answer.";
const statusNote =
  "`draft`: not shown to customers yet; it can be edited or deleted. `active`: shown to the targeted customers. `closed`: no longer collects responses and cannot change.";
const targetsNote =
  "Segment IDs of the customers that the survey targets. Null targets every customer.";
const survey = z
  .object({
    id: z.string().openapi({
      description: "Survey ID",
      example: "survey_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
    type: z.enum(SURVEY_TYPES).openapi({ description: typeNote }),
    question: z.string().openapi({
      description: "The question that customers see",
      example: "How likely are you to recommend us to a friend?",
    }),
    options: z.array(z.string()).openapi({
      description:
        "Answer options: a poll's own answers, the three fixed answers of a PMF survey, or empty for other types",
      example: [
        "Very disappointed",
        "Somewhat disappointed",
        "Not disappointed",
      ],
    }),
    targetSegmentIds: z
      .array(z.string())
      .nullable()
      .openapi({
        description: targetsNote,
        example: ["segment_05p0q2s6v8x1y3z5a7b9c1d4e6"],
      }),
    status: z.enum(STATUSES).openapi({ description: statusNote }),
    responseCount: z.number().openapi({
      description: "Number of responses, without those of test customers",
      example: 214,
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the survey was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description:
        "When the survey was last changed, including when it was activated or closed",
      example: "2026-11-20T09:15:42.000Z",
    }),
  })
  .openapi("QuillsSurvey");
const fields = {
  id: surveys.id,
  type: surveys.type,
  question: surveys.question,
  options: surveys.options,
  targetSegmentIds: surveys.targetSegmentIds,
  status: surveys.status,
  createdAt: surveys.createdAt,
  updatedAt: surveys.updatedAt,
};
// ponytail: each read counts the responses of every listed survey (the unique index serves it);
// store a counter with a migration if surveys collect very many answers.
const columns = {
  ...fields,
  // Qualified by hand: a single-table select names its own columns without the table.
  responseCount: sql<number>`(select count(*)::int from ${surveyResponses} where ${surveyResponses.surveyId} = ${surveys}.${sql.identifier("id")} and ${notTest(surveyResponses.principalId)})`,
};
const params = z.object({
  surveyId: flexibleToTypeIdSchema("survey").openapi({
    description: "Survey ID",
    example: "survey_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const question = z.string().trim().min(1).max(500).openapi({
  description:
    "The question that customers see. Leading and trailing spaces are removed.",
  example: "How likely are you to recommend us to a friend?",
});
/** The answers of a poll. The database keeps the stored JSON at 4,000 bytes or less. */
const options = z
  .array(z.string().trim().min(1).max(200))
  .min(2)
  .max(20)
  .refine(
    (list) => new Set(list).size === list.length,
    "Each answer can appear only once",
  )
  .refine(
    (list) => Buffer.byteLength(JSON.stringify(list)) + list.length <= 4000,
    "The answers are too long",
  )
  .openapi({
    description:
      "Answer options of a poll, each unique, about 4,000 bytes in total at most. Only a poll takes options.",
    example: ["Weekly", "Monthly", "Rarely"],
  });
/** Null aims the survey at every customer. */
const targets = idList("segment")
  .min(1)
  .nullable()
  .openapi({
    description: `${targetsNote} Each must be a live segment.`,
    example: ["segment_05p0q2s6v8x1y3z5a7b9c1d4e6"],
  });
const notFound = () => new HTTPException(404, { message: "Survey not found" });
const conflict = (message: string) => new HTTPException(409, { message });

/** Only a poll takes answers from the teammate; a PMF survey has fixed answers. */
function optionsFor(type: SurveyType, given?: string[]) {
  if (given !== undefined && type !== "poll")
    throw new HTTPException(400, {
      message: "Only a poll takes answer options",
    });
  if (type === "poll" && !given)
    throw new HTTPException(400, { message: "A poll needs answer options" });
  return type === "pmf" ? PMF_OPTIONS : (given ?? []);
}

/** Every target segment must be a live segment of this workspace. */
async function checkSegments(db: Db, ids: SegmentId[] | null | undefined) {
  if (!ids?.length) return;
  const [found] = await db
    .select({ n: count() })
    .from(segments)
    .where(and(inArray(segments.id, ids), isNull(segments.deletedAt)));
  if (found!.n !== ids.length)
    throw new HTTPException(404, { message: "Segment not found" });
}

/** The survey, locked for this transaction. 404 when it is missing. */
async function lockSurvey(db: Db, id: SurveyId) {
  const [row] = await db
    .select({ type: surveys.type, status: surveys.status })
    .from(surveys)
    .where(eq(surveys.id, id))
    .for("update");
  if (!row) throw notFound();
  return row;
}

const read = async (db: Db, id: SurveyId) =>
  (await db.select(columns).from(surveys).where(eq(surveys.id, id)))[0]!;

const listSurveys = defineQuillsRoute({
  method: "get",
  path: "/surveys",
  operationId: "listQuillsSurveys",
  summary: "List surveys",
  description:
    "Lists the workspace's surveys, newest first, with their response counts (without test customers). Uses offset paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    ...pageQuery,
    status: z
      .enum(STATUSES)
      .optional()
      .openapi({
        description: `Only surveys in this status. Omit it for every status. ${statusNote}`,
      }),
  }),
  response: z.object({
    surveys: z
      .array(survey)
      .openapi({ description: "Surveys on this page, newest first" }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset to request the next page with, or null on the last page",
      example: 50,
    }),
  }),
  responseDescription: "Surveys, newest first, with their response counts",
  handler: async ({ db, query }) => {
    const rows = await db
      .select(columns)
      .from(surveys)
      .where(query.status ? eq(surveys.status, query.status) : undefined)
      .orderBy(desc(surveys.createdAt), desc(surveys.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    const { items, nextOffset } = page(rows, query);
    return { surveys: items, nextOffset };
  },
});

const createSurvey = defineQuillsRoute({
  method: "post",
  path: "/surveys",
  operationId: "createQuillsSurvey",
  summary: "Create a draft survey",
  description:
    "Creates a survey in `draft` status; activate it with the status route. A poll needs 2 to 20 answer options. A PMF survey gets its fixed answers. Other types take no options. `targetSegmentIds` null or absent aims the survey at every customer. Records a `survey.created` event. Requires the `quills:create` permission.",
  action: "create",
  body: z.object({
    type: z
      .enum(SURVEY_TYPES)
      .openapi({ description: `${typeNote} It cannot be changed later.` }),
    question,
    options: options.optional(),
    targetSegmentIds: targets.optional(),
  }),
  response: survey,
  responseDescription: "The created draft",
  errors: {
    400: "A poll has no options, or another type was given options",
    404: "A target segment was not found or is deleted",
  },
  event: (_input, result) => ({
    type: "survey.created",
    entityType: "survey",
    entityId: result.id,
  }),
  handler: async ({ db, actor, body }) => {
    const answers = optionsFor(body.type, body.options);
    await checkSegments(db, body.targetSegmentIds);
    const [row] = await db
      .insert(surveys)
      .values({
        type: body.type,
        question: body.question,
        options: answers,
        targetSegmentIds: body.targetSegmentIds ?? null,
        createdByPrincipalId: actor.principalId,
      })
      .returning({ id: surveys.id });
    return read(db, row!.id);
  },
});

const updateSurvey = defineQuillsRoute({
  method: "patch",
  path: "/surveys/{surveyId}",
  operationId: "updateQuillsSurvey",
  summary: "Update a draft or active survey",
  description:
    "Changes the question, the poll options or the target segments of a draft or active survey; at least one is required. A closed survey does not change. New poll options apply to later results: earlier answers that are no longer an option count only in the total. Records a `survey.updated` event. Requires the `quills:update` permission.",
  action: "update",
  params,
  body: z
    .object({
      question: question.optional(),
      options: options.optional(),
      targetSegmentIds: targets.optional(),
    })
    .refine(someField, "Change at least one field"),
  response: survey,
  responseDescription: "The updated survey",
  errors: {
    400: "Options were given for a survey that is not a poll",
    404: "Survey not found, or a target segment not found or deleted",
    409: "The survey is closed",
  },
  event: ({ params }) => ({
    type: "survey.updated",
    entityType: "survey",
    entityId: params.surveyId,
  }),
  handler: async ({ db, params, body }) => {
    const current = await lockSurvey(db, params.surveyId);
    if (current.status === "closed") throw conflict("The survey is closed");
    if (body.options !== undefined) optionsFor(current.type, body.options);
    await checkSegments(db, body.targetSegmentIds);
    await db
      .update(surveys)
      .set({
        question: body.question,
        options: body.options,
        targetSegmentIds: body.targetSegmentIds,
        updatedAt: new Date(),
      })
      .where(eq(surveys.id, params.surveyId));
    return read(db, params.surveyId);
  },
});

const setSurveyStatus = defineQuillsRoute({
  method: "put",
  path: "/surveys/{surveyId}/status",
  operationId: "setQuillsSurveyStatus",
  summary: "Activate or close a survey",
  description:
    "Moves a survey forward: a draft becomes active, and an active survey closes. Other changes are refused, so a closed survey stays closed. Records a `survey.updated` event on activation and a `survey.closed` event on closing. Requires the `quills:update` permission.",
  action: "update",
  params,
  body: z.object({
    status: z.enum(["active", "closed"]).openapi({
      description:
        "The new status. `active`: only from `draft`. `closed`: only from `active`.",
    }),
  }),
  response: survey,
  responseDescription: "The survey with its new status",
  errors: {
    404: "Survey not found",
    409: "The survey is not in the status that this change starts from",
  },
  event: ({ params, body }) =>
    body.status === "closed"
      ? {
          type: "survey.closed",
          entityType: "survey",
          entityId: params.surveyId,
        }
      : {
          type: "survey.updated",
          entityType: "survey",
          entityId: params.surveyId,
          payload: { status: "active" },
        },
  handler: async ({ db, params, body }) => {
    const current = await lockSurvey(db, params.surveyId);
    const from = body.status === "active" ? "draft" : "active";
    if (current.status !== from)
      throw conflict(`A ${current.status} survey cannot become ${body.status}`);
    // ponytail: updated_at doubles as the activation time for the customer's "latest survey";
    // add an activated_at column if edits to an active survey must not reorder it.
    await db
      .update(surveys)
      .set({ status: body.status, updatedAt: new Date() })
      .where(eq(surveys.id, params.surveyId));
    return read(db, params.surveyId);
  },
});

const deleteSurvey = defineQuillsRoute({
  method: "delete",
  path: "/surveys/{surveyId}",
  operationId: "deleteQuillsSurvey",
  summary: "Delete a draft survey",
  description:
    "Permanently deletes a survey that is still a draft. Active and closed surveys keep their responses and cannot be deleted. Records a `survey.deleted` event. Requires the `quills:delete` permission.",
  action: "delete",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted survey",
      example: "survey_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
  }),
  responseDescription: "The deleted draft",
  errors: {
    404: "Survey not found",
    409: "The survey is active or closed; only a draft can be deleted",
  },
  event: ({ params }) => ({
    type: "survey.deleted",
    entityType: "survey",
    entityId: params.surveyId,
  }),
  handler: async ({ db, params }) => {
    const current = await lockSurvey(db, params.surveyId);
    if (current.status !== "draft")
      throw conflict("Only a draft can be deleted");
    await db.delete(surveys).where(eq(surveys.id, params.surveyId));
    return { id: params.surveyId };
  },
});

const COMMENTS = 20;

const getSurveyResults = defineQuillsRoute({
  method: "get",
  path: "/surveys/{surveyId}/results",
  operationId: "getQuillsSurveyResults",
  summary: "Get the results of a survey",
  description:
    "Counts each score or choice and computes the type's score: NPS is % promoters (9-10) minus % detractors (0-6), CSAT is % of 4-5, CES is the average, PMF is % very disappointed. Also returns the latest 20 comments with the respondent's display name, which `quills:read` already shows in the people directory. Responses from test customers are left out. Requires the `quills:read` permission.",
  action: "read",
  params,
  response: z
    .object({
      survey,
      total: z.number().openapi({
        description:
          "Number of responses, including poll answers that are no longer an option",
        example: 214,
      }),
      score: z.number().nullable().openapi({
        description:
          "The type's score. `nps`: -100 to 100. `csat` and `pmf`: a percentage, 0 to 100. `ces`: the average score, to one decimal. Percentages are rounded to whole numbers. Null without responses and for `poll` and `open` surveys.",
        example: 42,
      }),
      scores: z
        .array(
          z.object({
            value: z.number().openapi({
              description: "A score on the type's scale",
              example: 9,
            }),
            count: z.number().openapi({
              description: "Number of responses with this score",
              example: 61,
            }),
          }),
        )
        .openapi({
          description:
            "One entry per score of the scale, lowest first, including scores with no responses. Empty for `pmf`, `poll` and `open` surveys.",
        }),
      choices: z
        .array(
          z.object({
            label: z.string().openapi({
              description: "An answer option",
              example: "Very disappointed",
            }),
            count: z.number().openapi({
              description: "Number of responses that picked it",
              example: 38,
            }),
          }),
        )
        .openapi({
          description:
            "One entry per current answer option, in option order. Empty for scored and `open` surveys.",
        }),
      comments: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Survey response ID",
              example: "survey_response_07r2s4v8x0z3a5b7c9d1e3f6g8",
            }),
            comment: z.string().openapi({
              description: "The respondent's written comment",
              example: "The new reports save me an hour every week.",
            }),
            score: z.number().nullable().openapi({
              description: "The response's score, or null for unscored types",
              example: 9,
            }),
            choice: z.string().nullable().openapi({
              description:
                "The answer the respondent picked, or null for types without choices",
            }),
            respondent: z.string().nullable().openapi({
              description:
                "Display name of the respondent, or null when none is known",
              example: "Ada Park",
            }),
            createdAt: responseTimestamp.openapi({
              description: "When the response was given",
              example: "2026-11-19T11:20:00.000Z",
            }),
          }),
        )
        .openapi({
          description: "The latest 20 responses with a comment, newest first",
        }),
    })
    .openapi("QuillsSurveyResults"),
  responseDescription: "The survey and its results",
  errors: { 404: "Survey not found" },
  handler: async ({ db, params }) => {
    // The response count comes from the totals below, not from a second count.
    const [found] = await db
      .select(fields)
      .from(surveys)
      .where(eq(surveys.id, params.surveyId));
    if (!found) throw notFound();
    // Answers of test customers (widget previews) stay out of the results, as in every report.
    const mine = and(
      eq(surveyResponses.surveyId, params.surveyId),
      notTest(surveyResponses.principalId),
    );
    // A choice outside the current options (a poll that changed) counts only in the total.
    const counts = await db
      .select({
        score: surveyResponses.score,
        choice: sql<
          string | null
        >`case when ${surveyResponses.choice} = any(${sql.param(found.options)}::text[]) then ${surveyResponses.choice} end`,
        count: count(),
      })
      .from(surveyResponses)
      .where(mine)
      .groupBy(sql`1`, sql`2`);
    // The latest comments first, then their people: the join reads at most 20 rows.
    const latest = db
      .select({
        id: surveyResponses.id,
        comment: surveyResponses.comment,
        score: surveyResponses.score,
        choice: surveyResponses.choice,
        principalId: surveyResponses.principalId,
        createdAt: surveyResponses.createdAt,
      })
      .from(surveyResponses)
      .where(and(mine, isNotNull(surveyResponses.comment)))
      .orderBy(desc(surveyResponses.createdAt), desc(surveyResponses.id))
      .limit(COMMENTS)
      .as("latest");
    const comments = await db
      .select({
        id: latest.id,
        comment: sql<string>`${latest.comment}`,
        score: latest.score,
        choice: latest.choice,
        respondent: principal.displayName,
        createdAt: latest.createdAt,
      })
      .from(latest)
      .leftJoin(principal, eq(principal.id, latest.principalId))
      .orderBy(desc(latest.createdAt), desc(latest.id));
    const results = summarize(found, counts);
    return {
      survey: { ...found, responseCount: results.total },
      ...results,
      comments,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listSurveys)
  .openapi(...createSurvey)
  .openapi(...updateSurvey)
  .openapi(...setSurveyStatus)
  .openapi(...deleteSurvey)
  .openapi(...getSurveyResults);
