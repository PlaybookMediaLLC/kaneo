import { and, eq, isNull, or, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { tickets } from "../../database/quills/schema/tickets";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  findTicket,
  notFound,
  pairConversationId,
  ticketParams,
  type TicketRow,
} from "./ticket-view";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";

const readState = z.object({
  agentLastReadAt: nullableResponseTimestamp.openapi({
    description:
      "Teammates' shared read marker, in ISO 8601 UTC: messages created after it count as unread for teammates. Null when the ticket was never read.",
    example: "2026-03-14T09:31:00.000Z",
  }),
});
const markerNote =
  "The marker is shared by all teammates. A customer ticket keeps it on its paired conversation; any other ticket keeps it on the ticket, without changing the ticket's `updatedAt`. Callers without the `update` permission who belong to teams only reach tickets assigned to those teams. Requires the `read` permission. Records no event.";
const marker = {
  none: "The teammate read marker is a view state; the source publishes no change event for it.",
};

/** A customer pair keeps its read marker on the conversation; any other ticket on itself. */
async function setMarker(db: Database, ticket: TicketRow, at: Date | null) {
  const pair = await pairConversationId(db, ticket.id);
  if (pair)
    await db
      .update(conversations)
      .set({ agentLastReadAt: at })
      .where(eq(conversations.id, pair));
  else
    await db
      .update(tickets)
      // Keeps updated_at: reading a ticket must not move it in the recent-first list.
      .set({ assigneeLastReadAt: at, updatedAt: sql`${tickets.updatedAt}` })
      .where(eq(tickets.id, ticket.id));
  return { agentLastReadAt: at, pair };
}

const markRead = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/read",
  operationId: "markQuillsTicketRead",
  summary: "Mark a support ticket read for teammates",
  description: `Sets the teammate read marker to now, so every message counts as read. ${markerNote}`,
  action: "read",
  callerActions: true,
  params: ticketParams,
  response: readState,
  responseDescription: "The teammate read marker",
  errors: { 404: "Ticket not found, deleted, or hidden from the caller" },
  event: marker,
  handler: async ({ db, workspaceId, actor, actions, params }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const ticket = await findTicket(db, params.ticketId);
    assertTeamVisible(allowedTeams, ticket.assigneeTeamId, "Ticket");
    const { agentLastReadAt } = await setMarker(db, ticket, new Date());
    return { agentLastReadAt };
  },
});

const markUnread = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/unread",
  operationId: "markQuillsTicketUnread",
  summary: "Mark a support ticket unread from one message",
  description: `Moves the teammate read marker to just before a message, so that message and every later one count as unread for teammates. ${markerNote}`,
  action: "read",
  callerActions: true,
  params: ticketParams,
  body: z.object({
    messageId: flexibleToTypeIdSchema("conversation_msg").openapi({
      description:
        "First message to mark unread (TypeID or UUID). Must be a non-deleted message of the ticket's thread, including its paired conversation.",
      example: "conversation_msg_01m8ry2xt9fzv9y3vza7xjnt5j",
    }),
  }),
  response: readState,
  responseDescription: "The teammate read marker",
  errors: {
    404: "Ticket not found, deleted or hidden from the caller, or the message isn't in its thread",
  },
  event: marker,
  handler: async ({ db, workspaceId, actor, actions, params, body }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const ticket = await findTicket(db, params.ticketId);
    assertTeamVisible(allowedTeams, ticket.assigneeTeamId, "Ticket");
    const pair = await pairConversationId(db, ticket.id);
    const [message] = await db
      .select({ createdAt: conversationMessages.createdAt })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.id, body.messageId),
          isNull(conversationMessages.deletedAt),
          pair
            ? or(
                eq(conversationMessages.ticketId, ticket.id),
                eq(conversationMessages.conversationId, pair),
              )
            : eq(conversationMessages.ticketId, ticket.id),
        ),
      );
    if (!message) throw notFound("Message");
    // One millisecond before the message, so the message itself reads as unread.
    const { agentLastReadAt } = await setMarker(
      db,
      ticket,
      new Date(message.createdAt.getTime() - 1),
    );
    return { agentLastReadAt };
  },
});

/** Teammate read markers for tickets. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...markRead)
  .openapi(...markUnread);
