// Query and response schemas of the inbox routes, with their OpenAPI descriptions and examples.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { z } from "../../openapi";
import { listFilters } from "./conversation-list";
import { conversationItem } from "./conversation-model";
import { ticketSchema } from "./ticket-view";

export const inboxQuery = listFilters
  .omit({ status: true, sort: true, cursor: true })
  .extend({
    facet: z
      .enum(["open", "waiting", "closed", "all"])
      .default("open")
      .openapi({
        description:
          "Inbox tab. `open`: open conversations and tickets in an `open` status category; `waiting`: snoozed conversations and tickets in a `pending` category; `closed`: closed conversations and tickets in a `closed` category; `all`: every status. Defaults to `open`.",
        example: "open",
      }),
    kind: z.enum(["conversation", "ticket"]).optional().openapi({
      description:
        "Only one kind of item. `conversation`: conversations only; `ticket`: tickets only. Omit for both.",
      example: "ticket",
    }),
    sort: z
      .enum(["recent", "oldest", "created", "priority"])
      .default("recent")
      .openapi({
        description:
          "Sort order across both kinds. `recent`: latest activity first (a conversation's last message or creation, a ticket's last change); `oldest`: earliest activity first; `created`: newest first; `priority`: `urgent` to lowest, then latest activity. On a tie the conversation comes first. Defaults to `recent`.",
        example: "recent",
      }),
    cursor: z.string().min(1).max(300).optional().openapi({
      description:
        "Opaque `nextCursor` from the previous page, up to 300 characters. Omit for the first page.",
      example:
        "eyJjIjoiY29udmVyc2F0aW9uXzAxbThyeHY5d3plMDVzazNtYzJ4NXNzN2Q4IiwidCI6bnVsbH0",
    }),
  });
export const inboxResponse = z.object({
  // One closed object: `conversation` is set for a conversation item, `ticket` for a ticket item.
  items: z
    .array(
      z
        .object({
          kind: z.enum(["conversation", "ticket"]).openapi({
            description:
              "Item kind. `conversation`: `conversation` is set; `ticket`: `ticket` is set.",
            example: "conversation",
          }),
          conversation: conversationItem.optional().openapi({
            description:
              "The conversation, when `kind` is `conversation`. Absent for a ticket.",
          }),
          ticket: ticketSchema.optional(),
        })
        .openapi({
          description:
            "One inbox item: a conversation (with `conversation` set) or a ticket (with `ticket` set).",
        }),
    )
    .openapi({ description: "Inbox items in the requested sort." }),
  nextCursor: z.string().nullable().openapi({
    description:
      "Opaque cursor for the next page, to pass as `cursor`. Null on the last page.",
    example:
      "eyJjIjoiY29udmVyc2F0aW9uXzAxbThyeHY5d3plMDVzazNtYzJ4NXNzN2Q4IiwidCI6bnVsbH0",
  }),
  hasMore: z.boolean().openapi({
    description: "Whether more items follow this page.",
    example: true,
  }),
});
export const inboxCountsResponse = z.object({
  mine: z.number().openapi({
    description:
      "Number of open conversations assigned to the caller, excluding spam-ended, archived and test conversations.",
    example: 7,
  }),
  unassigned: z.number().openapi({
    description:
      "Number of open conversations with no assigned teammate, excluding spam-ended, archived and test conversations.",
    example: 3,
  }),
  ticketsByType: z
    .object({
      customer: z.number().openapi({
        description:
          "Number of open customer tickets without a linked conversation, plus open conversations paired with a customer ticket (each pair counts once).",
        example: 12,
      }),
      back_office: z.number().openapi({
        description: "Number of open back-office tickets.",
        example: 4,
      }),
      tracker: z.number().openapi({
        description: "Number of open tracker tickets.",
        example: 1,
      }),
    })
    .openapi({
      description:
        "Open tickets (status category `open`) by category, excluding test customers' tickets.",
    }),
  test: z.number().openapi({
    description:
      "Number of test conversations (started by a teammate's test customer) in any status.",
    example: 2,
  }),
});
export const inboxSegmentsResponse = z.object({
  items: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "Segment ID (TypeID).",
          example: "segment_01m8rzdgxqecrb4122hfmgm2he",
        }),
        name: z.string().openapi({
          description: "Segment name.",
          example: "Enterprise customers",
        }),
        color: z.string().openapi({
          description: "Badge color as a six-digit hex code in `#RRGGBB` form.",
          example: "#6366f1",
        }),
        count: z.number().openapi({
          description:
            "Number of open conversations whose customer is in the segment. Zero when there are none.",
          example: 5,
        }),
      }),
    )
    .openapi({ description: "Live segments, ordered by name." }),
});
