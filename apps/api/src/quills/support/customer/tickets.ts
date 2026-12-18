import { productSelector, productRoute } from "../../products/model";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  sql,
  type SQL,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { createId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  pagingNumber,
  responseTimestamp,
  z,
} from "../../../openapi";
import { principal } from "../../../database/quills/schema/auth";
import { conversations } from "../../../database/quills/schema/conversation";
import { ticketSubscriptions } from "../../../database/quills/schema/ticket-subscriptions";
import { ticketTypes } from "../../../database/quills/schema/ticket-types";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../../database/quills/schema/tickets";
import { defineQuillsRoute, type Database } from "../../framework/define-route";
import { attributesInput, validateFieldValues } from "../ticket-fields";
import {
  DEFAULT_STAGE_LABELS,
  recordActivity,
  STAGES,
  stageLabels,
  subscribe,
  ticketParams,
} from "../ticket-view";
import {
  conflict,
  conversationParams,
  insertVisitorMessage,
  notFound,
  ownConversation,
  requireSurface,
  type Customer,
  type PrincipalId,
} from "./model";

// The requester's own customer tickets, for the widget (`/widget/...`) and the portal
// (`/support/...`). Internal status names never reach a requester: a status without a public
// stage shows no stage. Replies ride the ticket's paired conversation (conversations.ts).

const myTicket = z
  .object({
    id: z.string().openapi({
      description: "Ticket ID.",
      example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
    }),
    number: z.number().openapi({
      description: "Sequential ticket number, unique to the ticket.",
      example: 1042,
    }),
    reference: z.string().openapi({
      description: "Display reference: `#` followed by the number.",
      example: "#1042",
    }),
    title: z.string().openapi({
      description: "Title of the ticket.",
      example: "Refund for a duplicate charge",
    }),
    stage: z.enum(STAGES).nullable().openapi({
      description:
        "Requester-facing stage of the ticket's status. `received`: logged, not started; `in_progress`: the team is working on it; `awaiting_requester`: the team waits for the requester's reply; `resolved`: done. Null when the status has no public stage, so internal status names never show.",
      example: "in_progress",
    }),
    stageLabel: z.string().nullable().openapi({
      description:
        "The workspace's label for `stage`, or the default label. Null when `stage` is null.",
      example: "In progress",
    }),
    ticketType: z
      .object({
        name: z.string().openapi({
          description: "Name of the ticket type.",
          example: "Billing question",
        }),
      })
      .nullable()
      .openapi({
        description: "Type of the ticket. Null when it has none.",
      }),
    /** The paired conversation that carries the ticket's thread. */
    conversationId: z.string().nullable().openapi({
      description:
        "ID of the paired conversation that carries the ticket's thread; read and reply there. Null when the ticket has none.",
      example: "conversation_01m8rzbs0sfk1asmzrwghg3gz9",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the ticket was opened, in ISO 8601 UTC.",
      example: "2026-03-14T09:02:11.000Z",
    }),
    updatedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the ticket last changed, in ISO 8601 UTC. Null when it hasn't changed since it was opened.",
      example: "2026-03-14T10:15:42.000Z",
    }),
    resolvedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the ticket was resolved, in ISO 8601 UTC. Null while it's unresolved.",
      example: null,
    }),
  })
  .openapi({
    description:
      "A ticket as its requester sees it. Internal status names, priority, assignees and internal fields never appear.",
  });
const watchStatus = z.object({
  watching: z.boolean().openapi({
    description: "Whether the caller watches the ticket.",
    example: true,
  }),
  mutedUntil: nullableResponseTimestamp.openapi({
    description:
      "Time until which the caller's watch is muted, in ISO 8601 UTC. Null when not muted or not watching.",
    example: null,
  }),
});

/** The caller's live customer tickets. */
export const mine = (me: PrincipalId) =>
  and(
    eq(tickets.requesterPrincipalId, me),
    eq(tickets.type, "customer"),
    isNull(tickets.deletedAt),
  )!;

/** Requester summaries of the caller's tickets that match `where`, newest first. */
async function summaries(
  db: Database,
  me: PrincipalId,
  where: SQL | undefined,
  limit = 50,
) {
  const rows = await db
    .select({
      id: tickets.id,
      number: tickets.number,
      title: tickets.title,
      stage: ticketStatuses.publicStage,
      typeName: ticketTypes.name,
      conversationId: ticketConversations.conversationId,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      resolvedAt: tickets.resolvedAt,
    })
    .from(tickets)
    .innerJoin(ticketStatuses, eq(ticketStatuses.id, tickets.statusId))
    .leftJoin(ticketTypes, eq(ticketTypes.id, tickets.ticketTypeId))
    .leftJoin(
      ticketConversations,
      and(
        eq(ticketConversations.ticketId, tickets.id),
        eq(ticketConversations.ticketType, "customer"),
      ),
    )
    .where(and(mine(me), where))
    .orderBy(desc(tickets.createdAt), desc(tickets.id))
    .limit(limit);
  const labels = rows.length ? await stageLabels(db) : null;
  return rows.map(({ stage, typeName, ...row }) => ({
    ...row,
    reference: `#${row.number}`,
    stage,
    stageLabel: stage ? labels![stage] : null,
    ticketType: typeName ? { name: typeName } : null,
  }));
}

/** The caller's own live customer ticket, or 404. */
async function ownTicket(
  db: Database,
  me: PrincipalId | null,
  id: (typeof tickets.$inferSelect)["id"],
) {
  if (!me) throw notFound("Ticket");
  const [row] = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(and(eq(tickets.id, id), mine(me)))
    .limit(1);
  if (!row) throw notFound("Ticket");
  return row;
}

async function watchOf(
  db: Database,
  me: PrincipalId,
  ticketId: (typeof tickets.$inferSelect)["id"],
) {
  const [row] = await db
    .select({ mutedUntil: ticketSubscriptions.mutedUntil })
    .from(ticketSubscriptions)
    .where(
      and(
        eq(ticketSubscriptions.ticketId, ticketId),
        eq(ticketSubscriptions.principalId, me),
      ),
    );
  return { watching: Boolean(row), mutedUntil: row?.mutedUntil ?? null };
}

/** Live intake types a requester may file: customer category, shown on the intake form. */
const intakeTypes = (
  db: Database,
  id?: (typeof ticketTypes.$inferSelect)["id"],
) =>
  db
    .select()
    .from(ticketTypes)
    .where(
      and(
        isNull(ticketTypes.deletedAt),
        eq(ticketTypes.category, "customer"),
        eq(ticketTypes.intakeVisible, true),
        id ? eq(ticketTypes.id, id) : undefined,
      ),
    )
    .orderBy(asc(ticketTypes.position), asc(ticketTypes.id));

const customerFields = (type: typeof ticketTypes.$inferSelect) =>
  type.fields
    .filter((field) => field.visibleToCustomer)
    .sort((a, b) => a.order - b.order);

/** Builds the requester ticket routes of one customer audience. */
export function ticketRoutes(audience: Customer) {
  const widget = audience === "widget";
  const base = widget ? "/widget" : "/support";
  const name = (forWidget: string, forPortal: string) =>
    widget ? forWidget : forPortal;
  const who = widget ? "the widget visitor" : "the signed-in customer";
  const writer = widget ? {} : { ensureCustomer: true };
  // Description text shared by this audience's routes.
  const off = widget
    ? "the widget's tickets tab is off"
    : "the portal or its support is off";
  const access = widget
    ? "Called by the embedded widget with its visitor session as a Bearer token (401 without a live session). 404 while the widget's tickets tab is off. 403 for a blocked visitor or a host origin that the widget doesn't allow."
    : "Called by a customer signed in to the portal with their session (401 when signed out). 404 while the portal or its support is off; 403 when a private portal doesn't admit the caller or the customer is blocked.";
  const writeAccess = `${access} Writes from a blocked IP address also get 403.${widget ? "" : " Creates the caller's customer profile on first use."}`;
  const ticketMissing = `Ticket not found or not the caller's, or ${off}`;

  const list = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/tickets`,
    operationId: name("getQuillsWidgetMyTickets", "getQuillsMyTickets"),
    summary: `List the tickets of ${who}`,
    description: `Lists the live customer tickets where the caller is the requester, newest first. Pages with \`cursor\` and \`limit\`; \`nextCursor\` is null on the last page. A caller without a customer profile yet gets an empty list. ${access}`,
    action: "read",
    query: z.object({
      product: productSelector,
      cursor: flexibleToTypeIdSchema("ticket").optional().openapi({
        description:
          "ID of the last ticket on the previous page; the page starts after it. Must be one of the caller's tickets (404 otherwise). Accepts the TypeID or its UUID. Omit for the first page.",
        example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
      }),
      limit: pagingNumber(1, 50, 20).openapi({
        description:
          "Maximum number of tickets to return, from 1 to 50. Defaults to 20.",
        example: 20,
      }),
    }),
    response: z.object({
      items: z.array(myTicket).openapi({
        description: "The caller's tickets on this page.",
      }),
      nextCursor: z.string().nullable().openapi({
        description:
          "Value of `cursor` for the next page: the ID of the last ticket here. Null on the last page.",
        example: null,
      }),
    }),
    responseDescription: "One page of the caller's tickets",
    errors: { 404: `Cursor ticket not found or not the caller's, or ${off}` },
    handler: async ({ db, caller, query }) => {
      await requireSurface(db, audience, caller, "tickets");
      const destination = query.product
        ? await productRoute(db, query.product)
        : undefined;
      const me = caller.principalId;
      if (!me) return { items: [], nextCursor: null };
      const productScope = destination
        ? sql`exists (select 1 from ${conversations} where ${conversations.id} = ${ticketConversations.conversationId} and ${eq(conversations.productId, destination.id)})`
        : undefined;
      if (query.cursor) {
        await ownTicket(db, me, query.cursor);
        if (
          productScope &&
          !(
            await summaries(
              db,
              me,
              and(productScope, eq(tickets.id, query.cursor)),
              1,
            )
          ).length
        )
          throw notFound("Ticket");
      }
      const keys = sql`${tickets.createdAt}, ${tickets.id}`;
      const items = await summaries(
        db,
        me,
        and(
          productScope,
          query.cursor
            ? sql`(${keys}) < (select ${keys} from ${tickets} where ${eq(tickets.id, query.cursor)})`
            : undefined,
        ),
        query.limit + 1,
      );
      const page = items.slice(0, query.limit);
      return {
        items: page,
        nextCursor: items.length > query.limit ? page.at(-1)!.id : null,
      };
    },
  });

  const form = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/ticket-form`,
    operationId: name("getQuillsWidgetMyTicketForm", "getQuillsMyTicketForm"),
    summary: `Get the ticket types and fields ${who} can file`,
    description: `Returns the ticket types the caller can file: live customer types shown on the intake form, in the workspace's order, each with only its customer-visible fields in form order. Answer the fields in \`fieldValues\` when opening a ticket. ${access}`,
    action: "read",
    response: z.object({
      types: z
        .array(
          z.object({
            id: z.string().openapi({
              description: "Ticket type ID, for `ticketTypeId`.",
              example: "ticket_type_01m8rzbs0tfk1asn0xzha8ebsg",
            }),
            name: z.string().openapi({
              description: "Name of the ticket type.",
              example: "Billing question",
            }),
            slug: z.string().openapi({
              description: "URL-safe identifier of the ticket type.",
              example: "billing-question",
            }),
            isDefault: z.boolean().openapi({
              description:
                "Whether this is the default type, used when a ticket names none.",
              example: true,
            }),
            fields: z
              .array(
                z.object({
                  key: z.string().openapi({
                    description: "Key of the field in `fieldValues`.",
                    example: "order_number",
                  }),
                  label: z.string().openapi({
                    description: "Label to show for the field.",
                    example: "Order number",
                  }),
                  type: z.string().openapi({
                    description:
                      "Kind of answer. `text` and `long_text`: a string of up to 4,000 characters; `number`: a number; `select`: one of `options`; `date`: an ISO 8601 date; `checkbox`: a boolean.",
                    example: "text",
                  }),
                  required: z.boolean().openapi({
                    description:
                      "Whether the field must be answered; a required checkbox must be checked.",
                    example: true,
                  }),
                  options: z.array(z.string()).openapi({
                    description:
                      "Allowed answers of a `select` field. Empty for other kinds.",
                    example: [],
                  }),
                }),
              )
              .openapi({
                description:
                  "Customer-visible fields of the type, in form order.",
              }),
          }),
        )
        .openapi({
          description:
            "Ticket types the caller can choose from. Empty when none is set up.",
        }),
    }),
    responseDescription: "The intake form",
    errors: { 404: off.charAt(0).toUpperCase() + off.slice(1) },
    handler: async ({ db, caller }) => {
      await requireSurface(db, audience, caller, "tickets");
      return {
        types: (await intakeTypes(db)).map((type) => ({
          id: type.id,
          name: type.name,
          slug: type.slug,
          isDefault: type.isDefault,
          fields: customerFields(type).map((field) => ({
            key: field.key,
            label: field.label,
            type: field.type,
            required: field.required,
            options: field.options ?? [],
          })),
        })),
      };
    },
  });

  const create = defineQuillsRoute({
    audience,
    ...writer,
    method: "post",
    path: `${base}/tickets`,
    operationId: name("createQuillsWidgetMyTicket", "createQuillsMyTicket"),
    summary: `Open a ticket as ${who}`,
    description: `Opens a customer ticket with the caller as its requester, in the workspace's default status and with no priority. Without \`ticketTypeId\` the default intake type applies, if there is one. \`fieldValues\` answer the type's customer-visible fields, which are checked against the form (400 for a missing required answer or an invalid one); keys that aren't fields of the form are dropped. The ticket gets its own paired conversation, which carries its thread, with the description as the first message. The caller watches the ticket as its requester. An anonymous widget visitor needs a contact email first (409). Records a \`ticket.created\` event. Limited to 10 attempts per 10 minutes per client IP address, failed ones included (429). ${writeAccess}`,
    action: "create",
    rateLimit: { limit: 10, windowSeconds: 600 },
    body: z.object({
      product: productSelector,
      title: z.string().trim().min(1).max(300).openapi({
        description:
          "Title of the ticket, 1 to 300 characters after trimming surrounding whitespace.",
        example: "Refund for a duplicate charge",
      }),
      description: z.string().trim().max(4000).optional().openapi({
        description:
          "Details of the request, up to 4,000 characters after trimming. Becomes the first message of the ticket's conversation. Omit or leave empty for no first message.",
        example: "I was charged twice for my March invoice. Order A-10442.",
      }),
      ticketTypeId: flexibleToTypeIdSchema("ticket_type").optional().openapi({
        description:
          "ID of the ticket type, from the intake form. Must be a live customer type shown on the form (404 otherwise). Accepts the TypeID or its UUID. Omit for the default type.",
        example: "ticket_type_01m8rzbs0tfk1asn0xzha8ebsg",
      }),
      fieldValues: attributesInput.optional(),
    }),
    response: myTicket,
    responseDescription: "The new ticket",
    errors: {
      404: `Ticket type not found or not on the intake form, or ${off}`,
      409: "No contact email for an anonymous visitor, or no default ticket status is configured",
    },
    event: (_input, ticket) => ({
      type: "ticket.created",
      entityType: "ticket",
      entityId: ticket.id,
      payload: { number: String(ticket.number) },
    }),
    handler: async ({ db, caller, body }) => {
      await requireSurface(db, audience, caller, "tickets");
      const me = caller.principalId!;
      const [person] = await db
        .select({
          type: principal.type,
          contactEmail: principal.contactEmail,
          companyId: principal.companyId,
        })
        .from(principal)
        .where(eq(principal.id, me));
      if (person?.type === "anonymous" && !person.contactEmail)
        throw conflict("Add a contact email before opening a ticket");
      const [status] = await db
        .select({ id: ticketStatuses.id })
        .from(ticketStatuses)
        .where(
          and(
            eq(ticketStatuses.isDefault, true),
            isNull(ticketStatuses.deletedAt),
          ),
        )
        .limit(1);
      if (!status) throw conflict("No default ticket status is configured");
      const types = await intakeTypes(db, body.ticketTypeId);
      const type = body.ticketTypeId
        ? types[0]
        : types.find((candidate) => candidate.isDefault);
      if (body.ticketTypeId && !type) throw notFound("Ticket type");
      const customAttributes = type
        ? validateFieldValues(customerFields(type), body.fieldValues ?? {})
        : {};
      if (!type && body.fieldValues && Object.keys(body.fieldValues).length)
        throw new HTTPException(400, {
          message: "fieldValues need a ticket type with a form",
        });
      const destination = body.product
        ? await productRoute(db, body.product)
        : undefined;
      const [ticket] = await db
        .insert(tickets)
        .values({
          type: "customer",
          ticketTypeId: type?.id ?? null,
          title: body.title,
          statusId: status.id,
          priority: "none",
          requesterPrincipalId: me,
          assigneeTeamId: destination?.teamId,
          companyId: person?.companyId ?? null,
          customAttributes,
        })
        .returning({ id: tickets.id });
      const now = new Date();
      const [pair] = await db
        .insert(conversations)
        .values({
          visitorPrincipalId: me,
          channel: "messenger",
          source: "ticket_form",
          productId: destination?.id,
          assignedTeamId: destination?.teamId,
          status: "open",
          subject: (body.description || body.title).slice(0, 140),
          waitingSince: now,
          visitorLastReadAt: now,
        })
        .returning();
      await db.insert(ticketConversations).values({
        ticketId: ticket!.id,
        conversationId: pair!.id,
        ticketType: "customer",
        linkedByPrincipalId: me,
      });
      if (body.description)
        await insertVisitorMessage(
          db,
          me,
          pair!,
          createId("conversation_message"),
          body.description,
        );
      await subscribe(db, ticket!.id, me, "requester");
      await recordActivity(db, ticket!.id, me, "ticket.created", {
        ticketType: "customer",
      });
      return (await summaries(db, me, eq(tickets.id, ticket!.id)))[0]!;
    },
  });

  const labels = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/ticket-stage-labels`,
    operationId: name(
      "getQuillsWidgetMyTicketStageLabels",
      "getQuillsMyTicketStageLabels",
    ),
    summary: "Get the requester-facing ticket stage labels",
    description: `Returns the label to show for each requester-facing ticket stage, for the stage tracker: the workspace's saved label, else the default (\`Received\`, \`In progress\`, \`Awaiting your reply\`, \`Resolved\`). ${access}`,
    action: "read",
    response: z.object(
      Object.fromEntries(
        STAGES.map((stage) => [
          stage,
          z.string().openapi({
            description: `Label of the \`${stage}\` stage, up to 60 characters. Defaults to "${DEFAULT_STAGE_LABELS[stage]}".`,
            example: DEFAULT_STAGE_LABELS[stage],
          }),
        ]),
      ) as {
        [K in (typeof STAGES)[number]]: z.ZodString;
      },
    ),
    responseDescription: "The stage labels",
    errors: { 404: off.charAt(0).toUpperCase() + off.slice(1) },
    handler: async ({ db, caller }) => {
      await requireSurface(db, audience, caller, "tickets");
      return stageLabels(db);
    },
  });

  const watchGet = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/tickets/{ticketId}/watch`,
    operationId: name(
      "getQuillsWidgetMyTicketWatchStatus",
      "getQuillsMyTicketWatchStatus",
    ),
    summary: `Get whether ${who} watches a ticket`,
    description: `Returns whether the caller watches one of their own tickets, and until when the watch is muted. ${access}`,
    action: "read",
    params: ticketParams,
    response: watchStatus,
    responseDescription: "The caller's watch state",
    errors: { 404: ticketMissing },
    handler: async ({ db, caller, params }) => {
      await requireSurface(db, audience, caller, "tickets");
      const ticket = await ownTicket(db, caller.principalId, params.ticketId);
      return watchOf(db, caller.principalId!, ticket.id);
    },
  });

  const watch = (on: boolean) =>
    defineQuillsRoute({
      audience,
      ...writer,
      method: on ? "put" : "delete",
      path: `${base}/tickets/{ticketId}/watch`,
      operationId: on
        ? name("watchQuillsWidgetMyTicket", "watchQuillsMyTicket")
        : name("unwatchQuillsWidgetMyTicket", "unwatchQuillsMyTicket"),
      summary: on
        ? `Watch a ticket of ${who}`
        : `Stop watching a ticket of ${who}`,
      description: on
        ? `Subscribes the caller to one of their own tickets. Idempotent: an existing subscription keeps its reason and mute. Records no event, since a watch is the requester's own preference. ${writeAccess}`
        : `Removes the caller's subscription to one of their own tickets, whatever its reason. Idempotent. Records no event, since a watch is the requester's own preference. ${writeAccess}`,
      action: "update",
      params: ticketParams,
      response: watchStatus,
      responseDescription: "The caller's watch state",
      errors: { 404: ticketMissing },
      event: { none: "A watch is the requester's own preference" },
      handler: async ({ db, caller, params }) => {
        await requireSurface(db, audience, caller, "tickets");
        const me = caller.principalId!;
        const ticket = await ownTicket(db, me, params.ticketId);
        if (on) await subscribe(db, ticket.id, me, "manual");
        else
          await db
            .delete(ticketSubscriptions)
            .where(
              and(
                eq(ticketSubscriptions.ticketId, ticket.id),
                eq(ticketSubscriptions.principalId, me),
              ),
            );
        return watchOf(db, me, ticket.id);
      },
    });

  const linked = defineQuillsRoute({
    audience,
    method: "get",
    path: `${base}/conversations/{conversationId}/ticket`,
    operationId: name(
      "getQuillsWidgetConversationLinkedTicket",
      "getQuillsConversationLinkedTicket",
    ),
    summary: `Get the ticket paired with a conversation of ${who}`,
    description: `Returns the customer ticket paired with one of the caller's conversations, or null when the conversation has no live ticket of the caller. ${access}`,
    action: "read",
    params: conversationParams,
    response: z.object({
      ticket: myTicket.nullable().openapi({
        description:
          "The ticket paired with the conversation. Null when there's none.",
      }),
    }),
    responseDescription: "The paired ticket, or null",
    errors: {
      404: `Conversation not found or not the caller's, or ${off}`,
    },
    handler: async ({ db, caller, params }) => {
      await requireSurface(db, audience, caller, "tickets");
      const me = caller.principalId;
      const conversation = await ownConversation(db, me, params.conversationId);
      const pairs = await db
        .select({ ticketId: ticketConversations.ticketId })
        .from(ticketConversations)
        .where(
          and(
            eq(ticketConversations.conversationId, conversation.id),
            eq(ticketConversations.ticketType, "customer"),
          ),
        );
      const [ticket] = pairs.length
        ? await summaries(
            db,
            me!,
            inArray(
              tickets.id,
              pairs.map((pair) => pair.ticketId),
            ),
          )
        : [];
      return { ticket: ticket ?? null };
    },
  });

  return apiRouter()
    .openapi(...list)
    .openapi(...create)
    .openapi(...form)
    .openapi(...labels)
    .openapi(...watchGet)
    .openapi(...watch(true))
    .openapi(...watch(false))
    .openapi(...linked);
}
