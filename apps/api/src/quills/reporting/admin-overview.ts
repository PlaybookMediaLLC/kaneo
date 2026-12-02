import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../database/quills/schema/changelog";
import { conversations } from "../../database/quills/schema/conversation";
import { helpCenterArticles } from "../../database/quills/schema/kb";
import { posts, postVotes } from "../../database/quills/schema/posts";
import {
  statusIncidents,
  statusSubscriptions,
} from "../../database/quills/schema/status";
import { postStatuses } from "../../database/quills/schema/statuses";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { loadProjects, notTest, visiblePost } from "../feedback/visibility";
import { notTestConversation } from "../support/conversation-model";

// The admin home: what waits for the team across support, feedback, changelog, help center and
// status. Feedback rows and counts cover only boards the caller can see; test customers never count.

const LIST = 8;
const postItem = z.object({
  id: z.string().openapi({
    description: "Post ID",
    example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  title: z.string().openapi({
    description: "Post title",
    example: "Export boards to CSV",
  }),
  boardName: z.string().openapi({
    description: "Name of the post's board",
    example: "Feature requests",
  }),
  statusName: z.string().openapi({
    description: "Name of the post's status",
    example: "Open",
  }),
  at: responseTimestamp.openapi({
    description:
      "Sort time in ISO 8601 UTC: when the post was created (`review`) or last updated (`announce`)",
    example: "2026-11-18T14:32:05.000Z",
  }),
  mine: z.boolean().openapi({
    description: "True when the caller owns the post",
  }),
});

/** The count and the newest rows of the posts that match `where`. */
async function postList(
  db: Database,
  where: SQL,
  at: typeof posts.createdAt | typeof posts.updatedAt,
  viewer: string,
) {
  const total = await db.$count(posts, where);
  const rows = await db
    .select({
      id: posts.id,
      title: posts.title,
      boardName: boards.name,
      statusName: postStatuses.name,
      at,
      owner: posts.ownerPrincipalId,
    })
    .from(posts)
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .innerJoin(postStatuses, eq(postStatuses.id, posts.statusId))
    .where(where)
    .orderBy(desc(at), posts.id)
    .limit(LIST);
  return {
    count: total,
    rows: rows.map(({ owner, ...row }) => ({ ...row, mine: owner === viewer })),
  };
}

const overview = defineQuillsRoute({
  method: "get",
  path: "/reporting/admin-overview",
  operationId: "fetchQuillsAdminOverview",
  summary: "Get the admin overview",
  description:
    "Returns what waits for the team across support, feedback, changelog, help center and status page: conversations waiting for a reply, new posts to review, shipped posts not yet in a changelog entry, the posts with the most votes in the last 7 days, changelog and help center drafts, open incidents and status subscribers. Feedback lists and counts cover only boards the caller can see and leave out merged posts. Test customers are left out everywhere. Requires the `quills:read` permission.",
  action: "read",
  response: z.object({
    support: z
      .object({
        waitingCount: z.number().openapi({
          description:
            "Conversations that are not closed and whose customer is waiting for a reply",
          example: 7,
        }),
        waiting: z
          .array(
            z.object({
              id: z.string().openapi({
                description: "Conversation ID",
                example: "conversation_01jd3k8m2q5r7t9v1w3x5y7z9b",
              }),
              title: z.string().openapi({
                description:
                  "Conversation subject, else the last message preview, else `Conversation`",
                example: "Can't log in after password reset",
              }),
              priority: z.string().openapi({
                description:
                  "Triage priority: `none`, `low`, `medium`, `high` or `urgent`",
                example: "high",
              }),
              waitingSince: nullableResponseTimestamp.openapi({
                description:
                  "When the customer started waiting for a reply, in ISO 8601 UTC",
                example: "2026-11-20T07:45:00.000Z",
              }),
              mine: z.boolean().openapi({
                description:
                  "True when the conversation is assigned to the caller",
              }),
            }),
          )
          .openapi({
            description: "Up to 8 waiting conversations, longest waiting first",
          }),
      })
      .openapi({ description: "Support inbox" }),
    feedback: z
      .object({
        reviewCount: z.number().openapi({
          description:
            "Posts in the workspace's default status, where new posts start",
          example: 12,
        }),
        completeCount: z.number().openapi({
          description:
            "Posts in a `complete` status that no changelog entry links yet",
          example: 4,
        }),
        review: z.array(postItem).openapi({
          description:
            "Up to 8 posts in the default status, newest first. Empty when the workspace has no default status.",
        }),
        announce: z.array(postItem).openapi({
          description:
            "Up to 8 shipped posts not linked to any changelog entry, most recently updated first",
        }),
      })
      .openapi({ description: "Feedback waiting for review or announcement" }),
    momentum: z
      .array(
        z.object({
          postId: z.string().openapi({
            description: "Post ID",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9c",
          }),
          title: z.string().openapi({
            description: "Post title",
            example: "Dark mode for the dashboard",
          }),
          votesLast7d: z.number().openapi({
            description: "Votes cast on the post in the last 7 days",
            example: 19,
          }),
        }),
      )
      .openapi({
        description:
          "Up to 3 posts with the most votes in the last 7 days. Posts with no votes in that time are left out.",
      }),
    changelog: z
      .object({
        drafts: z
          .array(
            z.object({
              id: z.string().openapi({
                description: "Changelog entry ID",
                example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9d",
              }),
              title: z.string().openapi({
                description: "Entry title",
                example: "November improvements",
              }),
              status: z.enum(["draft", "scheduled"]).openapi({
                description:
                  "`draft`: no publish time set. `scheduled`: set to publish at a future `publishedAt`.",
              }),
              publishedAt: nullableResponseTimestamp.openapi({
                description:
                  "Scheduled publish time in ISO 8601 UTC. Null for a draft.",
                example: "2026-12-02T15:00:00.000Z",
              }),
            }),
          )
          .openapi({
            description:
              "Up to 2 unpublished or scheduled entries, most recently updated first",
          }),
      })
      .openapi({ description: "Changelog drafts" }),
    helpCenter: z
      .object({
        draftCount: z.number().openapi({
          description: "Unpublished help center articles",
          example: 5,
        }),
        drafts: z
          .array(
            z.object({
              id: z.string().openapi({
                description: "Article ID",
                example: "article_01jd3k8m2q5r7t9v1w3x5y7z9e",
              }),
              title: z.string().openapi({
                description: "Article title",
                example: "Setting up single sign-on",
              }),
            }),
          )
          .openapi({
            description:
              "Up to 2 unpublished articles, most recently updated first",
          }),
      })
      .openapi({ description: "Help center drafts" }),
    status: z
      .object({
        openIncidentCount: z.number().openapi({
          description:
            "Unresolved incidents on the status page. Scheduled maintenance is not counted.",
          example: 1,
        }),
        subscriberCount: z.number().openapi({
          description: "Active status page subscribers",
          example: 240,
        }),
      })
      .openapi({ description: "Status page" }),
  }),
  responseDescription: "Admin overview",
  load: loadProjects,
  handler: async ({ db, actor, loaded: projects }) => {
    const now = new Date();
    const viewer = actor.principalId;

    const waiting = and(
      notTestConversation,
      isNotNull(conversations.waitingSince),
      ne(conversations.status, "closed"),
    );
    const waitingTotal = await db.$count(conversations, waiting);
    const waitingRows = await db
      .select({
        id: conversations.id,
        subject: conversations.subject,
        preview: conversations.lastMessagePreview,
        priority: conversations.priority,
        waitingSince: conversations.waitingSince,
        assignee: conversations.assignedAgentPrincipalId,
      })
      .from(conversations)
      .where(waiting)
      .orderBy(
        asc(conversations.waitingSince),
        desc(conversations.lastMessageAt),
      )
      .limit(LIST);

    const livePost = and(visiblePost(projects), isNull(posts.canonicalPostId))!;
    const statuses = await db
      .select({
        id: postStatuses.id,
        category: postStatuses.category,
        isDefault: postStatuses.isDefault,
      })
      .from(postStatuses)
      .where(isNull(postStatuses.deletedAt));
    const defaultStatus = statuses.find((s) => s.isDefault);
    const complete = statuses
      .filter((s) => s.category === "complete")
      .map((s) => s.id);
    const empty = { count: 0, rows: [] };
    const review = defaultStatus
      ? await postList(
          db,
          and(livePost, eq(posts.statusId, defaultStatus.id))!,
          posts.createdAt,
          viewer,
        )
      : empty;
    const announce = complete.length
      ? await postList(
          db,
          and(
            livePost,
            inArray(posts.statusId, complete),
            sql`not exists (select 1 from ${changelogEntryPosts} where ${changelogEntryPosts.postId} = ${posts.id})`,
          )!,
          posts.updatedAt,
          viewer,
        )
      : empty;

    const votesLast7d = sql<number>`count(${postVotes.id})::int`;
    const momentum = await db
      .select({ postId: posts.id, title: posts.title, votesLast7d })
      .from(posts)
      .innerJoin(
        postVotes,
        and(
          eq(postVotes.postId, posts.id),
          gte(postVotes.createdAt, new Date(now.getTime() - 7 * 86_400_000)),
          notTest(postVotes.principalId),
        ),
      )
      .where(livePost)
      .groupBy(posts.id, posts.title)
      .orderBy(desc(votesLast7d), posts.id)
      .limit(3);

    const drafts = await db
      .select({
        id: changelogEntries.id,
        title: changelogEntries.title,
        publishedAt: changelogEntries.publishedAt,
      })
      .from(changelogEntries)
      .where(
        and(
          isNull(changelogEntries.deletedAt),
          or(
            isNull(changelogEntries.publishedAt),
            gt(changelogEntries.publishedAt, now),
          ),
        ),
      )
      .orderBy(desc(changelogEntries.updatedAt), changelogEntries.id)
      .limit(2);

    const articleDraft = and(
      isNull(helpCenterArticles.deletedAt),
      isNull(helpCenterArticles.publishedAt),
    );
    const articleTotal = await db.$count(helpCenterArticles, articleDraft);
    const articles = await db
      .select({ id: helpCenterArticles.id, title: helpCenterArticles.title })
      .from(helpCenterArticles)
      .where(articleDraft)
      .orderBy(desc(helpCenterArticles.updatedAt), helpCenterArticles.id)
      .limit(2);

    const incidents = await db.$count(
      statusIncidents,
      and(
        eq(statusIncidents.kind, "incident"),
        isNull(statusIncidents.resolvedAt),
        isNull(statusIncidents.deletedAt),
      ),
    );
    const subscribers = await db.$count(
      statusSubscriptions,
      and(
        isNull(statusSubscriptions.unsubscribedAt),
        notTest(statusSubscriptions.principalId),
      ),
    );

    return {
      support: {
        waitingCount: waitingTotal,
        waiting: waitingRows.map((row) => ({
          id: row.id,
          title: row.subject?.trim() || row.preview?.trim() || "Conversation",
          priority: row.priority,
          waitingSince: row.waitingSince,
          mine: row.assignee === viewer,
        })),
      },
      feedback: {
        reviewCount: review.count,
        completeCount: announce.count,
        review: review.rows,
        announce: announce.rows,
      },
      momentum,
      changelog: {
        drafts: drafts.map((row) => ({
          ...row,
          status: row.publishedAt ? ("scheduled" as const) : ("draft" as const),
        })),
      },
      helpCenter: { draftCount: articleTotal, drafts: articles },
      status: {
        openIncidentCount: incidents,
        subscriberCount: subscribers,
      },
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...overview,
);
