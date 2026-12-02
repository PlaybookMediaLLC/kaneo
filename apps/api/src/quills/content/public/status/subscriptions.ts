import { and, eq, gt, isNull } from "drizzle-orm";
import { apiRouter, nullableResponseTimestamp, z } from "../../../../openapi";
import { unsubscribeTokens } from "../../../../database/quills/schema/notifications";
import { statusSubscriptions } from "../../../../database/quills/schema/status";
import {
  defineQuillsRoute,
  type Database,
} from "../../../framework/define-route";
import { hashToken, type QuillsCaller } from "../../../framework/audience";
import { idList } from "../../../feedback/schemas";
import type { UnsubscribeAction } from "../../../portal/unsubscribe-token";
import { notFound, openStatusPage, visibleComponents } from "./visibility";

// A visitor's own status-page subscription. As in the source, a subscriber is always a principal:
// a signed-in portal customer subscribes and unsubscribes here, and a status email's link carries
// a one-time unsubscribe token from portal/unsubscribe-token.ts#mintUnsubscribeToken (the one mint
// and storage format; the generic `/unsubscribe` route accepts the same token). The source has no
// email-only (double opt-in) subscription.

const STATUS_ACTION: UnsubscribeAction = "unsubscribe_status";

const subscription = z.object({
  subscribed: z.boolean().openapi({
    description:
      "Whether the caller currently receives status emails. False when they never subscribed or opted out.",
  }),
  scope: z.enum(["page", "components"]).openapi({
    description:
      "What the subscription covers. `page`: the whole status page. `components`: only the components in `componentIds`. `page` when the caller never subscribed.",
  }),
  componentIds: z.array(z.string()).openapi({
    description:
      "Component IDs followed when `scope` is `components`. Empty for `page`.",
    example: ["status_component_11jd3kfbf5kznwj47tan9zt24m"],
  }),
  unsubscribedAt: nullableResponseTimestamp.openapi({
    description:
      "When the caller opted out, in ISO 8601 UTC. Null while subscribed or when they never subscribed.",
    example: "2026-11-25T08:12:44.000Z",
  }),
});
const changedField = z.boolean().openapi({
  description: "Whether this request changed the subscription",
});

async function stateOf(db: Database, principalId: QuillsCaller["principalId"]) {
  const [row] = principalId
    ? await db
        .select({
          scope: statusSubscriptions.scope,
          componentIds: statusSubscriptions.componentIds,
          unsubscribedAt: statusSubscriptions.unsubscribedAt,
        })
        .from(statusSubscriptions)
        .where(eq(statusSubscriptions.principalId, principalId))
    : [];
  return row
    ? { subscribed: row.unsubscribedAt === null, ...row }
    : {
        subscribed: false,
        scope: "page" as const,
        componentIds: [],
        unsubscribedAt: null,
      };
}

/** Opts a principal out, keeping the row (and its source) as the record. True when this changed it. */
async function optOut(db: Database, principalId: QuillsCaller["principalId"]) {
  if (!principalId) return false;
  const rows = await db
    .update(statusSubscriptions)
    .set({ unsubscribedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(statusSubscriptions.principalId, principalId),
        isNull(statusSubscriptions.unsubscribedAt),
      ),
    )
    .returning({ id: statusSubscriptions.id });
  return rows.length > 0;
}

const changeEvent =
  (type: "status.subscribed" | "status.unsubscribed", source: string) =>
  ({ workspaceId }: { workspaceId: string }, result: { changed: boolean }) =>
    result.changed && {
      type,
      entityType: "workspace" as const,
      entityId: workspaceId,
      payload: { source },
    };

const mine = defineQuillsRoute({
  audience: "portal",
  method: "get",
  path: "/status/subscription",
  operationId: "getQuillsMyStatusSubscription",
  summary: "Get the caller's status-page subscription",
  description:
    "Returns the signed-in caller's status page subscription; a caller who never subscribed gets `subscribed: false` with scope `page`. Requires a portal sign-in. Works while the page is closed, so a subscriber can always see their state.",
  action: "read",
  response: subscription,
  responseDescription: "The caller's subscription",
  handler: async ({ db, caller }) => stateOf(db, caller.principalId),
});

const subscribe = defineQuillsRoute({
  audience: "portal",
  ensureCustomer: true,
  rateLimit: { limit: 20, windowSeconds: 600 },
  method: "put",
  path: "/status/subscription",
  operationId: "subscribeQuillsStatus",
  summary: "Subscribe the caller to status-page updates",
  description:
    "Subscribes the signed-in caller to status emails for the whole page or for the listed components they can see. A new call replaces the scope and clears an earlier unsubscribe. Creates the caller's customer profile when missing. Requires a portal sign-in and an open status page. Limited to 20 requests per client IP and workspace in 10 minutes, failed ones included. Records a `status.subscribed` event when the subscription changed.",
  action: "update",
  body: z
    .object({
      scope: z.enum(["page", "components"]).openapi({
        description:
          "What to follow. `page`: the whole status page. `components`: only the components in `componentIds`.",
      }),
      componentIds: idList("status_component")
        .optional()
        .openapi({
          description:
            "Components to follow when `scope` is `components`: 1 to 50 distinct IDs (TypeIDs or UUIDs) that the caller can see. Ignored for `page`.",
          example: ["status_component_11jd3kfbf5kznwj47tan9zt24m"],
        }),
    })
    .refine(
      (body) => body.scope === "page" || Boolean(body.componentIds?.length),
      "A components subscription lists at least one component",
    ),
  response: subscription.extend({ changed: changedField }),
  responseDescription: "The caller's subscription",
  errors: {
    404: "The status page is not open to the caller, or a listed component does not exist or is not visible to them",
  },
  event: changeEvent("status.subscribed", "self_serve"),
  handler: async ({ db, caller, body }) => {
    const { segmentIds } = await openStatusPage(db, caller);
    const componentIds =
      body.scope === "components" ? (body.componentIds ?? []) : [];
    const visible = new Set<string>(
      (await visibleComponents(db, segmentIds)).map((c) => c.id),
    );
    if (componentIds.some((id) => !visible.has(id)))
      throw notFound("Component");
    const before = await stateOf(db, caller.principalId);
    await db
      .insert(statusSubscriptions)
      .values({
        principalId: caller.principalId!,
        scope: body.scope,
        componentIds,
        source: "self_serve",
      })
      .onConflictDoUpdate({
        target: [
          statusSubscriptions.workspaceId,
          statusSubscriptions.principalId,
        ],
        set: {
          scope: body.scope,
          componentIds,
          unsubscribedAt: null,
          updatedAt: new Date(),
        },
      });
    const after = await stateOf(db, caller.principalId);
    return {
      ...after,
      changed: JSON.stringify(before) !== JSON.stringify(after),
    };
  },
});

const unsubscribe = defineQuillsRoute({
  audience: "portal",
  method: "delete",
  path: "/status/subscription",
  operationId: "unsubscribeQuillsStatus",
  summary: "Unsubscribe the caller from status-page updates",
  description:
    "Unsubscribes the signed-in caller from status emails. The subscription row stays as the record of the opt-out. Requires a portal sign-in. Works while the page is closed. Records a `status.unsubscribed` event when the caller was subscribed.",
  action: "update",
  response: subscription.extend({ changed: changedField }),
  responseDescription: "The caller's subscription",
  event: changeEvent("status.unsubscribed", "self_serve"),
  handler: async ({ db, caller }) => {
    const changed = await optOut(db, caller.principalId);
    return { ...(await stateOf(db, caller.principalId)), changed };
  },
});

const byToken = defineQuillsRoute({
  audience: "public",
  rateLimit: { limit: 20, windowSeconds: 600 },
  method: "post",
  path: "/status/unsubscribe",
  operationId: "unsubscribeQuillsStatusByToken",
  summary: "Unsubscribe through a status email's one-time link token",
  description:
    "Unsubscribes the person named by the one-time token in a status email's unsubscribe link and spends the token. No sign-in needed. Answers 200 for every token: `changed` is false for an unknown, used or expired token and for a subscriber who already left. Works while the page is closed. Limited to 20 requests per client IP and workspace in 10 minutes, failed ones included. Records a `status.unsubscribed` event when someone was unsubscribed.",
  action: "update",
  body: z.object({
    token: z.string().min(20).max(200).openapi({
      description:
        "One-time unsubscribe token from the status email's link, 20 to 200 characters",
      example: "q8Zt3vN1pXw7Lr2bKc9Hd4Fs6Gm0Ya5Ej",
    }),
  }),
  response: z.object({
    changed: z.boolean().openapi({
      description: "Whether this request unsubscribed someone",
    }),
  }),
  responseDescription: "Whether this request unsubscribed someone",
  event: changeEvent("status.unsubscribed", "token"),
  handler: async ({ db, body }) => {
    const [spent] = await db
      .update(unsubscribeTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(unsubscribeTokens.token, hashToken(body.token)),
          eq(unsubscribeTokens.action, STATUS_ACTION),
          isNull(unsubscribeTokens.usedAt),
          gt(unsubscribeTokens.expiresAt, new Date()),
        ),
      )
      .returning({ principalId: unsubscribeTokens.principalId });
    return { changed: spent ? await optOut(db, spent.principalId) : false };
  },
});

export default apiRouter()
  .openapi(...mine)
  .openapi(...subscribe)
  .openapi(...unsubscribe)
  .openapi(...byToken);
