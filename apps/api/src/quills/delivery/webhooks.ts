import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  ne,
  notInArray,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { createId, type BoardId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { conversations } from "../../database/quills/schema/conversation";
import { events as eventsTable } from "../../database/quills/schema/events";
import { jobQueue } from "../../database/quills/schema/job-queue";
import { rateBucket } from "../../database/quills/schema/kv";
import { postComments } from "../../database/quills/schema/posts";
import {
  webhookDeliveries,
  webhooks,
} from "../../database/quills/schema/webhooks";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  eventPayload,
  newSigningSecret,
  sendTestWebhook,
  validateWebhookUrl,
  webhookEvent,
} from "../framework/webhook-config";

// Every webhook route needs manage_settings: a target URL can carry the receiver's credentials.
const MAX_WEBHOOKS = 25;
const params = z.object({
  webhookId: flexibleToTypeIdSchema("webhook").openapi({
    description: "Webhook ID. Accepts the TypeID or its UUID.",
    example: "webhook_01m8rz8mp2eshrhd0a8nhmyenk",
  }),
});
const url = z.url().max(2048).openapi({
  description:
    "URL that receives the deliveries, up to 2,048 characters. Must use HTTPS (plain HTTP is accepted only outside production), carry no user name, password or fragment, and resolve to a public address.",
  example: "https://hooks.example.com/support",
});
const events = z
  .array(webhookEvent)
  .min(1)
  .max(50)
  .openapi({
    description:
      "Event types the webhook receives, from 1 to 50. Duplicates are removed. Internal types such as `webhook.failing`, `webhook.replay_requested` and `notification.digest_sent` are refused.",
    example: ["post.created", "post.status_changed", "comment.created"],
  });
const boardIds = z
  .array(flexibleToTypeIdSchema("board"))
  .max(50)
  .openapi({
    description:
      "Board filter, up to 50 board IDs (TypeIDs or UUIDs). Each must be a live board of the workspace. When set, events about posts and comments on other boards are not delivered; events that aren't about a board are always delivered. An empty list means no filter.",
    example: ["board_01m8rz8mp3eshrhd0rsxjkejgn"],
  });
const webhook = z
  .object({
    id: z.string().openapi({
      description: "Webhook ID (TypeID).",
      example: "webhook_01m8rz8mp2eshrhd0a8nhmyenk",
    }),
    url: z.string().openapi({
      description:
        "URL that receives the deliveries, as normalized when saved.",
      example: "https://hooks.example.com/support",
    }),
    events: z.array(z.string()).openapi({
      description: "Event types the webhook receives.",
      example: ["post.created", "post.status_changed", "comment.created"],
    }),
    boardIds: z
      .array(z.string())
      .nullable()
      .openapi({
        description:
          "Board IDs (TypeIDs) that limit deliveries about posts and comments to those boards. Null when there's no board filter. Events that aren't about a board are always delivered.",
        example: ["board_01m8rz8mp3eshrhd0rsxjkejgn"],
      }),
    status: z.enum(["active", "disabled"]).openapi({
      description:
        "Whether the webhook gets deliveries. `active`: new events are delivered; `disabled`: nothing is delivered and queued deliveries are skipped.",
      example: "active",
    }),
    failureCount: z.number().openapi({
      description:
        "Number of failed delivery attempts in a row. Reset to 0 by a successful delivery or by setting `status` to `active`.",
      example: 0,
    }),
    lastError: z.string().nullable().openapi({
      description:
        "Error of the latest failed delivery attempt, for example `HTTP 500` or `Destination is not a public address`. Null after a successful delivery or when the webhook is turned back on.",
      example: null,
    }),
    lastTriggeredAt: z.string().nullable().openapi({
      description:
        "Time of the latest queued delivery attempt, successful or not, in ISO 8601 UTC. Test sends don't change it. Null before the first delivery.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    createdAt: z.string().openapi({
      description:
        "Time the webhook was created, in ISO 8601 UTC. The webhook receives only events that occurred after this time.",
      example: "2026-03-01T15:04:12.000Z",
    }),
    updatedAt: z.string().openapi({
      description:
        "Time the webhook's settings or secret last changed, in ISO 8601 UTC.",
      example: "2026-03-10T08:30:00.000Z",
    }),
  })
  .openapi("QuillsWebhook", {
    description:
      "An outgoing webhook of the workspace. Its signing secret is never included; it's shown only when the webhook is created or its secret is rotated.",
  });
const withSecret = z.object({
  webhook,
  secret: z.string().openapi({
    description:
      "Signing secret of the webhook: 32 random bytes, base64url-encoded. Shown only in this response and stored encrypted. Verify each delivery by computing the hex HMAC-SHA256 of `{x-kaneo-timestamp}.{raw body}` with this secret and comparing it to the `x-kaneo-signature` header after its `sha256=` prefix.",
    example: "ZXhhbXBsZS1zaWduaW5nLXNlY3JldC1ub3QtcmVhbCE",
  }),
});
const columns = {
  id: webhooks.id,
  url: webhooks.url,
  events: webhooks.events,
  boardIds: webhooks.boardIds,
  status: webhooks.status,
  failureCount: webhooks.failureCount,
  lastError: webhooks.lastError,
  lastTriggeredAt: webhooks.lastTriggeredAt,
  createdAt: webhooks.createdAt,
  updatedAt: webhooks.updatedAt,
};
type Row = Pick<typeof webhooks.$inferSelect, keyof typeof columns>;
const view = (row: Row) => ({
  ...row,
  lastTriggeredAt: row.lastTriggeredAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});
const errors = {
  403: "The caller lacks the `manage_settings` permission",
  404: "No webhook with this ID in the workspace, or it was deleted",
};
const keyMissing =
  "NOTIFICATION_SECRET_ENCRYPTION_KEY is not set, so no signing secret can be stored";
// Shared delivery format, traced from jobs/handlers/webhook.ts, jobs/fanout.ts and jobs/queue.ts.
const deliveryNote =
  "After an event commits, a worker POSTs JSON `{ id, type, createdAt, data }` to the URL: `id` is the event ID, `createdAt` the time it occurred, and `data` holds the event's payload strings plus `entityType` and `entityId`. Headers: `x-kaneo-event` (event type), `x-kaneo-delivery` (delivery ID, the same for every retry of one event; a replay gets a new one), `x-kaneo-timestamp` (Unix seconds) and `x-kaneo-signature` (`sha256=` followed by the hex HMAC-SHA256 of `{timestamp}.{body}`, keyed with the signing secret). A 2xx response counts as delivered. A 408, 429 or 5xx response, or a host that can't be resolved, is retried, for up to 10 attempts over about a day; other HTTP statuses and private addresses fail at once. A timeout (5 seconds) or a dropped connection is not retried, because the receiver may have processed the request. Private comments are never delivered. After 10 failed attempts in a row, a `webhook.failing` event is recorded, at most once a day.";
const notFound = () => new HTTPException(404, { message: "Webhook not found" });
const live = (webhookId: Row["id"]) =>
  and(eq(webhooks.id, webhookId), isNull(webhooks.deletedAt));

/** Every board filter must be a live board of this workspace. */
async function checkBoards(db: Database, ids: BoardId[] | null | undefined) {
  const unique = [...new Set(ids ?? [])];
  if (!unique.length) return null;
  const [found] = await db
    .select({ n: count() })
    .from(boards)
    .where(and(inArray(boards.id, unique), isNull(boards.deletedAt)));
  if (found!.n !== unique.length)
    throw new HTTPException(404, { message: "Board not found" });
  return unique;
}

const availableEvents = webhookEvent.options.filter(
  (type) => webhookEvent.safeParse(type).success,
);
const listWebhooks = defineQuillsRoute({
  method: "get",
  path: "/webhooks",
  operationId: "listQuillsWebhooks",
  summary: "List Albus webhooks",
  description:
    "Lists the workspace's webhooks that aren't deleted, newest first, up to 25 (the most a workspace can have). Signing secrets are never returned. Requires the `manage_settings` permission, because a target URL can carry the receiver's credentials.",
  action: "manage_settings",
  response: z.object({
    availableEvents: z.array(webhookEvent).openapi({
      description:
        "Current subscribable event names, excluding internal-only events.",
    }),
    webhooks: z.array(webhook).openapi({
      description: "The webhooks, newest first.",
    }),
  }),
  responseDescription: "Webhooks without their signing secrets",
  errors: { 403: errors[403] },
  handler: async ({ db }) => ({
    availableEvents,
    webhooks: (
      await db
        .select(columns)
        .from(webhooks)
        .where(isNull(webhooks.deletedAt))
        .orderBy(desc(webhooks.createdAt))
        .limit(MAX_WEBHOOKS)
    ).map(view),
  }),
});

const getWebhook = defineQuillsRoute({
  method: "get",
  path: "/webhooks/{webhookId}",
  operationId: "getQuillsWebhook",
  summary: "Get an Albus webhook",
  description:
    "Returns one webhook without its signing secret. A deleted webhook answers 404. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({ webhook }),
  responseDescription: "The webhook without its signing secret",
  errors,
  handler: async ({ db, params }) => {
    const [row] = await db
      .select(columns)
      .from(webhooks)
      .where(live(params.webhookId));
    if (!row) throw notFound();
    return { webhook: view(row) };
  },
});

const createWebhook = defineQuillsRoute({
  method: "post",
  path: "/webhooks",
  operationId: "createQuillsWebhook",
  summary: "Create an Albus webhook",
  description: `Creates an active webhook for the listed event types and returns its signing secret, which is shown only in this response. The webhook receives only events that occur after it's created. A URL that isn't HTTPS, carries credentials or a fragment, or doesn't resolve to a public address answers 400. A workspace can have at most ${MAX_WEBHOOKS} webhooks. ${deliveryNote} Records a \`webhook.created\` event. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  body: z.object({ url, events, boardIds: boardIds.optional() }),
  // DNS and secret generation run after the permission checks and outside the transaction.
  load: async ({ body }) => ({
    url: await validateWebhookUrl(body.url),
    ...newSigningSecret(),
  }),
  response: withSecret,
  responseDescription: "The webhook and its signing secret, shown only here",
  errors: {
    403: errors[403],
    404: "A `boardIds` entry is not a live board of this workspace",
    409: `${keyMissing}, or the workspace already has ${MAX_WEBHOOKS} webhooks`,
  },
  allowKeys: ["secret"],
  event: (_input, result) => ({
    type: "webhook.created",
    entityType: "webhook",
    entityId: result.webhook.id,
  }),
  handler: async ({ db, actor, body, loaded }) => {
    const filter = await checkBoards(db, body.boardIds);
    // ponytail: a soft cap; two concurrent creates can pass it by one.
    const [existing] = await db
      .select({ n: count() })
      .from(webhooks)
      .where(isNull(webhooks.deletedAt));
    if (existing!.n >= MAX_WEBHOOKS)
      throw new HTTPException(409, {
        message: `A workspace can have ${MAX_WEBHOOKS} webhooks`,
      });
    const [row] = await db
      .insert(webhooks)
      .values({
        createdById: actor.principalId,
        url: loaded.url,
        secret: loaded.encrypted,
        events: [...new Set(body.events)],
        boardIds: filter,
      })
      .returning(columns);
    return { webhook: view(row!), secret: loaded.secret };
  },
});

const updateWebhook = defineQuillsRoute({
  method: "patch",
  path: "/webhooks/{webhookId}",
  operationId: "updateQuillsWebhook",
  summary: "Update an Albus webhook",
  description:
    "Changes the fields that the request sends and keeps the others; at least one is required. A new URL is checked as on create and answers 400 when refused. `boardIds` set to null or an empty list removes the board filter. A disabled webhook gets no new deliveries, and its queued deliveries are skipped. Setting `status` to `active` also resets `failureCount` to 0 and clears `lastError`. Records a `webhook.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z
    .object({
      url: url.optional(),
      events: events.optional(),
      boardIds: boardIds.nullable().optional(),
      status: z.enum(["active", "disabled"]).optional().openapi({
        description:
          "New delivery state. `active`: turns deliveries on and resets the failure count; `disabled`: stops deliveries.",
        example: "active",
      }),
    })
    .refine((value) => Object.keys(value).length > 0, "Nothing to update"),
  load: async ({ body }) =>
    body.url ? await validateWebhookUrl(body.url) : undefined,
  response: z.object({ webhook }),
  responseDescription: "The updated webhook",
  errors: {
    403: errors[403],
    404: `${errors[404]}; or a \`boardIds\` entry is not a live board of this workspace`,
  },
  event: ({ params }) => ({
    type: "webhook.updated",
    entityType: "webhook",
    entityId: params.webhookId,
  }),
  handler: async ({ db, params, body, loaded }) => {
    const [row] = await db
      .update(webhooks)
      .set({
        url: loaded,
        events: body.events && [...new Set(body.events)],
        boardIds:
          body.boardIds === undefined
            ? undefined
            : await checkBoards(db, body.boardIds),
        status: body.status,
        ...(body.status === "active" && { failureCount: 0, lastError: null }),
        updatedAt: new Date(),
      })
      .where(live(params.webhookId))
      .returning(columns);
    if (!row) throw notFound();
    return { webhook: view(row) };
  },
});

const deleteWebhook = defineQuillsRoute({
  method: "delete",
  path: "/webhooks/{webhookId}",
  operationId: "deleteQuillsWebhook",
  summary: "Delete an Albus webhook",
  description:
    "Soft-deletes the webhook: it no longer appears in the API, gets no new deliveries, and its queued deliveries are skipped. Deleting it again answers 404. Records a `webhook.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    deleted: z.boolean().openapi({
      description: "Always `true` when the webhook was deleted.",
      example: true,
    }),
  }),
  responseDescription: "Webhook deleted",
  errors,
  event: ({ params }) => ({
    type: "webhook.deleted",
    entityType: "webhook",
    entityId: params.webhookId,
  }),
  handler: async ({ db, params }) => {
    const rows = await db
      .update(webhooks)
      .set({ deletedAt: new Date() })
      .where(live(params.webhookId))
      .returning({ id: webhooks.id });
    if (!rows.length) throw notFound();
    return { deleted: true };
  },
});

const rotateSecret = defineQuillsRoute({
  method: "post",
  path: "/webhooks/{webhookId}/rotate",
  operationId: "rotateQuillsWebhookSecret",
  summary: "Rotate an Albus webhook signing secret",
  description:
    "Replaces the webhook's signing secret and returns the new one, which is shown only in this response. Every delivery sent after this, including queued retries, is signed with the new secret, so update the receiver right away. Works for a disabled webhook too. Records a `webhook.secret_rotated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  load: async () => newSigningSecret(),
  response: withSecret,
  responseDescription:
    "The webhook and its new signing secret, shown only here",
  errors: { ...errors, 409: keyMissing },
  allowKeys: ["secret"],
  event: ({ params }) => ({
    type: "webhook.secret_rotated",
    entityType: "webhook",
    entityId: params.webhookId,
  }),
  handler: async ({ db, params, loaded }) => {
    const [row] = await db
      .update(webhooks)
      .set({ secret: loaded.encrypted, updatedAt: new Date() })
      .where(live(params.webhookId))
      .returning(columns);
    if (!row) throw notFound();
    return { webhook: view(row), secret: loaded.secret };
  },
});

const deliveryStatusDescription =
  "`succeeded`: the receiver answered 2xx; `failed`: the attempt failed and won't be retried; `retrying`: the attempt failed and another is scheduled.";
const deliverySchema = z
  .object({
    id: z.string().openapi({
      description: "Delivery attempt ID (TypeID).",
      example: "webhook_delivery_01m8rz8mp3eshrhd0kwm636acn",
    }),
    webhookId: z.string().openapi({
      description: "ID of the webhook the attempt was sent to (TypeID).",
      example: "webhook_01m8rz8mp2eshrhd0a8nhmyenk",
    }),
    eventId: z.string().openapi({
      description:
        "ID of the delivered event, the `id` in the delivery body. A test send has a `test_` ID that matches no event.",
      example: "evt_01m8rzadndf21vwmg1q6myz3ar",
    }),
    eventType: z.string().openapi({
      description:
        "Type of the delivered event, or `webhook.test` for a test send.",
      example: "post.status_changed",
    }),
    attempt: z.number().openapi({
      description:
        "Attempt number of the delivery job, starting at 1. A test send is always 1.",
      example: 1,
    }),
    status: z.enum(["succeeded", "failed", "retrying"]).openapi({
      description: `Outcome of the attempt. ${deliveryStatusDescription}`,
      example: "succeeded",
    }),
    httpStatus: z.number().nullable().openapi({
      description:
        "HTTP status code the receiver answered with. Null when no response arrived, for example after a timeout or a refused destination.",
      example: 200,
    }),
    durationMs: z.number().nullable().openapi({
      description: "Time the attempt took, in milliseconds.",
      example: 182,
    }),
    responseSnippet: z.string().nullable().openapi({
      description:
        "Start of the receiver's response body, up to 2,048 characters. Null when no response was read.",
      example: '{"ok":true}',
    }),
    error: z.string().nullable().openapi({
      description:
        "Why the attempt failed, for example `HTTP 503`, `Destination is not a public address` or `Webhook outcome uncertain; not sent again`. Null when it succeeded.",
      example: null,
    }),
    deliveredAt: z.string().nullable().openapi({
      description:
        "Time the receiver accepted the delivery, in ISO 8601 UTC. Null unless `status` is `succeeded`.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    createdAt: z.string().openapi({
      description: "Time the attempt was logged, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
  })
  .openapi("QuillsWebhookDelivery", {
    description:
      "One attempt to send an event, or a test event, to a webhook. Each retry is a separate attempt.",
  });

const deliveryView = (row: typeof webhookDeliveries.$inferSelect) => ({
  id: row.id,
  webhookId: row.webhookId,
  eventId: row.eventId,
  eventType: row.eventType,
  attempt: row.attempt,
  status: row.status,
  httpStatus: row.httpStatus,
  durationMs: row.durationMs,
  responseSnippet: row.responseSnippet,
  error: row.error,
  deliveredAt: row.deliveredAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
});

const listDeliveries = defineQuillsRoute({
  method: "get",
  path: "/webhooks/{webhookId}/deliveries",
  operationId: "listQuillsWebhookDeliveries",
  summary: "List recent delivery attempts for a webhook",
  description:
    "Lists the webhook's delivery attempts, test sends included, newest first; each retry is its own row. Filter by `status` and page with `limit` and `offset`; `total` counts every matching attempt. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  query: z.object({
    status: z
      .enum(["succeeded", "failed", "retrying"])
      .optional()
      .openapi({
        description: `Only attempts with this outcome. ${deliveryStatusDescription} Omit for all.`,
        example: "failed",
      }),
    limit: z.coerce.number().int().min(1).max(100).default(25).openapi({
      description:
        "Maximum number of attempts to return, from 1 to 100. Defaults to 25.",
      example: 25,
    }),
    offset: z.coerce.number().int().min(0).max(10000).default(0).openapi({
      description:
        "Number of attempts to skip, from 0 to 10,000. Defaults to 0.",
      example: 0,
    }),
  }),
  response: z.object({
    deliveries: z.array(deliverySchema).openapi({
      description: "One page of delivery attempts, newest first.",
    }),
    total: z.number().openapi({
      description:
        "Number of attempts that match the filter, across all pages.",
      example: 42,
    }),
  }),
  responseDescription: "Recent delivery attempts, newest first",
  errors,
  handler: async ({ db, params, query }) => {
    const [hook] = await db
      .select({ id: webhooks.id })
      .from(webhooks)
      .where(live(params.webhookId));
    if (!hook) throw notFound();
    const where = query.status
      ? and(
          eq(webhookDeliveries.webhookId, params.webhookId),
          eq(webhookDeliveries.status, query.status),
        )
      : eq(webhookDeliveries.webhookId, params.webhookId);
    const rows = await db
      .select()
      .from(webhookDeliveries)
      .where(where)
      .orderBy(desc(webhookDeliveries.createdAt), desc(webhookDeliveries.id))
      .limit(query.limit)
      .offset(query.offset);
    const [total] = await db
      .select({ n: count() })
      .from(webhookDeliveries)
      .where(where);
    return {
      deliveries: rows.map(deliveryView),
      total: total?.n ?? 0,
    };
  },
});

async function enforceWebhookRateLimit(
  db: Database,
  key: string,
  limit: number,
  windowSeconds: number,
) {
  const [bucket] = await db
    .insert(rateBucket)
    .values({
      workspaceKey: "_",
      key,
      count: 1,
      windowExpiresAt: sql`now() + make_interval(secs => ${windowSeconds})`,
    })
    .onConflictDoUpdate({
      target: [rateBucket.workspaceId, rateBucket.workspaceKey, rateBucket.key],
      set: {
        count: sql`CASE WHEN ${rateBucket.windowExpiresAt} <= now() THEN 1 ELSE ${rateBucket.count} + 1 END`,
        windowExpiresAt: sql`CASE WHEN ${rateBucket.windowExpiresAt} <= now() THEN excluded.window_expires_at ELSE ${rateBucket.windowExpiresAt} END`,
      },
    })
    .returning({ count: rateBucket.count });
  if ((bucket?.count ?? 0) > limit) {
    throw new HTTPException(429, {
      message: "Too many webhook requests; try again shortly",
    });
  }
}

const testWebhook = defineQuillsRoute({
  method: "post",
  path: "/webhooks/{webhookId}/test",
  operationId: "testQuillsWebhook",
  summary: "Send a signed test event to a webhook",
  description:
    'Sends one signed `webhook.test` event to the webhook\'s URL right away, outside the delivery queue, and logs the attempt as a delivery. The body is `{ id, type: "webhook.test", createdAt, data: { entityType: "webhook", entityId, test: "true" } }`, with the same headers and signature as a real delivery. Works for a disabled webhook too. The send is never retried and doesn\'t change `failureCount`, `lastError` or `lastTriggeredAt`. At most 30 test sends per webhook in a 10-minute window; more answer 429. Records no event. Requires the `manage_settings` permission.',
  action: "manage_settings",
  params,
  prepare: async ({ db, params }) => {
    const [hook] = await db
      .select({ id: webhooks.id, url: webhooks.url, secret: webhooks.secret })
      .from(webhooks)
      .where(live(params.webhookId));
    if (!hook) throw notFound();
    await enforceWebhookRateLimit(db, `webhook-test:${hook.id}`, 30, 600);
    return hook;
  },
  call: async (hook) => sendTestWebhook(hook),
  response: z.object({
    delivery: deliverySchema,
    ok: z.boolean().openapi({
      description:
        "Whether the receiver answered with a 2xx status. False also when the signing secret can't be decrypted or the URL isn't a public address.",
      example: true,
    }),
  }),
  responseDescription: "The test delivery result",
  errors,
  event: { none: "Synthetic webhook probe; writes only the delivery log row." },
  handler: async ({ db, params, called }) => {
    const now = new Date();
    const [row] = await db
      .insert(webhookDeliveries)
      .values({
        webhookId: params.webhookId,
        eventId: called.eventId,
        eventType: "webhook.test",
        attempt: 1,
        status: called.ok ? "succeeded" : "failed",
        httpStatus: called.httpStatus,
        durationMs: called.durationMs,
        responseSnippet: called.responseSnippet,
        error: called.error,
        deliveredAt: called.ok ? now : null,
      })
      .returning();
    return { delivery: deliveryView(row!), ok: called.ok };
  },
});

const replayDelivery = defineQuillsRoute({
  method: "post",
  path: "/webhooks/{webhookId}/deliveries/{deliveryId}/replay",
  operationId: "replayQuillsWebhookDelivery",
  summary: "Replay one webhook delivery",
  description:
    "Queues the event of an earlier delivery attempt to be sent to this webhook again, even when the webhook no longer subscribes to that event type. The worker sends it with the webhook's current URL and secret, under a new `x-kaneo-delivery` ID, with the same retry rules as other deliveries. The webhook must be active. Test sends can't be replayed. At most 60 replay requests per webhook in a 10-minute window; more answer 429. Records a `webhook.replay_requested` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: params.extend({
    deliveryId: flexibleToTypeIdSchema("webhook_delivery").openapi({
      description:
        "ID of the delivery attempt whose event to send again. Accepts the TypeID or its UUID. Must belong to this webhook.",
      example: "webhook_delivery_01m8rz8mp3eshrhd0kwm636acn",
    }),
  }),
  response: z.object({
    queued: z.boolean().openapi({
      description: "Always `true` when the replay was queued.",
      example: true,
    }),
    jobId: z.string().openapi({
      description:
        "ID of the queued replay job (TypeID). The attempt appears in the delivery list once the worker sends it.",
      example: "job_01m8rz8mp3eshrhd2jnjxw0t47",
    }),
  }),
  responseDescription: "Queued replay job ID",
  errors: {
    403: errors[403],
    400: "The delivery is a test send, which can't be replayed",
    404: "No live webhook with this ID, or no delivery attempt with this ID for the webhook",
    409: "The webhook is disabled; enable it before replaying",
  },
  event: ({ params }, result) => ({
    type: "webhook.replay_requested",
    entityType: "webhook",
    entityId: params.webhookId,
    payload: { deliveryId: params.deliveryId, jobId: result.jobId },
  }),
  handler: async ({ db, params }) => {
    const [hook] = await db
      .select({ id: webhooks.id, status: webhooks.status })
      .from(webhooks)
      .where(live(params.webhookId));
    if (!hook) throw notFound();
    if (hook.status !== "active") {
      throw new HTTPException(409, {
        message: "Enable the webhook before replaying deliveries",
      });
    }
    await enforceWebhookRateLimit(db, `webhook-replay:${hook.id}`, 60, 600);
    const [delivery] = await db
      .select({
        id: webhookDeliveries.id,
        eventId: webhookDeliveries.eventId,
        eventType: webhookDeliveries.eventType,
      })
      .from(webhookDeliveries)
      .where(
        and(
          eq(webhookDeliveries.id, params.deliveryId),
          eq(webhookDeliveries.webhookId, params.webhookId),
        ),
      );
    if (!delivery)
      throw new HTTPException(404, { message: "Webhook delivery not found" });
    if (delivery.eventType === "webhook.test") {
      throw new HTTPException(400, {
        message: "Synthetic test deliveries cannot be replayed; use Send test",
      });
    }
    const replayId = createId("job");
    await db
      .insert(jobQueue)
      .values({
        jobId: replayId,
        queue: "quills.webhook",
        payload: {
          eventId: delivery.eventId,
          webhookId: params.webhookId,
          replayId,
        },
        dedupeKey: `replay:${delivery.eventId}:${params.webhookId}:${replayId}`,
        maxAttempts: 10,
      })
      .onConflictDoNothing();
    return { queued: true, jobId: replayId };
  },
});

const replayFailed = defineQuillsRoute({
  method: "post",
  path: "/webhooks/{webhookId}/deliveries/replay-failed",
  operationId: "replayQuillsFailedWebhookDeliveries",
  summary: "Replay a webhook's recent failed deliveries",
  description:
    "Queues a replay for each event whose latest attempt to this webhook failed and that was never delivered, taken from the 50 most recent such attempts. Test sends are skipped. Each replay is sent like a single replay: current URL and secret, a new `x-kaneo-delivery` ID, the usual retry rules. The webhook must be active. At most 10 requests per webhook in a 10-minute window; more answer 429. Records a `webhook.replay_requested` event with the count. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    queuedCount: z.number().openapi({
      description:
        "Number of events queued for replay, from 0 to 50. 0 when no failed delivery needs a replay.",
      example: 3,
    }),
  }),
  responseDescription: "Number of failed events re-queued",
  errors: {
    ...errors,
    409: "The webhook is disabled; enable it before replaying",
  },
  event: ({ params }, result) => ({
    type: "webhook.replay_requested",
    entityType: "webhook",
    entityId: params.webhookId,
    payload: { queuedCount: String(result.queuedCount) },
  }),
  handler: async ({ db, params }) => {
    const [hook] = await db
      .select({ id: webhooks.id, status: webhooks.status })
      .from(webhooks)
      .where(live(params.webhookId));
    if (!hook) throw notFound();
    if (hook.status !== "active") {
      throw new HTTPException(409, {
        message: "Enable the webhook before replaying deliveries",
      });
    }
    await enforceWebhookRateLimit(
      db,
      `webhook-replay-failed:${hook.id}`,
      10,
      600,
    );
    // Only replay real events whose most recent delivery attempt for this webhook is still failed.
    const failedRows = await db
      .select({ eventId: webhookDeliveries.eventId })
      .from(webhookDeliveries)
      .where(
        and(
          eq(webhookDeliveries.webhookId, params.webhookId),
          eq(webhookDeliveries.status, "failed"),
          ne(webhookDeliveries.eventType, "webhook.test"),
          sql`NOT EXISTS (
            SELECT 1 FROM quills.webhook_deliveries newer
            WHERE newer.webhook_id = ${webhookDeliveries.webhookId}
              AND newer.event_id = ${webhookDeliveries.eventId}
              AND (newer.status = 'succeeded' OR newer.created_at > ${webhookDeliveries.createdAt})
          )`,
        ),
      )
      .orderBy(desc(webhookDeliveries.createdAt))
      .limit(50);
    const uniqueEvents = [...new Set(failedRows.map((r) => r.eventId))];
    for (const eventId of uniqueEvents) {
      const replayId = createId("job");
      await db
        .insert(jobQueue)
        .values({
          jobId: replayId,
          queue: "quills.webhook",
          payload: { eventId, webhookId: params.webhookId, replayId },
          dedupeKey: `replay:${eventId}:${params.webhookId}:${replayId}`,
          maxAttempts: 10,
        })
        .onConflictDoNothing();
    }
    return { queuedCount: uniqueEvents.length };
  },
});

const INTERNAL_EVENT_TYPES = [
  "message.note_created",
  "message.note_updated",
  "message.note_deleted",
  "ticket.note_added",
  "portal.invite_sent",
  "user.contact_email_code_requested",
  "webhook.secret_rotated",
  "webhook.failing",
  "webhook.replay_requested",
  "notification.digest_sent",
  "message.send_scheduled",
  "message.send_recalled",
  "request_link.created",
  "request_link.revoked",
] as const;

const numericCursor = z
  .string()
  .max(19)
  .regex(/^\d+$/)
  .transform(BigInt)
  .pipe(z.bigint().min(0n).max(9223372036854775807n));

async function filterVisibleOutboxEvents<
  T extends { entityType: string; entityId: string; payload: unknown },
>(db: Database, page: T[]): Promise<T[]> {
  const commentIds = page
    .filter((row) => row.entityType === "comment")
    .flatMap((row) => {
      const p = flexibleToTypeIdSchema("post_comment").safeParse(row.entityId);
      return p.success ? [p.data] : [];
    });
  const privateCommentIds = commentIds.length
    ? new Set(
        (
          await db
            .select({ id: postComments.id })
            .from(postComments)
            .where(
              and(
                inArray(postComments.id, commentIds),
                eq(postComments.isPrivate, true),
              ),
            )
        ).map((c) => String(c.id)),
      )
    : new Set<string>();
  const convIdOf = (row: T) =>
    row.entityType === "conversation"
      ? row.entityId
      : typeof (row.payload as Record<string, unknown> | null)
            ?.conversationId === "string"
        ? String((row.payload as Record<string, unknown>).conversationId)
        : null;
  const conversationIds = page.flatMap((row) => {
    const rawId = convIdOf(row);
    const p = rawId
      ? flexibleToTypeIdSchema("conversation").safeParse(rawId)
      : null;
    return p?.success ? [p.data] : [];
  });
  const privateConversationIds = conversationIds.length
    ? new Set(
        (
          await db
            .select({ id: conversations.id })
            .from(conversations)
            .where(
              and(
                inArray(conversations.id, conversationIds),
                eq(conversations.visibility, "private"),
              ),
            )
        ).map((c) => String(c.id)),
      )
    : new Set<string>();
  return page.filter((row) => {
    if (row.entityType === "comment" && privateCommentIds.has(row.entityId))
      return false;
    const convId = convIdOf(row);
    return !(convId && privateConversationIds.has(convId));
  });
}

const listEvents = defineQuillsRoute({
  method: "get",
  path: "/events",
  operationId: "listQuillsEvents",
  summary: "List workspace outbox events for cursor-based replay (#297, #330)",
  description:
    "Lists the workspace's recorded events in the order they were recorded, so a consumer can catch up after downtime by polling strictly after a per-workspace `seq` integer (`since=<seq>`), timestamp (`since=<ISO>`), or legacy `afterId`. Internal event types (such as internal notes, `webhook.failing`, `webhook.secret_rotated` and `notification.digest_sent`), events recorded as not deliverable and events about private comments are left out. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: z.object({
    since: z
      .union([numericCursor, z.iso.datetime().max(64)])
      .optional()
      .openapi({
        description:
          "Only events strictly after this per-workspace sequence integer (`seq`) or ISO 8601 UTC timestamp.",
        example: "18234",
      }),
    afterId: numericCursor.optional().openapi({
      description:
        "Only events after this cursor: a decimal string, as returned in `cursor` or `nextCursor`. Omit to start from the oldest event.",
      example: "18234",
    }),
    type: z.string().min(1).max(100).optional().openapi({
      description: "Only events of this exact type.",
      example: "post.status_changed",
    }),
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description:
        "Maximum number of events to return, from 1 to 100. Defaults to 50.",
      example: 50,
    }),
  }),
  response: z.object({
    events: z
      .array(
        z
          .object({
            cursor: z.string().openapi({
              description:
                "Position of the event in the workspace's event log, as a decimal string. Pass it as `afterId` to read the events after it.",
              example: "18234",
            }),
            seq: z.string().nullable().openapi({
              description:
                "Monotonic per-workspace sequence number for cursor replay, as a decimal string. Pass it as `since` to read events after it.",
              example: "42",
            }),
            id: z.string().openapi({
              description:
                "Event ID, the same `id` that webhook deliveries of this event carry.",
              example: "evt_01m8rzadndf21vwmg1q6myz3ar",
            }),
            type: z.string().openapi({
              description: "Event type.",
              example: "post.status_changed",
            }),
            entityType: z.string().openapi({
              description: "Kind of record the event is about.",
              example: "post",
            }),
            entityId: z.string().openapi({
              description: "ID of the record the event is about.",
              example: "post_01m8rz8mp3eshrhd1nt2x5sfqm",
            }),
            payload: eventPayload,
            occurredAt: z.string().openapi({
              description: "Time the event occurred, in ISO 8601 UTC.",
              example: "2026-03-14T09:26:53.000Z",
            }),
          })
          .openapi({ description: "A recorded workspace event." }),
      )
      .openapi({ description: "One page of events, oldest first." }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor to pass as `afterId` for the next page. Null when there are no more events.",
      example: "18284",
    }),
    nextSeq: z.string().nullable().openapi({
      description:
        "Sequence cursor to pass as `since` for the next page. Null when no sequence-numbered events remain.",
      example: "92",
    }),
  }),
  responseDescription: "Chronological page of outbox events",
  errors: { 403: errors[403] },
  handler: async ({ db, query }) => {
    const bySeq = typeof query.since === "bigint";
    const conditions = [
      sql`coalesce(${eventsTable.context}->>'deliver', 'true') = 'true'`,
      sql`coalesce(${eventsTable.context}->>'private', 'false') <> 'true'`,
      sql`coalesce(${eventsTable.payload}->>'visibility', 'shared') <> 'private'`,
      notInArray(eventsTable.type, [...INTERNAL_EVENT_TYPES]),
    ];
    if (bySeq) {
      conditions.push(sql`${eventsTable.seq} IS NOT NULL`);
      conditions.push(gt(eventsTable.seq, query.since as bigint));
    } else if (typeof query.since === "string") {
      conditions.push(gt(eventsTable.occurredAt, new Date(query.since)));
    }
    if (query.afterId !== undefined) {
      conditions.push(gt(eventsTable.id, query.afterId));
    }
    if (query.type) {
      conditions.push(eq(eventsTable.type, query.type));
    }
    const rows = await db
      .select({
        id: eventsTable.id,
        seq: eventsTable.seq,
        eventId: eventsTable.eventId,
        type: eventsTable.type,
        entityType: eventsTable.entityType,
        entityId: eventsTable.entityId,
        payload: eventsTable.payload,
        occurredAt: eventsTable.occurredAt,
      })
      .from(eventsTable)
      .where(and(...conditions))
      .orderBy(bySeq ? asc(eventsTable.seq) : asc(eventsTable.id))
      .limit(query.limit + 1);
    const page = rows.slice(0, query.limit);
    const hasMore = rows.length > query.limit;
    const visible = await filterVisibleOutboxEvents(db, page);
    const tail = page.at(-1);
    return {
      events: visible.map((row) => ({
        cursor: String(row.id),
        seq: row.seq !== null ? String(row.seq) : null,
        id: row.eventId,
        type: row.type,
        entityType: row.entityType,
        entityId: row.entityId,
        payload: eventPayload.parse(row.payload ?? {}),
        occurredAt: row.occurredAt.toISOString(),
      })),
      nextCursor: hasMore && tail ? String(tail.id) : null,
      nextSeq:
        hasMore && tail?.seq !== null && tail?.seq !== undefined
          ? String(tail.seq)
          : null,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listWebhooks)
  .openapi(...getWebhook)
  .openapi(...createWebhook)
  .openapi(...updateWebhook)
  .openapi(...deleteWebhook)
  .openapi(...rotateSecret)
  .openapi(...listDeliveries)
  .openapi(...testWebhook)
  .openapi(...replayDelivery)
  .openapi(...replayFailed)
  .openapi(...listEvents);
