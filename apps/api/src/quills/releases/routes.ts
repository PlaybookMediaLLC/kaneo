import { and, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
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
import { boardProjects } from "../../database/quills/schema/platform-links";
import { posts } from "../../database/quills/schema/posts";
import {
  RELEASE_SOURCES,
  VERIFIED_RELEASE_STATUSES,
  verifiedReleases,
} from "../../database/quills/schema/releases";
import { tickets } from "../../database/quills/schema/tickets";
import { notTest } from "../feedback/visibility";
import { defineQuillsRoute } from "../framework/define-route";
import { assertAccessibleTaskIds } from "../framework/platform-reads";
import { createVerifiedReleaseDraft } from "./create-draft";
import { approveAndShipRelease } from "./draft-and-ship";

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

const listReleases = defineQuillsRoute({
  method: "get",
  path: "/releases",
  operationId: "listQuillsVerifiedReleases",
  summary: "List verified releases and their approval/shipped status",
  action: "read",
  query: z.object({
    status: z.enum(VERIFIED_RELEASE_STATUSES).optional(),
    version: z.string().trim().min(1).max(120).optional(),
  }),
  response: z.object({ items: z.array(verifiedReleaseSchema) }),
  responseDescription: "Verified releases for this workspace",
  handler: async ({ db, query }) => {
    const conditions: SQL[] = [];
    if (query.status)
      conditions.push(eq(verifiedReleases.status, query.status));
    if (query.version)
      conditions.push(eq(verifiedReleases.version, query.version));
    const items = await db
      .select()
      .from(verifiedReleases)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(verifiedReleases.verifiedAt), desc(verifiedReleases.id))
      .limit(50);
    return { items };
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
  handler: async ({ db, actor, body }) => {
    const uniquePostIds = [...new Set(body.postIds)];
    if (uniquePostIds.length) {
      const validPosts = await db
        .select({ id: posts.id })
        .from(posts)
        .innerJoin(boards, eq(boards.id, posts.boardId))
        .where(
          and(
            inArray(posts.id, uniquePostIds),
            isNull(posts.deletedAt),
            isNull(boards.deletedAt),
            notTest(posts.principalId),
            sql`not exists (select 1 from ${boardProjects} where ${eq(boardProjects.boardId, boards.id)})`,
          ),
        );
      if (validPosts.length !== uniquePostIds.length) {
        throw new HTTPException(404, { message: "Post not found" });
      }
    }
    const uniqueTicketIds = [...new Set(body.ticketIds)];
    if (uniqueTicketIds.length) {
      const validTickets = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(
          and(inArray(tickets.id, uniqueTicketIds), isNull(tickets.deletedAt)),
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
  .openapi(...verifyRelease)
  .openapi(...approveRelease);
