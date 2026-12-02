import { and, asc, eq } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { ticketSubscriptions } from "../../database/quills/schema/ticket-subscriptions";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import {
  findTeammate,
  findTicket,
  notFound,
  subscribe,
  ticketParams,
} from "./ticket-view";

const errors = { 404: "Ticket not found or deleted" };
const reasons = ["requester", "assignee", "replier", "manual"] as const;
const reasonDescription =
  "Why the person watches the ticket. `requester`: they're the ticket's requester; `assignee`: they were assigned the ticket; `replier`: they replied on it; `manual`: they chose to watch it, a teammate added them, or they created the ticket.";
const mutedUntilDescription =
  "Time until which the watcher gets no in-app notifications for the ticket, in ISO 8601 UTC. Null when not muted; a time in the past also means not muted.";
const status = z.object({
  watching: z.boolean().openapi({
    description: "Whether the caller watches the ticket.",
    example: true,
  }),
  reason: z
    .enum(reasons)
    .nullable()
    .openapi({
      description: `${reasonDescription} Null when the caller doesn't watch the ticket.`,
      example: "manual",
    }),
  mutedUntil: nullableResponseTimestamp.openapi({
    description: mutedUntilDescription,
    example: "2026-03-21T09:26:53.000Z",
  }),
});
const watchNote =
  "Teammate watchers who haven't muted the ticket get in-app notifications for its replies, status changes and internal notes, except for their own actions.";
const personal = { none: "A watcher's own subscription is personal state." };
const own = (ticketId: TypeId<"ticket">, principalId: TypeId<"principal">) =>
  and(
    eq(ticketSubscriptions.ticketId, ticketId),
    eq(ticketSubscriptions.principalId, principalId),
  );

async function watchStatus(
  db: Database,
  ticketId: TypeId<"ticket">,
  principalId: TypeId<"principal">,
) {
  const [row] = await db
    .select({
      reason: ticketSubscriptions.reason,
      mutedUntil: ticketSubscriptions.mutedUntil,
    })
    .from(ticketSubscriptions)
    .where(own(ticketId, principalId));
  return row
    ? {
        watching: true,
        reason: row.reason as (typeof reasons)[number],
        mutedUntil: row.mutedUntil,
      }
    : { watching: false, reason: null, mutedUntil: null };
}

const getStatus = defineQuillsRoute({
  method: "get",
  path: "/tickets/{ticketId}/watch",
  operationId: "getQuillsTicketWatchStatus",
  summary: "Get the caller's watch state on a support ticket",
  description:
    "Returns whether the caller watches the ticket, why, and until when it's muted. Requires the `read` permission.",
  action: "read",
  params: ticketParams,
  response: status,
  responseDescription: "The caller's watch state",
  errors,
  handler: async ({ db, actor, params }) => {
    await findTicket(db, params.ticketId);
    return watchStatus(db, params.ticketId, actor.principalId);
  },
});

const watch = defineQuillsRoute({
  method: "put",
  path: "/tickets/{ticketId}/watch",
  operationId: "watchQuillsTicket",
  summary: "Watch a support ticket",
  description: `Subscribes the caller to the ticket with the \`manual\` reason. Idempotent: an existing subscription keeps its reason and mute. ${watchNote} Requires the \`read\` permission. Records no event, since a watch is personal state.`,
  action: "read",
  params: ticketParams,
  response: status,
  responseDescription: "The caller's watch state",
  errors,
  event: personal,
  handler: async ({ db, actor, params }) => {
    await findTicket(db, params.ticketId);
    await subscribe(db, params.ticketId, actor.principalId, "manual");
    return watchStatus(db, params.ticketId, actor.principalId);
  },
});

const unwatch = defineQuillsRoute({
  method: "delete",
  path: "/tickets/{ticketId}/watch",
  operationId: "unwatchQuillsTicket",
  summary: "Stop watching a support ticket",
  description:
    "Removes the caller's subscription to the ticket, whatever its reason. Idempotent. The caller can be subscribed again later, for example by replying. Requires the `read` permission. Records no event, since a watch is personal state.",
  action: "read",
  params: ticketParams,
  response: status,
  responseDescription: "The caller's watch state",
  errors,
  event: personal,
  handler: async ({ db, actor, params }) => {
    await findTicket(db, params.ticketId);
    await db
      .delete(ticketSubscriptions)
      .where(own(params.ticketId, actor.principalId));
    return watchStatus(db, params.ticketId, actor.principalId);
  },
});

const mute = defineQuillsRoute({
  method: "put",
  path: "/tickets/{ticketId}/mute",
  operationId: "muteQuillsTicket",
  summary: "Mute a watched support ticket for some days",
  description:
    "Mutes the caller's in-app notifications for the ticket until `days` days from now, replacing any earlier mute. Does nothing when the caller doesn't watch the ticket. Requires the `read` permission. Records no event, since a mute is personal state.",
  action: "read",
  params: ticketParams,
  body: z.object({
    days: z.number().int().min(1).max(30).openapi({
      description:
        "Number of days to mute the ticket for, from 1 to 30, counted from now in 24-hour periods.",
      example: 7,
    }),
  }),
  response: status,
  responseDescription: "The caller's watch state",
  errors,
  event: personal,
  handler: async ({ db, actor, params, body }) => {
    await findTicket(db, params.ticketId);
    await db
      .update(ticketSubscriptions)
      .set({ mutedUntil: new Date(Date.now() + body.days * 86400000) })
      .where(own(params.ticketId, actor.principalId));
    return watchStatus(db, params.ticketId, actor.principalId);
  },
});

const unmute = defineQuillsRoute({
  method: "delete",
  path: "/tickets/{ticketId}/mute",
  operationId: "unmuteQuillsTicket",
  summary: "Unmute a support ticket",
  description:
    "Clears the caller's mute on the ticket. Does nothing when the caller doesn't watch it. Requires the `read` permission. Records no event, since a mute is personal state.",
  action: "read",
  params: ticketParams,
  response: status,
  responseDescription: "The caller's watch state",
  errors,
  event: personal,
  handler: async ({ db, actor, params }) => {
    await findTicket(db, params.ticketId);
    await db
      .update(ticketSubscriptions)
      .set({ mutedUntil: null })
      .where(own(params.ticketId, actor.principalId));
    return watchStatus(db, params.ticketId, actor.principalId);
  },
});

const listWatchers = defineQuillsRoute({
  method: "get",
  path: "/tickets/{ticketId}/watchers",
  operationId: "listQuillsTicketWatchers",
  summary: "List a support ticket's watchers",
  description:
    "Lists everyone subscribed to the ticket, teammates and customers, oldest subscription first. Returns at most 500 watchers, with no pagination. Requires the `read` permission.",
  action: "read",
  params: ticketParams,
  response: z.object({
    items: z
      .array(
        z.object({
          principalId: z.string().openapi({
            description: "Principal ID of the watcher (TypeID).",
            example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
          }),
          reason: z.enum(reasons).openapi({
            description: reasonDescription,
            example: "assignee",
          }),
          mutedUntil: nullableResponseTimestamp.openapi({
            description: mutedUntilDescription,
            example: null,
          }),
          displayName: z.string().nullable().openapi({
            description:
              "Watcher's display name. Null when the principal has none.",
            example: "Dana Whitaker",
          }),
          avatarUrl: z.string().nullable().openapi({
            description: "URL of the watcher's avatar. Null when unset.",
            example: "https://example.com/avatars/dana.png",
          }),
          teammate: z.boolean().openapi({
            description:
              "Whether the watcher is a teammate (linked to a user) rather than a customer.",
            example: true,
          }),
        }),
      )
      .openapi({ description: "Watchers, oldest subscription first." }),
  }),
  responseDescription: "The watchers",
  errors,
  handler: async ({ db, params }) => {
    await findTicket(db, params.ticketId);
    const rows = await db
      .select({
        principalId: ticketSubscriptions.principalId,
        reason: ticketSubscriptions.reason,
        mutedUntil: ticketSubscriptions.mutedUntil,
        displayName: principal.displayName,
        avatarUrl: principal.avatarUrl,
        kaneoUserId: principal.kaneoUserId,
      })
      .from(ticketSubscriptions)
      .innerJoin(principal, eq(principal.id, ticketSubscriptions.principalId))
      .where(eq(ticketSubscriptions.ticketId, params.ticketId))
      .orderBy(asc(ticketSubscriptions.createdAt))
      // ponytail: one ticket's watchers; page it if a ticket ever gathers hundreds.
      .limit(500);
    return {
      items: rows.map(({ kaneoUserId, ...row }) => ({
        ...row,
        reason: row.reason as (typeof reasons)[number],
        teammate: kaneoUserId !== null,
      })),
    };
  },
});

const watcherParams = ticketParams.extend({
  principalId: flexibleToTypeIdSchema("principal").openapi({
    description: "Principal ID of the watcher. Accepts the TypeID or its UUID.",
    example: "principal_01m8rxs1h9fk3s7qprjefcmm25",
  }),
});
const changed = z.object({
  changed: z.boolean().openapi({
    description:
      "Whether the call changed anything. False when the person already had (or didn't have) a subscription.",
    example: true,
  }),
});

const addWatcher = defineQuillsRoute({
  method: "put",
  path: "/tickets/{ticketId}/watchers/{principalId}",
  operationId: "addQuillsTicketWatcher",
  summary: "Add a teammate as a support ticket watcher",
  description: `Subscribes a teammate to the ticket with the \`manual\` reason. Only a principal linked to a current member of the workspace can be added. Idempotent: an existing subscription keeps its reason and mute. ${watchNote} Requires the \`update\` permission. Records a \`ticket.watcher_added\` event when a watcher was added.`,
  action: "update",
  params: watcherParams,
  response: changed,
  responseDescription: "Whether a watcher was added",
  errors: {
    404: "Ticket not found or deleted, or the principal isn't a current teammate",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "ticket.watcher_added",
      entityType: "ticket",
      entityId: params.ticketId,
      payload: { principalId: params.principalId },
    },
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({ db, params, loaded }) => {
    await findTicket(db, params.ticketId);
    await findTeammate(db, loaded, params.principalId);
    const rows = await subscribe(
      db,
      params.ticketId,
      params.principalId,
      "manual",
    ).returning({ id: ticketSubscriptions.id });
    return { changed: rows.length > 0 };
  },
});

const removeWatcher = defineQuillsRoute({
  method: "delete",
  path: "/tickets/{ticketId}/watchers/{principalId}",
  operationId: "removeQuillsTicketWatcher",
  summary: "Remove a support ticket watcher",
  description:
    "Removes anyone's subscription to the ticket, teammate or customer, whatever its reason. Idempotent. Requires the `update` permission. Records a `ticket.watcher_removed` event when a watcher was removed.",
  action: "update",
  params: watcherParams,
  response: changed,
  responseDescription: "Whether a watcher was removed",
  errors: { 404: "Ticket not found or deleted, or no such principal" },
  event: ({ params }, result) =>
    result.changed && {
      type: "ticket.watcher_removed",
      entityType: "ticket",
      entityId: params.ticketId,
      payload: { principalId: params.principalId },
    },
  handler: async ({ db, params }) => {
    await findTicket(db, params.ticketId);
    const [watcher] = await db
      .select({ id: principal.id })
      .from(principal)
      .where(eq(principal.id, params.principalId));
    if (!watcher) throw notFound("Watcher");
    const rows = await db
      .delete(ticketSubscriptions)
      .where(own(params.ticketId, params.principalId))
      .returning({ id: ticketSubscriptions.id });
    return { changed: rows.length > 0 };
  },
});

/** Teammate routes for ticket watchers: the caller's own watch and mute, and managed watchers. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getStatus)
  .openapi(...watch)
  .openapi(...unwatch)
  .openapi(...mute)
  .openapi(...unmute)
  .openapi(...listWatchers)
  .openapi(...addWatcher)
  .openapi(...removeWatcher);
