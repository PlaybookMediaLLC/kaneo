import { apiRouter, z, type BaseVariables } from "../../../openapi";
import { defineQuillsRoute } from "../../framework/define-route";
import { conversationParams, findConversation } from "../conversation-model";
import { isTyping, signalTyping } from "./model";

// The teammate side of the typing markers that the customer routes write and read.

const errors = { 404: "Conversation not found in this workspace" };

const read = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/typing",
  operationId: "getQuillsConversationTyping",
  summary: "Get whether the customer is typing",
  description:
    "Returns whether the conversation's customer is typing: true for 8 seconds after the customer's widget or portal last signaled typing. Requires the `read` permission.",
  action: "read",
  params: conversationParams,
  response: z.object({
    visitorTyping: z.boolean().openapi({
      description:
        "Whether the customer signaled typing in the last 8 seconds.",
      example: false,
    }),
  }),
  responseDescription: "The customer's typing state",
  errors,
  handler: async ({ db, params }) => {
    const conversation = await findConversation(db, params.conversationId);
    return { visitorTyping: await isTyping(db, conversation.id, "visitor") };
  },
});

const write = defineQuillsRoute({
  method: "put",
  path: "/conversations/{conversationId}/typing",
  operationId: "sendQuillsConversationTyping",
  summary: "Signal that a teammate is typing to the customer",
  description:
    "Signals that a teammate is typing in the conversation. The team side keeps one marker that lapses 8 seconds after the latest signal; the customer reads it as `teamTyping` when loading the conversation. Records no event, since the marker is ephemeral. Requires the `update` permission.",
  action: "update",
  params: conversationParams,
  response: z.object({
    ok: z.literal(true).openapi({
      description: "Always `true`: the signal is stored.",
      example: true,
    }),
  }),
  responseDescription: "The signal is stored",
  errors,
  event: { none: "Ephemeral: the marker lapses after a few seconds" },
  handler: async ({ db, params }) => {
    const conversation = await findConversation(db, params.conversationId);
    await signalTyping(db, conversation.id, "agent");
    return { ok: true as const };
  },
});

/** Teammate routes for typing markers. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...read)
  .openapi(...write);
