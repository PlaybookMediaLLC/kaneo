import {
  and,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { PrincipalId, TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../../openapi";
import { principal, user } from "../../../database/quills/schema/auth";
import { statusSubscriptions } from "../../../database/quills/schema/status";
import { defineQuillsRoute } from "../../framework/define-route";
import { conflict, notFound, type Db } from "./shared";
import {
  subscriberExportResponse,
  subscriberListQuery,
  subscriberListResponse,
} from "./subscribers-schema";

/** The most rows one export or one import handles. */
const BATCH_LIMIT = 5000;

const columns = {
  id: statusSubscriptions.id,
  principalId: statusSubscriptions.principalId,
  displayName: principal.displayName,
  email: user.email,
  scope: statusSubscriptions.scope,
  componentIds: statusSubscriptions.componentIds,
  source: statusSubscriptions.source,
  unsubscribedAt: statusSubscriptions.unsubscribedAt,
  createdAt: statusSubscriptions.createdAt,
};
const joined = (db: Db) =>
  db
    .select(columns)
    .from(statusSubscriptions)
    .innerJoin(principal, eq(principal.id, statusSubscriptions.principalId))
    .leftJoin(user, eq(user.id, principal.userId));

const keys = sql`${statusSubscriptions.createdAt}, ${statusSubscriptions.id}`;
/** The rows after the cursor's row in the newest-first order. An unknown cursor matches nothing. */
export const afterCursor = (cursor: TypeId<"status_sub">) =>
  sql`(${keys}) < (select ${keys} from ${statusSubscriptions} where ${eq(statusSubscriptions.id, cursor)})`;

/** Subscribes each person to the whole page. A person who opted out stays out. Returns who is now subscribed. */
async function subscribeAll(
  db: Db,
  principalIds: PrincipalId[],
  source: "admin" | "csv_import",
) {
  if (!principalIds.length) return [];
  const rows = await db
    .insert(statusSubscriptions)
    .values(
      // Sorted, so two overlapping imports take the unique-index locks in one order.
      [...principalIds].sort().map((principalId) => ({
        principalId,
        scope: "page" as const,
        componentIds: [],
        source,
      })),
    )
    .onConflictDoUpdate({
      target: [
        statusSubscriptions.workspaceId,
        statusSubscriptions.principalId,
      ],
      set: { scope: "page", componentIds: [], updatedAt: new Date() },
      setWhere: isNull(statusSubscriptions.unsubscribedAt),
    })
    .returning({ principalId: statusSubscriptions.principalId });
  return rows.map((row) => row.principalId);
}

/** Existing customer accounts with these emails. Never creates one. */
async function peopleByEmail(db: Db, emails: string[]) {
  if (!emails.length) return [];
  const rows = await db
    .select({ id: principal.id })
    .from(user)
    .innerJoin(principal, eq(principal.userId, user.id))
    .where(inArray(sql`lower(${user.email})`, emails));
  return [...new Set(rows.map((row) => row.id))];
}

const listSubscribers = defineQuillsRoute({
  method: "get",
  path: "/status/subscribers",
  operationId: "listQuillsStatusSubscribers",
  summary: "List status subscribers with counts",
  description:
    "Lists status page subscribers, newest first, unsubscribed people included, with counts over all subscriptions. `search` matches the name or email, ignoring case. Uses cursor pagination: pass `nextCursor` as `cursor` for the next page. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  query: subscriberListQuery,
  response: subscriberListResponse,
  responseDescription: "One page of subscribers",
  handler: async ({ db, query }) => {
    const conditions: (SQL | undefined)[] = [];
    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(ilike(user.email, pattern), ilike(principal.displayName, pattern)),
      );
    }
    // A row comparison, so every page reads status_subscriptions_workspace_created_idx.
    if (query.cursor) conditions.push(afterCursor(query.cursor));
    const rows = await joined(db)
      .where(and(...conditions))
      .orderBy(
        desc(statusSubscriptions.createdAt),
        desc(statusSubscriptions.id),
      )
      .limit(query.limit + 1);
    const items = rows.slice(0, query.limit);
    const hasMore = rows.length > query.limit;
    const [counts] = await db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`(count(*) filter (where ${statusSubscriptions.unsubscribedAt} is null))::int`,
      })
      .from(statusSubscriptions);
    return {
      subscribers: items,
      nextCursor: hasMore ? items[items.length - 1]!.id : null,
      hasMore,
      counts: {
        total: counts!.total,
        active: counts!.active,
        unsubscribed: counts!.total - counts!.active,
      },
    };
  },
});

const exportSubscribers = defineQuillsRoute({
  method: "get",
  path: "/status/subscribers/export",
  operationId: "exportQuillsStatusSubscribers",
  summary: "Export every status subscriber for a CSV file",
  description: `Returns every status page subscription, newest first and unsubscribed people included, for the caller to write a CSV file. At most ${BATCH_LIMIT} rows: a larger list returns 409, and the list route pages through it instead. Requires the \`quills:manage_settings\` permission.`,
  action: "manage_settings",
  response: subscriberExportResponse,
  responseDescription: "All subscribers, newest first",
  errors: {
    409: `The workspace has more than ${BATCH_LIMIT} subscriptions; page through the list route instead`,
  },
  auditRead: ({ workspaceId }, result) => ({
    type: "status.subscribers_exported",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { count: String(result.subscribers.length) },
  }),
  handler: async ({ db }) => {
    const [total] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(statusSubscriptions);
    if (total!.n > BATCH_LIMIT)
      throw conflict(
        `More than ${BATCH_LIMIT} subscribers; page through the list instead`,
      );
    const rows = await joined(db)
      .orderBy(
        desc(statusSubscriptions.createdAt),
        desc(statusSubscriptions.id),
      )
      .limit(BATCH_LIMIT);
    return {
      subscribers: rows.map((row) => ({
        displayName: row.displayName,
        email: row.email,
        scope: row.scope,
        componentCount: row.componentIds.length,
        source: row.source,
        unsubscribedAt: row.unsubscribedAt,
        createdAt: row.createdAt,
      })),
    };
  },
});

const addSubscriber = defineQuillsRoute({
  method: "post",
  path: "/status/subscribers",
  operationId: "addQuillsStatusSubscriber",
  summary: "Subscribe an existing customer to the status page by email",
  description:
    "Subscribes the existing customer with this email to the whole status page, with source `admin`. Never creates an account. An active subscription to some components becomes a whole-page subscription. A person who opted out stays out and the response says `subscribed: false`. Records a `status.subscriber_added` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    email: z.email().max(320).openapi({
      description:
        "Email of an existing customer, matched case-insensitively, up to 320 characters",
      example: "ada.park@example.com",
    }),
  }),
  response: z.object({
    principalId: z.string().openapi({
      description: "Principal ID of the matched customer",
      example: "principal_01jd3gqapenecfseczp11hygcp",
    }),
    subscribed: z.boolean().openapi({
      description:
        "Whether the person is now subscribed. False: they opted out earlier and stay out.",
    }),
  }),
  responseDescription: "The person and whether they are subscribed",
  errors: { 404: "No existing customer has that email" },
  event: (_input, result) => ({
    type: "status.subscriber_added",
    entityType: "principal",
    entityId: result.principalId,
    payload: { subscribed: String(result.subscribed) },
  }),
  handler: async ({ db, body }) => {
    const [person] = await peopleByEmail(db, [body.email.trim().toLowerCase()]);
    if (!person) throw notFound("Customer");
    const subscribed = await subscribeAll(db, [person], "admin");
    return { principalId: person, subscribed: subscribed.length > 0 };
  },
});

const importSubscribers = defineQuillsRoute({
  method: "post",
  path: "/status/subscribers/import",
  operationId: "importQuillsStatusSubscribers",
  summary: "Subscribe existing customers to the status page by email",
  description: `Subscribes existing customers to the whole status page by email, with source \`csv_import\`. Up to ${BATCH_LIMIT} emails; a larger list is rejected whole. Emails are trimmed, lowercased and deduplicated, and match existing customer accounts only; no account is created. Active subscriptions to some components become whole-page subscriptions, and people who opted out stay out. The caller confirms the people's consent first. Records a \`status.subscribers_imported\` event. Requires the \`quills:manage_settings\` permission.`,
  action: "manage_settings",
  body: z.object({
    emails: z
      .array(z.string().max(320))
      .min(1)
      .max(BATCH_LIMIT)
      .openapi({
        description: `Email addresses to subscribe, 1 to ${BATCH_LIMIT}, each up to 320 characters. Blank entries are ignored.`,
        example: ["ada.park@example.com", "lee.chen@example.com"],
      }),
  }),
  response: z.object({
    imported: z.number().openapi({
      description: "People subscribed or kept subscribed by this import",
      example: 41,
    }),
    skipped: z.number().openapi({
      description:
        "Emails not subscribed because they match no customer: `total` minus `imported` minus `optedOut`",
      example: 6,
    }),
    optedOut: z.number().openapi({
      description: "Matched people who opted out earlier and stay out",
      example: 3,
    }),
    total: z.number().openapi({
      description: "Distinct non-blank emails in the request",
      example: 50,
    }),
  }),
  responseDescription: "Import counts",
  event: ({ workspaceId }, result) => ({
    type: "status.subscribers_imported",
    entityType: "workspace",
    entityId: workspaceId,
    payload: { imported: String(result.imported) },
  }),
  handler: async ({ db, body }) => {
    const emails = [
      ...new Set(
        body.emails.map((email) => email.trim().toLowerCase()).filter(Boolean),
      ),
    ];
    const people = await peopleByEmail(db, emails);
    const imported = (await subscribeAll(db, people, "csv_import")).length;
    const optedOut = people.length - imported;
    return {
      imported,
      skipped: emails.length - imported - optedOut,
      optedOut,
      total: emails.length,
    };
  },
});

const removeSubscriber = defineQuillsRoute({
  method: "delete",
  path: "/status/subscribers/{principalId}",
  operationId: "removeQuillsStatusSubscriber",
  summary: "Unsubscribe a person from the status page",
  description:
    "Unsubscribes a person from the status page. The subscription row stays as the record of the opt-out, so later admin adds and imports leave the person out. `removed: false` means the person was not subscribed. Records a `status.subscriber_removed` event. Requires the `quills:manage_settings` permission.",
  action: "manage_settings",
  params: z.object({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description: "Principal ID of the person, as a TypeID or a UUID",
      example: "principal_01jd3gqapenecfseczp11hygcp",
    }),
  }),
  response: z.object({
    principalId: z.string().openapi({
      description: "Principal ID of the person",
      example: "principal_01jd3gqapenecfseczp11hygcp",
    }),
    removed: z.boolean().openapi({
      description:
        "Whether this request unsubscribed the person. False: they had no active subscription.",
    }),
  }),
  responseDescription: "Whether the request unsubscribed the person",
  errors: { 404: "No person has this principal ID in the workspace" },
  event: (_input, result) => ({
    type: "status.subscriber_removed",
    entityType: "principal",
    entityId: result.principalId,
    payload: { removed: String(result.removed) },
  }),
  handler: async ({ db, params }) => {
    const [person] = await db
      .select({ id: principal.id })
      .from(principal)
      .where(eq(principal.id, params.principalId));
    if (!person) throw notFound("Person");
    const rows = await db
      .update(statusSubscriptions)
      .set({ unsubscribedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(statusSubscriptions.principalId, person.id),
          isNull(statusSubscriptions.unsubscribedAt),
        ),
      )
      .returning({ id: statusSubscriptions.id });
    return { principalId: person.id, removed: rows.length > 0 };
  },
});

// Static /status/subscribers/export mounts before the parameter route.
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...exportSubscribers)
  .openapi(...listSubscribers)
  .openapi(...addSubscriber)
  .openapi(...importSubscribers)
  .openapi(...removeSubscriber);
