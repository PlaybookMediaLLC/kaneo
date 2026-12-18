import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { assistantEvents } from "../../database/quills/schema/assistant-events";
import { settings } from "../../database/quills/schema/auth";
import { conversations } from "../../database/quills/schema/conversation";
import {
  ticketConversations,
  tickets,
} from "../../database/quills/schema/tickets";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { checkAiReplyQuota } from "../framework/platform-reads";
import { findConversation } from "../support/conversation-model";
import { assertAiAllowedOnConversation } from "../support/visibility";
import { countMonthlyAiReplies, resolveWorkspaceAiConfig } from "./budget";
import { AiError, chatJson, toHttp, untrusted } from "./provider";
import { createRun, logUsage, readRun, runSchema, runView } from "./runs";
import { readConfig } from "./settings";

// The copilot: a teammate asks about one conversation or ticket. The request stores a run;
// a worker answers it after commit (assistant_run.requested) with the asker's access, and
// write tools only propose actions. The teammate polls the run, or reloads on QUILLS_CHANGED.

const item = {
  conversationId: flexibleToTypeIdSchema("conversation").optional().openapi({
    description:
      "Conversation that the request is about, as a TypeID or UUID. Send exactly one of `conversationId` and `ticketId`.",
    example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
  }),
  ticketId: flexibleToTypeIdSchema("ticket").optional().openapi({
    description:
      "Ticket that the request is about, as a TypeID or UUID. Send exactly one of `conversationId` and `ticketId`. A deleted ticket answers 404.",
    example: "ticket_01m8rxfrbhfzr9r83t8d2n37cb",
  }),
};
const oneItem = (value: { conversationId?: string; ticketId?: string }) =>
  Boolean(value.conversationId) !== Boolean(value.ticketId);
const itemMessage = { message: "Send a conversationId or a ticketId" };
const errors = {
  404: "The conversation or ticket does not exist in this workspace, or the ticket is deleted",
  409: "No AI provider is configured, copilot Q&A is turned off, or the workspace AI reply quota is exhausted",
};

async function prepareCopilotAi(db: Database) {
  const aiConfig = await resolveWorkspaceAiConfig(db);
  if (!aiConfig) throw toHttp(new AiError("not_configured"));
  const usedThisMonth = aiConfig.isByok ? 0 : await countMonthlyAiReplies(db);
  return { aiConfig, usedThisMonth };
}

/** The conversation or ticket exists in this workspace and permits AI: 404/403 otherwise. */
export async function requireItem(
  db: Database,
  ref: { conversationId?: string; ticketId?: string },
) {
  if (ref.conversationId) {
    const conv = await findConversation(db, ref.conversationId as never);
    assertAiAllowedOnConversation(conv);
    return;
  }
  const found = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(
      and(eq(tickets.id, ref.ticketId as never), isNull(tickets.deletedAt)),
    );
  if (!found.length) {
    throw new HTTPException(404, { message: "Ticket not found" });
  }
  const [paired] = await db
    .select({
      visibility: conversations.visibility,
      aiExcluded: conversations.aiExcluded,
    })
    .from(ticketConversations)
    .innerJoin(
      conversations,
      eq(conversations.id, ticketConversations.conversationId),
    )
    .where(eq(ticketConversations.ticketId, ref.ticketId as never))
    .limit(1);
  if (paired) {
    assertAiAllowedOnConversation(paired);
  }
}

const askCopilot = defineQuillsRoute({
  method: "post",
  path: "/assistant/copilot",
  operationId: "createQuillsAdminAssistantCopilot",
  summary: "Ask the copilot about a conversation or ticket",
  description:
    "Starts a copilot run that answers a teammate's question about one conversation or ticket, and returns it in pending status. After the request commits, a worker answers with the asking teammate's access; a write tool only proposes a pending action for a teammate to approve. Poll `GET /assistant/runs/{runId}`, or reload on the workspace change stream. Records an `assistant_run.requested` event; the AI call and its usage happen in the worker. Requires the `read` permission. Answers 409 when no AI provider is configured or copilot Q&A is turned off.",
  action: "read",
  body: z
    .object({
      ...item,
      question: z.string().trim().min(1).max(4000).openapi({
        description: "The teammate's question, in plain text",
        example: "What has the customer already tried?",
      }),
      history: z
        .array(
          z.object({
            role: z.enum(["teammate", "assistant"]).openapi({
              description:
                "Who wrote the turn: `teammate` (a question) or `assistant` (a copilot answer)",
              example: "teammate",
            }),
            content: z.string().trim().min(1).max(4000).openapi({
              description: "Text of the turn",
              example: "Summarize the issue.",
            }),
          }),
        )
        .max(20)
        .default([])
        .openapi({
          description:
            "Earlier turns of this copilot thread, oldest first, so the answer can follow up. Defaults to an empty list.",
        }),
    })
    .refine(oneItem, itemMessage),
  prepare: ({ db }) => prepareCopilotAi(db),
  call: async (prepared, { workspaceId }) => {
    const quota = await checkAiReplyQuota({
      workspaceId,
      usedThisMonth: prepared.usedThisMonth,
      isByok: prepared.aiConfig.isByok,
      consume: false,
    });
    if (!quota.allowed) {
      throw new HTTPException(409, {
        message: "Workspace AI reply quota exceeded",
      });
    }
    return prepared;
  },
  response: runSchema,
  responseDescription: "The new run, in pending status",
  errors,
  event: (_input, run) => ({
    type: "assistant_run.requested",
    entityType: "assistant_run",
    entityId: run.id,
    payload: { kind: run.kind },
  }),
  handler: async ({ db, actor, body }) => {
    const [row] = await db
      .select({ config: settings.assistantConfig })
      .from(settings)
      .limit(1);
    if (!readConfig(row!.config).copilot.qa)
      throw new HTTPException(409, { message: "Copilot Q&A is turned off" });
    await requireItem(db, body);
    const { id, run } = await createRun(db, actor.principalId, "copilot", {
      conversationId: body.conversationId ?? null,
      ticketId: body.ticketId ?? null,
      question: body.question,
      history: body.history,
    });
    return runView(id, run);
  },
});

const getRun = defineQuillsRoute({
  method: "get",
  path: "/assistant/runs/{runId}",
  operationId: "getQuillsAssistantRun",
  summary: "Get one of your assistant runs",
  description:
    "Returns a copilot or other assistant run that the caller started, with its answer once the worker finishes. Only the teammate who started a run can read it; anyone else gets 404. A run is kept for 24 hours after it starts, then answers 404. Requires the `read` permission.",
  action: "read",
  params: z.object({
    runId: z.uuid().openapi({
      description: "ID of the run, a UUID returned when the run started",
      example: "0192f3c4-5b6a-7d8e-9f01-23456789abcd",
    }),
  }),
  response: runSchema,
  responseDescription: "The run and, once finished, its answer",
  errors: {
    404: "The run does not exist, expired after 24 hours, or another teammate started it",
  },
  handler: async ({ db, actor, params }) => {
    const run = await readRun(db, params.runId);
    if (!run || run.principalId !== actor.principalId)
      throw new HTTPException(404, { message: "Run not found" });
    return runView(params.runId, run);
  },
});

const TRANSFORMS = {
  more_friendly: "Rewrite the text in a warmer, more friendly tone.",
  more_formal: "Rewrite the text in a more formal, professional tone.",
  more_concise:
    "Rewrite the text to be noticeably shorter without losing any facts.",
  expand:
    "Expand the text with helpful detail that stays consistent with what is already there.",
  rephrase: "Rephrase the text in different words with the same meaning.",
  fix_grammar:
    "Fix grammar, spelling and punctuation only. Do not change the meaning or tone.",
  translate: "",
} as const;
const textAnswer = z.object({ text: z.string().min(1).max(20000) });

const transform = defineQuillsRoute({
  method: "post",
  path: "/assistant/transform",
  operationId: "createQuillsAdminAssistantTransform",
  summary: "Rewrite a text with AI",
  description:
    "Rewrites text that the teammate already has (tone, length, grammar or translation) and returns the result. Nothing is saved except an AI usage log row for the `copilot_transform` step. Requires the `read` permission. Answers 409 when no AI provider is configured and 502 when the provider call fails.",
  action: "read",
  body: z
    .object({
      kind: z
        .enum(Object.keys(TRANSFORMS) as [keyof typeof TRANSFORMS, ...string[]])
        .openapi({
          description:
            "The rewrite: `more_friendly` (warmer tone), `more_formal` (professional tone), `more_concise` (shorter, same facts), `expand` (more detail, consistent with the text), `rephrase` (new words, same meaning), `fix_grammar` (grammar, spelling and punctuation only) or `translate` (into `language`)",
          example: "more_friendly",
        }),
      text: z.string().trim().min(1).max(8000).openapi({
        description: "The text to rewrite",
        example: "We fixed it. Try again.",
      }),
      language: z.string().trim().min(2).max(60).optional().openapi({
        description:
          "Target language for `translate`, as a name or code that the model understands. Required when `kind` is `translate`; ignored otherwise.",
        example: "Spanish",
      }),
    })
    .refine((body) => body.kind !== "translate" || body.language, {
      message: "A translation needs a target language",
    }),
  prepare: ({ db }) => prepareCopilotAi(db),
  call: async (prepared, { workspaceId, body }) => {
    const quota = await checkAiReplyQuota({
      workspaceId,
      usedThisMonth: prepared.usedThisMonth,
      isByok: prepared.aiConfig.isByok,
      consume: true,
    });
    if (!quota.allowed) {
      throw new HTTPException(409, {
        message: "Workspace AI reply quota exceeded",
      });
    }
    const task =
      body.kind === "translate"
        ? `Translate the text into ${body.language}. Keep names, URLs and placeholders as they are.`
        : TRANSFORMS[body.kind as keyof typeof TRANSFORMS];
    const result = await chatJson(
      textAnswer,
      [
        {
          role: "system",
          content: [
            "You edit text for a support teammate.",
            `Task: ${task}`,
            "Keep every fact. Never add facts that are not in the text.",
            'Answer with one JSON object: {"text": string}.',
          ].join("\n"),
        },
        { role: "user", content: untrusted("text", body.text) },
      ],
      undefined,
      "deep",
      prepared.aiConfig,
    ).catch((error) => {
      throw toHttp(error);
    });
    return { ...result, isByok: prepared.aiConfig.isByok };
  },
  response: z.object({
    text: z.string().openapi({
      description: "The rewritten text",
      example: "Good news: we fixed the issue. Could you try again?",
    }),
  }),
  responseDescription: "The rewritten text",
  errors: {
    409: "No AI provider is configured, or the workspace AI reply quota is exhausted",
  },
  event: {
    none: "A rewrite changes no domain data; the usage log row is its record",
  },
  handler: async ({ db, body, called }) => {
    await logUsage(db, [
      {
        step: "copilot_transform",
        callType: "chat_completion",
        usage: called.usage,
        metadata: {
          transform: body.kind,
          ...(called.isByok ? { byok: true } : {}),
        },
      },
    ]);
    return { text: called.value.text };
  },
});

const EVENT_TYPES = [
  "answer_inserted",
  "transform_inserted",
  "summary_inserted",
  "feedback",
] as const;

const recordEvent = defineQuillsRoute({
  method: "post",
  path: "/assistant/copilot-events",
  operationId: "recordQuillsCopilotEvent",
  summary: "Record how a teammate used a copilot answer",
  description:
    "Records copilot telemetry for the copilot usage report: a teammate inserted copilot output into a reply or note, or rated it thumbs up or down. Writes one append-only event row and no outbox event. Requires the `read` permission.",
  action: "read",
  body: z
    .object({
      ...item,
      eventType: z.enum(EVENT_TYPES).openapi({
        description:
          "What happened: `answer_inserted` (a copilot answer), `transform_inserted` (a rewrite) or `summary_inserted` (a summary) was inserted, or `feedback` (the teammate rated copilot output)",
        example: "answer_inserted",
      }),
      destination: z.enum(["reply", "note"]).optional().openapi({
        description:
          "Where the output was inserted: `reply` (a customer reply) or `note` (a private note). Required for the inserted events; not allowed with `feedback`.",
        example: "reply",
      }),
      rating: z.enum(["up", "down"]).optional().openapi({
        description:
          "Thumbs rating. Required with `feedback`; not allowed with the inserted events.",
        example: "up",
      }),
      reason: z.string().trim().max(500).optional().openapi({
        description:
          "Optional free-text reason for the event, such as why a rating was down",
        example: "The answer cited an outdated article.",
      }),
    })
    .refine(oneItem, itemMessage)
    .refine(
      (body) =>
        body.eventType === "feedback"
          ? Boolean(body.rating) && !body.destination
          : Boolean(body.destination) && !body.rating,
      {
        message:
          "A feedback event needs a rating; an inserted event needs a destination",
      },
    ),
  response: z.object({
    id: z.string().openapi({
      description: "ID of the recorded event",
      example: "assistant_event_01m8rxfrbhfzr9r85b3k7q2wde",
    }),
  }),
  responseDescription: "The recorded event's ID",
  errors: {
    404: "The conversation or ticket does not exist in this workspace, or the ticket is deleted",
  },
  event: {
    none: "Append-only telemetry in assistant_events, read only by the copilot report",
  },
  handler: async ({ db, actor, body }) => {
    await requireItem(db, body);
    const [row] = await db
      .insert(assistantEvents)
      .values({
        eventType: body.eventType,
        principalId: actor.principalId,
        conversationId: (body.conversationId ?? null) as never,
        ticketId: (body.ticketId ?? null) as never,
        metadata: {
          ...(body.destination && { destination: body.destination }),
          ...(body.rating && { rating: body.rating }),
          ...(body.reason && { reason: body.reason }),
        },
      })
      .returning({ id: assistantEvents.id });
    return { id: row!.id };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...askCopilot)
  .openapi(...getRun)
  .openapi(...transform)
  .openapi(...recordEvent);
