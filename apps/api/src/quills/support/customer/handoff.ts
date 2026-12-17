import { eq } from "drizzle-orm";
import { apiRouter, z } from "../../../openapi";
import { conversationMessages } from "../../../database/quills/schema/conversation";
import { handoffToTeam, assistantReplyEvent } from "../assistant-handoff";
import { conflict, conversationParams } from "../conversation-model";
import { defineQuillsRoute } from "../../framework/define-route";
import { type Customer, title } from "../../portal/feedback/viewer";
import {
  customerMessageSchema,
  ownConversation,
  requireSurface,
  selectCustomerMessages,
  toMessages,
} from "./model";

/**
 * Deterministic customer-triggered handoff routes (`POST /widget/conversations/{id}/handoff`
 * and `POST /support/conversations/{id}/handoff`, #299).
 * Immediately ends any active AI involvement, posts a structured private handoff summary note
 * for teammates, marks waitingSince, and sends a confirmation reply — zero LLM call!
 */
export const handoffRoutes = (audience: Customer) => {
  const prefix = audience === "portal" ? "support" : "widget";
  return apiRouter().openapi(
    ...defineQuillsRoute({
      audience,
      method: "post",
      path: `/${prefix}/conversations/{conversationId}/handoff`,
      operationId: `handoffQuills${title(audience)}Conversation`,
      summary: "Hand off a conversation to a human teammate",
      description: `Hands one of the caller's conversations from the AI assistant to the team, for a customer who asks for a person. Makes no AI model call. Ends the assistant's active involvement so it stops replying, adds an internal handoff summary note for teammates, posts the confirmation reply "I've connected you with our team.", and sets the conversation open and waiting for the team. Already handed-off, merged and spam conversations return 409. Records a \`conversation.handed_off\` event. Limited to 20 attempts per 15 minutes per client IP address${audience === "portal" ? " and per signed-in account" : ""}, failed ones included (429). ${
        audience === "portal"
          ? "Called by a customer signed in to the portal with their session (401 when signed out). 404 while the portal or its support is off; 403 when a private portal doesn't admit the caller or the customer is blocked."
          : "Called by the embedded widget with its visitor session as a Bearer token (401 without a live session). 404 while the widget's messenger tab is off. 403 for a blocked visitor or a host origin that the widget doesn't allow."
      } Writes from a blocked IP address also get 403.`,
      action: "update",
      rateLimit: { limit: 20, windowSeconds: 900, per: "caller" },
      params: conversationParams,
      response: z.object({
        handedOff: z.literal(true).openapi({
          description: "Always `true`: the conversation was handed off.",
          example: true,
        }),
        message: customerMessageSchema,
      }),
      responseDescription: "Confirmation message after deterministic handoff",
      errors: {
        409: "Already handed off, merged or marked as spam",
        404: `Conversation not found or not the caller's, or ${audience === "portal" ? "the portal or its support is off" : "the widget's messenger tab is off"}`,
      },
      event: ({ params }, result) => [
        {
          type: "conversation.handed_off",
          entityType: "conversation",
          entityId: params.conversationId,
          payload: { reason: "customer_requested" },
        },
        assistantReplyEvent(params.conversationId, result.message.id),
      ],
      handler: async ({ db, caller, params }) => {
        await requireSurface(db, audience, caller, "messenger");
        const me = caller.principalId;
        const conversation = await ownConversation(
          db,
          me,
          params.conversationId,
          true,
        );
        if (conversation.channel !== "messenger")
          throw conflict("Only messenger conversations support handoff.");
        const replyId = await handoffToTeam(db, conversation, {
          reason: "explicit_request",
          attemptedSteps: ["Customer asked for a teammate."],
        });
        const rows = await selectCustomerMessages(
          db,
          me!,
          eq(conversationMessages.id, replyId),
        );
        return {
          handedOff: true as const,
          message: toMessages(rows)[0]!,
        };
      },
    }),
  );
};
