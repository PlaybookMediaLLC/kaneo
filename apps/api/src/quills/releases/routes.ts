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
  id: z.string().openapi({
    description: "Verified release ID",
    example: "verified_release_01jd3k8m2q5r7t9v1w3x5y7z9a",
  }),
  version: z.string().openapi({
    description:
      "Release version, unique in the workspace. A second verify call with the same version returns this release.",
    example: "v2.14.0",
  }),
  title: z.string().openapi({
    description:
      "Release title, used as the changelog entry title and in requester notifications. Defaults to `Release <version>`.",
    example: "Faster board filters",
  }),
  source: z.enum(RELEASE_SOURCES).openapi({
    description:
      "What verified the release. `github_release`: a published GitHub release. `github_tag`: a pushed release tag. `github_deployment`: a successful production deployment. `manual`: a teammate recorded it.",
  }),
  externalUrl: z.string().nullable().openapi({
    description:
      "Link to the release at its source, such as the GitHub release page. Null when none was given.",
    example: "https://github.com/example/app/releases/tag/v2.14.0",
  }),
  commitSha: z.string().nullable().openapi({
    description:
      "Commit SHA the release was built from. Null when none was given.",
    example: "3f9c2a7e1b4d8f6a0c5e9b2d7a1f4c8e6b3d0a9f",
  }),
  taskIds: z.array(z.string()).openapi({
    description:
      "IDs of the tasks the release delivers, deduplicated. Feedback posts linked to these tasks are part of the release.",
    example: ["tz4a98xxat96iws9zmbrgj3a"],
  }),
  postIds: z.array(z.string()).openapi({
    description:
      "IDs of the feedback posts the release ships: posts linked to `taskIds` plus posts named directly. Deleted posts are left out.",
    example: ["post_01jd3k8m2q5r7t9v1w3x5y7z9b"],
  }),
  ticketIds: z.array(z.string()).openapi({
    description:
      "IDs of the support tickets the release resolves: tickets linked to the release's posts plus tickets named directly. Deleted tickets are left out.",
    example: ["ticket_01jd3k8m2q5r7t9v1w3x5y7z9c"],
  }),
  changelogEntryId: z.string().nullable().openapi({
    description:
      "ID of the changelog entry drafted for the release. It stays unpublished until the release is approved. Null when the entry was deleted.",
    example: "changelog_01jd3k8m2q5r7t9v1w3x5y7z9d",
  }),
  status: z.enum(VERIFIED_RELEASE_STATUSES).openapi({
    description:
      "Approval state. `draft`: recorded, nothing published or sent. `approved`: approved but not shipped; the approve operation moves a release from `draft` straight to `shipped`. `shipped`: changelog published, linked items updated and requesters notified.",
  }),
  verifiedAt: responseTimestamp.openapi({
    description: "When the release was recorded, in ISO 8601 UTC",
    example: "2026-11-18T14:32:05.000Z",
  }),
  approvedAt: nullableResponseTimestamp.openapi({
    description:
      "When a teammate approved the release, in ISO 8601 UTC. Null until approved.",
    example: "2026-11-19T09:10:00.000Z",
  }),
  shippedAt: nullableResponseTimestamp.openapi({
    description:
      "When the release was shipped, in ISO 8601 UTC. Null until shipped.",
    example: "2026-11-19T09:10:00.000Z",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the release row was created, in ISO 8601 UTC",
    example: "2026-11-18T14:32:05.000Z",
  }),
});

const listReleases = defineQuillsRoute({
  method: "get",
  path: "/releases",
  operationId: "listQuillsVerifiedReleases",
  summary: "List verified releases",
  description:
    "Lists the workspace's 50 most recently verified releases with their approval status, newest `verifiedAt` first. There is no paging. Requires the `quills:read` permission.",
  action: "read",
  query: z.object({
    status: z.enum(VERIFIED_RELEASE_STATUSES).optional().openapi({
      description: "Only releases in this status",
    }),
    version: z.string().trim().min(1).max(120).optional().openapi({
      description: "Only the release with this version",
      example: "v2.14.0",
    }),
  }),
  response: z.object({
    items: z.array(verifiedReleaseSchema).openapi({
      description: "Up to 50 verified releases, newest first",
    }),
  }),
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
    "Creates a verified release in `draft` status and an unpublished changelog entry for it. The release covers the feedback posts linked to `taskIds`, the posts in `postIds`, and the support tickets linked to those posts or named in `ticketIds`. The changelog draft is the `content` sent or, without it, Markdown that lists the shipped posts grouped by board and the resolved tickets. Nothing is published and no customer is notified until the release is approved. Requires the `quills:manage_settings` permission. Records a `release.verified` event when it creates the release. Idempotent by `version`: if a release with that version exists, it is returned unchanged with `created: false`, the rest of the body is ignored and no event is recorded.",
  action: "manage_settings",
  body: z.object({
    version: z.string().trim().min(1).max(120).openapi({
      description:
        "Release version, unique in the workspace. Leading and trailing spaces are trimmed.",
      example: "v2.14.0",
    }),
    title: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Release title for the changelog entry and notifications. Defaults to `Release <version>`.",
      example: "Faster board filters",
    }),
    content: z.string().trim().min(1).max(50_000).optional().openapi({
      description:
        "Markdown body for the changelog draft, up to 50,000 characters. Omit it to generate one from the release's posts and tickets.",
      example: "# Faster board filters\n\n## Roadmap\n\n- **Filter by tag**",
    }),
    source: z.enum(RELEASE_SOURCES).default("manual").openapi({
      description:
        "What verified the release. `github_release`: a published GitHub release. `github_tag`: a pushed release tag. `github_deployment`: a successful production deployment. `manual`: a teammate recorded it.",
    }),
    externalUrl: z
      .string()
      .url()
      .max(2000)
      .refine(
        (value) => /^https?:\/\//i.test(value),
        "URL must use http or https",
      )
      .nullable()
      .optional()
      .openapi({
        description:
          "Link to the release at its source, using http or https. Omit or send null for none.",
        example: "https://github.com/example/app/releases/tag/v2.14.0",
      }),
    commitSha: z.string().trim().max(128).nullable().optional().openapi({
      description:
        "Commit SHA the release was built from. Omit or send null for none.",
      example: "3f9c2a7e1b4d8f6a0c5e9b2d7a1f4c8e6b3d0a9f",
    }),
    taskIds: z
      .array(z.string().min(1).max(200))
      .max(200)
      .default([])
      .openapi({
        description:
          "IDs of the tasks the release delivers. Feedback posts linked to these tasks join the release.",
        example: ["tz4a98xxat96iws9zmbrgj3a"],
      }),
    postIds: z
      .array(flexibleToTypeIdSchema("post"))
      .max(200)
      .default([])
      .openapi({
        description:
          "IDs of feedback posts to include besides those linked to `taskIds`. Deleted posts are skipped.",
        example: ["post_01jd3k8m2q5r7t9v1w3x5y7z9b"],
      }),
    ticketIds: z
      .array(flexibleToTypeIdSchema("ticket"))
      .max(200)
      .default([])
      .openapi({
        description:
          "IDs of support tickets to include besides those linked to the release's posts. Deleted tickets are skipped.",
        example: ["ticket_01jd3k8m2q5r7t9v1w3x5y7z9c"],
      }),
  }),
  load: ({ workspaceId, userId, body }) =>
    assertAccessibleTaskIds(workspaceId, userId, body.taskIds),
  response: z.object({
    release: verifiedReleaseSchema.openapi({
      description: "The new release, or the existing release with this version",
    }),
    created: z.boolean().openapi({
      description:
        "True when this call created the release; false when a release with the same version already existed",
    }),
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
  summary: "Approve and ship a verified release",
  description: [
    "Approves a verified release and ships it in one transaction. It gives the release's changelog entry the final title (and `content`, when sent) and publishes it, dated now, if it isn't published yet. It recollects the release's posts and tickets, so posts newly linked to its tasks, and new voters and followers, are included. It moves each linked post that is not deleted to the first post status in the `complete` category, if the workspace has one. It closes each linked open ticket with the first status in the `closed` category and adds a system message to the ticket.",
    "Unless `notify` is false, it then sends one in-app notification per affected customer who allows them: post authors, voters, followers who get status updates, and ticket requesters. Blocked, test and service principals are skipped. Each message quotes the customer's original request and lists their shipped items. A customer is notified at most once per release.",
    "Requires the `quills:manage_settings` permission. Records a `release.shipped` event, and `changelog.published` when it publishes the entry. A shipped release cannot be approved again (409).",
  ].join("\n\n"),
  action: "manage_settings",
  params: z.object({
    releaseId: flexibleToTypeIdSchema("verified_release").openapi({
      description: "ID of the verified release to approve",
      example: "verified_release_01jd3k8m2q5r7t9v1w3x5y7z9a",
    }),
  }),
  body: z.object({
    title: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Final release title. It replaces the release and changelog titles and is used in the notifications. Omit it to keep the release's title.",
      example: "Faster board filters",
    }),
    content: z.string().trim().min(1).max(50_000).optional().openapi({
      description:
        "Markdown body for the published changelog entry. Omit it to publish the generated draft unchanged.",
      example: "# Faster board filters\n\n## Roadmap\n\n- **Filter by tag**",
    }),
    notify: z.boolean().default(true).openapi({
      description:
        "Whether to send the in-app notifications. `false` ships the release without notifying anyone.",
      example: true,
    }),
  }),
  response: z.object({
    release: verifiedReleaseSchema.openapi({
      description: "The release in `shipped` status",
    }),
    shippedPostCount: z.number().int().openapi({
      description: "Number of feedback posts moved to the shipped status",
      example: 3,
    }),
    closedTicketCount: z.number().int().openapi({
      description:
        "Number of open support tickets closed. Tickets already in a closed status are not counted.",
      example: 2,
    }),
    notifiedCount: z.number().int().openapi({
      description: "Number of customers sent an in-app notification",
      example: 14,
    }),
    changelogPublishedNow: z.boolean().openapi({
      description:
        "True when this call published the changelog entry; false when it was already published",
    }),
  }),
  responseDescription: "Shipped release summary and delivery counts",
  errors: {
    404: "No verified release with this ID in the workspace",
    409: "The release was already shipped",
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
