import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PostId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../openapi";
import { changelogSubscriptions } from "../../database/quills/schema/changelog-subscriptions";
import { postSubscriptions } from "../../database/quills/schema/notifications";
import { posts } from "../../database/quills/schema/posts";
import { principal } from "../../database/quills/schema/auth";
import type { QuillsCaller } from "../framework/audience";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { notFound as hidden } from "../feedback/visibility";
import {
  postVisible,
  viewerFor,
  visibleBoards,
  type Customer,
} from "./feedback/viewer";
import { realEmail } from "../directory/customer";
import { unfollowPost } from "../delivery/post-subscriptions";
import { requirePortalAccess } from "./gate";

// A portal customer's own subscriptions: posts, the changelog and the status page. Each route
// changes only the caller's own row, so it records no outbox event (as the teammate twins in
// delivery/post-subscriptions.ts). Every route needs the portal on and the caller let in. The
// widget mounts the changelog routes too, for a visitor the host app identified.

const personal = {
  none: "The caller's own subscription; no shared record changes.",
};
const notFound = (what: string) =>
  new HTTPException(404, { message: `${what} not found` });

/**
 * 404 unless the caller may see the post on the portal: a published post that was not merged,
 * by the shared customer rule (board tier, board segments, project links, test customers).
 */
async function customerPost(
  db: Database,
  caller: QuillsCaller,
  postId: PostId,
) {
  const viewer = await viewerFor(db, "portal", caller);
  const boardIds = (await visibleBoards(db, viewer)).map((board) => board.id);
  const [row] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(
      and(
        eq(posts.id, postId),
        isNull(posts.canonicalPostId),
        eq(posts.moderationState, "published"),
        postVisible(viewer, boardIds),
      ),
    )
    .limit(1);
  if (!row) throw notFound("Post");
}

const postParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID (TypeID or UUID)",
    example: "post_01m8rxmftqfzvv1w8t6rzanvpn",
  }),
});
const level = z.enum(["all", "status_only"]).openapi({
  description:
    "Notification level. all: new comments and status changes. status_only: status changes only.",
  example: "all",
});
const postErrors = {
  403: "The account is blocked or a private portal does not admit the caller",
  404: "The post does not exist, is merged, held or not visible to the caller, or the portal is off",
};
const mine = (postId: PostId, caller: QuillsCaller) =>
  and(
    eq(postSubscriptions.postId, postId),
    eq(postSubscriptions.principalId, caller.principalId!),
  );

const getPostSubscription = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/posts/{postId}/subscription",
  operationId: "getQuillsMyPostSubscription",
  summary: "Get the caller's subscription to a post",
  description:
    "Returns the caller's notification level for a published, unmerged post that they may see. level is none for a caller without a sign-in or a profile. Works without sign-in; a session cookie signs the caller in.",
  action: "read",
  params: postParams,
  response: z.object({
    level: z.enum(["all", "status_only", "none"]).openapi({
      description:
        "all: new comments and status changes. status_only: status changes only. none: not subscribed.",
      example: "status_only",
    }),
  }),
  responseDescription: "The caller's subscription level",
  errors: postErrors,
  handler: async ({ db, caller, params }) => {
    await requirePortalAccess(db, caller);
    await customerPost(db, caller, params.postId);
    const [row] = caller.principalId
      ? await db
          .select({
            notifyComments: postSubscriptions.notifyComments,
            notifyStatusChanges: postSubscriptions.notifyStatusChanges,
          })
          .from(postSubscriptions)
          .where(mine(params.postId, caller))
      : [];
    return {
      level: !row?.notifyStatusChanges
        ? ("none" as const)
        : row.notifyComments
          ? ("all" as const)
          : ("status_only" as const),
    };
  },
});

const setPostSubscription = defineQuillsRoute({
  audience: "portal",
  ensureCustomer: true,
  method: "put",
  path: "/posts/{postId}/subscription",
  operationId: "setQuillsMyPostSubscription",
  summary: "Subscribe the caller to a post or change the level",
  description:
    "Creates or updates the caller's subscription to a published, unmerged post that they may see. Desired state, so a retry changes nothing. Records no event. Limited to 60 requests per 10 minutes per client IP and workspace. The caller authenticates with their session cookie; the first write creates their customer profile in the workspace.",
  action: "update",
  rateLimit: { limit: 60, windowSeconds: 600 },
  params: postParams,
  body: z.object({ level }),
  response: z.object({ level }),
  responseDescription: "The caller's subscription level",
  errors: postErrors,
  event: personal,
  handler: async ({ db, caller, params, body }) => {
    await requirePortalAccess(db, caller);
    await customerPost(db, caller, params.postId);
    const flags = {
      notifyComments: body.level === "all",
      notifyStatusChanges: true,
    };
    await db
      .insert(postSubscriptions)
      .values({
        postId: params.postId,
        principalId: caller.principalId!,
        reason: "manual",
        ...flags,
      })
      .onConflictDoUpdate({
        target: [
          postSubscriptions.workspaceId,
          postSubscriptions.postId,
          postSubscriptions.principalId,
        ],
        set: { ...flags, updatedAt: new Date() },
      });
    return { level: body.level };
  },
});

const deletePostSubscription = defineQuillsRoute({
  audience: "portal",
  method: "delete",
  path: "/posts/{postId}/subscription",
  operationId: "deleteQuillsMyPostSubscription",
  summary: "Unsubscribe the caller from a post",
  description:
    "Turns off comment and status notices for the caller on a published, unmerged post that they may see. The subscription row stays with both notices off. Records no event. The caller authenticates with their session cookie.",
  action: "update",
  params: postParams,
  response: z.object({
    changed: z.boolean().openapi({
      description:
        "Whether the caller followed the post's status changes before this request",
    }),
  }),
  responseDescription: "Whether the caller followed the post",
  errors: postErrors,
  event: personal,
  handler: async ({ db, caller, params }) => {
    await requirePortalAccess(db, caller);
    await customerPost(db, caller, params.postId);
    if (!caller.principalId) return { changed: false };
    return {
      changed: await unfollowPost(db, params.postId, caller.principalId),
    };
  },
});

const changelogSubscription = (caller: QuillsCaller) =>
  eq(changelogSubscriptions.principalId, caller.principalId!);

/**
 * The portal lets in a signed-in customer; the widget needs the widget on and the changelog
 * tab on, as its changelog reads do. Returns whether the caller is a known person: an anonymous
 * widget visitor has no address for updates.
 */
async function changelogCaller(
  db: Database,
  audience: Customer,
  caller: QuillsCaller,
) {
  if (audience === "portal") {
    await requirePortalAccess(db, caller);
    return !!caller.principalId;
  }
  const viewer = await viewerFor(db, "widget", caller);
  if (!viewer.tabs.changelog) throw hidden("Changelog");
  const [me] = caller.principalId
    ? await db
        .select({ type: principal.type, contactEmail: principal.contactEmail })
        .from(principal)
        .where(eq(principal.id, caller.principalId))
    : [];
  return (
    me?.type === "user" ||
    (me?.type === "anonymous" && Boolean(realEmail(me.contactEmail ?? null)))
  );
}
const identifiedOnly = () =>
  new HTTPException(403, {
    message:
      "Only an identified visitor or a visitor with a verified email subscribes",
  });
const where = (audience: Customer) =>
  audience === "portal" ? "Portal" : "Widget or its changelog tab";

const getChangelogSubscription = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "get",
    path:
      audience === "portal"
        ? "/changelog/subscription"
        : "/widget/changelog/subscription",
    operationId:
      audience === "portal"
        ? "getQuillsMyChangelogSubscription"
        : "getQuillsWidgetChangelogSubscription",
    summary: "Get the caller's changelog subscription",
    description:
      audience === "widget"
        ? "Returns whether the caller gets updates about new changelog entries. subscribed is false for an anonymous visitor without a verified contact email. 404 while the widget or the portal's changelog tab is off. Send the widget session token as `Authorization: Bearer <token>`."
        : "Returns whether the caller gets updates about new changelog entries; false for a caller without a sign-in or a profile. Works without sign-in; a session cookie signs the caller in.",
    action: "read",
    response: z.object({
      subscribed: z.boolean().openapi({
        description:
          "Whether the caller has a changelog subscription that was not unsubscribed",
      }),
    }),
    responseDescription: "Whether the caller hears about new changelog entries",
    errors: {
      403:
        audience === "portal"
          ? "The account is blocked or a private portal does not admit the caller"
          : "The account is blocked or a private portal does not admit an anonymous session",
      404: `${where(audience)} is off`,
    },
    handler: async ({ db, caller }) => {
      const known = await changelogCaller(db, audience, caller);
      const [row] = known
        ? await db
            .select({ unsubscribedAt: changelogSubscriptions.unsubscribedAt })
            .from(changelogSubscriptions)
            .where(changelogSubscription(caller))
        : [];
      return { subscribed: Boolean(row && !row.unsubscribedAt) };
    },
  });

const subscribeChangelog = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    ensureCustomer: audience === "portal",
    method: "put",
    path:
      audience === "portal"
        ? "/changelog/subscription"
        : "/widget/changelog/subscription",
    operationId:
      audience === "portal"
        ? "subscribeQuillsMyChangelog"
        : "subscribeQuillsWidgetChangelog",
    summary: "Subscribe the caller to the changelog",
    description: `Subscribes the caller to updates about new changelog entries. An explicit subscribe also undoes an earlier unsubscribe; a retry changes nothing. Records no event. Limited to 30 requests per 10 minutes per client IP and workspace.${audience === "widget" ? " Requires an identified visitor or an anonymous visitor with a verified contact email, so updates reach a confirmed address. Send the widget session token as `Authorization: Bearer <token>`." : " The caller authenticates with their session cookie; the first write creates their customer profile in the workspace."}`,
    action: "update",
    rateLimit: { limit: 30, windowSeconds: 600 },
    response: z.object({
      subscribed: z
        .boolean()
        .openapi({ description: "Always true: the caller is subscribed" }),
    }),
    responseDescription: "The caller is subscribed",
    errors: {
      403:
        audience === "portal"
          ? "The account is blocked or a private portal does not admit the caller"
          : "The account is blocked, a private portal does not admit the caller, or the visitor is anonymous without a verified contact email",
      404: `${where(audience)} is off`,
    },
    event: personal,
    handler: async ({ db, caller }) => {
      if (!(await changelogCaller(db, audience, caller)))
        throw identifiedOnly();
      await db
        .insert(changelogSubscriptions)
        .values({ principalId: caller.principalId!, source: "self_serve" })
        .onConflictDoUpdate({
          target: [
            changelogSubscriptions.workspaceId,
            changelogSubscriptions.principalId,
          ],
          set: { unsubscribedAt: null },
        });
      return { subscribed: true };
    },
  });

const unsubscribeChangelog = (audience: Customer) =>
  defineQuillsRoute({
    audience,
    signIn: audience === "widget",
    method: "delete",
    path:
      audience === "portal"
        ? "/changelog/subscription"
        : "/widget/changelog/subscription",
    operationId:
      audience === "portal"
        ? "unsubscribeQuillsMyChangelog"
        : "unsubscribeQuillsWidgetChangelog",
    summary: "Unsubscribe the caller from the changelog",
    description: `Ends the caller's changelog subscription. Keeps the row with an unsubscribe time, so an import or auto-subscribe never subscribes the caller again. A retry changes nothing; records no event. ${
      audience === "portal"
        ? "The caller authenticates with their session cookie."
        : "Send the widget session token as `Authorization: Bearer <token>`; an anonymous visitor without a verified contact email gets changed false."
    }`,
    action: "update",
    response: z.object({
      changed: z.boolean().openapi({
        description:
          "Whether this request ended an active subscription; false when there was none",
      }),
    }),
    responseDescription: "Whether a subscription ended",
    errors: {
      403:
        audience === "portal"
          ? "The account is blocked or a private portal does not admit the caller"
          : "The account is blocked or a private portal does not admit an anonymous session",
      404: `${where(audience)} is off`,
    },
    event: personal,
    handler: async ({ db, caller }) => {
      if (!(await changelogCaller(db, audience, caller)))
        return { changed: false };
      const rows = await db
        .update(changelogSubscriptions)
        .set({ unsubscribedAt: new Date() })
        .where(
          and(
            changelogSubscription(caller),
            isNull(changelogSubscriptions.unsubscribedAt),
          ),
        )
        .returning({ id: changelogSubscriptions.id });
      return { changed: rows.length > 0 };
    },
  });

/** The widget's changelog subscription, under /widget/changelog/subscription. */
export const widgetChangelogSubscription = () =>
  apiRouter()
    .openapi(...getChangelogSubscription("widget"))
    .openapi(...subscribeChangelog("widget"))
    .openapi(...unsubscribeChangelog("widget"));

export default apiRouter()
  .openapi(...getPostSubscription)
  .openapi(...setPostSubscription)
  .openapi(...deletePostSubscription)
  .openapi(...getChangelogSubscription("portal"))
  .openapi(...subscribeChangelog("portal"))
  .openapi(...unsubscribeChangelog("portal"));
