import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { HTTPException } from "hono/http-exception";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import {
  conversationMessageMentions,
  conversationMessages,
} from "../../database/quills/schema/conversation";
import { ticketActivity } from "../../database/quills/schema/ticket-activity";
import {
  ticketConversations,
  tickets,
} from "../../database/quills/schema/tickets";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import { assertQuillsItemShare } from "../framework/item-share-access";
import { memberUserIds } from "../framework/platform-reads";
import { currentTeammates, findConversation } from "./conversation-model";
import { insertReply as replyToConversation } from "./conversation-ops";
import {
  enqueueScheduledSendJob,
  resolveScheduledSendAt,
} from "./scheduled-send-ops";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";
import { lockedLinkedTickets, lockTickets } from "./ticket-lifecycle";
import {
  findTicket,
  notFound,
  pairConversationId,
  subscribe,
  ticketParams,
  type TicketRow,
} from "./ticket-view";

type MessageRow = typeof conversationMessages.$inferSelect;
const teamScope =
  "Callers without the `update` permission who belong to one or more teams only reach tickets assigned to those teams; any other ticket is not found.";

const messageSchema = z.object({
  id: z.string().openapi({
    description: "Message ID (TypeID).",
    example: "conversation_msg_01m8ry2xt9fzv9y3vza7xjnt5j",
  }),
  ticketId: z.string().nullable().openapi({
    description:
      "Ticket the message is stored on (TypeID). Null when it's stored on the paired conversation instead.",
    example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
  }),
  conversationId: z.string().nullable().openapi({
    description:
      "Conversation the message is stored on (TypeID). Set for messages of a customer ticket's paired conversation; null for messages stored on the ticket.",
    example: null,
  }),
  senderType: z.enum(conversationMessages.senderType.enumValues).openapi({
    description:
      "Who wrote the message. `visitor`: the customer; `agent`: a teammate; `system`: written automatically for status and link updates.",
    example: "agent",
  }),
  isInternal: z.boolean().openapi({
    description:
      "Whether the message is an internal note, never shown to the customer.",
    example: false,
  }),
  sendStatus: z.enum(["sent", "scheduled", "recalled"]).openapi({
    description:
      "Delivery state. `sent`: posted; `scheduled`: held until `scheduledSendAt` and can still be recalled; `recalled`: withdrawn before delivery.",
    example: "sent",
  }),
  scheduledSendAt: nullableResponseTimestamp.openapi({
    description:
      "Time a scheduled message will be sent, in ISO 8601 UTC. Null for a message that wasn't scheduled.",
    example: null,
  }),
  author: z
    .object({
      principalId: z.string().openapi({
        description: "Principal ID of the author (TypeID).",
        example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
      }),
      displayName: z.string().nullable().openapi({
        description: "Author's display name. Null when unknown.",
        example: "Dana Whitaker",
      }),
    })
    .nullable()
    .openapi({
      description: "Author of the message. Null for system messages.",
    }),
  content: z.string().openapi({
    description: "Message text.",
    example:
      "We've issued the refund; it should arrive within 5 business days.",
  }),
  systemEvent: z
    .object({
      kind: z.string().openapi({
        description: "Kind of system event, such as `ticket_status_changed`.",
        example: "ticket_status_changed",
      }),
      stageLabel: z.string().optional().openapi({
        description:
          "Requester-facing stage label the ticket moved to, for a status change.",
        example: "In progress",
      }),
      closed: z.boolean().optional().openapi({
        description: "Present and true when the event closed the ticket.",
        example: true,
      }),
      ticketReference: z.string().optional().openapi({
        description: "Reference (`#1042`) of a ticket the event names.",
        example: "#1042",
      }),
      trackerReference: z.string().optional().openapi({
        description: "Reference (`#987`) of a tracker the event names.",
        example: "#987",
      }),
    })
    .nullable()
    .openapi({
      description:
        "Details of a system message, such as a status change. Null for messages people wrote.",
    }),
  createdAt: responseTimestamp.openapi({
    description: "Time the message was created, in ISO 8601 UTC.",
    example: "2026-03-14T09:30:12.000Z",
  }),
});

async function messageViews(db: Database, rows: MessageRow[]) {
  const ids = [
    ...new Set(rows.flatMap((r) => (r.principalId ? [r.principalId] : []))),
  ];
  const names = new Map(
    (ids.length
      ? await db
          .select({ id: principal.id, name: principal.displayName })
          .from(principal)
          .where(inArray(principal.id, ids))
      : []
    ).map((r) => [r.id as string, r.name]),
  );
  return rows.map((r) => {
    const event = r.metadata?.systemEvent;
    return {
      id: r.id,
      ticketId: r.ticketId,
      conversationId: r.conversationId,
      senderType: r.senderType,
      isInternal: r.isInternal,
      sendStatus: r.sendStatus,
      scheduledSendAt: r.scheduledSendAt,
      author: r.principalId
        ? {
            principalId: r.principalId,
            displayName: names.get(r.principalId) ?? null,
          }
        : null,
      content: r.content,
      systemEvent: event
        ? {
            kind: event.kind,
            stageLabel: event.stageLabel,
            closed: event.closed,
            ticketReference: event.ticketReference,
            trackerReference: event.trackerReference,
          }
        : null,
      createdAt: r.createdAt,
    };
  });
}

/** The ticket's own rows plus, for a customer pair, its conversation's rows. */
async function threadOf(
  db: Database,
  ticketId: TypeId<"ticket">,
): Promise<SQL> {
  const pair = await pairConversationId(db, ticketId);
  return pair
    ? or(
        eq(conversationMessages.ticketId, ticketId),
        eq(conversationMessages.conversationId, pair),
      )!
    : eq(conversationMessages.ticketId, ticketId);
}

const listMessages = defineQuillsRoute({
  method: "get",
  path: "/tickets/{ticketId}/messages",
  operationId: "listQuillsTicketMessages",
  summary: "List a support ticket's thread",
  description: `Returns the newest page of the ticket's thread, oldest message first within the page. A customer ticket's thread also includes its paired conversation's messages. Deleted and recalled messages are left out, and internal notes only appear with \`includeInternal=true\`. To page back in time, pass \`nextCursor\` as \`before\`. ${teamScope} Requires the \`read\` permission.`,
  action: "read",
  allowItemScoped: "read",
  callerActions: true,
  params: ticketParams,
  query: z.object({
    before: flexibleToTypeIdSchema("conversation_msg").optional().openapi({
      description:
        "Return messages older than this message (TypeID or UUID), usually the previous page's `nextCursor`. Omit for the newest page.",
      example: "conversation_msg_01m8ry2xt9fzv9y3vza7xjnt5j",
    }),
    includeInternal: z.enum(["true", "false"]).default("false").openapi({
      description: "`true` also returns internal notes. Defaults to `false`.",
      example: "true",
    }),
    limit: pagingNumber(1, 100, 50).openapi({
      description:
        "Maximum number of messages to return, from 1 to 100. Defaults to 50.",
      example: 50,
    }),
  }),
  response: z.object({
    items: z.array(messageSchema).openapi({
      description: "Messages on this page, oldest first.",
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        "ID of the oldest message on this page, to pass as `before` for older messages. Null when there are none.",
      example: "conversation_msg_01m8ry2xt9fzv9y3vza7xjnt5j",
    }),
    hasMore: z.boolean().openapi({
      description: "Whether older messages exist before this page.",
      example: false,
    }),
  }),
  responseDescription: "One page of the thread",
  errors: {
    404: "Ticket not found or hidden from the caller, or the `before` message isn't in the visible thread",
  },
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    query,
    isLimitedCollaborator,
  }) => {
    const ticket = await findTicket(db, params.ticketId);
    if (isLimitedCollaborator) {
      await assertQuillsItemShare(db, actor.userId, "ticket", params.ticketId);
    } else {
      const allowedTeams = await resolveAllowedTeamIds(
        db,
        workspaceId,
        actor,
        actions,
      );
      assertTeamVisible(allowedTeams, ticket.assigneeTeamId, "Ticket");
    }
    const thread = await threadOf(db, params.ticketId);
    const visible = and(
      thread,
      isNull(conversationMessages.deletedAt),
      ne(conversationMessages.sendStatus, "recalled"),
      query.includeInternal === "true"
        ? undefined
        : eq(conversationMessages.isInternal, false),
    );
    let before;
    if (query.before) {
      const [cursor] = await db
        .select({
          at: sql<string>`${conversationMessages.createdAt}::text`,
          id: sql<string>`${conversationMessages.id}::text`,
        })
        .from(conversationMessages)
        .where(and(visible, eq(conversationMessages.id, query.before)));
      if (!cursor) throw notFound("Message");
      before = sql`(${conversationMessages.createdAt}, ${conversationMessages.id}) < (${cursor.at}::timestamptz, ${cursor.id}::uuid)`;
    }
    const rows = await db
      .select()
      .from(conversationMessages)
      .where(and(visible, before))
      .orderBy(
        desc(conversationMessages.createdAt),
        desc(conversationMessages.id),
      )
      .limit(query.limit + 1);
    const hasMore = rows.length > query.limit;
    const page = rows.slice(0, query.limit).reverse();
    return {
      items: await messageViews(db, page),
      nextCursor: hasMore ? page[0]!.id : null,
      hasMore,
    };
  },
});

/**
 * An agent reply. A customer pair's reply goes through the conversations slice's reply path
 * (`conversation-ops.ts#insertReply`), so one code path writes every customer reply; any other
 * ticket keeps it on its own thread and stamps the first response. A reply-all copy never
 * reopens or claims the linked conversation.
 */
async function insertReply(
  db: Database,
  actor: QuillsActor,
  ticket: TicketRow,
  content: string,
  repliedAllFrom?: { ticketId: TypeId<"ticket">; messageId: string },
) {
  const now = new Date();
  const metadata = repliedAllFrom
    ? {
        repliedAllFromTicketId: repliedAllFrom.ticketId,
        repliedAllFromMessageId: repliedAllFrom.messageId,
      }
    : null;
  const pair =
    ticket.type === "customer" ? await pairConversationId(db, ticket.id) : null;
  const [row] = pair
    ? await db
        .select()
        .from(conversationMessages)
        .where(
          eq(
            conversationMessages.id,
            await replyToConversation(
              db,
              actor,
              await findConversation(db, pair, true),
              content,
              null,
              content,
              metadata,
              !repliedAllFrom,
            ),
          ),
        )
    : await db
        .insert(conversationMessages)
        .values({
          ticketId: ticket.id,
          principalId: actor.principalId,
          senderType: "agent",
          content,
          metadata,
        })
        .returning();
  await db
    .update(tickets)
    .set({
      updatedAt: now,
      ...(!pair && !ticket.firstResponseAt && { firstResponseAt: now }),
    })
    .where(eq(tickets.id, ticket.id));
  return row!;
}

const content = z.string().trim().min(1).max(4000);

const delaySecondsSchema = z
  .number()
  .int()
  .refine((v) => v === 0 || (v >= 5 && v <= 30), {
    message: "delaySeconds must be 0 or between 5 and 30",
  })
  .optional()
  .openapi({
    description:
      "Seconds to hold the reply so it can be recalled: 0 sends it now, or 5 to 30. Omit to use the workspace's undo-send setting. Ignored when `scheduledAt` is sent.",
    example: 10,
  });

const reply = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/reply",
  operationId: "replyQuillsTicket",
  summary: "Reply to a support ticket",
  description:
    "Posts a customer-visible reply as the caller. On a customer ticket the reply goes on the paired conversation; otherwise it stays on the ticket thread and sets `firstResponseAt` if unset. The request only records the reply: delivery to the requester runs after commit. Send `scheduledAt`, or `delaySeconds` from 5 to 30, or rely on the workspace's undo-send setting, to hold the reply as `scheduled` so it can be recalled before delivery. The caller becomes a watcher. On a tracker, `replyAll: true` also posts the reply on every linked ticket in the same transaction. Requires the `update` permission. Records a `ticket.replied` event (teammate watchers get an in-app notification), or `message.send_scheduled` for a held reply.",
  action: "update",
  params: ticketParams,
  body: z.object({
    content: content.openapi({
      description: "Reply text, 1 to 4000 characters after trimming.",
      example:
        "We've issued the refund; it should arrive within 5 business days.",
    }),
    replyAll: z.boolean().default(false).openapi({
      description:
        "On a `tracker`, also post the reply on every ticket it tracks. Ignored on other tickets. Defaults to `false`.",
      example: false,
    }),
    scheduledAt: z.iso.datetime().max(64).optional().openapi({
      description:
        "Time to send the reply, as an ISO 8601 date-time with `Z` (UTC). Must be in the future and at most 30 days ahead.",
      example: "2026-03-15T14:00:00Z",
    }),
    delaySeconds: delaySecondsSchema,
  }),
  response: messageSchema,
  responseDescription: "The reply",
  errors: { 404: "Ticket not found or deleted" },
  // One event names the tracker. Delivery finds the reply-all copies by the tracker message
  // (`repliedAllFromMessageId`) and mails and tells each linked requester once.
  event: ({ params, body }, message) => {
    if (message.sendStatus === "scheduled") {
      return {
        type: "message.send_scheduled" as const,
        entityType: "conversation_message" as const,
        entityId: message.id,
        payload: { ticketId: params.ticketId } as Record<string, string>,
      };
    }
    const payload: Record<string, string> = { messageId: message.id };
    if (body.replyAll) payload.replyAll = "true";
    return {
      type: "ticket.replied" as const,
      entityType: "ticket" as const,
      entityId: params.ticketId,
      payload,
    };
  },
  handler: async ({ db, actor, params, body }) => {
    // With reply-all, the tracker and its linked tickets are locked together, in ID order.
    const locked = await lockTickets(db, [params.ticketId], body.replyAll);
    const ticket = locked.find((t) => t.id === params.ticketId);
    if (!ticket) throw notFound("Ticket");
    const scheduledSendAt = await resolveScheduledSendAt(db, {
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : undefined,
      delaySeconds: body.delaySeconds,
    });
    if (scheduledSendAt) {
      const pair =
        ticket.type === "customer"
          ? await pairConversationId(db, ticket.id)
          : null;
      const [scheduled] = await db
        .insert(conversationMessages)
        .values({
          ...(pair ? { conversationId: pair } : { ticketId: ticket.id }),
          principalId: actor.principalId,
          senderType: "agent",
          content: body.content,
          sendStatus: "scheduled",
          scheduledSendAt,
        })
        .returning();
      await enqueueScheduledSendJob(db, scheduled!.id, scheduledSendAt, {
        ticketId: ticket.id,
        replyAll: body.replyAll,
      });
      return (await messageViews(db, [scheduled!]))[0]!;
    }
    const row = await insertReply(db, actor, ticket, body.content);
    await subscribe(db, ticket.id, actor.principalId, "replier");
    if (body.replyAll && ticket.type === "tracker")
      for (const target of await lockedLinkedTickets(db, ticket.id))
        await insertReply(db, actor, target, body.content, {
          ticketId: ticket.id,
          messageId: row.id,
        });
    return (await messageViews(db, [row]))[0]!;
  },
});

const note = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/note",
  operationId: "addQuillsTicketNote",
  summary: "Add an internal note to a support ticket",
  description: `Adds an internal note to the ticket thread. Notes are never shown to the customer. \`shareWithConversation: true\` also copies the note, as an internal note, onto each conversation the ticket was opened from (not a customer ticket's paired conversation). Each mentioned principal must be a teammate who is a current workspace member. ${teamScope} Requires the \`comment_internal\` or \`update\` permission. Records a \`ticket.note_added\` event; teammate watchers and mentioned teammates get an in-app notification.`,
  action: ["comment_internal", "update"],
  allowItemScoped: "comment",
  callerActions: true,
  params: ticketParams,
  body: z.object({
    content: content.openapi({
      description: "Note text, 1 to 4000 characters after trimming.",
      example: "Engineering confirmed the double charge; refund approved.",
    }),
    shareWithConversation: z.boolean().default(false).openapi({
      description:
        "Also copy the note onto the conversations the ticket was opened from. Defaults to `false`.",
      example: false,
    }),
    mentionPrincipalIds: z
      .array(
        flexibleToTypeIdSchema("principal").openapi({
          description: "Principal ID of a teammate (TypeID or UUID).",
          example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
        }),
      )
      .max(20)
      .default([])
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Each principal can appear only once",
      )
      .openapi({
        description:
          "Teammates to mention, up to 20, each at most once. Defaults to none.",
        example: ["principal_01m8rxs1h9fk3s7qprjefcmm25"],
      }),
  }),
  response: messageSchema,
  responseDescription: "The note",
  errors: {
    404: "Ticket not found or hidden from the caller, or a mentioned principal isn't a current teammate",
  },
  event: ({ params }, message) => ({
    type: "ticket.note_added",
    entityType: "ticket",
    entityId: params.ticketId,
    payload: { messageId: message.id },
  }),
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    body,
    loaded: members,
    isLimitedCollaborator,
  }) => {
    const ticket = await findTicket(db, params.ticketId, true);
    if (isLimitedCollaborator) {
      await assertQuillsItemShare(db, actor.userId, "ticket", params.ticketId);
      if (body.shareWithConversation) {
        throw new HTTPException(403, {
          message:
            "Limited collaborators cannot cross-post ticket notes to conversations",
        });
      }
      if (body.mentionPrincipalIds.length > 0) {
        throw new HTTPException(403, {
          message: "Limited collaborators cannot mention workspace teammates",
        });
      }
    } else {
      const allowedTeams = await resolveAllowedTeamIds(
        db,
        workspaceId,
        actor,
        actions,
      );
      assertTeamVisible(allowedTeams, ticket.assigneeTeamId, "Ticket");
    }
    const mentioned = await currentTeammates(
      db,
      members,
      body.mentionPrincipalIds,
    );
    if (mentioned.length !== body.mentionPrincipalIds.length)
      throw notFound("Teammate");
    const [row] = await db
      .insert(conversationMessages)
      .values({
        ticketId: ticket.id,
        principalId: actor.principalId,
        senderType: "agent",
        content: body.content,
        isInternal: true,
      })
      .returning();
    if (mentioned.length)
      await db.insert(conversationMessageMentions).values(
        mentioned.map((teammate) => ({
          conversationMessageId: row!.id,
          principalId: teammate.id,
        })),
      );
    await db
      .update(tickets)
      .set({ updatedAt: new Date() })
      .where(eq(tickets.id, ticket.id));
    if (body.shareWithConversation) {
      const provenance = await db
        .select({ id: ticketConversations.conversationId })
        .from(ticketConversations)
        .where(
          and(
            eq(ticketConversations.ticketId, ticket.id),
            ne(ticketConversations.ticketType, "customer"),
          ),
        );
      if (provenance.length)
        await db.insert(conversationMessages).values(
          provenance.map((c) => ({
            conversationId: c.id,
            principalId: actor.principalId,
            senderType: "agent" as const,
            content: body.content,
            isInternal: true,
            metadata: { crossPostedFromTicketId: ticket.id },
          })),
        );
    }
    return (await messageViews(db, [row!]))[0]!;
  },
});

const listActivity = defineQuillsRoute({
  method: "get",
  path: "/tickets/{ticketId}/activity",
  operationId: "listQuillsTicketActivity",
  summary: "List a support ticket's activity timeline",
  description: `Lists the ticket's activity log (creation, status, priority and assignment changes), newest first, at most 200 entries, with no pagination. ${teamScope} Requires the \`read\` permission.`,
  action: "read",
  callerActions: true,
  params: ticketParams,
  response: z.object({
    items: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Activity entry ID (TypeID).",
            example: "ticket_activity_01m8ry2xt9fzv9y3w85v7zh5h9",
          }),
          type: z.string().openapi({
            description:
              "What happened: `ticket.created`, `status.changed`, `priority.changed` or `ticket.assigned`.",
            example: "status.changed",
          }),
          principalId: z.string().nullable().openapi({
            description:
              "Principal ID of who did it (TypeID). Null when unknown or removed.",
            example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
          }),
          actorName: z.string().nullable().openapi({
            description: "Display name of who did it. Null when unknown.",
            example: "Dana Whitaker",
          }),
          metadata: z
            .object(
              Object.fromEntries(
                [
                  ["fromId", "ID of the previous status."],
                  ["fromName", "Name of the previous status."],
                  ["toId", "ID of the new status."],
                  ["toName", "Name of the new status."],
                  ["from", "Previous value, such as the previous priority."],
                  ["to", "New value, such as the new priority."],
                  [
                    "fromPrincipalId",
                    "Previously assigned teammate's principal ID.",
                  ],
                  ["fromPrincipalName", "Previously assigned teammate's name."],
                  ["toPrincipalId", "Newly assigned teammate's principal ID."],
                  ["toPrincipalName", "Newly assigned teammate's name."],
                  ["fromTeamId", "Previously assigned team's ID."],
                  ["fromTeamName", "Previously assigned team's name."],
                  ["toTeamId", "Newly assigned team's ID."],
                  ["toTeamName", "Newly assigned team's name."],
                  ["ticketType", "Ticket category at creation."],
                ].map(([key, description]) => [
                  key,
                  z
                    .string()
                    .nullable()
                    .optional()
                    .openapi({
                      description: `${description} Present only for the activity types that record it; null when the value was empty.`,
                    }),
                ]),
              ),
            )
            .openapi({
              description:
                "Details of the change. Which keys appear depends on `type`; only string and null values are returned.",
              example: {
                fromId: "ticket_status_01m8rxs1h8fk3s7qnra8n1c4x3",
                fromName: "Open",
                toId: "ticket_status_01m8rxs1h9fk3s7qp6pvwkrgpj",
                toName: "Waiting on engineering",
              },
            }),
          createdAt: responseTimestamp.openapi({
            description: "Time of the change, in ISO 8601 UTC.",
            example: "2026-03-14T09:41:10.000Z",
          }),
        }),
      )
      .openapi({ description: "Activity entries, newest first." }),
  }),
  responseDescription: "The ticket's activity",
  errors: { 404: "Ticket not found or hidden from the caller" },
  handler: async ({ db, workspaceId, actor, actions, params }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const ticket = await findTicket(db, params.ticketId);
    assertTeamVisible(allowedTeams, ticket.assigneeTeamId, "Ticket");
    const rows = await db
      .select({
        id: ticketActivity.id,
        type: ticketActivity.type,
        principalId: ticketActivity.principalId,
        actorName: principal.displayName,
        metadata: ticketActivity.metadata,
        createdAt: ticketActivity.createdAt,
      })
      .from(ticketActivity)
      .leftJoin(principal, eq(principal.id, ticketActivity.principalId))
      .where(eq(ticketActivity.ticketId, params.ticketId))
      .orderBy(desc(ticketActivity.createdAt), desc(ticketActivity.id))
      .limit(200);
    return {
      items: rows.map((r) => ({
        ...r,
        // Only string metadata values are part of the timeline contract.
        metadata: Object.fromEntries(
          Object.entries((r.metadata ?? {}) as Record<string, unknown>).filter(
            ([, v]) => v === null || typeof v === "string",
          ),
        ) as Record<string, string | null>,
      })),
    };
  },
});

/** Teammate routes for a ticket's thread and activity. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listMessages)
  .openapi(...reply)
  .openapi(...note)
  .openapi(...listActivity);
