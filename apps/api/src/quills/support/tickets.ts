import {
  productFilter,
  productOptions,
  productOptionsSchema,
} from "../products/model";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, pagingNumber, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { companies } from "../../database/quills/schema/companies";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { ticketTypes } from "../../database/quills/schema/ticket-types";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../database/quills/schema/tickets";
import { defineQuillsRoute } from "../framework/define-route";
import { assertQuillsItemShare } from "../framework/item-share-access";
import { memberUserIds } from "../framework/platform-reads";
import {
  attributesInput,
  validateFieldValues,
  type AttributeValue,
} from "./ticket-fields";
import {
  changeAssignment,
  changePriority,
  changeStatus,
  lockTickets,
} from "./ticket-lifecycle";
import { listTicketPage } from "./ticket-list";
import { findConversation } from "./conversation-model";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";
import {
  CATEGORIES,
  findStatus,
  findTeammate,
  findTicket,
  notFound,
  PRIORITIES,
  recordActivity,
  STAGES,
  subscribe,
  TICKET_KINDS,
  ticketParams,
  ticketSchema,
  ticketView,
  ticketViews,
} from "./ticket-view";

const loadMembers = ({ workspaceId }: { workspaceId: string }) =>
  memberUserIds(workspaceId);
const me = z.literal("me");
const teamScope =
  "Callers without the `update` permission who belong to one or more teams only see tickets assigned to those teams; any other ticket is not found.";
const priorityDescription =
  "Priority: `none` (unset), `low`, `medium`, `high` or `urgent`.";

const listTickets = defineQuillsRoute({
  method: "get",
  path: "/tickets",
  operationId: "listQuillsTickets",
  summary: "List support tickets",
  description: `Lists non-deleted tickets that match every filter you send, one page at a time. \`search\` matches the title (case-insensitive substring) or the ticket number (\`42\` or \`#42\`). Paging is keyset-based: pass the previous page's \`nextCursor\` as \`cursor\`, keeping the same filters and sort. ${teamScope} Requires the \`read\` permission.`,
  action: "read",
  callerActions: true,
  query: z.object({
    type: z.enum(TICKET_KINDS).optional().openapi({
      description:
        "Only tickets of this category: `customer`, `back_office` or `tracker`.",
      example: "customer",
    }),
    ticketTypeId: flexibleToTypeIdSchema("ticket_type").optional().openapi({
      description:
        "Only tickets of this ticket type. Accepts the TypeID or its UUID.",
      example: "ticket_type_01m8rxs1h9fk3s7qpfdw6vvggn",
    }),
    statusId: flexibleToTypeIdSchema("ticket_status").optional().openapi({
      description:
        "Only tickets in this status. Accepts the TypeID or its UUID.",
      example: "ticket_status_01m8rxs1h8fk3s7qnra8n1c4x3",
    }),
    statusCategory: z.enum(CATEGORIES).optional().openapi({
      description:
        "Only tickets whose status is in this category: `open`, `pending` or `closed`.",
      example: "open",
    }),
    stage: z.enum(STAGES).optional().openapi({
      description:
        "Only tickets whose status projects to this requester-facing stage.",
      example: "awaiting_requester",
    }),
    priority: z
      .enum(PRIORITIES)
      .optional()
      .openapi({
        description: `Only tickets with this priority. ${priorityDescription}`,
        example: "urgent",
      }),
    assignee: z
      .union([me, z.literal("unassigned"), flexibleToTypeIdSchema("principal")])
      .optional()
      .openapi({
        description:
          "Only tickets assigned to this teammate: `me` for the caller, `unassigned` for tickets with no teammate assignee, or a principal ID (TypeID or UUID).",
        example: "me",
      }),
    productId: productFilter,
    teamId: flexibleToTypeIdSchema("team").optional().openapi({
      description:
        "Only tickets assigned to this team. Accepts the TypeID or its UUID.",
      example: "team_01m8rxs1h9fk3s7qq9q8v971hw",
    }),
    requesterPrincipalId: flexibleToTypeIdSchema("principal")
      .optional()
      .openapi({
        description:
          "Only tickets for this requester. Accepts the principal's TypeID or its UUID.",
        example: "principal_01m8ry2xt8fzv9y3vahq9h816h",
      }),
    companyId: flexibleToTypeIdSchema("company").optional().openapi({
      description:
        "Only tickets for this company. Accepts the TypeID or its UUID.",
      example: "company_01m8ry2xt8fzv9y3v0x01a68jg",
    }),
    search: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Text to find in the title, or a ticket number with or without `#`. 1 to 200 characters.",
      example: "refund",
    }),
    sort: z
      .enum(["recent", "oldest", "created", "priority"])
      .default("recent")
      .openapi({
        description:
          "Sort order. `recent`: last updated first (the default); `oldest`: least recently updated first; `created`: newest first; `priority`: `urgent` first down to `none`. Ties break by ticket ID.",
        example: "recent",
      }),
    cursor: flexibleToTypeIdSchema("ticket").optional().openapi({
      description:
        "`nextCursor` from the previous page. Omit for the first page. A cursor naming a deleted or hidden ticket is not found.",
      example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
    }),
    limit: pagingNumber(1, 100, 50).openapi({
      description:
        "Maximum number of tickets to return, from 1 to 100. Defaults to 50.",
      example: 50,
    }),
  }),
  response: z.object({
    products: productOptionsSchema,
    items: z.array(ticketSchema).openapi({
      description: "Tickets on this page, in the requested sort order.",
    }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor for the next page (the last ticket's ID). Null on the last page.",
      example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
    }),
    hasMore: z.boolean().openapi({
      description: "Whether more tickets match after this page.",
      example: true,
    }),
  }),
  responseDescription: "One page of tickets",
  errors: {
    404: "The cursor names a ticket that is deleted or hidden from the caller",
    409: "Not returned by this route",
  },
  handler: async ({ db, workspaceId, actor, actions, query }) => {
    const allowedTeamIds = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const page = await listTicketPage(db, actor, { ...query, allowedTeamIds });
    return {
      ...page,
      products: query.cursor ? undefined : await productOptions(db),
    };
  },
});

const getTicket = defineQuillsRoute({
  method: "get",
  path: "/tickets/{ticketId}",
  operationId: "getQuillsTicket",
  summary: "Get a support ticket",
  description: `Returns one non-deleted ticket. ${teamScope} Requires the \`read\` permission.`,
  action: "read",
  allowItemScoped: "read",
  callerActions: true,
  params: ticketParams,
  response: ticketSchema,
  responseDescription: "The ticket",
  errors: {
    404: "Ticket not found, deleted, or hidden from the caller",
    409: "Not returned by this route",
  },
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    isLimitedCollaborator,
  }) => {
    const ticket = await findTicket(db, params.ticketId);
    if (isLimitedCollaborator) {
      await assertQuillsItemShare(db, actor.userId, "ticket", params.ticketId);
    } else {
      const allowedTeamIds = await resolveAllowedTeamIds(
        db,
        workspaceId,
        actor,
        actions,
      );
      assertTeamVisible(allowedTeamIds, ticket.assigneeTeamId, "Ticket");
    }
    return ticketView(db, ticket);
  },
});

const createTicket = defineQuillsRoute({
  method: "post",
  path: "/tickets",
  operationId: "createQuillsTicket",
  summary: "Open a support ticket",
  description:
    "Opens a ticket in the workspace's default status. The number comes from the workspace ticket sequence. With a `ticketTypeId`, the type decides the category and `customAttributes` must answer its form: answers are checked against each field's type and required flag, and keys outside the form are dropped. Without an assignee, the ticket goes to the source conversation's assignee if they're still a teammate, else to the caller. The company defaults to the requester's company. A `customer` ticket with a requester and no `conversationId` gets its own conversation, which shares the ticket thread. A `description` becomes the first message, written as the caller. The requester, the assignee and the caller (when neither) become watchers. Requires the `create` permission. Records a `ticket.created` event.",
  action: "create",
  body: z.object({
    type: z.enum(TICKET_KINDS).optional().openapi({
      description:
        "Ticket category: `customer`, `back_office` or `tracker`. Defaults to `customer`, or to the ticket type's category when `ticketTypeId` is sent; sending a different category than the type's is rejected.",
      example: "customer",
    }),
    ticketTypeId: flexibleToTypeIdSchema("ticket_type").optional().openapi({
      description:
        "Ticket type to use. Accepts the TypeID or its UUID. Must not be archived. Omit for a ticket without a type.",
      example: "ticket_type_01m8rxs1h9fk3s7qpfdw6vvggn",
    }),
    title: z.string().trim().min(1).max(300).openapi({
      description: "Ticket title, 1 to 300 characters after trimming.",
      example: "Refund for duplicate charge on invoice INV-2291",
    }),
    description: z.string().trim().max(4000).optional().openapi({
      description:
        "Opening message, up to 4000 characters, posted on the ticket thread as the caller. On a new customer conversation it is also the conversation's subject (first 140 characters).",
      example: "The customer was charged twice for the March invoice.",
    }),
    priority: z
      .enum(PRIORITIES)
      .optional()
      .openapi({
        description: `${priorityDescription} Defaults to \`none\`.`,
        example: "high",
      }),
    requesterPrincipalId: flexibleToTypeIdSchema("principal")
      .optional()
      .openapi({
        description:
          "Principal ID of the person the ticket is for (TypeID or UUID). Omit for a ticket with no requester.",
        example: "principal_01m8ry2xt8fzv9y3vahq9h816h",
      }),
    assigneePrincipalId: flexibleToTypeIdSchema("principal")
      .optional()
      .openapi({
        description:
          "Principal ID of the teammate to assign (TypeID or UUID). Must be a current member of the workspace. Omit to use the default assignee described above.",
        example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
      }),
    conversationId: flexibleToTypeIdSchema("conversation").optional().openapi({
      description:
        "Conversation the ticket comes from (TypeID or UUID). Its assignee becomes the default assignee. When sent, no new conversation is created.",
      example: "conversation_01m8ry2xt8fzv9y3vgkyf110vz",
    }),
    companyId: flexibleToTypeIdSchema("company").optional().openapi({
      description:
        "Company the ticket is about (TypeID or UUID). Defaults to the requester's company.",
      example: "company_01m8ry2xt8fzv9y3v0x01a68jg",
    }),
    customAttributes: attributesInput.optional().openapi({
      description:
        "Custom attributes, or the answers to the ticket type's form when `ticketTypeId` is sent. Keys are field keys; values are strings (up to 4000 characters), numbers, booleans or null. At most 50 keys.",
      example: { order_number: "A-10442", refund_amount: 49.5 },
    }),
  }),
  response: ticketSchema,
  responseDescription: "The new ticket",
  errors: {
    404: "Ticket type, requester, company, conversation or assignee not found",
    409: "The workspace has no default ticket status",
  },
  event: (_input, ticket) => ({
    type: "ticket.created",
    entityType: "ticket",
    entityId: ticket.id,
    payload: { number: String(ticket.number) },
  }),
  load: loadMembers,
  handler: async ({ db, actor, body, loaded: members }) => {
    const [status] = await db
      .select()
      .from(ticketStatuses)
      .where(
        and(
          eq(ticketStatuses.isDefault, true),
          isNull(ticketStatuses.deletedAt),
        ),
      )
      .limit(1);
    if (!status)
      throw new HTTPException(409, {
        message: "No default ticket status is configured",
      });
    let type = body.type ?? "customer";
    let customAttributes: Record<string, AttributeValue> =
      body.customAttributes ?? {};
    if (body.ticketTypeId) {
      const [registry] = await db
        .select()
        .from(ticketTypes)
        .where(
          and(
            eq(ticketTypes.id, body.ticketTypeId),
            isNull(ticketTypes.deletedAt),
          ),
        );
      if (!registry) throw notFound("Ticket type");
      if (body.type && body.type !== registry.category)
        throw new HTTPException(400, {
          message: `Ticket type '${registry.name}' belongs to category '${registry.category}'`,
        });
      type = registry.category;
      customAttributes = validateFieldValues(registry.fields, customAttributes);
    }
    let requesterCompanyId = null;
    if (body.requesterPrincipalId) {
      const [requester] = await db
        .select({ companyId: principal.companyId })
        .from(principal)
        .where(eq(principal.id, body.requesterPrincipalId));
      if (!requester) throw notFound("Requester");
      requesterCompanyId = requester.companyId;
    }
    if (body.companyId) {
      const [company] = await db
        .select({ id: companies.id })
        .from(companies)
        .where(eq(companies.id, body.companyId));
      if (!company) throw notFound("Company");
    }
    let assignee = body.assigneePrincipalId
      ? (await findTeammate(db, members, body.assigneePrincipalId)).id
      : null;
    if (body.conversationId) {
      const source = await findConversation(db, body.conversationId, false);
      if (source.visibility === "private") {
        throw new HTTPException(409, {
          message: "Private mailbox conversations cannot be linked to tickets.",
        });
      }
      // A default never fails the create: a former teammate leaves the ticket unassigned.
      if (!assignee && source.assignedAgentPrincipalId)
        assignee =
          (
            await findTeammate(
              db,
              members,
              source.assignedAgentPrincipalId,
            ).catch(() => null)
          )?.id ?? null;
    }
    if (!assignee && members.includes(actor.userId))
      assignee = actor.principalId;
    const [ticket] = await db
      .insert(tickets)
      .values({
        type,
        ticketTypeId: body.ticketTypeId ?? null,
        title: body.title,
        statusId: status.id,
        priority: body.priority ?? "none",
        requesterPrincipalId: body.requesterPrincipalId ?? null,
        assigneePrincipalId: assignee,
        companyId: body.companyId ?? requesterCompanyId,
        customAttributes,
      })
      .returning();
    const row = ticket!;
    let conversationId = null;
    if (
      type === "customer" &&
      body.requesterPrincipalId &&
      !body.conversationId
    ) {
      const now = new Date();
      const [backing] = await db
        .insert(conversations)
        .values({
          visitorPrincipalId: body.requesterPrincipalId,
          channel: "messenger",
          source: "ticket_form",
          status: "open",
          subject: (body.description || body.title).slice(0, 140),
          waitingSince: now,
          visitorLastReadAt: now,
        })
        .returning({ id: conversations.id });
      conversationId = backing!.id;
      await db.insert(ticketConversations).values({
        ticketId: row.id,
        conversationId,
        ticketType: "customer",
        linkedByPrincipalId: actor.principalId,
      });
    }
    if (body.description) {
      await db.insert(conversationMessages).values({
        ...(conversationId ? { conversationId } : { ticketId: row.id }),
        principalId: actor.principalId,
        senderType: "agent",
        content: body.description,
      });
      if (conversationId)
        await db
          .update(conversations)
          .set({
            lastMessageAt: new Date(),
            lastMessagePreview: body.description.slice(0, 140),
          })
          .where(eq(conversations.id, conversationId));
    }
    const requester = body.requesterPrincipalId;
    if (requester) await subscribe(db, row.id, requester, "requester");
    if (assignee && assignee !== requester)
      await subscribe(db, row.id, assignee, "assignee");
    if (actor.principalId !== requester && actor.principalId !== assignee)
      await subscribe(db, row.id, actor.principalId, "manual");
    await recordActivity(db, row.id, actor.principalId, "ticket.created", {
      ticketType: type,
    });
    return ticketView(db, row);
  },
});

const setStatus = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/status",
  operationId: "setQuillsTicketStatus",
  summary: "Set a support ticket's status",
  description:
    "Moves the ticket to another status. Entering a `closed` status sets `resolvedAt`; leaving one clears it and adds one to `reopenedCount`. When the requester-facing stage changes, a system message with the new stage label is posted on the customer thread. A `tracker` moving between categories also moves its linked tickets in the same transaction, but never reopens a closed one. Requires the `update` permission. Records a `ticket.status_changed` event; teammate watchers get an in-app notification.",
  action: "update",
  params: ticketParams,
  body: z.object({
    statusId: flexibleToTypeIdSchema("ticket_status").openapi({
      description:
        "Status to move the ticket to. Accepts the TypeID or its UUID. Must not be deleted.",
      example: "ticket_status_01m8rxs1h9fk3s7qp6pvwkrgpj",
    }),
  }),
  response: ticketSchema,
  responseDescription: "The updated ticket",
  errors: {
    404: "Ticket or status not found or deleted",
    409: "Not returned by this route",
  },
  event: ({ params, body }) => ({
    type: "ticket.status_changed",
    entityType: "ticket",
    entityId: params.ticketId,
    payload: { statusId: body.statusId },
  }),
  handler: async ({ db, actor, params, body }) => {
    // A tracker and the tickets it moves are locked together, in ID order.
    const locked = await lockTickets(db, [params.ticketId], true);
    const ticket = locked.find((row) => row.id === params.ticketId);
    if (!ticket) throw notFound("Ticket");
    const target = await findStatus(db, body.statusId);
    return ticketView(db, await changeStatus(db, actor, ticket, target));
  },
});

const setPriority = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/priority",
  operationId: "setQuillsTicketPriority",
  summary: "Set a support ticket's priority",
  description:
    "Changes the ticket's priority and logs it in the ticket activity. Requires the `update` permission. Records a `ticket.priority_changed` event.",
  action: "update",
  params: ticketParams,
  body: z.object({
    priority: z.enum(PRIORITIES).openapi({
      description: priorityDescription,
      example: "urgent",
    }),
  }),
  response: ticketSchema,
  responseDescription: "The updated ticket",
  errors: {
    404: "Ticket not found or deleted",
    409: "Not returned by this route",
  },
  event: ({ params, body }) => ({
    type: "ticket.priority_changed",
    entityType: "ticket",
    entityId: params.ticketId,
    payload: { priority: body.priority },
  }),
  handler: async ({ db, actor, params, body }) => {
    const ticket = await findTicket(db, params.ticketId, true);
    return ticketView(
      db,
      await changePriority(db, actor, ticket, body.priority),
    );
  },
});

const assignee = z
  .union([me, flexibleToTypeIdSchema("principal")])
  .nullable()
  .optional()
  .openapi({
    description:
      "Teammate to assign: `me` for the caller, or a principal ID (TypeID or UUID) of a current workspace member. Null unassigns the teammate; omit to keep the current one.",
    example: "me",
  });
const assignTicket = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/assign",
  operationId: "assignQuillsTicket",
  summary: "Assign a support ticket to a teammate or a team",
  description:
    "Changes the teammate assignee, the team assignee, or both; send at least one. A field you leave out stays as it is, and null clears it. The teammate must be a current member and the team must not be deleted. A newly assigned teammate becomes a watcher. Requires the `update` permission. Records a `ticket.assigned` event.",
  action: "update",
  params: ticketParams,
  body: z
    .object({
      assigneePrincipalId: assignee,
      assigneeTeamId: flexibleToTypeIdSchema("team")
        .nullable()
        .optional()
        .openapi({
          description:
            "Team to assign (TypeID or UUID). Null unassigns the team; omit to keep the current one.",
          example: "team_01m8rxs1h9fk3s7qq9q8v971hw",
        }),
    })
    .refine(
      (b) =>
        b.assigneePrincipalId !== undefined || b.assigneeTeamId !== undefined,
      "Send a teammate, a team or both",
    ),
  response: ticketSchema,
  responseDescription: "The updated ticket",
  errors: {
    404: "Ticket, teammate or team not found",
    409: "Not returned by this route",
  },
  event: ({ params }, ticket) => ({
    type: "ticket.assigned",
    entityType: "ticket",
    entityId: params.ticketId,
    payload: {
      principalId: ticket.assignee.principalId ?? "",
      teamId: ticket.assignee.teamId ?? "",
    },
  }),
  load: loadMembers,
  handler: async ({ db, actor, params, body, loaded }) => {
    const ticket = await findTicket(db, params.ticketId, true);
    const principalId =
      body.assigneePrincipalId === "me"
        ? actor.principalId
        : body.assigneePrincipalId;
    return ticketView(
      db,
      await changeAssignment(db, actor, ticket, loaded, {
        principalId,
        teamId: body.assigneeTeamId,
      }),
    );
  },
});

const bulkAction = z
  .discriminatedUnion("type", [
    z
      .object({
        type: z.literal("assign").openapi({
          description: "Assign a teammate.",
          example: "assign",
        }),
        assignTo: z
          .union([me, flexibleToTypeIdSchema("principal")])
          .nullable()
          .openapi({
            description:
              "`me` for the caller, a principal ID (TypeID or UUID) of a current workspace member, or null to unassign.",
            example: "me",
          }),
      })
      .openapi({ description: "Assigns a teammate to every ticket." }),
    z
      .object({
        type: z.literal("assign_team").openapi({
          description: "Assign a team.",
          example: "assign_team",
        }),
        teamId: flexibleToTypeIdSchema("team").nullable().openapi({
          description:
            "Team ID (TypeID or UUID), or null to unassign the team.",
          example: "team_01m8rxs1h9fk3s7qq9q8v971hw",
        }),
      })
      .openapi({ description: "Assigns a team to every ticket." }),
    z
      .object({
        type: z.literal("priority").openapi({
          description: "Set the priority.",
          example: "priority",
        }),
        priority: z.enum(PRIORITIES).openapi({
          description: priorityDescription,
          example: "high",
        }),
      })
      .openapi({ description: "Sets the priority of every ticket." }),
    z
      .object({
        type: z.literal("set_status").openapi({
          description: "Move to a status.",
          example: "set_status",
        }),
        statusId: flexibleToTypeIdSchema("ticket_status").openapi({
          description: "Status ID (TypeID or UUID). Must not be deleted.",
          example: "ticket_status_01m8rxs1h9fk3s7qp6pvwkrgpj",
        }),
      })
      .openapi({
        description:
          "Moves every ticket to a status, with the same effects as setting one ticket's status, including tracker cascades.",
      }),
  ])
  .openapi({
    description: "The one action to apply, chosen by `type`.",
  });
const bulkUpdate = defineQuillsRoute({
  method: "post",
  path: "/tickets/bulk",
  operationId: "bulkUpdateQuillsTickets",
  summary: "Apply one action to several support tickets",
  description:
    "Applies one action to up to 100 tickets in one transaction. All or nothing: an unknown or deleted ticket, teammate, team or status changes no ticket. Requires the `update` permission. Records one `ticket.bulk_updated` event with the action type and ticket count.",
  action: "update",
  body: z.object({
    ticketIds: z
      .array(flexibleToTypeIdSchema("ticket"))
      .min(1)
      .max(100)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        "Each ID can appear only once",
      )
      .openapi({
        description:
          "Tickets to change, 1 to 100 IDs (TypeID or UUID), each at most once.",
        example: [
          "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
          "ticket_01m8ry2xt9fzv9y3w85v7zh5h9",
        ],
      }),
    action: bulkAction,
  }),
  response: z.object({
    items: z.array(ticketSchema).openapi({
      description: "The tickets after the change, in the order of `ticketIds`.",
    }),
  }),
  responseDescription: "The changed tickets",
  errors: {
    404: "A ticket, teammate, team or status not found",
    409: "Not returned by this route",
  },
  event: ({ workspaceId, body }) => ({
    type: "ticket.bulk_updated",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { action: body.action.type, count: String(body.ticketIds.length) },
  }),
  load: loadMembers,
  handler: async ({ db, actor, body, loaded }) => {
    const action = body.action;
    // One ID-ordered lock over the batch and, for a status move, every ticket its trackers move.
    const locked = await lockTickets(
      db,
      body.ticketIds,
      action.type === "set_status",
    );
    const batch = new Set<string>(body.ticketIds);
    if (locked.filter((row) => batch.has(row.id)).length !== batch.size)
      throw notFound("Ticket");
    const target =
      action.type === "set_status"
        ? await findStatus(db, action.statusId)
        : null;
    for (const row of locked) {
      if (!batch.has(row.id)) continue;
      // A tracker earlier in the batch may already have moved this ticket.
      const ticket = await findTicket(db, row.id);
      if (action.type === "assign")
        await changeAssignment(db, actor, ticket, loaded, {
          principalId:
            action.assignTo === "me" ? actor.principalId : action.assignTo,
        });
      else if (action.type === "assign_team")
        await changeAssignment(db, actor, ticket, loaded, {
          teamId: action.teamId,
        });
      else if (action.type === "priority")
        await changePriority(db, actor, ticket, action.priority);
      else await changeStatus(db, actor, ticket, target!);
    }
    const changed = await db
      .select()
      .from(tickets)
      .where(inArray(tickets.id, body.ticketIds));
    const order = new Map(body.ticketIds.map((ticketId, i) => [ticketId, i]));
    changed.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    return { items: await ticketViews(db, changed) };
  },
});

/** Teammate routes for tickets: list, read, open, status, priority and assignment. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listTickets)
  .openapi(...bulkUpdate)
  .openapi(...createTicket)
  .openapi(...getTicket)
  .openapi(...setStatus)
  .openapi(...setPriority)
  .openapi(...assignTicket);
