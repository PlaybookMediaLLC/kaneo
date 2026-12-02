import { eq, inArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import { changelogSubscriptions } from "../../database/quills/schema/changelog-subscriptions";
import { defineQuillsRoute } from "../framework/define-route";

const params = z.object({
  principalId: flexibleToTypeIdSchema("principal").openapi({
    description:
      "ID of the person (a customer or teammate principal of this workspace). Accepts the TypeID or its UUID.",
    example: "principal_01m8rz8mp3eshrhd27p9wemqky",
  }),
});
const status = z.object({
  principalId: z.string().openapi({
    description: "ID of the person (TypeID).",
    example: "principal_01m8rz8mp3eshrhd27p9wemqky",
  }),
  subscribed: z.boolean().openapi({
    description:
      "Whether the person is subscribed to changelog updates: a subscription exists and wasn't cancelled.",
    example: true,
  }),
  source: z.string().nullable().openapi({
    description:
      "How the subscription was first created: `auto` (subscribed automatically), `self_serve` (the person subscribed), `csv_import` (an email import) or `admin` (a teammate added them). Kept after an unsubscribe as the record of the opt-in. Null when the person never had a subscription.",
    example: "admin",
  }),
  unsubscribedAt: z.string().nullable().openapi({
    description:
      "Time the person was unsubscribed, in ISO 8601 UTC. Null while subscribed or when they never had a subscription.",
    example: null,
  }),
});
const personNotFound = "No person with this ID in the workspace";

const getSubscriber = defineQuillsRoute({
  method: "get",
  path: "/changelog-subscribers/{principalId}",
  operationId: "getQuillsChangelogSubscriber",
  summary: "Get a person's changelog subscription",
  description:
    "Returns whether a person is subscribed to changelog updates, how the subscription was created and when they unsubscribed. Requires the `read` permission.",
  action: "read",
  params,
  response: status,
  responseDescription: "The person's changelog subscription",
  errors: {
    403: "The caller lacks the `read` permission",
    404: personNotFound,
  },
  handler: async ({ db, params }) => {
    const [row] = await db
      .select({
        id: principal.id,
        source: changelogSubscriptions.source,
        unsubscribedAt: changelogSubscriptions.unsubscribedAt,
      })
      .from(principal)
      .leftJoin(
        changelogSubscriptions,
        eq(changelogSubscriptions.principalId, principal.id),
      )
      .where(eq(principal.id, params.principalId));
    if (!row) throw new HTTPException(404, { message: "Person not found" });
    return {
      principalId: row.id,
      subscribed: row.source !== null && row.unsubscribedAt === null,
      source: row.source,
      unsubscribedAt: row.unsubscribedAt?.toISOString() ?? null,
    };
  },
});

const setSubscriber = defineQuillsRoute({
  method: "put",
  path: "/changelog-subscribers/{principalId}",
  operationId: "setQuillsChangelogSubscriber",
  summary: "Subscribe or unsubscribe a person from the changelog",
  description:
    "Subscribes a person to changelog updates or unsubscribes them. A new subscription gets the source `admin`; subscribing again after an unsubscribe keeps the original source. An unsubscribe keeps the subscription and its source as the record of the opt-out and sets `unsubscribedAt`. Idempotent, except that repeating an unsubscribe moves `unsubscribedAt` to now. Records a `changelog.subscription_changed` event. Requires the `update` permission.",
  action: "update",
  params,
  body: z.object({
    subscribed: z.boolean().openapi({
      description: "`true` subscribes the person; `false` unsubscribes them.",
      example: false,
    }),
  }),
  response: status,
  responseDescription: "The person's changelog subscription",
  errors: {
    403: "The caller lacks the `update` permission",
    404: personNotFound,
  },
  event: ({ params, body }) => ({
    type: "changelog.subscription_changed",
    entityType: "principal",
    entityId: params.principalId,
    payload: { subscribed: String(body.subscribed) },
  }),
  handler: async ({ db, params, body }) => {
    const [person] = await db
      .select({ id: principal.id })
      .from(principal)
      .where(eq(principal.id, params.principalId));
    if (!person) throw new HTTPException(404, { message: "Person not found" });
    const unsubscribedAt = body.subscribed ? null : new Date();
    const [row] = await db
      .insert(changelogSubscriptions)
      .values({ principalId: person.id, source: "admin", unsubscribedAt })
      .onConflictDoUpdate({
        target: [
          changelogSubscriptions.workspaceId,
          changelogSubscriptions.principalId,
        ],
        set: { unsubscribedAt },
      })
      .returning({
        source: changelogSubscriptions.source,
        unsubscribedAt: changelogSubscriptions.unsubscribedAt,
      });
    return {
      principalId: person.id,
      subscribed: body.subscribed,
      source: row!.source,
      unsubscribedAt: row!.unsubscribedAt?.toISOString() ?? null,
    };
  },
});

const importSubscribers = defineQuillsRoute({
  method: "post",
  path: "/changelog-subscribers/import",
  operationId: "importQuillsChangelogSubscribers",
  summary: "Subscribe existing people to the changelog by email",
  description:
    "Subscribes the existing customers whose account email matches one of the addresses, with the source `csv_import`. Addresses are trimmed, compared without case and deduplicated; blank ones are dropped. Never creates an account. A person who already has a subscription is skipped, so someone who unsubscribed stays unsubscribed. Send only addresses of people who agreed to receive changelog updates. Records a `changelog.subscribers_imported` event with the number imported. Requires the `manage_settings` permission.",
  action: "manage_settings",
  body: z.object({
    emails: z
      .array(
        z.string().max(320).openapi({
          description: "Email address, up to 320 characters.",
          example: "jordan.lee@example.com",
        }),
      )
      .min(1)
      .max(5000)
      .openapi({
        description: "Email addresses to subscribe, from 1 to 5,000.",
        example: ["jordan.lee@example.com", "sam.rivera@example.com"],
      }),
  }),
  response: z.object({
    imported: z.number().openapi({
      description: "Number of people this import subscribed.",
      example: 1,
    }),
    skipped: z.number().openapi({
      description:
        "Number of unique addresses that subscribed nobody: no matching customer, or the customer already had a subscription.",
      example: 1,
    }),
    total: z.number().openapi({
      description: "Number of unique, non-blank addresses in the request.",
      example: 2,
    }),
  }),
  responseDescription: "Import counts",
  errors: { 403: "The caller lacks the `manage_settings` permission" },
  event: ({ workspaceId }, result) => ({
    type: "changelog.subscribers_imported",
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
    const people = emails.length
      ? await db
          .select({ id: principal.id })
          .from(user)
          .innerJoin(principal, eq(principal.userId, user.id))
          .where(inArray(sql`lower(${user.email})`, emails))
      : [];
    const inserted = people.length
      ? await db
          .insert(changelogSubscriptions)
          .values(
            people.map((person) => ({
              principalId: person.id,
              source: "csv_import" as const,
            })),
          )
          .onConflictDoNothing()
          .returning({ id: changelogSubscriptions.id })
      : [];
    return {
      imported: inserted.length,
      skipped: emails.length - inserted.length,
      total: emails.length,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getSubscriber)
  .openapi(...setSubscriber)
  .openapi(...importSubscribers);
