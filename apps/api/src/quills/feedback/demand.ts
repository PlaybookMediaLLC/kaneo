import {
  aliasedTable,
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  notInArray,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import type { PostId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { companies } from "../../database/quills/schema/companies";
import { posts, postVotes } from "../../database/quills/schema/posts";
import { segments, userSegments } from "../../database/quills/schema/segments";
import { postStatuses } from "../../database/quills/schema/statuses";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import type { Sort } from "./post-filters";
import { seesRevenue } from "./schemas";
import { boardVisible, findPost, loadProjects, notTest } from "./visibility";

// Who asks for a post (RFC 0003, D3, feature 7): voters, their companies and revenue, segments and
// importance, computed at read time. The counted votes are the ones the vote count is made of: on
// the post and on live posts merged into it. Votes on boards that the caller cannot see and votes
// of test customers are left out. A company's revenue counts once per post.

const voted = aliasedTable(posts, "voted_post");

/** The counted votes of each target post, with the target as `postId`. Targets are unmerged posts. */
function countedVotes(
  db: Database,
  targets: PostId[] | SQLWrapper,
  projects: string[],
) {
  return db.$with("counted").as(
    db
      .select({
        postId:
          sql`case when ${inArray(voted.id, targets)} then ${voted.id} else ${voted.canonicalPostId} end`
            .mapWith(voted.id)
            .as("post_id"),
        principalId: postVotes.principalId,
        importance: postVotes.importance,
        companyId: principal.companyId,
      })
      .from(postVotes)
      .innerJoin(voted, eq(voted.id, postVotes.postId))
      .innerJoin(boards, eq(boards.id, voted.boardId))
      .innerJoin(principal, eq(principal.id, postVotes.principalId))
      .where(
        and(
          or(
            inArray(voted.id, targets),
            and(
              inArray(voted.canonicalPostId, targets),
              isNull(voted.deletedAt),
            ),
          ),
          boardVisible(projects),
          isNull(principal.testOwnerPrincipalId),
        ),
      ),
  );
}

export const demandSchema = z.object({
  voters: z.number().openapi({
    description:
      "Number of distinct people who voted on the post or on live posts merged into it, without test customers and votes on boards the caller cannot see",
    example: 37,
  }),
  companies: z
    .number()
    .openapi({ description: "Distinct voter companies", example: 12 }),
  mrrCents: z.number().nullable().openapi({
    description:
      "The monthly revenue of the voters' companies, in cents. Each company counts once. Null without the quills:view_revenue permission.",
    example: 1250000,
  }),
  importance: z
    .object({
      nice: z.number().openapi({
        description: "Voters who marked the post as nice to have",
        example: 20,
      }),
      important: z.number().openapi({
        description: "Voters who marked the post as important",
        example: 12,
      }),
      critical: z.number().openapi({
        description: "Voters who marked the post as critical",
        example: 5,
      }),
    })
    .openapi({
      description:
        "Number of voters per importance they gave. Voters who gave none are counted only in `voters`.",
    }),
});
type Demand = z.output<typeof demandSchema>;

/**
 * The demand of each target post. A post without counted votes reads as zeros. Without `revenue`
 * (quills:view_revenue), the revenue reads as null.
 */
export async function demandOf(
  db: Database,
  targets: PostId[],
  projects: string[],
  withRevenue: boolean,
) {
  const found = new Map<string, Demand>();
  const of = (id: string): Demand => {
    const demand = found.get(id) ?? {
      voters: 0,
      companies: 0,
      mrrCents: 0,
      importance: { nice: 0, important: 0, critical: 0 },
    };
    return withRevenue ? demand : { ...demand, mrrCents: null };
  };
  if (!targets.length) return of;
  const counted = countedVotes(db, targets, projects);
  const people = (importance?: "nice" | "important" | "critical") =>
    importance
      ? sql<number>`(count(distinct ${counted.principalId}) filter (where ${counted.importance} = ${importance}))::int`
      : sql<number>`count(distinct ${counted.principalId})::int`;
  const voters = db
    .select({
      postId: sql<PostId>`${counted.postId}`
        .mapWith(voted.id)
        .as("voter_post_id"),
      voters: people().as("voters"),
      nice: people("nice").as("nice"),
      important: people("important").as("important"),
      critical: people("critical").as("critical"),
    })
    .from(counted)
    .groupBy(counted.postId)
    .as("voters");
  const pairs = db
    .selectDistinct({ postId: counted.postId, companyId: counted.companyId })
    .from(counted)
    .as("pairs");
  const companyStats = db
    .select({
      postId: sql<PostId>`${pairs.postId}`.as("company_post_id"),
      companies: sql<number>`count(*)::int`.as("companies"),
      mrrCents: sql<number>`coalesce(sum(${companies.mrrCents}), 0)::float8`.as(
        "mrr_cents",
      ),
    })
    .from(pairs)
    .innerJoin(companies, eq(companies.id, pairs.companyId))
    .groupBy(pairs.postId)
    .as("company_stats");
  const rows = await db
    .with(counted)
    .select({
      postId: voters.postId,
      voters: voters.voters,
      nice: voters.nice,
      important: voters.important,
      critical: voters.critical,
      companies: sql<number>`coalesce(${companyStats.companies}, 0)::int`,
      mrrCents: sql<number>`coalesce(${companyStats.mrrCents}, 0)::float8`,
    })
    .from(voters)
    .leftJoin(companyStats, eq(companyStats.postId, voters.postId));
  for (const row of rows) {
    found.set(row.postId, {
      voters: row.voters,
      companies: row.companies,
      mrrCents: row.mrrCents,
      importance: {
        nice: row.nice,
        important: row.important,
        critical: row.critical,
      },
    });
  }
  return of;
}

/**
 * The revenue of the companies whose people vote on the posts row that `target` names, as SQL,
 * so a list can sort by it. The same counted votes as `demandOf`.
 */
export const mrrOf = (db: Database, target: SQL, projects: string[]) =>
  sql`(select coalesce(sum(${companies.mrrCents}), 0) from ${companies} where ${inArray(
    companies.id,
    db
      .select({ id: principal.companyId })
      .from(postVotes)
      .innerJoin(voted, eq(voted.id, postVotes.postId))
      .innerJoin(boards, eq(boards.id, voted.boardId))
      .innerJoin(principal, eq(principal.id, postVotes.principalId))
      .where(
        and(
          or(
            sql`${voted.id} = ${target}`,
            and(
              sql`${voted.canonicalPostId} = ${target}`,
              isNull(voted.deletedAt),
            ),
          ),
          boardVisible(projects),
          isNull(principal.testOwnerPrincipalId),
        ),
      ),
  )})`;

/**
 * Posts with a counted vote, as `demandOf` counts them, from a person in one of `segmentIds` (#79).
 * Deleted segments match nothing.
 */
export const votedFromSegments = (
  db: Database,
  segmentIds: string[],
  projects: string[],
) =>
  sql`exists (${db
    .select({ one: sql`1` })
    .from(postVotes)
    .innerJoin(voted, eq(voted.id, postVotes.postId))
    .innerJoin(boards, eq(boards.id, voted.boardId))
    .innerJoin(principal, eq(principal.id, postVotes.principalId))
    .innerJoin(
      userSegments,
      eq(userSegments.principalId, postVotes.principalId),
    )
    .innerJoin(segments, eq(segments.id, userSegments.segmentId))
    .where(
      and(
        or(
          sql`${voted.id} = ${posts}.id`,
          and(
            sql`${voted.canonicalPostId} = ${posts}.id`,
            isNull(voted.deletedAt),
          ),
        ),
        boardVisible(projects),
        isNull(principal.testOwnerPrincipalId),
        inArray(userSegments.segmentId, segmentIds as never[]),
        isNull(segments.deletedAt),
      ),
    )})`;

/**
 * The teammate list order by voter revenue, highest first.
 * ponytail: computes the revenue of every listed post per request; store a rollup if lists grow slow.
 */
export function mrrSort(db: Database, projects: string[]): Sort {
  const mrr = mrrOf(db, sql`${posts}.id`, projects);
  return {
    order: [desc(mrr), desc(posts.createdAt), desc(posts.id)],
    key: sql`(${mrr}, ${posts.createdAt}, ${posts.id}) <`,
    cursor: sql`${mrrOf(db, sql`cursor_post.id`, projects)}, cursor_post.created_at, cursor_post.id`,
  };
}

const getDemand = defineQuillsRoute({
  method: "get",
  path: "/posts/{postId}/demand",
  operationId: "getQuillsPostDemand",
  summary: "Get the demand for a post",
  description:
    "Gets who asks for a post: voters, their companies and revenue (null without quills:view_revenue), the five segments with the most voters, and the importance that voters gave. Votes on live posts merged into it count too. For a merged post: the demand of the post it was merged into. Votes on boards that the caller cannot see and test customers' votes are left out. Computed at read time. Requires the `quills:read` permission; revenue also needs `quills:view_revenue`.",
  action: "read",
  callerActions: true,
  params: z.object({
    postId: flexibleToTypeIdSchema("post").openapi({
      description: "Post ID",
      example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
    }),
  }),
  response: demandSchema.extend({
    postId: z.string().openapi({
      description:
        "ID of the requested post. For a merged post, the counts are those of the post it was merged into.",
      example: "post_03m8n0q4s6v9w1x3y5z7a9b2c4",
    }),
    segments: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Segment ID",
            example: "segment_05p0q2s6v8x1y3z5a7b9c1d4e6",
          }),
          name: z.string().openapi({
            description: "Segment name",
            example: "Enterprise",
          }),
          voters: z.number().openapi({
            description: "Number of the post's voters in this segment",
            example: 9,
          }),
        }),
      )
      .openapi({
        description:
          "Up to five live segments with the most voters, most voters first, then by name",
      }),
  }),
  responseDescription: "Demand",
  errors: {
    404: "Post not found, deleted, or on a board the caller cannot see",
  },
  load: loadProjects,
  handler: async ({ db, params, loaded: projects, actions }) => {
    const post = await findPost(db, params.postId, projects);
    const target = post.canonicalPostId ?? post.id;
    const counted = countedVotes(db, [target], projects);
    const voters = sql<number>`count(distinct ${counted.principalId})::int`;
    const top = await db
      .with(counted)
      .select({ id: segments.id, name: segments.name, voters })
      .from(counted)
      .innerJoin(
        userSegments,
        eq(userSegments.principalId, counted.principalId),
      )
      .innerJoin(segments, eq(segments.id, userSegments.segmentId))
      .where(isNull(segments.deletedAt))
      .groupBy(segments.id, segments.name)
      .orderBy(desc(voters), asc(segments.name), asc(segments.id))
      .limit(5);
    return {
      postId: post.id,
      ...(await demandOf(db, [target], projects, seesRevenue(actions)))(target),
      segments: top,
    };
  },
});

const revenueAtRisk = defineQuillsRoute({
  method: "get",
  path: "/feedback/revenue-at-risk",
  operationId: "getQuillsRevenueAtRisk",
  summary: "Sum the revenue of companies with a critical vote on an open post",
  description:
    "Sums the monthly revenue of the companies whose people gave a `critical` vote on an open post. An open post is live, not merged and has no complete or closed status. Votes count as in getQuillsPostDemand, on boards that the caller can see and without test customers. Each company counts once. Requires the `quills:read` and `quills:view_revenue` permissions.",
  action: "read",
  alsoRequires: ["view_revenue"],
  response: z.object({
    companies: z.number().openapi({
      description:
        "Number of distinct companies with at least one critical vote on an open post",
      example: 4,
    }),
    mrrCents: z.number().openapi({
      description: "Monthly revenue in cents",
      example: 860000,
    }),
  }),
  responseDescription: "Revenue at risk",
  load: loadProjects,
  handler: async ({ db, loaded: projects }) => {
    const open = db
      .select({ id: posts.id })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
      .where(
        and(
          isNull(posts.deletedAt),
          isNull(posts.canonicalPostId),
          notTest(posts.principalId),
          boardVisible(projects),
          or(
            isNull(posts.statusId),
            notInArray(postStatuses.category, ["complete", "closed"]),
          ),
        ),
      );
    const counted = countedVotes(db, open, projects);
    const critical = db
      .selectDistinct({ companyId: counted.companyId })
      .from(counted)
      .where(eq(counted.importance, "critical"))
      .as("critical");
    const [row] = await db
      .with(counted)
      .select({
        companies: sql<number>`count(*)::int`,
        mrrCents: sql<number>`coalesce(sum(${companies.mrrCents}), 0)::float8`,
      })
      .from(critical)
      .innerJoin(companies, eq(companies.id, critical.companyId));
    return row ?? { companies: 0, mrrCents: 0 };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getDemand)
  .openapi(...revenueAtRisk);
