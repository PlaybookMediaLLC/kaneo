import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { conversations } from "../../database/quills/schema/conversation";
import { postExternalLinks } from "../../database/quills/schema/external-links";
import { postSubscriptions } from "../../database/quills/schema/notifications";
import {
  postComments,
  posts,
  postVotes,
} from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { principal } from "../../database/quills/schema/auth";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { recordActivity } from "../feedback/activity";
import { addVote } from "../feedback/votes";
import {
  boardVisible,
  findBoard,
  findPost,
  loadProjects,
} from "../feedback/visibility";
import {
  conflict,
  conversationParams,
  findConversation,
  type Conversation,
} from "./conversation-model";
import { insertReply } from "./conversation-ops";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";
import { conversationVisibilitySql } from "./visibility";

// Conversation to feedback: track a conversation as a post by its visitor, or as the
// visitor's vote, and share a post into the thread. Board visibility comes from
// feedback/visibility.ts: a board linked to projects the caller cannot open is hidden.

const LINK_TYPE = "live_chat";
const embed = (postId: string) => ({
  type: "doc",
  content: [{ type: "quackbackEmbed", attrs: { kind: "post", id: postId } }],
});

/** The thread gets an embed card of the post, sent as an agent reply. */
const sharePostMessage = (
  db: Database,
  actor: Parameters<typeof insertReply>[1],
  conversation: Conversation,
  postId: string,
  title: string,
) => insertReply(db, actor, conversation, "", embed(postId), title);

const createPost = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/posts",
  operationId: "createQuillsPostFromConversation",
  summary: "Track a conversation as feedback",
  description:
    "Tracks the conversation as feedback on behalf of its visitor, in one of two ways. With `boardId` and `title`, creates a post by the visitor on that board, with the workspace's default post status (none when there's no default), the visitor's vote (a vote count of 1), the visitor subscribed as the author and the caller recorded as the teammate who tracked it. With `asUpvoteOfPostId`, adds the visitor's vote to that post instead, or to the post it was merged into. A visitor who already voted on it, or on a post merged with it, gets no second vote, and a vote doesn't subscribe the visitor. In that mode `sourceMessageContent`, when given, becomes a private team comment on the post. `asUpvoteOfPostId` wins when both are sent; with neither, the request fails with 400.\n\nEither way, the post is linked to the conversation (once) and shared into the thread as a reply from the caller with an embedded post card. Like any reply, that reopens a closed conversation, assigns an unassigned one to the caller and marks it read for the team. The board or post must be live and on a board the caller can see: a board linked to projects the caller can't open is hidden. A test customer's conversation answers 409. Requires the `create` and `update` permissions. Records one event: `post.created` for a new post, else `post.voted` when a vote was added, else `message.created` for the shared reply.",
  action: "create",
  // Acting for the visitor needs update too, as createQuillsPost and addQuillsPostProxyVote do (#73).
  alsoRequires: ["update"],
  params: conversationParams,
  body: z
    .object({
      boardId: flexibleToTypeIdSchema("board").optional().openapi({
        description:
          "ID of the board for a new post. Required with `title` unless `asUpvoteOfPostId` is set. Must be a live board the caller can see. Accepts the TypeID or its UUID.",
        example: "board_01m8rzgvbjeh787gfvfc56btt0",
      }),
      title: z.string().trim().min(1).max(200).optional().openapi({
        description:
          "Title of the new post. 1 to 200 characters after trimming. Required with `boardId` unless `asUpvoteOfPostId` is set.",
        example: "Export conversations to CSV",
      }),
      content: z.string().trim().max(10000).default("").openapi({
        description:
          "Body of the new post, as plain text. Up to 10,000 characters after trimming. Defaults to empty. Ignored with `asUpvoteOfPostId`.",
        example:
          "Dana needs a monthly CSV export of all conversations for her compliance review.",
      }),
      asUpvoteOfPostId: flexibleToTypeIdSchema("post").optional().openapi({
        description:
          "ID of an existing post to add the visitor's vote to, instead of creating a post. Must be a live post on a board the caller can see. A merged post's vote goes to the post it was merged into. Accepts the TypeID or its UUID.",
        example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
      }),
      sourceMessageContent: z.string().trim().max(10000).optional().openapi({
        description:
          'Customer message text to keep on the post as a private team comment, after the line "Tracked from a support conversation:". Up to 10,000 characters after trimming. Used only with `asUpvoteOfPostId`; ignored when a new post is created. Omit for no comment.',
        example: "Is there any way to download all our chats as a spreadsheet?",
      }),
    })
    .refine((b) => b.asUpvoteOfPostId || (b.boardId && b.title), {
      message: "Provide boardId and title, or asUpvoteOfPostId",
    }),
  response: z.object({
    postId: z.string().openapi({
      description:
        "ID of the tracked post: the new post, or the post that took the vote (the merge target when the given post was merged).",
      example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
    }),
    created: z.boolean().openapi({
      description:
        "Whether a new post was created. False when `asUpvoteOfPostId` was used.",
      example: true,
    }),
    voted: z.boolean().openapi({
      description:
        "Whether this request added the visitor's vote to an existing post. False for a new post, whose author vote comes with it, and when the visitor had already voted.",
      example: false,
    }),
    messageId: z.string().openapi({
      description:
        "ID of the reply that shares the post card in the conversation.",
      example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
    }),
  }),
  responseDescription: "The tracked post",
  errors: {
    404: "Conversation not found, or the board or post is missing, deleted or on a board hidden from the caller",
    409: "The conversation's visitor is a test customer, so it can't be tracked as feedback",
  },
  // One event per request: the post, else the vote, else the shared message. The post
  // and vote events carry `messageId`, so reply delivery must read it there too.
  event: ({ params }, result, raw) => {
    const payload: Record<string, string> = {
      conversationId: params.conversationId,
    };
    if (!result.created && !result.voted)
      return {
        type: "message.created",
        entityType: "conversation_message",
        entityId: result.messageId,
        payload,
      };
    return {
      type: result.created ? "post.created" : "post.voted",
      entityType: "post",
      entityId: result.postId,
      // The audit row names the customer and the source (#73).
      payload: {
        ...payload,
        messageId: result.messageId,
        onBehalfOf: (raw as { onBehalfOf: string }).onBehalfOf,
        source: "conversation",
      },
    };
  },
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    const visitor = conversation.visitorPrincipalId;
    const [test] = await db
      .select({ id: principal.id })
      .from(principal)
      .where(
        and(
          eq(principal.id, visitor),
          sql`${principal.testOwnerPrincipalId} is not null`,
        ),
      );
    if (test)
      throw conflict("Test conversations cannot be tracked as feedback");
    let postId;
    let title;
    let voted = false;
    if (body.asUpvoteOfPostId) {
      // As every teammate-added vote: one per person, and no subscription, as a portal vote (#73).
      const vote = await addVote(
        db,
        body.asUpvoteOfPostId,
        projects,
        visitor,
        actor,
        "conversation",
      );
      voted = vote.changed;
      const post = await findPost(db, vote.postId, projects);
      if (body.sourceMessageContent)
        await db.insert(postComments).values({
          postId: post.id,
          principalId: actor.principalId,
          content: `Tracked from a support conversation:\n\n${body.sourceMessageContent}`,
          isTeamMember: true,
          isPrivate: true,
        });
      postId = post.id;
      title = post.title;
    } else {
      const board = await findBoard(db, body.boardId!, projects);
      const [status] = await db
        .select({ id: postStatuses.id })
        .from(postStatuses)
        .where(
          and(eq(postStatuses.isDefault, true), isNull(postStatuses.deletedAt)),
        )
        .orderBy(asc(postStatuses.position))
        .limit(1);
      const [post] = await db
        .insert(posts)
        .values({
          boardId: board.id,
          title: body.title!,
          content: body.content,
          statusId: status?.id ?? null,
          principalId: visitor,
          trackedByPrincipalId: actor.principalId,
          widgetMetadata: {
            source: LINK_TYPE,
            conversationId: conversation.id,
          },
          voteCount: 1,
        })
        .returning({ id: posts.id, title: posts.title });
      await db.insert(postVotes).values({
        postId: post!.id,
        principalId: visitor,
        sourceType: "conversation",
        addedByPrincipalId: actor.principalId,
      });
      await db
        .insert(postSubscriptions)
        .values({ postId: post!.id, principalId: visitor, reason: "author" });
      const [person] = await db
        .select({ name: principal.displayName })
        .from(principal)
        .where(eq(principal.id, visitor));
      await recordActivity(db, actor, post!.id, {
        type: "post.created",
        metadata: {
          boardName: board.name,
          authorPrincipalId: visitor,
          authorName: person?.name ?? null,
          source: "conversation",
        },
      });
      postId = post!.id;
      title = post!.title;
    }
    await db
      .insert(postExternalLinks)
      .values({
        postId,
        integrationType: LINK_TYPE,
        externalId: conversation.id,
        externalDisplayId: conversation.subject,
        origin: "reference",
        createdByPrincipalId: actor.principalId,
      })
      .onConflictDoNothing();
    const messageId = await sharePostMessage(
      db,
      actor,
      conversation,
      postId,
      title,
    );
    return {
      postId,
      created: !body.asUpvoteOfPostId,
      voted,
      messageId,
      onBehalfOf: visitor,
    };
  },
});

const sharePost = defineQuillsRoute({
  method: "post",
  path: "/conversations/{conversationId}/share-post",
  operationId: "shareQuillsPost",
  summary: "Share a feedback post in a conversation",
  description:
    "Posts a reply from the caller that embeds a card of the post, with an empty text body; the inbox preview shows the post's title. Like any reply, it reopens a closed conversation (a snoozed one stays snoozed), assigns an unassigned one to the caller and marks it read for the team. The post must be live and on a board the caller can see. It doesn't link the post to the conversation; `POST /conversations/{conversationId}/posts` does. Requires the `update` permission. Records a `message.created` event.",
  action: "update",
  params: conversationParams,
  body: z.object({
    postId: flexibleToTypeIdSchema("post").openapi({
      description:
        "ID of the post to share. Must be a live post on a board the caller can see. Accepts the TypeID or its UUID.",
      example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
    }),
  }),
  response: z.object({
    messageId: z.string().openapi({
      description: "ID of the new reply that embeds the post.",
      example: "conversation_msg_01m8rxv9wze05sk3p3yaky889y",
    }),
    conversationId: z.string().openapi({
      description: "ID of the conversation.",
      example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
    }),
  }),
  responseDescription: "The reply",
  errors: {
    404: "Conversation not found, or the post is missing, deleted or on a board hidden from the caller",
    409: "Not returned by this route",
  },
  event: (_input, result) => ({
    type: "message.created",
    entityType: "conversation_message",
    entityId: result.messageId,
    payload: { conversationId: result.conversationId },
  }),
  load: loadProjects,
  handler: async ({ db, actor, params, body, loaded: projects }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    const post = await findPost(db, body.postId, projects);
    const messageId = await sharePostMessage(
      db,
      actor,
      conversation,
      post.id,
      post.title,
    );
    return { messageId, conversationId: conversation.id };
  },
});

const linkedPosts = defineQuillsRoute({
  method: "get",
  path: "/conversations/{conversationId}/posts",
  operationId: "getQuillsLinkedPostsForConversation",
  summary: "List the posts tracked from a conversation",
  description:
    "Lists the posts that the conversation is tracked as, oldest link first, up to 100. Unlinked and deleted posts, and posts on deleted boards or boards the caller can't see, are left out. Requires the `read` permission. A caller without the `update` permission who belongs to teams sees only conversations assigned to one of those teams; any other conversation answers 404.",
  action: "read",
  callerActions: true,
  params: conversationParams,
  response: z.object({
    items: z
      .array(
        z.object({
          postId: z.string().openapi({
            description: "ID of the post.",
            example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
          }),
          title: z.string().openapi({
            description: "Title of the post.",
            example: "Export conversations to CSV",
          }),
          boardId: z.string().openapi({
            description: "ID of the post's board.",
            example: "board_01m8rzgvbjeh787gfvfc56btt0",
          }),
          boardSlug: z.string().openapi({
            description: "URL slug of the post's board.",
            example: "feature-requests",
          }),
        }),
      )
      .openapi({ description: "Tracked posts, oldest link first." }),
  }),
  responseDescription: "Posts",
  errors: {
    404: "Conversation not found or not visible to the caller's teams",
    409: "Not returned by this route",
  },
  load: loadProjects,
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    loaded: projects,
  }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const conversation = await findConversation(db, params.conversationId);
    assertTeamVisible(
      allowedTeams,
      conversation.assignedTeamId,
      "Conversation",
    );
    const items = await db
      .select({
        postId: posts.id,
        title: posts.title,
        boardId: boards.id,
        boardSlug: boards.slug,
      })
      .from(postExternalLinks)
      .innerJoin(posts, eq(posts.id, postExternalLinks.postId))
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(
        and(
          eq(postExternalLinks.integrationType, LINK_TYPE),
          eq(postExternalLinks.externalId, conversation.id),
          eq(postExternalLinks.status, "active"),
          isNull(posts.deletedAt),
          boardVisible(projects),
        ),
      )
      .orderBy(asc(postExternalLinks.createdAt))
      .limit(100);
    return { items };
  },
});

const linkedConversations = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/conversations",
  operationId: "getQuillsLinkedConversationsForPost",
  summary: "List the conversations a post was tracked from",
  description:
    "Lists the conversations that the post is tracked from, oldest conversation first. At most 100 links are read. The post must be live and on a board the caller can see. Requires the `read` permission. A caller without the `update` permission who belongs to teams sees only conversations assigned to one of those teams; other conversations are left out.",
  action: "read",
  callerActions: true,
  params: z.object({
    postId: flexibleToTypeIdSchema("post").openapi({
      description: "Post ID. Accepts the TypeID or its UUID.",
      example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
    }),
  }),
  response: z.object({
    items: z
      .array(
        z.object({
          conversationId: z.string().openapi({
            description: "ID of the conversation.",
            example: "conversation_01m8rxv9wze05sk3mc2x5ss7d8",
          }),
          subject: z.string().nullable().openapi({
            description:
              "Plain-text subject of the conversation. Null when it has none.",
            example: "Can I export my chats?",
          }),
          status: z.string().openapi({
            description: "Conversation status: `open`, `snoozed` or `closed`.",
            example: "closed",
          }),
        }),
      )
      .openapi({
        description: "Conversations the post is tracked from, oldest first.",
      }),
  }),
  responseDescription: "Conversations",
  errors: {
    404: "Post not found, deleted or on a board hidden from the caller",
    409: "Not returned by this route",
  },
  load: loadProjects,
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    params,
    loaded: projects,
  }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const post = await findPost(db, params.postId, projects);
    const links = await db
      .select({ externalId: postExternalLinks.externalId })
      .from(postExternalLinks)
      .where(
        and(
          eq(postExternalLinks.postId, post.id),
          eq(postExternalLinks.integrationType, LINK_TYPE),
          eq(postExternalLinks.status, "active"),
        ),
      )
      .limit(100);
    // The external ID is text: only well-formed conversation IDs reach the uuid column.
    const ids = links.flatMap(
      (link) =>
        flexibleToTypeIdSchema("conversation").safeParse(link.externalId)
          .data ?? [],
    );
    const teamFilter =
      allowedTeams === null
        ? undefined
        : allowedTeams.length === 0
          ? sql`false`
          : inArray(conversations.assignedTeamId, allowedTeams);
    const items = ids.length
      ? await db
          .select({
            conversationId: conversations.id,
            subject: conversations.subject,
            status: conversations.status,
          })
          .from(conversations)
          .where(
            and(
              inArray(conversations.id, ids),
              conversationVisibilitySql(actor.principalId),
              teamFilter,
            ),
          )
          .orderBy(asc(conversations.createdAt))
      : [];
    return { items };
  },
});

const unlinkPost = defineQuillsRoute({
  method: "delete",
  path: "/conversations/{conversationId}/posts/{postId}",
  operationId: "unlinkQuillsPostFromConversation",
  summary: "Stop tracking a post from a conversation",
  description:
    "Removes the link between the post and the conversation. Only the link goes: the post, the visitor's vote and the shared reply stay. Idempotent: when there's no link, nothing changes and `changed` is false. The post must be live and on a board the caller can see. Requires the `update` permission. Records a `conversation.post_unlinked` event when a link was removed.",
  action: "update",
  params: conversationParams.extend({
    postId: flexibleToTypeIdSchema("post").openapi({
      description: "ID of the post to unlink. Accepts the TypeID or its UUID.",
      example: "post_01m8rzgvbkeh787gg7n4dxh1eg",
    }),
  }),
  response: z.object({
    changed: z.boolean().openapi({
      description:
        "Whether this request removed a link. False when the post wasn't linked to the conversation.",
      example: true,
    }),
  }),
  responseDescription: "Whether a link was removed",
  errors: {
    404: "Conversation not found, or the post is missing, deleted or on a board hidden from the caller",
    409: "Not returned by this route",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "conversation.post_unlinked",
      entityType: "conversation",
      entityId: params.conversationId,
      payload: { postId: params.postId },
    },
  load: loadProjects,
  handler: async ({ db, params, loaded: projects }) => {
    const conversation = await findConversation(
      db,
      params.conversationId,
      true,
    );
    const post = await findPost(db, params.postId, projects);
    const removed = await db
      .delete(postExternalLinks)
      .where(
        and(
          eq(postExternalLinks.postId, post.id),
          eq(postExternalLinks.integrationType, LINK_TYPE),
          eq(postExternalLinks.externalId, conversation.id),
        ),
      )
      .returning({ id: postExternalLinks.id });
    return { changed: removed.length > 0 };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...createPost)
  .openapi(...sharePost)
  .openapi(...linkedPosts)
  .openapi(...unlinkPost)
  .openapi(...linkedConversations);
