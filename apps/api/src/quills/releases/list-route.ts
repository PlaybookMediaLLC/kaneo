import { and, desc, eq, type SQL } from "drizzle-orm";
import { z } from "../../openapi";
import {
  VERIFIED_RELEASE_STATUSES,
  verifiedReleases,
} from "../../database/quills/schema/releases";
import { defineQuillsRoute } from "../framework/define-route";
import { linkedTasks } from "../framework/platform-reads";
import { scopeReleaseListIds, summarizeReleases } from "./hydrate";
import { count, releaseListItemSchema } from "./schemas";

export const listReleases = defineQuillsRoute({
  method: "get",
  path: "/releases",
  operationId: "listQuillsVerifiedReleases",
  summary: "List verified releases",
  description:
    "Lists the workspace's 50 most recently verified releases with their approval status, newest `verifiedAt` first. There is no paging. Requires the `quills:read` permission.",
  action: "read",
  callerActions: true,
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
    items: z.array(releaseListItemSchema).openapi({
      description: "Up to 50 verified releases, newest first",
    }),
    summary: z
      .object({
        total: count.openapi({
          description: "All draft, approved and shipped releases",
          example: 12,
        }),
        draft: count.openapi({
          description: "Releases waiting for approval",
          example: 2,
        }),
        shipped: count.openapi({
          description: "Releases already shipped",
          example: 9,
        }),
      })
      .openapi({
        description:
          "Release counts across the whole workspace, ignoring the filters",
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
