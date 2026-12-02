import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { isTypeId, type TypeId } from "@kaneo/ids";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import {
  integrationSyncActions as actions,
  integrationSyncAttempts as attempts,
  integrationSyncOperations as operations,
} from "../../database/quills/schema/integration-sync";
import { integrations } from "../../database/quills/schema/integrations";
import { postComments, posts } from "../../database/quills/schema/posts";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { boardVisible, loadProjects } from "../feedback/visibility";
import { httpsUrl, installationOf, syncError } from "./catalog";
import { findIntegration, integrationParams } from "./connect";

const syncAction = z.enum(["retry", "cancel"]).openapi({
  description:
    "Recovery action. `retry`: queue the delivery again. `cancel`: stop a queued delivery, or record that a teammate checked a failed or uncertain one.",
  example: "retry",
});
type Op = typeof operations.$inferSelect;

/**
 * A `running` operation whose lease expired belongs to an attempt that stopped after its claim, for example
 * on the job's last attempt: it may have sent, so it is uncertain. No job comes back for it.
 */
function effective(op: Op) {
  return op.state === "running" &&
    (!op.leaseExpiresAt || op.leaseExpiresAt.getTime() <= Date.now())
    ? { state: "uncertain", errorCode: "outcome_unknown" }
    : { state: op.state, errorCode: op.errorCode };
}

/**
 * Recovery actions by state. Retry only when the outcome is certainly "not delivered" and the operation
 * belongs to the active connection it was made for. An uncertain operation is never sent again; cancel
 * only records that a teammate checked it.
 */
export function syncActions(op: Op, current: boolean) {
  const { state } = effective(op);
  if (state === "failed" || state === "auth_required")
    return current ? (["retry", "cancel"] as const) : (["cancel"] as const);
  if (
    ["queued", "retry_wait", "uncertain"].includes(state) &&
    !op.cancelRequested
  )
    return ["cancel"] as const;
  return [] as const;
}

/** The installation that may run a retry: the connection's current one, while it is active. */
async function activeInstallation(db: Database, integrationId: string) {
  if (!isTypeId(integrationId, "integration")) return null;
  const [row] = await db
    .select({
      id: integrations.id,
      status: integrations.status,
      connectedAt: integrations.connectedAt,
    })
    .from(integrations)
    .where(eq(integrations.id, integrationId));
  return row?.status === "active" ? installationOf(row) : null;
}

const syncItem = z
  .object({
    id: z.string().openapi({
      description: "Sync operation ID (a UUID).",
      example: "0193f6a2-7c4e-7b1a-9d3e-5f2a8c1b4e6d",
    }),
    provider: z.string().openapi({
      description:
        "Provider key of the integration that the operation sends to.",
      example: "github",
    }),
    direction: z.string().openapi({
      description: "Direction of the operation. Currently always `outbound`.",
      example: "outbound",
    }),
    kind: z.string().openapi({
      description:
        "`create`: creates an item in the provider, such as an issue for a new post. `notify`: sends a message about an event.",
      example: "create",
    }),
    state: z.string().openapi({
      description:
        "Delivery state. `queued`, `running` and `retry_wait`: in progress. `succeeded`: delivered. `failed`: certainly not delivered. `auth_required`: not delivered because the credentials were refused or unreadable. `uncertain`: may have reached the provider (no answer, or a run that stopped after its claim); never sent again automatically. `cancelled`: stopped before delivery.",
      example: "succeeded",
    }),
    version: z.number().openapi({
      description:
        "Revision of the operation, incremented by each change. Send it with a recovery action.",
      example: 1,
    }),
    sourceType: z.string().openapi({
      description:
        "What triggered the delivery: `post`, `comment` or `ticket`.",
      example: "post",
    }),
    post: z
      .object({
        id: z.string().openapi({
          description: "Post ID.",
          example: "post_01m8rxs5z8e8mtfnj9zmkr0n4g",
        }),
        title: z.string().openapi({
          description: "Post title.",
          example: "Export boards to CSV",
        }),
      })
      .nullable()
      .openapi({
        description:
          "The post that the operation is about (for a comment, its post). Null when the caller cannot see the post's board, or the source is not a post or comment.",
      }),
    destination: z.string().openapi({
      description:
        "Target of the delivery: a channel of the integration, or `default` for the connection itself.",
      example: "acme:roadmap",
    }),
    remoteUrl: z.string().nullable().openapi({
      description:
        "HTTPS link to the created item in the provider. Null when there is none, or when `post` is null.",
      example: "https://github.com/acme/roadmap/issues/142",
    }),
    remoteDisplayId: z.string().nullable().openapi({
      description:
        "Provider's label for the created item, such as `#142` or `QUA-24`, else its external ID. Null when there is none, or when `post` is null.",
      example: "#142",
    }),
    attempts: z.number().openapi({
      description: "Delivery attempts made so far.",
      example: 1,
    }),
    error: z.string().nullable().openapi({
      description:
        "Fixed, human-readable reason for the current state, such as `The provider rejected the saved credentials.` Provider and SQL errors never appear here. Null when there is no error.",
      example: null,
    }),
    cancelRequested: z.boolean().openapi({
      description: "True when a teammate cancelled the operation.",
    }),
    createdAt: z.string().openapi({
      description: "When the operation was queued (ISO 8601, UTC).",
      example: "2026-11-30T14:05:00.000Z",
    }),
    updatedAt: z.string().openapi({
      description: "When the operation last changed (ISO 8601, UTC).",
      example: "2026-11-30T14:05:03.000Z",
    }),
    actions: z.array(syncAction).openapi({
      description:
        "Recovery actions available now. `retry` only for `failed` or `auth_required` on the active connection that the operation was made for; `cancel` for those and for `queued`, `retry_wait` or `uncertain` operations not yet cancelled. Empty when `post` is null.",
      example: ["retry", "cancel"],
    }),
  })
  .openapi("QuillsIntegrationSync", {
    description:
      "An outbound sync operation to an integration's provider, with its delivery state and the recovery actions available now",
  });

/** The post each operation is about, when the caller can see its board. Deleted posts still count. */
async function visiblePosts(db: Database, projects: string[], ops: Op[]) {
  const ids = (type: string, prefix: "post" | "post_comment") =>
    ops
      .filter((op) => op.sourceType === type)
      .map((op) => op.sourceId)
      .filter((id) => isTypeId(id, prefix));
  const postIds = ids("post", "post") as TypeId<"post">[];
  const commentIds = ids("comment", "post_comment") as TypeId<"post_comment">[];
  const found = new Map<string, { id: string; title: string }>();
  if (postIds.length)
    for (const row of await db
      .select({ id: posts.id, title: posts.title })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(and(inArray(posts.id, postIds), boardVisible(projects))))
      found.set(row.id, row);
  if (commentIds.length)
    for (const row of await db
      .select({ key: postComments.id, id: posts.id, title: posts.title })
      .from(postComments)
      .innerJoin(posts, eq(posts.id, postComments.postId))
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(and(inArray(postComments.id, commentIds), boardVisible(projects))))
      found.set(row.key, { id: row.id, title: row.title });
  return found;
}

function view(
  op: Op,
  post: { id: string; title: string } | undefined,
  installation: string | null,
) {
  const result = (op.result ?? {}) as Record<string, unknown>;
  const { state, errorCode } = effective(op);
  return {
    id: op.id,
    provider: op.provider,
    direction: op.direction,
    kind: op.kind,
    state,
    version: op.version,
    sourceType: op.sourceType,
    post: post ?? null,
    destination: op.destinationKey,
    remoteUrl: post ? httpsUrl(result.externalUrl) : null,
    remoteDisplayId: !post
      ? null
      : typeof result.externalDisplayId === "string"
        ? result.externalDisplayId
        : typeof result.externalId === "string"
          ? result.externalId
          : null,
    attempts: op.attempts,
    error: syncError(errorCode),
    cancelRequested: op.cancelRequested,
    createdAt: op.createdAt.toISOString(),
    updatedAt: op.updatedAt.toISOString(),
    // A source the caller cannot see offers no action.
    actions: post ? [...syncActions(op, op.installation === installation)] : [],
  };
}

const syncParams = z.object({
  syncId: z.uuid().openapi({
    description: "Sync operation ID (a UUID).",
    example: "0193f6a2-7c4e-7b1a-9d3e-5f2a8c1b4e6d",
  }),
});
const errors = {
  403: "The caller lacks the required permission, or the API key lacks its scope",
  404: "No sync operation with this ID, or its post is on a board that the caller cannot see",
};
const notFound = () => new HTTPException(404, { message: errors[404] });

/** An operation whose post the caller can see. 404 otherwise, so a hidden source looks like a missing one. */
async function findOperation(
  db: Database,
  projects: string[],
  id: string,
  lock = false,
) {
  const query = db.select().from(operations).where(eq(operations.id, id));
  const [op] = lock ? await query.for("update") : await query;
  const post = op && (await visiblePosts(db, projects, [op])).get(op.sourceId);
  if (!op || !post) throw notFound();
  return {
    op,
    post,
    installation: await activeInstallation(db, op.integrationId),
  };
}

const filters = {
  attention: sql`${operations.state} IN ('failed','auth_required','uncertain')`,
  progress: sql`${operations.state} IN ('queued','running','retry_wait')`,
  successful: eq(operations.state, "succeeded"),
};

const listSyncs = defineQuillsRoute({
  method: "get",
  path: "/integrations/{integrationId}/syncs",
  operationId: "listQuillsIntegrationSyncHistory",
  summary: "List the sync history of an integration",
  description:
    "Lists the delivery operations of one integration, newest first (by creation time, then ID). A source on a board that the caller cannot see is listed without its post and actions. Pass `nextCursor` as `cursor` for the next page. Requires the `read` permission.",
  action: "read",
  params: integrationParams,
  query: z.object({
    filter: z
      .enum(["all", "attention", "progress", "successful"])
      .default("all")
      .openapi({
        description:
          "`all`: every operation. `attention`: `failed`, `auth_required` or `uncertain`. `progress`: `queued`, `running` or `retry_wait`. `successful`: `succeeded`.",
      }),
    cursor: z.uuid().optional().openapi({
      description:
        "`nextCursor` of the previous page. Omitted: the first page.",
      example: "0193f6a2-7c4e-7b1a-9d3e-5f2a8c1b4e6d",
    }),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .default(25)
      .openapi({ description: "Page size.", example: 25 }),
  }),
  load: loadProjects,
  response: z.object({
    items: z
      .array(syncItem)
      .openapi({ description: "Operations, newest first." }),
    nextCursor: z.string().nullable().openapi({
      description:
        "Cursor for the next page (the last item's ID). Null on the last page.",
      example: "0193f6a2-7c4e-7b1a-9d3e-5f2a8c1b4e6d",
    }),
  }),
  responseDescription: "Sync operations",
  errors: {
    403: errors[403],
    404: "No integration with this ID in the workspace",
  },
  handler: async ({ db, params, query, loaded: projects }) => {
    const integration = await findIntegration(db, params.integrationId);
    const installation =
      integration.status === "active" ? installationOf(integration) : null;
    const rows = await db
      .select()
      .from(operations)
      .where(
        and(
          eq(operations.integrationId, params.integrationId),
          query.filter === "all" ? undefined : filters[query.filter],
          query.cursor
            ? sql`(${operations.createdAt}, ${operations.id}) < (SELECT o.created_at, o.id FROM quills.integration_sync_operations o WHERE o.id = ${query.cursor}::uuid)`
            : undefined,
        ),
      )
      .orderBy(desc(operations.createdAt), desc(operations.id))
      .limit(query.limit + 1);
    const page = rows.slice(0, query.limit);
    const visible = await visiblePosts(db, projects, page);
    return {
      items: page.map((op) => view(op, visible.get(op.sourceId), installation)),
      nextCursor: rows.length > query.limit ? page.at(-1)!.id : null,
    };
  },
});

const inspectSync = defineQuillsRoute({
  method: "get",
  path: "/integration-syncs/{syncId}",
  operationId: "inspectQuillsIntegrationSync",
  summary: "Inspect a sync operation and its attempts",
  description:
    "Returns one delivery operation and its newest 50 attempts, newest first. An operation whose post is on a board that the caller cannot see answers 404. Requires the `read` permission.",
  action: "read",
  params: syncParams,
  load: loadProjects,
  response: z.object({
    item: syncItem.openapi({ description: "The operation." }),
    attempts: z
      .array(
        z.object({
          number: z.number().openapi({
            description: "Attempt number, starting at 1.",
            example: 1,
          }),
          state: z.string().openapi({
            description:
              "Attempt state: `running` while it runs, then its outcome, such as `succeeded`, `retry_wait`, `failed` or `uncertain`.",
            example: "succeeded",
          }),
          error: z.string().nullable().openapi({
            description:
              "Fixed, human-readable reason when the attempt did not succeed. Null otherwise.",
            example: null,
          }),
          startedAt: z.string().openapi({
            description: "When the attempt started (ISO 8601, UTC).",
            example: "2026-11-30T14:05:01.000Z",
          }),
          finishedAt: z.string().nullable().openapi({
            description:
              "When the attempt finished (ISO 8601, UTC). Null while it runs.",
            example: "2026-11-30T14:05:03.000Z",
          }),
        }),
      )
      .openapi({ description: "The newest 50 attempts, newest first." }),
  }),
  responseDescription: "The operation and its newest 50 attempts",
  errors,
  handler: async ({ db, params, loaded: projects }) => {
    const { op, post, installation } = await findOperation(
      db,
      projects,
      params.syncId,
    );
    const history = await db
      .select({
        number: attempts.number,
        state: attempts.state,
        errorCode: attempts.errorCode,
        startedAt: attempts.startedAt,
        finishedAt: attempts.finishedAt,
      })
      .from(attempts)
      .where(eq(attempts.operationId, op.id))
      .orderBy(desc(attempts.number))
      .limit(50);
    return {
      item: view(op, post, installation),
      attempts: history.map((attempt) => ({
        number: attempt.number,
        state: attempt.state,
        error: syncError(attempt.errorCode),
        startedAt: attempt.startedAt.toISOString(),
        finishedAt: attempt.finishedAt?.toISOString() ?? null,
      })),
    };
  },
});

const recoverSync = defineQuillsRoute({
  method: "post",
  path: "/integration-syncs/{syncId}/actions",
  operationId: "recoverQuillsIntegrationSync",
  summary: "Retry or cancel a sync operation",
  description:
    "Retries or cancels one delivery operation. `retry` is available only for `failed` and `auth_required` (certainly not delivered) on the active connection the sync was made for; it sets the operation back to `queued`, and the worker enqueues it after this request commits. `cancel` sets a queued, waiting or failed operation to `cancelled`; an `uncertain` operation keeps its state and is only marked as checked. An `uncertain` operation is never retried. A repeated `idempotencyKey` from the same caller for the same operation and action returns the current state and changes nothing. Records an `integration_sync.recovered` event unless replayed. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params: syncParams,
  body: z.object({
    action: syncAction,
    version: z.number().int().positive().openapi({
      description:
        "The operation's `version` as last read. A different current version gives 409.",
      example: 1,
    }),
    idempotencyKey: z.uuid().openapi({
      description:
        "Client-generated UUID for this action. Reusing it for another operation or action gives 409.",
      example: "4f6c1a2e-8b3d-4e7f-9a1c-2d5e6f708192",
    }),
  }),
  load: loadProjects,
  response: z.object({
    item: syncItem.openapi({ description: "The operation after the action." }),
    replayed: z.boolean().openapi({
      description:
        "True when the idempotency key was already used: nothing changed and `item` is the current state.",
    }),
  }),
  responseDescription: "The operation after the action",
  errors: {
    ...errors,
    409: "The version is stale, the action is not available in the current state, the original connection is paused or replaced, or the idempotency key was used for another operation or action",
  },
  event: ({ params, body }, result) =>
    !result.replayed && {
      type: "integration_sync.recovered",
      entityType: "integration_sync",
      entityId: params.syncId,
      payload: { action: body.action },
    },
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    // The row lock serializes concurrent actions on one operation.
    const { op, post, installation } = await findOperation(
      db,
      projects,
      params.syncId,
      true,
    );
    const conflict = (message: string) => new HTTPException(409, { message });
    const [prior] = await db
      .select()
      .from(actions)
      .where(eq(actions.id, body.idempotencyKey));
    if (prior) {
      if (
        prior.operationId !== op.id ||
        prior.principalId !== actor.principalId ||
        prior.action !== body.action
      )
        throw conflict("Invalid recovery request");
      return { item: view(op, post, installation), replayed: true };
    }
    if (op.version !== body.version)
      throw conflict("This sync changed. Refresh and try again.");
    const current = op.installation === installation;
    if (!(syncActions(op, current) as readonly string[]).includes(body.action))
      throw conflict(
        body.action === "retry" && !current
          ? "The original connection is paused or replaced. This sync cannot run on another connection."
          : "This action is no longer available",
      );
    // A key reused at the same moment on another operation conflicts here, not in a 500.
    const recorded = await db
      .insert(actions)
      .values({
        id: body.idempotencyKey,
        operationId: op.id,
        action: body.action,
        principalId: actor.principalId,
      })
      .onConflictDoNothing()
      .returning({ id: actions.id });
    if (!recorded.length) throw conflict("Invalid recovery request");
    const now = new Date();
    const { state, errorCode } = effective(op);
    const keep = state === "uncertain";
    const retry = body.action === "retry";
    const [updated] = await db
      .update(operations)
      .set(
        retry
          ? {
              state: "queued",
              errorCode: null,
              finishedAt: null,
              dispatchedAt: null,
              cancelRequested: false,
              version: op.version + 1,
              updatedAt: now,
            }
          : {
              state: keep ? state : "cancelled",
              errorCode: keep ? errorCode : "cancelled_by_user",
              cancelRequested: true,
              leaseToken: null,
              leaseExpiresAt: null,
              finishedAt: op.finishedAt ?? now,
              version: op.version + 1,
              updatedAt: now,
            },
      )
      .where(eq(operations.id, op.id))
      .returning();
    return { item: view(updated!, post, installation), replayed: false };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listSyncs)
  .openapi(...inspectSync)
  .openapi(...recoverSync);
