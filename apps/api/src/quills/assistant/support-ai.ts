import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { conversationAttributeDefinitions } from "../../database/quills/schema/conversation-attributes";
import { ticketSummaries } from "../../database/quills/schema/ticket-summary";
import { tickets } from "../../database/quills/schema/tickets";
import { ticketTypes } from "../../database/quills/schema/ticket-types";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { findConversation } from "../support/conversation-model";
import { requireItem } from "./copilot";
import { chatJson, requireAi, toHttp, untrusted } from "./provider";
import { createRun, logUsage, runSchema, runView } from "./runs";

// AI features of conversations and tickets. A summary is stored by a worker after commit. A
// translation, a detection preview and field suggestions are runs that a worker answers. An
// attribute description draft uses only the request text, so it calls the provider in `load`.

const conversationParams = z.object({
  conversationId: flexibleToTypeIdSchema("conversation").openapi({
    description: "The conversation's ID (TypeID or UUID)",
    example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
  }),
});
const ticketParams = z.object({
  ticketId: flexibleToTypeIdSchema("ticket").openapi({
    description: "The ticket's ID (TypeID or UUID)",
    example: "ticket_01m8rxfrbhfzr9r83t8d2n37cb",
  }),
});
const requested = z.object({
  requested: z.literal(true).openapi({
    description: "Always true: the request was recorded for a worker",
    example: true,
  }),
});
const noAi = "The instance has no AI provider configured";
const notFound = (what: string) =>
  new HTTPException(404, { message: `${what} not found` });
const aiLoad = async () => {
  requireAi();
};
const runEvent = (_input: unknown, run: { id: string; kind: string }) => ({
  type: "assistant_run.requested" as const,
  entityType: "assistant_run" as const,
  entityId: run.id,
  payload: { kind: run.kind },
});

const conversationSummary = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/summary",
  operationId: "requestQuillsConversationSummary",
  summary: "Summarize a conversation",
  description:
    "Requests an AI summary of a conversation. Records a `conversation.summary_requested` event; a worker then writes the summary with the AI provider after commit (the conversation read returns it) and records `conversation.summarized`. Requires the `update` permission.",
  action: "update",
  params: conversationParams,
  load: aiLoad,
  response: requested,
  responseDescription: "The request was recorded",
  errors: { 404: "No conversation with this ID in the workspace", 409: noAi },
  event: ({ params }) => ({
    type: "conversation.summary_requested",
    entityType: "conversation",
    entityId: params.conversationId,
  }),
  handler: async ({ db, params }) => {
    await requireItem(db, params);
    return { requested: true as const };
  },
});

const ticketSummary = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/summary",
  operationId: "requestQuillsTicketSummary",
  summary: "Summarize a ticket",
  description:
    "Requests an AI summary of a ticket. Records a `ticket.summary_requested` event; a worker then writes the summary with the AI provider after commit and records `ticket.summarized`. Read it with the ticket summary route. Requires the `update` permission.",
  action: "update",
  params: ticketParams,
  load: aiLoad,
  response: requested,
  responseDescription: "The request was recorded",
  errors: { 404: "No live ticket with this ID in the workspace", 409: noAi },
  event: ({ params }) => ({
    type: "ticket.summary_requested",
    entityType: "ticket",
    entityId: params.ticketId,
  }),
  handler: async ({ db, params }) => {
    await requireItem(db, params);
    return { requested: true as const };
  },
});

const getTicketSummary = defineQuillsRoute({
  method: "get",
  path: "/tickets/{ticketId}/summary",
  operationId: "getQuillsTicketSummary",
  summary: "Get a ticket's AI summary",
  description:
    "Returns the ticket's stored AI summary. The fields are null until a summary was written; request one first. Requires the `read` permission.",
  action: "read",
  params: ticketParams,
  response: z.object({
    ticketId: z.string().openapi({
      description: "The ticket's ID",
      example: "ticket_01m8rxfrbhfzr9r83t8d2n37cb",
    }),
    summary: z.string().nullable().openapi({
      description: "The AI summary. Null when none was written yet.",
      example:
        "The customer cannot export invoices; the team confirmed a bug and promised a fix this week.",
    }),
    updatedAt: nullableResponseTimestamp.openapi({
      description: "When the summary was last written. Null when none exists.",
      example: "2026-11-30T14:05:00.000Z",
    }),
  }),
  responseDescription: "The stored summary, or null",
  errors: { 404: "No live ticket with this ID in the workspace" },
  handler: async ({ db, params }) => {
    await requireItem(db, params);
    const [row] = await db
      .select({
        summary: ticketSummaries.summary,
        updatedAt: ticketSummaries.updatedAt,
      })
      .from(ticketSummaries)
      .where(eq(ticketSummaries.ticketId, params.ticketId));
    return {
      ticketId: params.ticketId,
      summary: row?.summary ?? null,
      updatedAt: row?.updatedAt ?? null,
    };
  },
});

const translate = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/messages/{messageId}/translate",
  operationId: "translateQuillsConversationMessages",
  summary: "Translate a conversation message",
  description:
    "Translates one message with AI. Returns a pending run; a worker stores the translation as its `text`. Poll the run with the assistant run route. Nothing is stored on the message. Records an `assistant_run.requested` event. Requires the `read` permission.",
  action: "read",
  params: conversationParams.extend({
    messageId: flexibleToTypeIdSchema("conversation_msg").openapi({
      description: "The message's ID (TypeID or UUID), in this conversation",
      example: "conversation_msg_01m8rxfrbhfzr9r84qkepvgcsq",
    }),
  }),
  body: z.object({
    language: z.string().trim().min(2).max(60).openapi({
      description:
        "Target language, as a name or code that the model understands",
      example: "Spanish",
    }),
  }),
  load: aiLoad,
  response: runSchema,
  responseDescription: "The pending run",
  errors: {
    404: "No conversation with this ID, or no live message with this ID in it",
    409: noAi,
  },
  event: runEvent,
  handler: async ({ db, actor, params, body }) => {
    const [message] = await db
      .select({ id: conversationMessages.id })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.id, params.messageId),
          eq(conversationMessages.conversationId, params.conversationId),
          isNull(conversationMessages.deletedAt),
        ),
      );
    if (!message) throw notFound("Message");
    const { id, run } = await createRun(
      db,
      actor.principalId,
      "translate_message",
      { messageId: message.id, language: body.language },
    );
    return runView(id, run);
  },
});

const replySuggestion = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/reply-suggestion",
  operationId: "suggestQuillsConversationReply",
  summary: "Draft the next reply to the customer with AI",
  description:
    "Drafts the next reply to the customer with AI. Returns a pending run; a worker stores a draft reply as its `text`, with the sources it used as `citations`. Poll the run with the assistant run route. Nothing is sent: a teammate edits and sends it. Private notes are not used. Records an `assistant_run.requested` event. Requires the `read` permission.",
  action: "read",
  params: conversationParams,
  load: aiLoad,
  response: runSchema,
  responseDescription: "The pending run",
  errors: { 404: "No conversation with this ID in the workspace", 409: noAi },
  event: runEvent,
  handler: async ({ db, actor, params }) => {
    const conversation = await findConversation(db, params.conversationId);
    const { id, run } = await createRun(
      db,
      actor.principalId,
      "reply_suggestion",
      { conversationId: conversation.id },
    );
    return runView(id, run);
  },
});

const textAnswer = z.object({ text: z.string().min(1).max(500) });

const draftDescription = defineQuillsRoute({
  method: "post",
  path: "/conversation-attributes/description-draft",
  operationId: "draftQuillsAttributeDescriptions",
  summary: "Draft a conversation attribute description with AI",
  description:
    "Drafts, synchronously, a one- or two-sentence description that tells AI detection what an attribute means. Uses only the request text; nothing is saved except the AI usage log row. A provider failure returns 502. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    label: z.string().trim().min(1).max(80).openapi({
      description: "The attribute's label",
      example: "Plan",
    }),
    fieldType: z.string().trim().min(1).max(40).openapi({
      description:
        "The attribute's field type, for example text, number, select, multi_select, checkbox or date",
      example: "select",
    }),
    options: z
      .array(z.string().trim().min(1).max(100))
      .max(50)
      .default([])
      .openapi({
        description:
          "The attribute's allowed values, for select types. Default: none.",
        example: ["free", "pro", "enterprise"],
      }),
  }),
  load: async ({ body }) => {
    requireAi();
    return chatJson(textAnswer, [
      {
        role: "system",
        content:
          'You write one or two sentences that describe a support conversation attribute, so that an AI can decide its value from a conversation. Answer with one JSON object: {"text": string}.',
      },
      {
        role: "user",
        content: untrusted(
          "attribute",
          `Label: ${body.label}\nType: ${body.fieldType}\nOptions: ${body.options.join(", ") || "none"}`,
        ),
      },
    ]).catch((error) => {
      throw toHttp(error);
    });
  },
  response: z.object({
    text: z.string().openapi({
      description: "The drafted description",
      example:
        "The customer's subscription plan, as named in the conversation.",
    }),
  }),
  responseDescription: "The drafted description",
  errors: { 409: noAi },
  event: {
    none: "A draft changes no domain data; the usage log row is its record",
  },
  handler: async ({ db, loaded }) => {
    await logUsage(db, [
      {
        step: "attribute_description",
        callType: "chat_completion",
        usage: loaded.usage,
      },
    ]);
    return { text: loaded.value.text };
  },
});

const detectionPreview = defineQuillsRoute({
  method: "post",
  path: "/conversation-attributes/{attributeId}/detection-preview",
  operationId: "previewQuillsAttributeDetection",
  summary: "Preview AI detection of an attribute on a conversation",
  description:
    "Previews AI detection of an attribute on one conversation. Returns a pending run; a worker stores the detected value in `values`. Poll the run with the assistant run route. Nothing is written to the conversation. Records an `assistant_run.requested` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: z.object({
    attributeId: flexibleToTypeIdSchema("conv_attr").openapi({
      description: "The conversation attribute's ID (TypeID or UUID)",
      example: "conv_attr_01m8rxfrbhfzr9r84wtdjjzmgm",
    }),
  }),
  body: z.object({
    conversationId: flexibleToTypeIdSchema("conversation").openapi({
      description: "The conversation to run detection on (TypeID or UUID)",
      example: "conversation_01m8rxfrbhfzr9r83gw2ecw92z",
    }),
  }),
  load: aiLoad,
  response: runSchema,
  responseDescription: "The pending run",
  errors: {
    404: "No active (unarchived) attribute with this ID, or no conversation with this ID",
    409: noAi,
  },
  event: runEvent,
  handler: async ({ db, actor, params, body }) => {
    const [attribute] = await db
      .select({ id: conversationAttributeDefinitions.id })
      .from(conversationAttributeDefinitions)
      .where(
        and(
          eq(conversationAttributeDefinitions.id, params.attributeId),
          isNull(conversationAttributeDefinitions.archivedAt),
        ),
      );
    if (!attribute) throw notFound("Attribute");
    await requireItem(db, body);
    const { id, run } = await createRun(
      db,
      actor.principalId,
      "attribute_preview",
      { attributeId: attribute.id, conversationId: body.conversationId },
    );
    return runView(id, run);
  },
});

async function typedTicket(db: Database, id: string) {
  const [ticket] = await db
    .select({ id: tickets.id, fields: ticketTypes.fields })
    .from(tickets)
    .leftJoin(ticketTypes, eq(ticketTypes.id, tickets.ticketTypeId))
    .where(and(eq(tickets.id, id as never), isNull(tickets.deletedAt)));
  if (!ticket) throw notFound("Ticket");
  if (!ticket.fields?.length)
    throw new HTTPException(409, {
      message: "This ticket's type has no fields to suggest",
    });
  return ticket;
}

const fieldSuggestions = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/field-suggestions",
  operationId: "suggestQuillsTicketFieldValues",
  summary: "Suggest values for a ticket's fields with AI",
  description:
    "Suggests values for a ticket's type fields with AI. Returns a pending run; a worker stores one suggestion per field in `values`. Poll the run with the assistant run route. Nothing is written to the ticket. Records an `assistant_run.requested` event. Requires the `read` permission.",
  action: "read",
  params: ticketParams,
  load: aiLoad,
  response: runSchema,
  responseDescription: "The pending run",
  errors: {
    404: "No live ticket with this ID in the workspace",
    409: "The instance has no AI provider configured, or the ticket's type has no fields",
  },
  event: runEvent,
  handler: async ({ db, actor, params }) => {
    const ticket = await typedTicket(db, params.ticketId);
    const { id, run } = await createRun(
      db,
      actor.principalId,
      "ticket_fields",
      {
        ticketId: ticket.id,
      },
    );
    return runView(id, run);
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...conversationSummary)
  .openapi(...ticketSummary)
  .openapi(...getTicketSummary)
  .openapi(...translate)
  .openapi(...replySuggestion)
  .openapi(...draftDescription)
  .openapi(...detectionPreview)
  .openapi(...fieldSuggestions);
