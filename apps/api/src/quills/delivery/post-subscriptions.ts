import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { PostId, PrincipalId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { postSubscriptions } from "../../database/quills/schema/notifications";
import { postVotes } from "../../database/quills/schema/posts";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { findPost, loadProjects } from "../feedback/visibility";

// A teammate's own subscription needs only `read`: it changes what is sent to them, not the post.
const postParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description:
      "Feedback post ID. Accepts the TypeID or its UUID. The post must not be deleted and its board must be visible to the caller.",
    example: "post_01m8rz8mp3eshrhd1nt2x5sfqm",
  }),
});
// Traced from jobs/fanout.ts: `comment.created` reads notify_comments, `post.status_changed` notify_status_changes.
const levels =
  "`all`: notified of new comments and status changes; `status_only`: notified of status changes only";
const level = z.enum(["all", "status_only"]).openapi({
  description: `Subscription level. ${levels}.`,
  example: "all",
});
const fullLevel = (subject: string, none: string) =>
  z.enum(["all", "status_only", "none"]).openapi({
    description: `${subject} ${levels}; \`none\`: ${none}.`,
    example: "status_only",
  });
const flags = (value: z.infer<typeof level>) => ({
  notifyComments: value === "all",
  notifyStatusChanges: true,
});
const status = z.object({
  level: fullLevel(
    "The caller's subscription level.",
    "not subscribed, or unsubscribed",
  ),
  reason: z.string().nullable().openapi({
    description:
      "Why the subscription was created: `author` (wrote the post), `vote` (voted on it), `comment` (commented on it) or `manual` (subscribed on purpose). Changing the level keeps it. Null when the caller never had a subscription to the post.",
    example: "manual",
  }),
});
const postNotFound =
  "The post doesn't exist, was deleted, or is on a board the caller can't see";
const errors = {
  403: "The caller lacks the `read` permission",
  404: postNotFound,
};
const personal = {
  none: "The caller's own subscription; no shared record changes.",
};

const subscription = (postId: PostId, principalId: PrincipalId) =>
  and(
    eq(postSubscriptions.postId, postId),
    eq(postSubscriptions.principalId, principalId),
  );

/**
 * Stops every notice about the post but keeps the row with both flags off: a voter's shipped notice
 * reads it, so an unsubscribe also stops that. Following means notify_status_changes is on.
 * Returns whether the person followed the post.
 */
export async function unfollowPost(
  db: Database,
  postId: PostId,
  principalId: PrincipalId,
) {
  const [before] = await db
    .select({ following: postSubscriptions.notifyStatusChanges })
    .from(postSubscriptions)
    .where(subscription(postId, principalId));
  const off = { notifyComments: false, notifyStatusChanges: false };
  await db
    .insert(postSubscriptions)
    .values({ postId, principalId, reason: "manual", ...off })
    .onConflictDoUpdate({
      target: [
        postSubscriptions.workspaceId,
        postSubscriptions.postId,
        postSubscriptions.principalId,
      ],
      set: { ...off, updatedAt: new Date() },
    });
  return before?.following === true;
}

/** Creates the row with `reason`, or changes the level of an existing one. */
async function setLevel(
  db: Database,
  postId: PostId,
  principalId: PrincipalId,
  value: z.infer<typeof level>,
  reason: string,
) {
  await db
    .insert(postSubscriptions)
    .values({ postId, principalId, reason, ...flags(value) })
    .onConflictDoUpdate({
      target: [
        postSubscriptions.workspaceId,
        postSubscriptions.postId,
        postSubscriptions.principalId,
      ],
      set: { ...flags(value), updatedAt: new Date() },
    });
}

const getSubscription = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/subscription",
  operationId: "getQuillsPostSubscription",
  summary: "Get the caller's subscription to an Albus post",
  description:
    "Returns the caller's subscription level for a feedback post and why they were subscribed. Requires the `read` permission.",
  action: "read",
  params: postParams,
  response: status,
  responseDescription: "The caller's subscription level",
  errors,
  load: loadProjects,
  handler: async ({ db, actor, params, loaded }) => {
    await findPost(db, params.postId, loaded);
    const [row] = await db
      .select({
        notifyComments: postSubscriptions.notifyComments,
        notifyStatusChanges: postSubscriptions.notifyStatusChanges,
        reason: postSubscriptions.reason,
      })
      .from(postSubscriptions)
      .where(subscription(params.postId, actor.principalId));
    return {
      level: !row?.notifyStatusChanges
        ? ("none" as const)
        : row.notifyComments
          ? ("all" as const)
          : ("status_only" as const),
      reason: row?.reason ?? null,
    };
  },
});

const subscribe = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/subscription",
  operationId: "setQuillsPostSubscription",
  summary: "Subscribe the caller to an Albus post or change the level",
  description:
    "Subscribes the caller to a feedback post at the given level, or changes the level of an existing subscription. A new subscription gets the reason `manual`; an existing one keeps its reason. Idempotent. The caller is then notified of the chosen events, as their notification preferences allow, but never of their own actions. Records no event, since it's the caller's own subscription. Requires the `read` permission.",
  action: "read",
  params: postParams,
  body: z.object({ level }),
  response: z.object({ level }),
  responseDescription: "The caller's subscription level",
  errors,
  event: personal,
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded }) => {
    await findPost(db, params.postId, loaded);
    await setLevel(db, params.postId, actor.principalId, body.level, "manual");
    return { level: body.level };
  },
});

const unsubscribe = defineQuillsRoute({
  method: "delete",
  path: "/posts/{postId}/subscription",
  operationId: "deleteQuillsPostSubscription",
  summary: "Unsubscribe the caller from an Albus post",
  description:
    "Stops every notice about the feedback post for the caller. The subscription is kept with both events turned off, which also stops the notice a voter gets when the post ships. Idempotent. Records no event, since it's the caller's own subscription. Requires the `read` permission.",
  action: "read",
  params: postParams,
  response: z.object({
    changed: z.boolean().openapi({
      description:
        "Whether the caller was subscribed to status changes before this request.",
      example: true,
    }),
  }),
  responseDescription: "Whether the caller followed the post",
  errors,
  event: personal,
  load: loadProjects,
  handler: async ({ db, actor, params, loaded }) => {
    await findPost(db, params.postId, loaded);
    return {
      changed: await unfollowPost(db, params.postId, actor.principalId),
    };
  },
});

const setVoterSubscription = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/subscribers/{principalId}",
  operationId: "setQuillsVoterSubscription",
  summary: "Set a voter's subscription to an Albus post",
  description:
    "Sets the subscription level of a person who voted on the feedback post, on their behalf. Only a vote on this post itself counts; votes on posts merged into it don't. `none` stops every notice, as the unsubscribe route does. A new subscription gets the reason `vote`; an existing one keeps its reason. Records a `post.subscription_changed` event with the person and the level. Requires the `update` permission.",
  action: "update",
  params: postParams.extend({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description:
        "ID of the person who voted on the post. Accepts the TypeID or its UUID.",
      example: "principal_01m8rz8mp3eshrhd27p9wemqky",
    }),
  }),
  body: z.object({
    level: fullLevel("New subscription level of the voter.", "no notices"),
  }),
  response: z.object({
    level: fullLevel("The voter's subscription level.", "no notices"),
  }),
  responseDescription: "The voter's subscription level",
  errors: {
    403: "The caller lacks the `update` permission",
    404: `${postNotFound}; or the person hasn't voted on this post`,
  },
  event: ({ params, body }) => ({
    type: "post.subscription_changed",
    entityType: "post",
    entityId: params.postId,
    payload: { principalId: params.principalId, level: body.level },
  }),
  load: loadProjects,
  handler: async ({ db, params, body, loaded }) => {
    await findPost(db, params.postId, loaded);
    const [vote] = await db
      .select({ id: postVotes.id })
      .from(postVotes)
      .where(
        and(
          eq(postVotes.postId, params.postId),
          eq(postVotes.principalId, params.principalId),
        ),
      );
    if (!vote) throw new HTTPException(404, { message: "Vote not found" });
    if (body.level === "none")
      await unfollowPost(db, params.postId, params.principalId);
    else
      await setLevel(db, params.postId, params.principalId, body.level, "vote");
    return { level: body.level };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getSubscription)
  .openapi(...subscribe)
  .openapi(...unsubscribe)
  .openapi(...setVoterSubscription);
