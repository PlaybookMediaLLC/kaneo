// Params and response schemas of the ticket link routes, with their OpenAPI descriptions and examples.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";
import { ticketParams, ticketSchema } from "./ticket-view";

export const changed = z.object({
  changed: z.boolean().openapi({
    description:
      "Whether the call changed anything. False when the link was already in the requested state.",
    example: true,
  }),
});
export const trackerParams = ticketParams.extend({
  trackerTicketId: flexibleToTypeIdSchema("ticket").openapi({
    description:
      "Tracker ticket (a ticket of category `tracker`). Accepts the TypeID or its UUID.",
    example: "ticket_01m8ry2xt9fzv9y3w85v7zh5h9",
  }),
});
export const linksResponse = z.object({
  tracker: ticketSchema.nullable(),
  linked: z.array(ticketSchema).openapi({
    description:
      "Tickets this tracker tracks, by ascending number. Empty unless the ticket is a tracker.",
  }),
});
export const conversationLinkParams = ticketParams.extend({
  conversationId: flexibleToTypeIdSchema("conversation").openapi({
    description: "Conversation to link. Accepts the TypeID or its UUID.",
    example: "conversation_01m8ry2xt8fzv9y3vgkyf110vz",
  }),
});
export const linkedConversationsResponse = z.object({
  pairConversationId: z.string().nullable().openapi({
    description:
      "Conversation that shares a customer ticket's thread (TypeID). Null when the ticket has no pair.",
    example: "conversation_01m8ry2xt8fzv9y3vgkyf110vz",
  }),
  provenanceConversationIds: z.array(z.string()).openapi({
    description:
      "Conversations the ticket was opened from (TypeIDs), oldest link first, at most 100. Excludes the pair.",
    example: ["conversation_01m8ry2xt8fzv9y3vgkyf110vz"],
  }),
  count: z.number().openapi({
    description: "Number of entries in `provenanceConversationIds`.",
    example: 1,
  }),
});
