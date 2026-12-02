import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import type { TypeId } from "@kaneo/ids";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { posts, postVotes } from "../../database/quills/schema/posts";
import {
  defineQuillsRoute,
  type Database,
  type QuillsActor,
} from "../framework/define-route";
import { recordActivity } from "./activity";
import { behalfSource, type BehalfSource } from "./schemas";
import { lockMergeTarget } from "./thread-counts";
import {
  findPost,
  loadProjects,
  notFound,
  notTest,
  relatedPosts,
} from "./visibility";

const postParams = z.object({
  postId: flexibleToTypeIdSchema("post").openapi({
    description: "Post ID, as a TypeID or a UUID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
});
const voterParams = postParams.extend({
  principalId: flexibleToTypeIdSchema("principal").openapi({
    description:
      "Principal ID of the voter: a customer, visitor or teammate, not a service principal",
    example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
  }),
});
const voteResult = z.object({
  /** The post that holds the vote: the requested post, or the post it was merged into. */
  postId: z.string().openapi({
    description:
      "ID of the post that holds the vote: the requested post, or the post it was merged into",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  changed: z.boolean().openapi({
    description:
      "Whether the request added or removed a vote; false when the vote already was in the requested state",
  }),
  voteCount: z.number().openapi({
    description:
      "Vote count of the post that holds the vote, after the request. A test customer's vote is stored but not counted.",
    example: 43,
  }),
});
const errors = {
  404: "Post not found, deleted, or on a board the caller cannot see, or the voter is not a person of this workspace",
};

/** A vote on a merged post counts on the post it was merged into, as in the source. */
async function votedPost(
  db: Database,
  postId: TypeId<"post">,
  projects: string[],
) {
  const post = await findPost(db, postId, projects);
  return post.canonicalPostId
    ? findPost(db, post.canonicalPostId, projects)
    : post;
}

/**
 * Moves the stored count with the vote row, in the same transaction.
 * A test customer's vote is kept but not counted.
 */
async function count(
  db: Database,
  postId: TypeId<"post">,
  voter: TypeId<"principal">,
  delta?: 1 | -1,
) {
  const [moved] = delta
    ? await db
        .update(posts)
        .set({ voteCount: sql`greatest(0, ${posts.voteCount} + ${delta})` })
        .where(and(eq(posts.id, postId), notTest(voter)))
        .returning({ voteCount: posts.voteCount })
    : [];
  if (moved) return moved.voteCount;
  const [row] = await db
    .select({ voteCount: posts.voteCount })
    .from(posts)
    .where(eq(posts.id, postId));
  return row!.voteCount;
}

/**
 * Adds `voter`'s vote to a visible post, or to the post it was merged into. Idempotent. With
 * `addedBy`, a teammate adds it for the voter: the vote and the post history record the teammate,
 * the voter and the source (#73). Like a portal vote, it does not subscribe the voter.
 */
export async function addVote(
  db: Database,
  postId: TypeId<"post">,
  projects: string[],
  voter: TypeId<"principal">,
  addedBy?: QuillsActor,
  source: BehalfSource = "other",
  sourceSignalId?: TypeId<"feedback_signal">,
) {
  // The merge link cannot change while the vote moves a count (thread-counts.ts).
  await lockMergeTarget(db, postId);
  const post = await votedPost(db, postId, projects);
  const [existing] = await db
    .select({ id: postVotes.id })
    .from(postVotes)
    .where(
      and(
        eq(postVotes.principalId, voter),
        inArray(postVotes.postId, relatedPosts(db, post.id)),
      ),
    )
    .limit(1);
  // The unique (post, principal) index decides between two parallel votes.
  const inserted = existing
    ? []
    : await db
        .insert(postVotes)
        .values({
          postId: post.id,
          principalId: voter,
          ...(sourceSignalId && { sourceSignalId }),
          ...(addedBy && {
            sourceType: source,
            addedByPrincipalId: addedBy.principalId,
          }),
        })
        .onConflictDoNothing()
        .returning({ id: postVotes.id });
  const changed = inserted.length > 0;
  if (changed && addedBy) {
    const [person] = await db
      .select({ name: principal.displayName })
      .from(principal)
      .where(eq(principal.id, voter));
    await recordActivity(db, addedBy, post.id, {
      type: "vote.proxy",
      metadata: {
        voterPrincipalId: voter,
        voterName: person?.name ?? null,
        source,
      },
    });
  }
  const voteCount = await count(db, post.id, voter, changed ? 1 : undefined);
  if (changed) {
    const { checkVoteBurst } = await import("./hygiene");
    await checkVoteBurst(db, post.id);
  }
  return {
    postId: post.id,
    changed,
    voteCount,
  };
}

/** A person who can vote or author a post: not a service principal. 404 when missing. */
export async function findVoter(db: Database, id: TypeId<"principal">) {
  const [voter] = await db
    .select({ id: principal.id, name: principal.displayName })
    .from(principal)
    .where(and(eq(principal.id, id), ne(principal.type, "service")))
    .limit(1);
  if (!voter) throw notFound("Voter");
  return voter;
}

const voteEvent =
  (type: "post.voted" | "post.unvoted", proxy: boolean) =>
  (
    {
      params,
      query,
    }: {
      params: { postId: string; principalId?: string };
      query?: { source: string };
    },
    result: z.output<typeof voteResult>,
  ) =>
    result.changed && {
      type,
      entityType: "post" as const,
      entityId: result.postId,
      payload: proxy
        ? {
            principalId: params.principalId!,
            ...(query && { source: query.source }),
          }
        : undefined,
    };
/** The display name of the teammate who added a vote. */
const adderName = sql<
  string | null
>`(select adder.display_name from ${principal} adder where adder.workspace_id = ${postVotes.workspaceId} and adder.id = ${postVotes.addedByPrincipalId})`;

const listVoters = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/voters",
  operationId: "listQuillsPostVoters",
  summary: "List a post's voters, newest first",
  description:
    "Lists the votes the post's count is made of, newest first, with offset paging: for a merged post, those of the post it was merged into and of the other posts merged into it. Leaves out test customers and votes on posts the caller cannot see. Names come from the principal profile; emails are not returned. importance is how much the voter needs the post, when the voter said so. A vote that a teammate added for the voter has addedByPrincipalId, addedByName and, as sourceType, where the teammate heard it. Requires the `quills:read` permission.",
  action: "read",
  params: postParams,
  query: z.object({
    offset: pagingNumber(0, 1000000, 0).openapi({
      description:
        "Number of voters to skip before the page starts. Pass the previous response's `nextOffset` to get the next page.",
      example: 0,
    }),
    limit: pagingNumber(1, 100, 50).openapi({
      description: "Maximum number of voters to return in the page",
      example: 50,
    }),
  }),
  response: z.object({
    items: z
      .array(
        z.object({
          principalId: z.string().openapi({
            description: "Principal ID of the voter",
            example: "principal_01jd3kc5f7h9k1n3q5s7v9x1z3",
          }),
          displayName: z.string().nullable().openapi({
            description:
              "Display name of the voter; null for an anonymous voter or a voter without a name",
            example: "Ada Park",
          }),
          avatarUrl: z.string().nullable().openapi({
            description:
              "Avatar image URL of the voter; null for an anonymous voter or a voter without one",
            example: "https://example.com/avatars/ada.png",
          }),
          isAnonymous: z.boolean().openapi({
            description: "Whether the voter is an anonymous visitor",
          }),
          sourceType: z.string().nullable().openapi({
            description:
              "Where the teammate who added the vote heard it, such as `call`, `meeting`, `email`, `chat` or `other`; null for a vote the person cast",
            example: "call",
          }),
          addedByPrincipalId: z.string().nullable().openapi({
            description:
              "Principal ID of the teammate who added the vote for the voter; null for a vote the person cast",
            example: "principal_01jd3kd8j0m2p4r6t8w0y2a4c6",
          }),
          addedByName: z.string().nullable().openapi({
            description:
              "Display name of the teammate who added the vote; null when none did or the teammate has no name",
            example: "Sam Rivera",
          }),
          importance: z
            .enum(postVotes.importance.enumValues)
            .nullable()
            .openapi({
              description:
                "How much the voter needs the post: `nice`, `important` or `critical`; null when the voter did not say",
              example: "important",
            }),
          createdAt: responseTimestamp.openapi({
            description: "When the vote was cast",
            example: "2026-11-18T14:32:05.000Z",
          }),
        }),
      )
      .openapi({ description: "Voters of this page" }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page; null when this is the last page",
      example: 50,
    }),
  }),
  responseDescription: "Voters",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see",
  },
  load: loadProjects,
  handler: async ({ db, params, query, loaded: projects }) => {
    const post = await findPost(db, params.postId, projects);
    const rows = await db
      .select({
        principalId: principal.id,
        displayName: principal.displayName,
        avatarUrl: principal.avatarUrl,
        type: principal.type,
        sourceType: postVotes.sourceType,
        addedByPrincipalId: postVotes.addedByPrincipalId,
        addedByName: adderName,
        importance: postVotes.importance,
        createdAt: postVotes.createdAt,
      })
      .from(postVotes)
      .innerJoin(principal, eq(principal.id, postVotes.principalId))
      .where(
        and(
          inArray(
            postVotes.postId,
            relatedPosts(db, post.canonicalPostId ?? post.id, projects),
          ),
          notTest(postVotes.principalId),
        ),
      )
      .orderBy(desc(postVotes.createdAt), desc(postVotes.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    return {
      items: rows.slice(0, query.limit).map(({ type, ...row }) => {
        const isAnonymous = type === "anonymous";
        return {
          ...row,
          isAnonymous,
          displayName: isAnonymous ? null : row.displayName,
          avatarUrl: isAnonymous ? null : row.avatarUrl,
        };
      }),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

const vote = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/vote",
  operationId: "voteQuillsPost",
  summary: "Add the caller's vote to a post",
  description:
    "Adds the caller's vote. A vote on a merged post goes to the post it was merged into. Idempotent: `changed` is false when the caller had already voted on the post or its merged thread. A new vote raises the vote count and may flag the post for a vote burst. Requires the `quills:update` permission and access to the post's board. Records a `post.voted` event when a vote was added. Does not subscribe the caller to the post.",
  action: "update",
  params: postParams,
  response: voteResult,
  responseDescription: "Vote result",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see",
  },
  event: voteEvent("post.voted", false),
  load: loadProjects,
  handler: ({ db, actor, params, loaded: projects }) =>
    addVote(db, params.postId, projects, actor.principalId),
});

const proxyVote = defineQuillsRoute({
  method: "put",
  path: "/posts/{postId}/voters/{principalId}",
  operationId: "addQuillsPostProxyVote",
  summary: "Vote on a post on behalf of a person",
  description:
    "Adds a vote for another person, for example a customer who asked on a call. A vote on a merged post goes to the post it was merged into. Idempotent: a person has one vote on a post, however it was added, and `changed` is false when the person had already voted. The vote and the post history record the caller as the teammate who added it, and `source`. It does not subscribe the person to the post, as a portal vote does not. Requires the `quills:update` permission and access to the post's board. Records a `post.voted` event with the person and the source when a vote was added.",
  action: "update",
  params: voterParams,
  // A query field, so a request without a body, as clients sent before #73, keeps working.
  query: z.object({ source: behalfSource }),
  response: voteResult,
  responseDescription: "Vote result",
  errors,
  event: voteEvent("post.voted", true),
  load: loadProjects,
  handler: async ({ db, actor, params, query, loaded: projects }) => {
    const voter = await findVoter(db, params.principalId);
    return addVote(db, params.postId, projects, voter.id, actor, query.source);
  },
});

const removeVote = defineQuillsRoute({
  method: "delete",
  path: "/posts/{postId}/voters/{principalId}",
  operationId: "removeQuillsPostVote",
  summary: "Remove a person's vote from a post",
  description:
    "Removes the person's vote from the post's thread: the post, the post it was merged into, and the posts merged into that one. Use the caller's own principal ID to remove the caller's vote. Idempotent: `changed` is false when the person had no vote. Requires the `quills:update` permission and access to the post's board. Records a `post.unvoted` event and a `vote.removed` activity entry when a vote was removed.",
  action: "update",
  params: voterParams,
  response: voteResult,
  responseDescription: "Vote result",
  errors,
  event: voteEvent("post.unvoted", true),
  load: loadProjects,
  handler: async ({ db, actor, params, loaded: projects }) => {
    const voter = await findVoter(db, params.principalId);
    await lockMergeTarget(db, params.postId);
    const post = await votedPost(db, params.postId, projects);
    const removed = await db
      .delete(postVotes)
      .where(
        and(
          eq(postVotes.principalId, voter.id),
          inArray(postVotes.postId, relatedPosts(db, post.id)),
        ),
      )
      .returning({ id: postVotes.id });
    const changed = removed.length > 0;
    if (changed)
      await recordActivity(db, actor, post.id, {
        type: "vote.removed",
        metadata: { voterPrincipalId: voter.id, voterName: voter.name },
      });
    return {
      postId: post.id,
      changed,
      voteCount: await count(db, post.id, voter.id, changed ? -1 : undefined),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listVoters)
  .openapi(...vote)
  .openapi(...proxyVote)
  .openapi(...removeVote);
