import {
  and,
  asc,
  count as countOf,
  eq,
  inArray,
  isNull,
  sql,
} from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { conversations } from "../../database/quills/schema/conversation";
import { feedbackSignals } from "../../database/quills/schema/feedback-signals";
import { mergeSuggestions } from "../../database/quills/schema/merge-suggestions";
import { posts } from "../../database/quills/schema/posts";
import { verifiedReleases } from "../../database/quills/schema/releases";
import { postStatuses } from "../../database/quills/schema/statuses";
import { tickets } from "../../database/quills/schema/tickets";
import { bothVisible } from "../assistant/suggestions";
import { filterConditions } from "../feedback/post-filters";
import { readable } from "../feedback/signals";
import { loadProjects } from "../feedback/visibility";
import { defineQuillsRoute } from "../framework/define-route";
import { visibleQueue } from "../support/conversation-list";
import { resolveAllowedTeamIds } from "../support/team-scope";
import { statusIn } from "../support/ticket-list";

// The counts of the teammate app navigation (RFC 0004). Each count uses the rule of the list that
// it counts, so a count never includes a row that the caller cannot read in that list.

const count = z.number().int().nonnegative();
// ponytail: the first 100 open statuses; a workspace has far fewer.
const MAX_STATUSES = 100;

const teamCounts = defineQuillsRoute({
  method: "get",
  path: "/reporting/team-counts",
  operationId: "getQuillsTeamCounts",
  summary: "Get the navigation counts of the teammate app",
  description:
    "Returns the badge counts of the teammate app's navigation. Each count follows the rules of the list it counts, so it never includes a row the caller cannot read in that list. Conversations count only open, unarchived conversations with real customers, spam left out, as the inbox counts them. Post counts match `getQuillsPostFilterCounts` without deleted posts, and the open ticket count matches `listQuillsTickets` with `statusCategory=open`. The draft release count covers verified releases waiting for approval. Requires the `quills:read` permission.",
  action: "read",
  callerActions: true,
  load: loadProjects,
  response: z.object({
    myConversations: count.openapi({
      description: "Open conversations assigned to the caller",
      example: 4,
    }),
    unassignedConversations: count.openapi({
      description: "Open conversations assigned to no teammate",
      example: 6,
    }),
    openConversations: count.openapi({
      description: "All open conversations",
      example: 23,
    }),
    queueConversations: count.openapi({
      description: "Open conversations whose customer is waiting for a reply",
      example: 9,
    }),
    openTickets: count.openapi({
      description:
        "Tickets in a status of the `open` category, deleted tickets left out",
      example: 15,
    }),
    pendingDuplicates: count.openapi({
      description:
        "Pending duplicate-post (merge) suggestions whose two posts the caller can see",
      example: 3,
    }),
    pendingSignals: count.openapi({
      description: "Pending feedback signals that the caller can read",
      example: 11,
    }),
    draftReleases: count.openapi({
      description: "Draft verified releases waiting for approval",
      example: 2,
    }),
    postStatuses: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post status ID",
            example: "post_status_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          name: z.string().openapi({
            description: "Status name",
            example: "Under review",
          }),
          color: z.string().openapi({
            description: "Status color as a hex code",
            example: "#f59e0b",
          }),
          count: count.openapi({
            description: "Posts in this status that the caller can see",
            example: 18,
          }),
        }),
      )
      .max(MAX_STATUSES)
      .openapi({
        description:
          "Each status of the `active` category that is not deleted, in status position order, with its post count. At most 100.",
      }),
  }),
  responseDescription: "Counts",
  handler: async ({ db, actor, workspaceId, actions, loaded }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const [queue] = await db
      .select({
        mine: sql<number>`count(*) filter (where ${eq(conversations.assignedAgentPrincipalId, actor.principalId)})::int`,
        unassigned: sql<number>`count(*) filter (where ${isNull(conversations.assignedAgentPrincipalId)})::int`,
        open: sql<number>`count(*)::int`,
        queue: sql<number>`count(*) filter (where ${conversations.waitingSince} is not null)::int`,
      })
      .from(conversations)
      .innerJoin(principal, eq(principal.id, conversations.visitorPrincipalId))
      .where(visibleQueue(actor, allowedTeams));
    const statuses = await db
      .select({
        id: postStatuses.id,
        name: postStatuses.name,
        color: postStatuses.color,
      })
      .from(postStatuses)
      .where(
        and(
          isNull(postStatuses.deletedAt),
          eq(postStatuses.category, "active"),
        ),
      )
      .orderBy(asc(postStatuses.position), asc(postStatuses.id))
      .limit(MAX_STATUSES);
    const perStatus = statuses.length
      ? await db
          .select({ id: posts.statusId, count: countOf() })
          .from(posts)
          .innerJoin(boards, eq(boards.id, posts.boardId))
          .where(
            and(
              filterConditions(db, { showDeleted: "false" }, loaded),
              inArray(
                posts.statusId,
                statuses.map((status) => status.id),
              ),
            ),
          )
          .groupBy(posts.statusId)
      : [];
    const postCount = new Map(perStatus.map((row) => [row.id, row.count]));
    return {
      myConversations: queue?.mine ?? 0,
      unassignedConversations: queue?.unassigned ?? 0,
      openConversations: queue?.open ?? 0,
      queueConversations: queue?.queue ?? 0,
      openTickets: await db.$count(
        tickets,
        and(
          isNull(tickets.deletedAt),
          statusIn(db, "category", "open"),
          allowedTeams
            ? inArray(tickets.assigneeTeamId, allowedTeams)
            : undefined,
        ),
      ),
      pendingDuplicates: await db.$count(
        mergeSuggestions,
        and(eq(mergeSuggestions.status, "pending"), bothVisible(db, loaded)),
      ),
      pendingSignals: await db.$count(
        feedbackSignals,
        and(eq(feedbackSignals.status, "pending"), readable),
      ),
      draftReleases: await db.$count(
        verifiedReleases,
        eq(verifiedReleases.status, "draft"),
      ),
      postStatuses: statuses.map((status) => ({
        ...status,
        count: postCount.get(status.id) ?? 0,
      })),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...teamCounts,
);
