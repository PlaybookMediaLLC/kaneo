import { and, desc, eq, inArray, isNull, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { boards } from "../../database/quills/schema/boards";
import { posts } from "../../database/quills/schema/posts";
import {
  RELEASE_SOURCES,
  VERIFIED_RELEASE_STATUSES,
  verifiedReleases,
} from "../../database/quills/schema/releases";
import { tickets } from "../../database/quills/schema/tickets";
import { defineQuillsRoute } from "../framework/define-route";
import {
  assertAccessibleTaskIds,
  linkedTasks,
} from "../framework/platform-reads";
import { publicReleasePostFilter } from "../integrations/work-item-graph";
import { resolveAllowedTeamIds } from "../support/team-scope";
import { createVerifiedReleaseDraft } from "./create-draft";
import { approveAndShipRelease } from "./draft-and-ship";
import {
  hydrateVerifiedRelease,
  scopeReleaseListIds,
  summarizeReleases,
} from "./hydrate";

const count = z.number().int().nonnegative();

const verifiedReleaseSchema = z.object({
  id: z.string(),
  version: z.string(),
  title: z.string(),
  source: z.enum(RELEASE_SOURCES),
  externalUrl: z.string().nullable(),
  commitSha: z.string().nullable(),
  taskIds: z.array(z.string()),
  postIds: z.array(z.string()),
  ticketIds: z.array(z.string()),
  changelogEntryId: z.string().nullable(),
  status: z.enum(VERIFIED_RELEASE_STATUSES),
  verifiedAt: responseTimestamp,
  approvedAt: nullableResponseTimestamp,
  shippedAt: nullableResponseTimestamp,
  createdAt: responseTimestamp,
});

const releaseListItemSchema = verifiedReleaseSchema.extend({
  postCount: count,
  ticketCount: count,
  taskCount: count,
  notifiedCount: count,
});

const hydratedReleaseSchema = z.object({
  release: verifiedReleaseSchema,
  changelog: z
    .object({
      id: z.string(),
      title: z.string(),
      content: z.string(),
      publishedAt: nullableResponseTimestamp,
    })
    .nullable(),
  posts: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      boardName: z.string(),
      statusId: z.string().nullable(),
    }),
  ),
  tickets: z.array(
    z.object({
      id: z.string(),
      number: z.number().int(),
      title: z.string(),
      statusId: z.string().nullable(),
    }),
  ),
  tasks: z.array(
    z.object({
      taskId: z.string(),
      title: z.string(),
      key: z.string().nullable(),
      projectId: z.string(),
      columnName: z.string().nullable(),
      columnColor: z.string().nullable(),
      done: z.boolean(),
      assigneeName: z.string().nullable(),
    }),
  ),
  hiddenTaskCount: count,
  pendingRequesterCount: count,
  notifiedCount: count,
});

const listReleases = defineQuillsRoute({
  method: "get",
  path: "/releases",
  operationId: "listQuillsVerifiedReleases",
  summary: "List verified releases and their approval/shipped status",
  action: "read",
  callerActions: true,
  query: z.object({
    status: z.enum(VERIFIED_RELEASE_STATUSES).optional(),
    version: z.string().trim().min(1).max(120).optional(),
  }),
  response: z.object({
    items: z.array(releaseListItemSchema),
    summary: z.object({
      total: count,
      draft: count,
      shipped: count,
    }),
  }),
  responseDescription: "Verified releases for this workspace",
  handler: async ({ db, actor, actions, query }) => {
    const conditions: SQL[] = [];
    if (query.status)
      conditions.push(eq(verifiedReleases.status, query.status));
    if (query.version)
      conditions.push(eq(verifiedReleases.version, query.version));
    const rows = await db
      .select()
      .from(verifiedReleases)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(verifiedReleases.verifiedAt), desc(verifiedReleases.id))
      .limit(50);
    const [
      { summary, notifiedByRelease },
      { visiblePostSet, visibleTicketSet },
    ] = await Promise.all([
      summarizeReleases(
        db,
        rows.map((r) => r.id),
      ),
      scopeReleaseListIds(db, actor, actions, rows),
    ]);
    return {
      items: rows.map((row) => {
        const postIds = row.postIds.filter((id) => visiblePostSet.has(id));
        const ticketIds = row.ticketIds.filter((id) =>
          visibleTicketSet.has(id),
        );
        return {
          ...row,
          postIds,
          ticketIds,
          postCount: postIds.length,
          ticketCount: ticketIds.length,
          taskCount: row.taskIds.length,
          notifiedCount: notifiedByRelease.get(row.id) ?? 0,
        };
      }),
      summary,
    };
  },
  after: async (result, { workspaceId, userId }) => {
    const allTaskIds = [
      ...new Set(result.items.flatMap((item) => item.taskIds)),
    ];
    if (!allTaskIds.length) return result;
    const resolved = await linkedTasks(workspaceId, userId, allTaskIds);
    const visibleTaskSet = new Set(resolved.items.map((item) => item.taskId));
    return {
      ...result,
      items: result.items.map((item) => {
        const taskIds = item.taskIds.filter((id) => visibleTaskSet.has(id));
        return {
          ...item,
          taskIds,
          taskCount: taskIds.length,
        };
      }),
    };
  },
});

const getRelease = defineQuillsRoute({
  method: "get",
  path: "/releases/{releaseId}",
  operationId: "getQuillsVerifiedRelease",
  summary:
    "Get a verified release with hydrated changelog, posts, tickets and tasks",
  action: "read",
  callerActions: true,
  params: z.object({
    releaseId: flexibleToTypeIdSchema("verified_release"),
  }),
  response: hydratedReleaseSchema,
  responseDescription: "Hydrated verified release detail",
  errors: {
    404: "Verified release not found",
  },
  handler: async ({ db, actor, actions, params }) =>
    hydrateVerifiedRelease(db, actor, actions, params.releaseId),
  after: async (result, { workspaceId, userId }) => {
    const resolved = await linkedTasks(
      workspaceId,
      userId,
      result.release.taskIds,
    );
    return {
      ...result,
      release: {
        ...result.release,
        taskIds: resolved.items.map((item) => item.taskId),
      },
      tasks: resolved.items,
      hiddenTaskCount: resolved.hidden,
    };
  },
});

const verifyRelease = defineQuillsRoute({
  method: "post",
  path: "/releases/verify",
  operationId: "createQuillsVerifiedRelease",
  summary:
    "Record a verified release and draft its approval-pending changelog entry",
  description:
    "Creates a verified release in `draft` status with an unpublished changelog draft linking every affected feedback post and support ticket. Sends zero customer notifications until approved.",
  action: "manage_settings",
  callerActions: true,
  body: z.object({
    version: z.string().trim().min(1).max(120),
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().trim().min(1).max(50_000).optional(),
    source: z.enum(RELEASE_SOURCES).default("manual"),
    externalUrl: z
      .string()
      .url()
      .max(2000)
      .refine(
        (value) => /^https?:\/\//i.test(value),
        "URL must use http or https",
      )
      .nullable()
      .optional(),
    commitSha: z.string().trim().max(128).nullable().optional(),
    taskIds: z.array(z.string().min(1).max(200)).max(200).default([]),
    postIds: z.array(flexibleToTypeIdSchema("post")).max(200).default([]),
    ticketIds: z.array(flexibleToTypeIdSchema("ticket")).max(200).default([]),
  }),
  load: ({ workspaceId, userId, body }) =>
    assertAccessibleTaskIds(workspaceId, userId, body.taskIds),
  response: z.object({
    release: verifiedReleaseSchema,
    created: z.boolean(),
  }),
  responseDescription: "The verified release draft",
  errors: {
    404: "Task, post, or ticket not found",
  },
  event: (_input, result) =>
    result.created && {
      type: "release.verified",
      entityType: "verified_release",
      entityId: result.release.id,
      payload: {
        version: result.release.version,
        source: result.release.source,
      },
    },
  handler: async ({ db, actor, actions, body }) => {
    const uniquePostIds = [...new Set(body.postIds)];
    if (uniquePostIds.length) {
      const validPosts = await db
        .select({ id: posts.id })
        .from(posts)
        .innerJoin(boards, eq(boards.id, posts.boardId))
        .where(
          and(inArray(posts.id, uniquePostIds), publicReleasePostFilter()),
        );
      if (validPosts.length !== uniquePostIds.length) {
        throw new HTTPException(404, { message: "Post not found" });
      }
    }
    const uniqueTicketIds = [...new Set(body.ticketIds)];
    if (uniqueTicketIds.length) {
      const allowedTeamIds = await resolveAllowedTeamIds(
        db,
        actor.workspaceId,
        actor,
        actions,
      );
      const validTickets = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(
          and(
            inArray(tickets.id, uniqueTicketIds),
            isNull(tickets.deletedAt),
            allowedTeamIds
              ? inArray(tickets.assigneeTeamId, allowedTeamIds)
              : undefined,
          ),
        );
      if (validTickets.length !== uniqueTicketIds.length) {
        throw new HTTPException(404, { message: "Ticket not found" });
      }
    }
    return createVerifiedReleaseDraft(db, {
      version: body.version,
      title: body.title,
      content: body.content ?? null,
      source: body.source,
      externalUrl: body.externalUrl ?? null,
      commitSha: body.commitSha ?? null,
      taskIds: body.taskIds,
      extraPostIds: uniquePostIds,
      extraTicketIds: uniqueTicketIds,
      authorPrincipalId: actor.principalId,
    });
  },
});

const approveRelease = defineQuillsRoute({
  method: "post",
  path: "/releases/{releaseId}/approve",
  operationId: "approveQuillsVerifiedRelease",
  summary:
    "Approve and ship a verified release, closing linked items and notifying requesters once",
  description:
    "Publishes the release changelog, moves linked feedback posts to shipped, closes linked open support tickets, and sends one deduplicated personal update per customer quoting their original request.",
  action: "manage_settings",
  params: z.object({
    releaseId: flexibleToTypeIdSchema("verified_release"),
  }),
  body: z.object({
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().trim().min(1).max(50_000).optional(),
    notify: z.boolean().default(true),
  }),
  response: z.object({
    release: verifiedReleaseSchema,
    shippedPostCount: z.number().int(),
    closedTicketCount: z.number().int(),
    notifiedCount: z.number().int(),
    changelogPublishedNow: z.boolean(),
  }),
  responseDescription: "Shipped release summary and delivery counts",
  errors: {
    404: "Verified release not found",
    409: "Release was already shipped",
  },
  event: ({ params, body }, result) => {
    const outbox: Array<{
      type: "release.shipped" | "changelog.published";
      entityType: "verified_release" | "changelog";
      entityId: string;
      payload: Record<string, string>;
    }> = [
      {
        type: "release.shipped",
        entityType: "verified_release",
        entityId: params.releaseId,
        payload: {
          version: result.release.version,
          notifiedCount: String(result.notifiedCount),
        },
      },
    ];
    if (result.changelogPublishedNow && result.release.changelogEntryId) {
      outbox.push({
        type: "changelog.published",
        entityType: "changelog",
        entityId: result.release.changelogEntryId,
        payload: {
          notify: String(body.notify),
          source: "verified_release",
        },
      });
    }
    return outbox;
  },
  handler: async ({ db, actor, params, body }) =>
    approveAndShipRelease(db, actor, params.releaseId, {
      title: body.title,
      content: body.content,
      notify: body.notify,
    }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listReleases)
  .openapi(...getRelease)
  .openapi(...verifyRelease)
  .openapi(...approveRelease);
