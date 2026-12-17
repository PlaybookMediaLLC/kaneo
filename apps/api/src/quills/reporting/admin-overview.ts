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
  count,
  min,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { principal } from "../../database/quills/schema/auth";
import { apiRouter, pagingNumber, z, type BaseVariables } from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import {
  changelogEntries,
  changelogEntryPosts,
} from "../../database/quills/schema/changelog";
import { conversations } from "../../database/quills/schema/conversation";
import { helpCenterArticles } from "../../database/quills/schema/kb";
import {
  posts,
  postComments,
  postVotes,
} from "../../database/quills/schema/posts";
import {
  statusIncidents,
  statusSubscriptions,
} from "../../database/quills/schema/status";
import { postStatuses } from "../../database/quills/schema/statuses";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { loadProjects, notTest, visiblePost } from "../feedback/visibility";
import { visibleQueue } from "../support/conversation-list";
import { resolveAllowedTeamIds } from "../support/team-scope";
import { adminOverviewResponse } from "./admin-overview-schema";

// The admin home: what waits for the team across support, feedback, changelog, help center and
// status. Feedback rows and counts cover only boards the caller can see; test customers never count.

const LIST = 8;
const week = 7 * 86_400_000;
/** The count and the newest rows of the posts that match `where`. */
async function postList(
  db: Database,
  where: SQL,
  at: typeof posts.createdAt | typeof posts.updatedAt,
  options: { viewer: string; since: Date; offset?: number },
) {
  const { viewer, since, offset = 0 } = options;
  const [summary] = await db
    .select({
      total: count(),
      oldest: min(posts.updatedAt),
      recent: sql<number>`count(*) filter (where ${gte(posts.createdAt, since)})::int`,
    })
    .from(posts)
    .where(where);
  const rows = await db
    .select({
      id: posts.id,
      title: posts.title,
      boardName: boards.name,
      statusName: postStatuses.name,
      at,
      owner: posts.ownerPrincipalId,
      ownerName: principal.displayName,
      updatedAt: posts.updatedAt,
      votesLast7d: db.$count(
        postVotes,
        and(
          eq(postVotes.postId, posts.id),
          gte(postVotes.createdAt, since),
          notTest(postVotes.principalId),
        ),
      ),
      comments: db.$count(
        postComments,
        and(
          eq(postComments.postId, posts.id),
          isNull(postComments.deletedAt),
          eq(postComments.isPrivate, false),
          eq(postComments.moderationState, "published"),
          notTest(postComments.principalId),
        ),
      ),
    })
    .from(posts)
    .leftJoin(principal, eq(principal.id, posts.ownerPrincipalId))
    .innerJoin(boards, eq(boards.id, posts.boardId))
    .innerJoin(postStatuses, eq(postStatuses.id, posts.statusId))
    .where(where)
    .orderBy(desc(at), posts.id)
    .limit(LIST)
    .offset(offset);
  return {
    count: summary!.total,
    oldest: summary!.oldest,
    recent: summary!.recent,
    rows: rows.map(({ owner, ...row }) => ({ ...row, mine: owner === viewer })),
  };
}

const overview = defineQuillsRoute({
  method: "get",
  path: "/reporting/admin-overview",
  operationId: "fetchQuillsAdminOverview",
  summary: "Get the admin overview",
  description:
    "Returns what waits for the team across support, feedback, changelog, help center and status page: visible open conversations waiting for a reply, new posts to review, shipped posts not yet in a changelog entry, the posts with the most votes in the last 7 days, changelog and help center drafts, open incidents and status subscribers. Feedback lists and counts cover only boards the caller can see and leave out merged posts. Test customers are left out everywhere. Requires the `quills:read` permission.",
  action: "read",
  callerActions: true,
  query: z.object({
    announceOffset: pagingNumber(0, 100000, 0).openapi({
      description:
        "Offset into the list of completed posts without changelog entries",
      example: 0,
    }),
  }),
  response: adminOverviewResponse,
  responseDescription: "Admin overview",
  load: loadProjects,
  handler: async ({
    db,
    actor,
    workspaceId,
    actions,
    query,
    loaded: projects,
  }) => {
    const now = new Date();
    const since = new Date(now.getTime() - week);
    const viewer = actor.principalId;

    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const waiting = and(
      visibleQueue(actor, allowedTeams),
      isNotNull(conversations.waitingSince),
    );
    const [waitingTotal] = await db
      .select({ value: count() })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .where(waiting);
    const ownerPrincipal = db
      .select({ id: principal.id, displayName: principal.displayName })
      .from(principal)
      .as("assignee");
    const waitingRows = await db
      .select({
        id: conversations.id,
        subject: conversations.subject,
        customer: principal.displayName,
        assigneeName: ownerPrincipal.displayName,
        preview: conversations.lastMessagePreview,
        priority: conversations.priority,
        waitingSince: conversations.waitingSince,
        assignee: conversations.assignedAgentPrincipalId,
      })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .leftJoin(
        ownerPrincipal,
        eq(ownerPrincipal.id, conversations.assignedAgentPrincipalId),
      )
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
    const empty = { count: 0, rows: [], oldest: null, recent: 0 };
    const review = defaultStatus
      ? await postList(
          db,
          and(livePost, eq(posts.statusId, defaultStatus.id))!,
          posts.createdAt,
          { viewer, since },
        )
      : empty;
    const announce = complete.length
      ? await postList(
          db,
          and(
            livePost,
            inArray(posts.statusId, complete),
            sql`not exists (select 1 from ${changelogEntryPosts} inner join ${changelogEntries} on ${changelogEntries.id} = ${changelogEntryPosts.changelogEntryId} where ${changelogEntryPosts.postId} = ${posts.id} and ${changelogEntries.deletedAt} is null)`,
          )!,
          posts.updatedAt,
          { viewer, since, offset: query.announceOffset },
        )
      : empty;

    const votesLast7d = sql<number>`count(*) filter (where ${gte(postVotes.createdAt, since)})::int`;
    const momentum = await db
      .select({
        postId: posts.id,
        title: posts.title,
        votesLast7d,
        votesPrevious7d: sql<number>`count(*)::int - ${votesLast7d}`,
      })
      .from(posts)
      .innerJoin(
        postVotes,
        and(
          eq(postVotes.postId, posts.id),
          gte(postVotes.createdAt, new Date(now.getTime() - 2 * week)),
          notTest(postVotes.principalId),
        ),
      )
      .where(livePost)
      .groupBy(posts.id, posts.title)
      .having(gt(votesLast7d, 0))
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
        waitingCount: waitingTotal!.value,
        waiting: waitingRows.map((row) => ({
          id: row.id,
          title: row.subject?.trim() || row.preview?.trim() || "Conversation",
          customer: row.customer,
          assigneeName: row.assigneeName,
          preview: row.preview,
          priority: row.priority,
          waitingSince: row.waitingSince,
          mine: row.assignee === viewer,
        })),
      },
      feedback: {
        reviewStatusId: defaultStatus?.id ?? null,
        reviewLast7d: review.recent,
        oldestUnannouncedUpdate: announce.oldest,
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
