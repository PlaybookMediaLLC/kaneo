import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { companies } from "../../database/quills/schema/companies";
import { postTasks } from "../../database/quills/schema/platform-links";
import { posts, postVotes } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { defineQuillsRoute } from "../framework/define-route";
import { taskProjectId } from "../framework/platform-reads";
import { seesRevenue } from "./schemas";
import { loadProjects, visiblePost } from "./visibility";

// Task customer context (#305): surfaces linked feedback posts, unique requesters, and
// companies for a task. Enforces BOTH Kaneo project read access (private projects return
// 403 to non-members via the route `project:` guard) AND quills:read, and strictly gates MRR/revenue behind quills:view_revenue.

const getTaskCustomerContext = defineQuillsRoute({
  method: "get",
  path: "/tasks/{taskId}/customer-context",
  operationId: "getQuillsTaskCustomerContext",
  summary: "Get customer demand context for a task",
  description: [
    "Returns the customer demand behind a task: the feedback posts linked to it (up to the first 100 links), the customers who voted for them or for posts merged into them, and those customers' companies. Only posts the caller can see count, and test customers are left out. Requesters carry no email addresses.",
    "Requires the `quills:read` permission and read access to the task's project; a private project the caller is not a member of answers 403. Revenue fields are null without the `quills:view_revenue` permission.",
  ].join("\n\n"),
  action: "read",
  native: { project: ["read"] },
  callerActions: true,
  params: z.object({
    taskId: z.string().trim().min(1).max(200).openapi({
      description: "ID of the task",
      example: "tz4a98xxat96iws9zmbrgj3a",
    }),
  }),
  project: ({ params, workspaceId }) =>
    taskProjectId(workspaceId, params.taskId),
  load: async (ctx) => ({
    projects: await loadProjects(ctx),
  }),
  response: z.object({
    taskId: z.string().openapi({
      description: "ID of the task",
      example: "tz4a98xxat96iws9zmbrgj3a",
    }),
    summary: z
      .object({
        totalLinkedPosts: z.number().openapi({
          description: "Linked posts the caller can see",
          example: 3,
        }),
        totalVotes: z.number().openapi({
          description: "Sum of the vote counts of those posts",
          example: 48,
        }),
        uniqueRequesters: z.number().openapi({
          description:
            "Distinct customers who voted for the posts or for posts merged into them",
          example: 41,
        }),
        uniqueCompanies: z.number().openapi({
          description: "Distinct companies of those customers",
          example: 12,
        }),
        totalMrrCents: z.number().nullable().openapi({
          description:
            "Sum of those companies' monthly recurring revenue, in cents. Null without the quills:view_revenue permission.",
          example: 1250000,
        }),
      })
      .openapi({ description: "Totals across the linked posts" }),
    linkedPosts: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Post ID",
            example: "post_01jd3k8m2q5r7t9v1w3x5y7z9a",
          }),
          title: z.string().openapi({
            description: "Post title",
            example: "Export boards to CSV",
          }),
          boardId: z.string().openapi({
            description: "ID of the post's board",
            example: "board_01jd3k8m2q5r7t9v1w3x5y7z9b",
          }),
          boardName: z.string().openapi({
            description: "Name of the post's board",
            example: "Feature requests",
          }),
          statusName: z.string().nullable().openapi({
            description: "Name of the post's status. Null when it has none.",
            example: "Planned",
          }),
          voteCount: z.number().openapi({
            description: "Post's vote count",
            example: 31,
          }),
        }),
      )
      .openapi({ description: "Linked posts the caller can see" }),
    requesters: z
      .array(
        z.object({
          principalId: z.string().openapi({
            description: "Customer's principal ID",
            example: "principal_01jd3k8m2q5r7t9v1w3x5y7z9c",
          }),
          displayName: z.string().nullable().openapi({
            description:
              "Customer's display name. Null for anonymous voters or when unknown.",
            example: "Priya Shah",
          }),
          companyId: z.string().nullable().openapi({
            description: "ID of the customer's company. Null when none.",
            example: "company_01jd3k8m2q5r7t9v1w3x5y7z9d",
          }),
          companyName: z.string().nullable().openapi({
            description: "Name of the customer's company. Null when none.",
            example: "Northwind Labs",
          }),
          importance: z.string().nullable().openapi({
            description:
              "Importance the customer gave one of their votes: `nice`, `important` or `critical`. Null when not given.",
            example: "important",
          }),
        }),
      )
      .openapi({
        description: "Each customer who voted, once, test customers left out",
      }),
    companies: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "Company ID",
            example: "company_01jd3k8m2q5r7t9v1w3x5y7z9d",
          }),
          name: z.string().openapi({
            description: "Company name",
            example: "Northwind Labs",
          }),
          plan: z.string().nullable().openapi({
            description: "Company's plan name. Null when not set.",
            example: "Enterprise",
          }),
          churnRisk: z.boolean().openapi({
            description: "True when the company is flagged as a churn risk",
          }),
          requesterCount: z.number().openapi({
            description: "Requesters from this company",
            example: 4,
          }),
          mrrCents: z.number().nullable().openapi({
            description:
              "Company's monthly recurring revenue in cents. Null without the quills:view_revenue permission, or when not set.",
            example: 450000,
          }),
        }),
      )
      .openapi({
        description: "Requesters' companies, most requesters first",
      }),
  }),
  responseDescription: "Customer demand context for the task",
  errors: { 404: "No task with this ID in the workspace" },
  handler: async ({ db, params, loaded, actions }) => {
    const withRevenue = seesRevenue(actions);
    const links = await db
      .select({ postId: postTasks.postId })
      .from(postTasks)
      .where(eq(postTasks.taskId, params.taskId))
      .orderBy(asc(postTasks.createdAt))
      .limit(100);

    const linkedPostIds = links.map((l) => l.postId);
    if (!linkedPostIds.length) {
      return {
        taskId: params.taskId,
        summary: {
          totalLinkedPosts: 0,
          totalVotes: 0,
          uniqueRequesters: 0,
          uniqueCompanies: 0,
          totalMrrCents: withRevenue ? 0 : null,
        },
        linkedPosts: [],
        requesters: [],
        companies: [],
      };
    }

    const visiblePosts = await db
      .select({
        id: posts.id,
        title: posts.title,
        boardId: posts.boardId,
        boardName: boards.name,
        statusName: postStatuses.name,
        voteCount: posts.voteCount,
        authorPrincipalId: posts.principalId,
      })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
      .where(
        and(inArray(posts.id, linkedPostIds), visiblePost(loaded.projects)),
      );

    const postIds = visiblePosts.map((p) => p.id);
    if (!postIds.length) {
      return {
        taskId: params.taskId,
        summary: {
          totalLinkedPosts: 0,
          totalVotes: 0,
          uniqueRequesters: 0,
          uniqueCompanies: 0,
          totalMrrCents: withRevenue ? 0 : null,
        },
        linkedPosts: [],
        requesters: [],
        companies: [],
      };
    }

    // Include visible merged-in child posts' votes as well (never leaking private-project child boards).
    const mergedPosts = await db
      .select({ id: posts.id })
      .from(posts)
      .innerJoin(boards, eq(boards.id, posts.boardId))
      .where(
        and(
          visiblePost(loaded.projects),
          or(
            inArray(posts.id, postIds),
            inArray(posts.canonicalPostId, postIds),
          ),
        ),
      );
    const allPostIds = mergedPosts.map((p) => p.id);

    const voterRows = await db
      .select({
        principalId: principal.id,
        displayName: principal.displayName,
        principalType: principal.type,
        companyId: companies.id,
        companyName: companies.name,
        companyPlan: companies.plan,
        companyChurnRisk: companies.churnRisk,
        companyMrrCents: companies.mrrCents,
        importance: postVotes.importance,
      })
      .from(postVotes)
      .innerJoin(principal, eq(principal.id, postVotes.principalId))
      .leftJoin(companies, eq(companies.id, principal.companyId))
      .where(
        and(
          inArray(postVotes.postId, allPostIds),
          isNull(principal.testOwnerPrincipalId),
        ),
      );

    const requesterMap = new Map<
      string,
      {
        principalId: string;
        displayName: string | null;
        companyId: string | null;
        companyName: string | null;
        importance: string | null;
      }
    >();
    const companyMap = new Map<
      string,
      {
        id: string;
        name: string;
        plan: string | null;
        churnRisk: boolean;
        requesters: Set<string>;
        mrrCents: number | null;
      }
    >();

    for (const row of voterRows) {
      if (!requesterMap.has(row.principalId)) {
        requesterMap.set(row.principalId, {
          principalId: row.principalId,
          displayName:
            row.principalType === "anonymous" ? null : row.displayName,
          companyId: row.companyId,
          companyName: row.companyName,
          importance: row.importance,
        });
      }
      if (row.companyId && row.companyName) {
        const comp = companyMap.get(row.companyId) ?? {
          id: row.companyId,
          name: row.companyName,
          plan: row.companyPlan,
          churnRisk: Boolean(row.companyChurnRisk),
          requesters: new Set<string>(),
          mrrCents: row.companyMrrCents,
        };
        comp.requesters.add(row.principalId);
        companyMap.set(row.companyId, comp);
      }
    }

    const companyList = [...companyMap.values()]
      .sort((a, b) => b.requesters.size - a.requesters.size)
      .map((c) => ({
        id: c.id,
        name: c.name,
        plan: c.plan,
        churnRisk: c.churnRisk,
        requesterCount: c.requesters.size,
        mrrCents: withRevenue ? c.mrrCents : null,
      }));

    const totalMrrCents = withRevenue
      ? [...companyMap.values()].reduce((sum, c) => sum + (c.mrrCents ?? 0), 0)
      : null;

    return {
      taskId: params.taskId,
      summary: {
        totalLinkedPosts: visiblePosts.length,
        totalVotes: visiblePosts.reduce((sum, p) => sum + p.voteCount, 0),
        uniqueRequesters: requesterMap.size,
        uniqueCompanies: companyList.length,
        totalMrrCents,
      },
      linkedPosts: visiblePosts.map(
        ({ authorPrincipalId: _, ...post }) => post,
      ),
      requesters: [...requesterMap.values()],
      companies: companyList,
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...getTaskCustomerContext,
);
