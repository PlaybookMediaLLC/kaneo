import { and, eq, isNull } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../database/quills/schema/tickets";
import { defineQuillsRoute } from "../framework/define-route";
import { conversationParams, findConversation } from "./conversation-model";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";

// The customer ticket that shares a conversation's thread (the 1:1 pair in
// ticket_conversations). Tickets opened from a conversation are not its pair.

const getTicketLink = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/ticket",
  operationId: "getQuillsConversationTicketLink",
  summary: "Get the customer ticket of a conversation",
  description:
    "Returns a summary of the customer ticket paired with the conversation (the ticket that shares its thread), or null when there is none or it was deleted. Tickets merely opened from the conversation aren't returned. Callers without the `update` permission who belong to teams only reach conversations assigned to those teams. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  params: conversationParams,
  response: z.object({
    ticket: z
      .object({
        id: z.string().openapi({
          description: "Ticket ID (TypeID).",
          example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
        }),
        number: z.number().openapi({
          description: "Sequential ticket number within the workspace.",
          example: 1042,
        }),
        reference: z.string().openapi({
          description: "The number prefixed with `#`.",
          example: "#1042",
        }),
        title: z.string().openapi({
          description: "Ticket title.",
          example: "Refund for duplicate charge on invoice INV-2291",
        }),
        status: z
          .object({
            name: z.string().openapi({
              description: "Name of the ticket's current status.",
              example: "Waiting on engineering",
            }),
            category: z.enum(ticketStatuses.category.enumValues).openapi({
              description:
                "Category of the status. `open`: waiting on the team; `pending`: waiting on someone else; `closed`: done.",
              example: "pending",
            }),
          })
          .openapi({ description: "Current status of the ticket." }),
      })
      .nullable()
      .openapi({
        description:
          "The paired customer ticket. Null when the conversation has none or it was deleted.",
      }),
  }),
  responseDescription: "The paired customer ticket",
  errors: {
    404: "Conversation not found or hidden from the caller",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions, params }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const conversation = await findConversation(db, params.conversationId);
    assertTeamVisible(
      allowedTeams,
      conversation.assignedTeamId,
      "Conversation",
    );
    const [row] = await db
      .select({
        id: tickets.id,
        number: tickets.number,
        title: tickets.title,
        name: ticketStatuses.name,
        category: ticketStatuses.category,
      })
      .from(ticketConversations)
      .innerJoin(tickets, eq(tickets.id, ticketConversations.ticketId))
      .innerJoin(ticketStatuses, eq(ticketStatuses.id, tickets.statusId))
      .where(
        and(
          eq(ticketConversations.conversationId, params.conversationId),
          eq(ticketConversations.ticketType, "customer"),
          isNull(tickets.deletedAt),
        ),
      )
      .limit(1);
    return {
      ticket: row
        ? {
            id: row.id,
            number: row.number,
            reference: `#${row.number}`,
            title: row.title,
            status: { name: row.name, category: row.category },
          }
        : null,
    };
  },
});

/** Teammate route for the customer ticket of a conversation. */
export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...getTicketLink,
);
