// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { companies } from "../../database/quills/schema/companies";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { teams } from "../../database/quills/schema/teams";
import { ticketActivity } from "../../database/quills/schema/ticket-activity";
import { ticketSubscriptions } from "../../database/quills/schema/ticket-subscriptions";
import { ticketTypes } from "../../database/quills/schema/ticket-types";
import {
  ticketConversations,
  tickets,
  ticketStatuses,
} from "../../database/quills/schema/tickets";
import { readSettingsKey } from "../feedback/settings-json";
import type { Database } from "../framework/define-route";

export type TicketRow = typeof tickets.$inferSelect;
type Stage = NonNullable<(typeof ticketStatuses.$inferSelect)["publicStage"]>;

export const STAGES = ticketStatuses.publicStage.enumValues;
export const PRIORITIES = tickets.priority.enumValues;
export const TICKET_KINDS = tickets.type.enumValues;
export const CATEGORIES = ticketStatuses.category.enumValues;
export const DEFAULT_STAGE_LABELS: Record<Stage, string> = {
  received: "Received",
  in_progress: "In progress",
  awaiting_requester: "Awaiting your reply",
  resolved: "Resolved",
};
export const STAGE_LABELS_KEY = "ticketStageLabels";

export const ticketParams = z.object({
  ticketId: flexibleToTypeIdSchema("ticket").openapi({
    description:
      "Ticket ID. Accepts the TypeID or its UUID. Deleted tickets are not found.",
    example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
  }),
});
export const notFound = (what: string) =>
  new HTTPException(404, { message: `${what} not found` });

/** Requester-facing labels: saved labels over the defaults. A malformed saved value reads as unset. */
export async function stageLabels(db: Database) {
  const saved = await readSettingsKey(db, "metadata", STAGE_LABELS_KEY);
  const labels = { ...DEFAULT_STAGE_LABELS };
  if (saved && typeof saved === "object")
    for (const stage of STAGES) {
      const value = (saved as Record<string, unknown>)[stage];
      if (typeof value === "string" && value.trim() && value.length <= 60)
        labels[stage] = value.trim();
    }
  return labels;
}

/** A live ticket of this workspace. `lock` holds the row until the transaction ends. */
export async function findTicket(
  db: Database,
  id: TypeId<"ticket">,
  lock = false,
) {
  const query = db
    .select()
    .from(tickets)
    .where(and(eq(tickets.id, id), isNull(tickets.deletedAt)))
    .limit(1);
  const [row] = await (lock ? query.for("update") : query);
  if (!row) throw notFound("Ticket");
  return row;
}

/**
 * A live ticket status, locked. A ticket move takes a share lock, which waits for a concurrent
 * delete, so a ticket never lands on a status that is being deleted. An edit takes `update`.
 */
export async function findStatus(
  db: Database,
  id: TypeId<"ticket_status">,
  mode: "share" | "update" = "share",
) {
  const [row] = await db
    .select()
    .from(ticketStatuses)
    .where(and(eq(ticketStatuses.id, id), isNull(ticketStatuses.deletedAt)))
    .limit(1)
    .for(mode);
  if (!row) throw notFound("Ticket status");
  return row;
}

/** A teammate principal whose Kaneo user is a current member of this workspace. */
export async function findTeammate(
  db: Database,
  members: readonly string[],
  id: TypeId<"principal">,
) {
  const [row] = members.length
    ? await db
        .select({ id: principal.id, displayName: principal.displayName })
        .from(principal)
        .where(
          and(
            eq(principal.id, id),
            inArray(principal.kaneoUserId, [...members]),
          ),
        )
        .limit(1)
    : [];
  if (!row) throw notFound("Teammate");
  return row;
}

/** A live team of this workspace. */
export async function findTeam(db: Database, id: TypeId<"team">) {
  const [row] = await db
    .select({ id: teams.id, name: teams.name })
    .from(teams)
    .where(and(eq(teams.id, id), isNull(teams.deletedAt)))
    .limit(1);
  if (!row) throw notFound("Team");
  return row;
}

/** The conversation that shares a customer ticket's thread, or null. */
export async function pairConversationId(
  db: Database,
  ticketId: TypeId<"ticket">,
) {
  const [row] = await db
    .select({ id: ticketConversations.conversationId })
    .from(ticketConversations)
    .innerJoin(
      conversations,
      eq(conversations.id, ticketConversations.conversationId),
    )
    .where(
      and(
        eq(ticketConversations.ticketId, ticketId),
        eq(ticketConversations.ticketType, "customer"),
        eq(conversations.visibility, "shared"),
      ),
    )
    .limit(1);
  return row?.id ?? null;
}

export const recordActivity = (
  db: Database,
  ticketId: TypeId<"ticket">,
  principalId: TypeId<"principal"> | null,
  type: string,
  metadata: Record<string, string | null> = {},
) =>
  db.insert(ticketActivity).values({ ticketId, principalId, type, metadata });

/** Adds a watcher. An existing subscription keeps its reason and mute. */
export const subscribe = (
  db: Database,
  ticketId: TypeId<"ticket">,
  principalId: TypeId<"principal">,
  reason: "requester" | "assignee" | "replier" | "manual",
) =>
  db
    .insert(ticketSubscriptions)
    .values({ ticketId, principalId, reason })
    .onConflictDoNothing();

/** A customer-visible system line on the ticket thread: the pair's conversation, else the ticket. */
export async function systemMessage(
  db: Database,
  ticketId: TypeId<"ticket">,
  content: string,
  systemEvent: NonNullable<
    (typeof conversationMessages.$inferInsert)["metadata"]
  >["systemEvent"],
  internal = false,
) {
  const conversationId = internal
    ? null
    : await pairConversationId(db, ticketId);
  await db.insert(conversationMessages).values({
    ...(conversationId ? { conversationId } : { ticketId }),
    principalId: null,
    senderType: "system",
    content,
    isInternal: internal,
    metadata: { systemEvent },
  });
}

const attributeValue = z
  .union([z.string(), z.number(), z.boolean()])
  .nullable()
  .openapi({
    description:
      "Attribute value: a string, number, boolean or null. A nested object or array is returned as its JSON text.",
    example: "A-10442",
  });
const kindDescription =
  "Ticket category. `customer`: a request from a customer, paired with their conversation and visible to them in the portal; `back_office`: internal work customers don't see; `tracker`: an issue that groups other tickets, whose status changes and replies can cascade to them.";

export const ticketSchema = z
  .object({
    id: z.string().openapi({
      description: "Ticket ID (TypeID).",
      example: "ticket_01m8rxs1h9fk3s7qpjpm85d8v4",
    }),
    number: z.number().openapi({
      description:
        "Sequential ticket number, unique within the workspace and assigned on creation.",
      example: 1042,
    }),
    reference: z.string().openapi({
      description: "Human-readable reference: the number prefixed with `#`.",
      example: "#1042",
    }),
    type: z.enum(TICKET_KINDS).openapi({
      description: kindDescription,
      example: "customer",
    }),
    ticketType: z
      .object({
        id: z.string().openapi({
          description: "Ticket type ID (TypeID).",
          example: "ticket_type_01m8rxs1h9fk3s7qpfdw6vvggn",
        }),
        name: z.string().openapi({
          description: "Display name of the type.",
          example: "Refund request",
        }),
        slug: z.string().openapi({
          description: "Unique machine name of the type.",
          example: "refund_request",
        }),
        category: z.enum(TICKET_KINDS).openapi({
          description: "Category the type belongs to; matches `type`.",
          example: "customer",
        }),
        icon: z.string().nullable().openapi({
          description: "Icon name of the type. Null when it has none.",
          example: "receipt",
        }),
        color: z.string().openapi({
          description: "Badge color as a six-digit hex code in `#RRGGBB` form.",
          example: "#2563eb",
        }),
      })
      .nullable()
      .openapi({
        description:
          "Workspace-defined ticket type, which may be archived. Null for older tickets created before ticket types existed.",
      }),
    title: z.string().openapi({
      description: "Ticket title.",
      example: "Refund for duplicate charge on invoice INV-2291",
    }),
    status: z
      .object({
        id: z.string().openapi({
          description: "Ticket status ID (TypeID).",
          example: "ticket_status_01m8rxs1h8fk3s7qnra8n1c4x3",
        }),
        name: z.string().openapi({
          description:
            "Status name shown to teammates. `Unknown` if the status row can't be found.",
          example: "Waiting on engineering",
        }),
        color: z.string().openapi({
          description: "Badge color as a six-digit hex code in `#RRGGBB` form.",
          example: "#f59e0b",
        }),
        category: z.enum(CATEGORIES).openapi({
          description:
            "Coarse category of the status. `open`: waiting on the team; `pending`: waiting on someone else; `closed`: done.",
          example: "pending",
        }),
      })
      .openapi({
        description:
          "Current status, including a status that was deleted after the ticket moved to it.",
      }),
    stage: z
      .object({
        slot: z.enum(STAGES).nullable().openapi({
          description:
            "Requester-facing stage of the current status: `received`, `in_progress`, `awaiting_requester` or `resolved`. Null when the status is internal and hidden from requesters.",
          example: "in_progress",
        }),
        label: z.string().nullable().openapi({
          description:
            "Label requesters see for the stage, from the workspace's stage labels. Null when `slot` is null.",
          example: "In progress",
        }),
        closed: z.boolean().openapi({
          description:
            "Whether the current status is in the `closed` category.",
          example: false,
        }),
      })
      .openapi({ description: "What the requester sees of the status." }),
    priority: z.enum(PRIORITIES).openapi({
      description:
        "Priority, from `none` (unset, the default) through `low`, `medium` and `high` to `urgent`.",
      example: "high",
    }),
    requester: z
      .object({
        principalId: z.string().openapi({
          description: "Principal ID of the requester (TypeID).",
          example: "principal_01m8ry2xt8fzv9y3vahq9h816h",
        }),
        displayName: z.string().nullable().openapi({
          description: "Requester's display name. Null when unknown.",
          example: "Jordan Lee",
        }),
        avatarUrl: z.string().nullable().openapi({
          description: "URL of the requester's avatar. Null when unset.",
          example: "https://example.com/avatars/jordan.png",
        }),
      })
      .nullable()
      .openapi({
        description:
          "Person the ticket is for. Null when the ticket has no requester, or the requester was removed.",
      }),
    assignee: z
      .object({
        principalId: z.string().nullable().openapi({
          description:
            "Principal ID of the assigned teammate (TypeID). Null when no teammate is assigned.",
          example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
        }),
        displayName: z.string().nullable().openapi({
          description:
            "Display name of the assigned teammate. Null when unassigned or unknown.",
          example: "Dana Whitaker",
        }),
        teamId: z.string().nullable().openapi({
          description:
            "ID of the assigned team (TypeID). Null when no team is assigned. Independent of the teammate assignee.",
          example: "team_01m8rxs1h9fk3s7qq9q8v971hw",
        }),
        teamName: z.string().nullable().openapi({
          description:
            "Name of the assigned team. Null when no team is assigned.",
          example: "Billing",
        }),
      })
      .openapi({ description: "Teammate and team the ticket is assigned to." }),
    company: z
      .object({
        id: z.string().openapi({
          description: "Company ID (TypeID).",
          example: "company_01m8ry2xt8fzv9y3v0x01a68jg",
        }),
        name: z.string().openapi({
          description: "Company name. `Unknown` if the company can't be found.",
          example: "Northwind Traders",
        }),
      })
      .nullable()
      .openapi({
        description: "Company the ticket is about. Null when none is set.",
      }),
    customAttributes: z
      .array(
        z.object({
          key: z.string().openapi({
            description:
              "Attribute key, usually a field key of the ticket type's form.",
            example: "order_number",
          }),
          value: attributeValue,
        }),
      )
      .openapi({
        description:
          "Custom attributes and intake form answers as key/value pairs. Answers to fields later removed from the type stay listed.",
      }),
    firstResponseAt: nullableResponseTimestamp.openapi({
      description:
        "Time a teammate first acted on the ticket, such as a reply or a status change, in ISO 8601 UTC. Null until then.",
      example: "2026-03-14T09:41:10.000Z",
    }),
    dueAt: nullableResponseTimestamp.openapi({
      description:
        "Due time of the ticket's service level target, in ISO 8601 UTC. Null when none is set.",
      example: "2026-03-15T09:26:53.000Z",
    }),
    resolvedAt: nullableResponseTimestamp.openapi({
      description:
        "Time the ticket last moved into a `closed` status, in ISO 8601 UTC. Null while it's not closed; cleared when it reopens.",
      example: null,
    }),
    reopenedCount: z.number().openapi({
      description:
        "Number of times the ticket moved from a `closed` status back to an open one.",
      example: 0,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the ticket was created, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the ticket last changed, in ISO 8601 UTC.",
      example: "2026-03-14T10:02:37.000Z",
    }),
  })
  .openapi("QuillsTicket", {
    description:
      "A support ticket as teammates see it: its type, status, requester-facing stage, assignment, company and custom attributes.",
  });
export type TicketView = z.input<typeof ticketSchema>;

const byId = <T extends { id: string }>(rows: T[]) =>
  new Map(rows.map((row) => [row.id as string, row]));
const unique = <T>(values: (T | null)[]) => [
  ...new Set(values.filter((v): v is T => v !== null)),
];

/** Custom attributes as key/value pairs. A nested value is returned as its JSON text. */
const attributes = (value: unknown) =>
  Object.entries(
    value && typeof value === "object" && !Array.isArray(value) ? value : {},
  ).map(([key, item]) => ({
    key,
    value:
      item === null || ["string", "number", "boolean"].includes(typeof item)
        ? (item as string | number | boolean | null)
        : JSON.stringify(item),
  }));

/** The teammate view of tickets, in the order given. Reads only this workspace through the scoped handle. */
export async function ticketViews(
  db: Database,
  rows: TicketRow[],
): Promise<TicketView[]> {
  if (!rows.length) return [];
  const statusIds = unique(rows.map((r) => r.statusId));
  const typeIds = unique(rows.map((r) => r.ticketTypeId));
  const principalIds = unique(
    rows.flatMap((r) => [r.requesterPrincipalId, r.assigneePrincipalId]),
  );
  const teamIds = unique(rows.map((r) => r.assigneeTeamId));
  const companyIds = unique(rows.map((r) => r.companyId));
  const statuses = byId(
    await db
      .select()
      .from(ticketStatuses)
      .where(inArray(ticketStatuses.id, statusIds)),
  );
  const types = byId(
    typeIds.length
      ? await db
          .select({
            id: ticketTypes.id,
            name: ticketTypes.name,
            slug: ticketTypes.slug,
            category: ticketTypes.category,
            icon: ticketTypes.icon,
            color: ticketTypes.color,
          })
          .from(ticketTypes)
          .where(inArray(ticketTypes.id, typeIds))
      : [],
  );
  const people = byId(
    principalIds.length
      ? await db
          .select({
            id: principal.id,
            displayName: principal.displayName,
            avatarUrl: principal.avatarUrl,
          })
          .from(principal)
          .where(inArray(principal.id, principalIds))
      : [],
  );
  const teamNames = byId(
    teamIds.length
      ? await db
          .select({ id: teams.id, name: teams.name })
          .from(teams)
          .where(inArray(teams.id, teamIds))
      : [],
  );
  const companyNames = byId(
    companyIds.length
      ? await db
          .select({ id: companies.id, name: companies.name })
          .from(companies)
          .where(inArray(companies.id, companyIds))
      : [],
  );
  const labels = await stageLabels(db);
  return rows.map((row) => {
    const status = statuses.get(row.statusId);
    const slot = status?.publicStage ?? null;
    const requester = row.requesterPrincipalId
      ? people.get(row.requesterPrincipalId)
      : undefined;
    return {
      id: row.id,
      number: row.number,
      reference: `#${row.number}`,
      type: row.type,
      ticketType: row.ticketTypeId
        ? (types.get(row.ticketTypeId) ?? null)
        : null,
      title: row.title,
      status: status
        ? {
            id: status.id,
            name: status.name,
            color: status.color,
            category: status.category,
          }
        : {
            id: row.statusId,
            name: "Unknown",
            color: "#6b7280",
            category: "open",
          },
      stage: {
        slot,
        label: slot ? labels[slot] : null,
        closed: status?.category === "closed",
      },
      priority: row.priority,
      requester: row.requesterPrincipalId
        ? {
            principalId: row.requesterPrincipalId,
            displayName: requester?.displayName ?? null,
            avatarUrl: requester?.avatarUrl ?? null,
          }
        : null,
      assignee: {
        principalId: row.assigneePrincipalId,
        displayName: row.assigneePrincipalId
          ? (people.get(row.assigneePrincipalId)?.displayName ?? null)
          : null,
        teamId: row.assigneeTeamId,
        teamName: row.assigneeTeamId
          ? (teamNames.get(row.assigneeTeamId)?.name ?? null)
          : null,
      },
      company: row.companyId
        ? {
            id: row.companyId,
            name: companyNames.get(row.companyId)?.name ?? "Unknown",
          }
        : null,
      customAttributes: attributes(row.customAttributes),
      firstResponseAt: row.firstResponseAt,
      dueAt: row.dueAt,
      resolvedAt: row.resolvedAt,
      reopenedCount: row.reopenedCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });
}

export async function ticketView(db: Database, row: TicketRow) {
  return (await ticketViews(db, [row]))[0]!;
}

/** Live ticket count for a status, used before a status leaves the catalogue. */
export const ticketsOnStatus = async (
  db: Database,
  statusId: TypeId<"ticket_status">,
) =>
  (
    await db
      .select({ n: sql<number>`count(*)::int` })
      .from(tickets)
      .where(and(eq(tickets.statusId, statusId), isNull(tickets.deletedAt)))
  )[0]!.n;
