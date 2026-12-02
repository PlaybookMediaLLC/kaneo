import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  afterTurn,
  OPEN_STATUSES,
  SUGGESTION_STATUSES,
} from "@quills/ai/teach";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  ASSISTANT_SNIPPET_AUDIENCES,
  assistantSnippets,
} from "../../database/quills/schema/assistant";
import {
  helpCenterArticles,
  helpCenterCategories,
} from "../../database/quills/schema/kb";
import {
  knowledgeQuestions,
  knowledgeSources,
  knowledgeSuggestions,
} from "../../database/quills/schema/knowledge-suggestions";
import { someField } from "../feedback/schemas";
import { defineQuillsRoute, type Database } from "../framework/define-route";

// "Teach the AI" (issue #275, phase 3): the review list of knowledge that the AI found in closed
// conversations (engine/teach.ts). A teammate answers the AI's questions, edits the draft, and
// approves it into an assistant snippet (team audience unless chosen) or dismisses it. A dismissed
// topic is never suggested again.

const MAX_SNIPPETS = 500;
const LIST_LIMIT = 200;
const params = z.object({
  suggestionId: z.string().uuid().openapi({
    description: "The knowledge suggestion's ID, a UUID",
    example: "3f6c2a9e-8b1d-4e57-a0c4-6d2f9b7e1a35",
  }),
});
const questionSchema = z.object({
  position: z.number().int().openapi({
    description: "The question's position, starting at 0",
    example: 0,
  }),
  question: z.string().openapi({
    description: "The AI's clarifying question",
    example: "Does the 30-day refund window apply to monthly plans too?",
  }),
  suggestedAnswers: z.array(z.string()).openapi({
    description: "Answers that the AI proposes for a quick reply",
    example: ["Yes, all plans", "No, annual plans only"],
  }),
  answer: z.string().nullable().openapi({
    description: "The teammate's answer. Null when unanswered or skipped.",
    example: "No, annual plans only",
  }),
  skipped: z.boolean().openapi({
    description: "Whether a teammate skipped the question",
    example: false,
  }),
});
const suggestionSchema = z.object({
  id: z.string().openapi({
    description: "The knowledge suggestion's ID, a UUID",
    example: "3f6c2a9e-8b1d-4e57-a0c4-6d2f9b7e1a35",
  }),
  status: z.enum(SUGGESTION_STATUSES).openapi({
    description:
      "awaiting_answer: the AI's questions are waiting for a teammate. drafting: the AI is writing the draft. draft_ready: the draft can be edited and approved. approved: it became an assistant snippet. dismissed: rejected; the topic is never suggested again.",
    example: "awaiting_answer",
  }),
  gap: z
    .boolean()
    .describe(
      "The customer agent could not answer this; such suggestions rank first.",
    )
    .openapi({ example: true }),
  topic: z.string().openapi({
    description: "Short label of the knowledge topic",
    example: "Refunds on monthly plans",
  }),
  candidateTitle: z.string().openapi({
    description: "The title that the AI first proposed",
    example: "Refund window",
  }),
  candidateContent: z.string().openapi({
    description: "The content that the AI first proposed",
    example: "Annual plans can be refunded within 30 days of purchase.",
  }),
  title: z
    .string()
    .nullable()
    .describe("The draft title, once the questions are done.")
    .openapi({ example: "Refund window" }),
  content: z
    .string()
    .nullable()
    .describe("The draft content, once the questions are done.")
    .openapi({
      example:
        "Annual plans can be refunded in full within 30 days. Monthly plans are not refunded.",
    }),
  evidenceCount: z
    .number()
    .int()
    .describe("Closed conversations that support it.")
    .openapi({ example: 4 }),
  questionCount: z.number().int().openapi({
    description: "Number of clarifying questions, at most 3",
    example: 2,
  }),
  stepIndex: z
    .number()
    .int()
    .describe("Questions answered or skipped so far.")
    .openapi({ example: 1 }),
  approvedSnippetId: z.string().nullable().openapi({
    description: "The snippet created on approval. Null until approved.",
    example: null,
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the AI created the suggestion",
    example: "2026-11-30T14:05:00.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the suggestion last changed",
    example: "2026-11-30T15:20:00.000Z",
  }),
});
const detailSchema = suggestionSchema.extend({
  questions: z.array(questionSchema).openapi({
    description: "The clarifying questions, by position",
  }),
});
const columns = {
  id: knowledgeSuggestions.id,
  status: knowledgeSuggestions.status,
  gap: knowledgeSuggestions.gap,
  topic: knowledgeSuggestions.topic,
  candidateTitle: knowledgeSuggestions.candidateTitle,
  candidateContent: knowledgeSuggestions.candidateContent,
  title: knowledgeSuggestions.title,
  content: knowledgeSuggestions.content,
  evidenceCount: knowledgeSuggestions.evidenceCount,
  questionCount: knowledgeSuggestions.questionCount,
  stepIndex: knowledgeSuggestions.stepIndex,
  approvedSnippetId: knowledgeSuggestions.approvedSnippetId,
  createdAt: knowledgeSuggestions.createdAt,
  updatedAt: knowledgeSuggestions.updatedAt,
};
const fields = {
  title: z.string().trim().min(1).max(120).openapi({
    description: "The snippet title",
    example: "Refund window",
  }),
  content: z.string().trim().min(1).max(2000).openapi({
    description: "The snippet content",
    example:
      "Annual plans can be refunded in full within 30 days. Monthly plans are not refunded.",
  }),
};
const errors = {
  404: "No knowledge suggestion with this ID in the workspace",
  409: "The suggestion is not in the status or step that this action needs",
};
type SuggestionId = z.output<typeof params>["suggestionId"];

/** The suggestion, locked for the rest of the transaction; 404 when it is not in this workspace. */
async function findSuggestion(db: Database, id: SuggestionId) {
  const [row] = await db
    .select(columns)
    .from(knowledgeSuggestions)
    .where(eq(knowledgeSuggestions.id, id))
    .for("update");
  if (!row) throw new HTTPException(404, { message: "Suggestion not found" });
  return row;
}
const conflict = (message = "The suggestion is not in that step") =>
  new HTTPException(409, { message });

async function withQuestions(db: Database, id: SuggestionId) {
  const [row] = await db
    .select(columns)
    .from(knowledgeSuggestions)
    .where(eq(knowledgeSuggestions.id, id));
  if (!row) throw new HTTPException(404, { message: "Suggestion not found" });
  const questions = await db
    .select({
      position: knowledgeQuestions.position,
      question: knowledgeQuestions.question,
      suggestedAnswers: knowledgeQuestions.suggestedAnswers,
      answer: knowledgeQuestions.answer,
      skipped: knowledgeQuestions.skipped,
    })
    .from(knowledgeQuestions)
    .where(eq(knowledgeQuestions.suggestionId, id))
    .orderBy(asc(knowledgeQuestions.position));
  return { ...row, questions };
}

const listKnowledgeSuggestions = defineQuillsRoute({
  method: "get",
  path: "/assistant/knowledge-suggestions",
  operationId: "listQuillsKnowledgeSuggestions",
  summary: "List the knowledge suggestions",
  description:
    "Lists knowledge that the AI found in closed conversations. Open suggestions (waiting for answers, drafting, or with a draft ready) by default: gaps of the customer agent first, then most supporting conversations, then most recently updated. At most 200. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: z.object({
    status: z.enum(["open", "approved", "dismissed"]).default("open").openapi({
      description:
        "open: awaiting_answer, drafting and draft_ready. approved or dismissed: only that status. Default: open.",
      example: "open",
    }),
  }),
  response: z.object({
    items: z.array(suggestionSchema).openapi({
      description:
        "The suggestions, largest knowledge gap first, then most evidence, then most recently updated",
    }),
  }),
  responseDescription: "The suggestions",
  handler: async ({ db, query }) => ({
    items: await db
      .select(columns)
      .from(knowledgeSuggestions)
      .where(
        query.status === "open"
          ? inArray(knowledgeSuggestions.status, [...OPEN_STATUSES])
          : eq(knowledgeSuggestions.status, query.status),
      )
      .orderBy(
        desc(knowledgeSuggestions.gap),
        desc(knowledgeSuggestions.evidenceCount),
        desc(knowledgeSuggestions.updatedAt),
      )
      .limit(LIST_LIMIT),
  }),
});

const getKnowledgeSuggestion = defineQuillsRoute({
  method: "get",
  path: "/assistant/knowledge-suggestions/{suggestionId}",
  operationId: "getQuillsKnowledgeSuggestion",
  summary: "Get a knowledge suggestion with its questions",
  description:
    "Returns one knowledge suggestion and its clarifying questions in order. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: detailSchema,
  responseDescription: "The suggestion and its questions in order",
  errors: { 404: errors[404] },
  // A plain read: no row lock for a page that refetches on every change.
  handler: ({ db, params }) => withQuestions(db, params.suggestionId),
});

const answerKnowledgeSuggestion = defineQuillsRoute({
  method: "post",
  path: "/assistant/knowledge-suggestions/{suggestionId}/answer",
  operationId: "answerQuillsKnowledgeSuggestion",
  summary: "Answer or skip the next question of a knowledge suggestion",
  description:
    "Answers or skips the question at `stepIndex`, which must be the suggestion's current step (409 otherwise, for example when another teammate answered it first). After the last question the suggestion moves to `drafting` and a worker has the AI write the draft. Records `knowledge_suggestion.answered` after the last question, otherwise `knowledge_suggestion.updated`. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({
      stepIndex: z
        .number()
        .int()
        .min(0)
        .describe("The position of the question this answer is for.")
        .openapi({ example: 0 }),
      answer: z.string().trim().min(1).max(1000).optional().openapi({
        description: "The answer. Send either answer or skip.",
        example: "No, annual plans only",
      }),
      skip: z.literal(true).optional().openapi({
        description: "true skips the question. Send either answer or skip.",
        example: true,
      }),
    })
    .refine(
      (body) => (body.answer === undefined) !== (body.skip === undefined),
      {
        message: "Send an answer or skip, not both",
      },
    ),
  response: detailSchema,
  responseDescription: "The suggestion after the answer",
  errors,
  event: ({ params }, result) => ({
    type:
      result.status === "drafting"
        ? "knowledge_suggestion.answered"
        : "knowledge_suggestion.updated",
    entityType: "knowledge_suggestion",
    entityId: params.suggestionId,
  }),
  handler: async ({ db, actor, params, body }) => {
    const suggestion = await findSuggestion(db, params.suggestionId);
    if (
      suggestion.status !== "awaiting_answer" ||
      suggestion.stepIndex !== body.stepIndex
    )
      throw conflict();
    const next = afterTurn(suggestion);
    await db
      .update(knowledgeQuestions)
      .set({
        answer: body.answer ?? null,
        skipped: body.skip === true,
        answeredById: actor.principalId,
        answeredAt: new Date(),
      })
      .where(
        and(
          eq(knowledgeQuestions.suggestionId, params.suggestionId),
          eq(knowledgeQuestions.position, suggestion.stepIndex),
        ),
      );
    await db
      .update(knowledgeSuggestions)
      .set({ ...next, updatedAt: new Date() })
      .where(eq(knowledgeSuggestions.id, params.suggestionId));
    return withQuestions(db, params.suggestionId);
  },
});

const updateKnowledgeSuggestion = defineQuillsRoute({
  method: "patch",
  path: "/assistant/knowledge-suggestions/{suggestionId}",
  operationId: "updateQuillsKnowledgeSuggestion",
  summary: "Edit the draft of a knowledge suggestion",
  description:
    "Changes the draft's title or content; send at least one. Only a suggestion in `draft_ready` can be edited. Records a `knowledge_suggestion.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({
      title: fields.title.optional(),
      content: fields.content.optional(),
    })
    .refine(someField, { message: "Change at least one field" }),
  response: suggestionSchema,
  responseDescription: "The edited suggestion",
  errors,
  event: ({ params }) => ({
    type: "knowledge_suggestion.updated",
    entityType: "knowledge_suggestion",
    entityId: params.suggestionId,
  }),
  handler: async ({ db, params, body }) => {
    const suggestion = await findSuggestion(db, params.suggestionId);
    if (suggestion.status !== "draft_ready") throw conflict();
    const [row] = await db
      .update(knowledgeSuggestions)
      .set({ title: body.title, content: body.content, updatedAt: new Date() })
      .where(eq(knowledgeSuggestions.id, params.suggestionId))
      .returning(columns);
    return row!;
  },
});

const approveKnowledgeSuggestion = defineQuillsRoute({
  method: "post",
  path: "/assistant/knowledge-suggestions/{suggestionId}/approve",
  operationId: "approveQuillsKnowledgeSuggestion",
  summary: "Approve a knowledge suggestion into an assistant snippet",
  description: `Creates an assistant snippet from the draft (or the given title and content), with the chosen audience, and marks the suggestion approved. Only a suggestion in \`draft_ready\` can be approved. With \`createDraftArticle\`, also creates an unpublished help center article in the first category, linked to a source conversation; no article is created when the help center has no category. Records \`knowledge_suggestion.approved\` and \`assistant_snippet.created\` events. A workspace has at most ${MAX_SNIPPETS} snippets. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  params,
  body: z.object({
    audience: z
      .enum(ASSISTANT_SNIPPET_AUDIENCES)
      .describe(
        "`team` keeps the snippet for teammates and the copilot; `public` lets the customer agent use it.",
      )
      .openapi({ example: "team" }),
    title: fields.title.optional().openapi({
      description: "Snippet title. Omit to use the draft title.",
    }),
    content: fields.content.optional().openapi({
      description: "Snippet content. Omit to use the draft content.",
    }),
    /** When true, also creates an unpublished Help Center draft article with provenance (#299). */
    createDraftArticle: z.boolean().optional().openapi({
      description:
        "true also creates an unpublished help center draft article with the same title and content. Default: false.",
      example: false,
    }),
  }),
  response: suggestionSchema.extend({
    draftArticleId: z.string().nullable().optional().openapi({
      description:
        "The draft article created with createDraftArticle. Null when none was created.",
      example: "article_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  responseDescription:
    "The approved suggestion, with the new snippet and optional draft article ID",
  errors: {
    ...errors,
    409: `The suggestion is not in draft_ready, or the workspace already has ${MAX_SNIPPETS} snippets`,
  },
  event: ({ params }, result) => [
    {
      type: "knowledge_suggestion.approved",
      entityType: "knowledge_suggestion",
      entityId: params.suggestionId,
    },
    {
      type: "assistant_snippet.created",
      entityType: "assistant_snippet",
      entityId: result.approvedSnippetId!,
    },
  ],
  handler: async ({ db, actor, params, body }) => {
    const suggestion = await findSuggestion(db, params.suggestionId);
    if (
      suggestion.status !== "draft_ready" ||
      !suggestion.title ||
      !suggestion.content
    )
      throw conflict();
    if ((await db.$count(assistantSnippets)) >= MAX_SNIPPETS)
      throw conflict(`A workspace has at most ${MAX_SNIPPETS} snippets`);
    const finalTitle = body.title ?? suggestion.title;
    const finalContent = body.content ?? suggestion.content;
    const [snippet] = await db
      .insert(assistantSnippets)
      .values({
        title: finalTitle,
        content: finalContent,
        audience: body.audience,
        enabled: true,
        createdById: actor.principalId,
      })
      .returning({ id: assistantSnippets.id });

    let draftArticleId: string | null = null;
    if (body.createDraftArticle) {
      const [category] = await db
        .select({ id: helpCenterCategories.id })
        .from(helpCenterCategories)
        .where(isNull(helpCenterCategories.deletedAt))
        .orderBy(asc(helpCenterCategories.position))
        .limit(1);
      if (category) {
        const [source] = await db
          .select({ conversationId: knowledgeSources.conversationId })
          .from(knowledgeSources)
          .where(eq(knowledgeSources.suggestionId, suggestion.id))
          .limit(1);
        const baseSlug =
          finalTitle
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 60) || "learned-article";
        const [article] = await db
          .insert(helpCenterArticles)
          .values({
            categoryId: category.id,
            slug: `${baseSlug}-${Date.now().toString(36)}`,
            title: finalTitle,
            content: finalContent,
            principalId: actor.principalId,
            publishedAt: null, // Never auto-published — teammate reviews in Help Center.
            sourceConversationId: source?.conversationId ?? null,
            sourceType: "learned",
          })
          .returning({ id: helpCenterArticles.id });
        draftArticleId = article?.id ?? null;
      }
    }

    const [row] = await db
      .update(knowledgeSuggestions)
      .set({
        status: "approved",
        title: finalTitle,
        content: finalContent,
        approvedSnippetId: snippet!.id,
        decidedById: actor.principalId,
        decidedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(knowledgeSuggestions.id, params.suggestionId))
      .returning(columns);
    return { ...row!, draftArticleId };
  },
});

const dismissKnowledgeSuggestion = defineQuillsRoute({
  method: "post",
  path: "/assistant/knowledge-suggestions/{suggestionId}/dismiss",
  operationId: "dismissQuillsKnowledgeSuggestion",
  summary: "Dismiss a knowledge suggestion",
  description:
    "Dismisses an open knowledge suggestion. The AI never suggests a dismissed topic again. Records a `knowledge_suggestion.dismissed` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: suggestionSchema,
  responseDescription: "The dismissed suggestion",
  errors,
  event: ({ params }) => ({
    type: "knowledge_suggestion.dismissed",
    entityType: "knowledge_suggestion",
    entityId: params.suggestionId,
  }),
  handler: async ({ db, actor, params }) => {
    const suggestion = await findSuggestion(db, params.suggestionId);
    if (!(OPEN_STATUSES as readonly string[]).includes(suggestion.status))
      throw conflict();
    const [row] = await db
      .update(knowledgeSuggestions)
      .set({
        status: "dismissed",
        decidedById: actor.principalId,
        decidedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(knowledgeSuggestions.id, params.suggestionId))
      .returning(columns);
    return row!;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listKnowledgeSuggestions)
  .openapi(...getKnowledgeSuggestion)
  .openapi(...answerKnowledgeSuggestion)
  .openapi(...updateKnowledgeSuggestion)
  .openapi(...approveKnowledgeSuggestion)
  .openapi(...dismissKnowledgeSuggestion);
