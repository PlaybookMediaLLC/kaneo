import type { PostStatusId, TicketStatusId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import {
  MULTI_TASK_POLICIES,
  projectStatusMap,
  STATUS_MAP_DIRECTIONS,
  type MultiTaskPolicy,
  type ProjectStatusMapRow,
  type StatusMapDirection,
} from "../../database/quills/schema/project-status-map";
import { postStatuses } from "../../database/quills/schema/statuses";
import { ticketStatuses } from "../../database/quills/schema/tickets";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import {
  readProjectColumns,
  type ProjectColumnSummary,
} from "../framework/platform-reads";

export interface ResolvedColumnStatusMapping {
  columnId: string;
  columnName: string;
  columnSlug: string;
  isFinal: boolean;
  postStatusId: PostStatusId | null;
  ticketStatusId: TicketStatusId | null;
  syncDirection: StatusMapDirection;
  multiTaskPolicy: MultiTaskPolicy;
  reopenOnRegress: boolean;
  isDefault: boolean;
}

const IN_PROGRESS_SLUGS = new Set([
  "in-progress",
  "in_progress",
  "doing",
  "in-review",
  "in_review",
]);

/**
 * Computes sensible defaults for a Kaneo column from `column.is_final` and slug
 * when no explicit `quills.project_status_map` override exists.
 */
export function resolveDefaultStatusesForColumn(
  column: ProjectColumnSummary,
  workspacePostStatuses: readonly {
    id: PostStatusId;
    category: string;
    name: string;
    slug: string;
    isDefault: boolean;
  }[],
  workspaceTicketStatuses: readonly {
    id: TicketStatusId;
    category: string;
    isDefault: boolean;
  }[],
): {
  postStatusId: PostStatusId | null;
  ticketStatusId: TicketStatusId | null;
} {
  if (column.isFinal) {
    const completePost =
      workspacePostStatuses.find((s) => s.category === "complete") ?? null;
    const closedTicket =
      workspaceTicketStatuses.find((s) => s.category === "closed") ?? null;
    return {
      postStatusId: completePost?.id ?? null,
      ticketStatusId: closedTicket?.id ?? null,
    };
  }
  const slug = column.slug.toLowerCase();
  if (IN_PROGRESS_SLUGS.has(slug)) {
    const inProgressPost =
      workspacePostStatuses.find(
        (s) =>
          s.category === "active" &&
          (s.slug.includes("progress") ||
            s.name.toLowerCase().includes("progress")),
      ) ?? null;
    const openTicket =
      workspaceTicketStatuses.find(
        (s) => s.category === "open" && s.isDefault,
      ) ??
      workspaceTicketStatuses.find((s) => s.category === "open") ??
      null;
    return {
      postStatusId: inProgressPost?.id ?? null,
      ticketStatusId: openTicket?.id ?? null,
    };
  }
  return { postStatusId: null, ticketStatusId: null };
}

function mapColumnStatus(
  col: ProjectColumnSummary,
  override: ProjectStatusMapRow | undefined,
  wsPostStatuses: readonly {
    id: PostStatusId;
    category: string;
    name: string;
    slug: string;
    isDefault: boolean;
  }[],
  wsTicketStatuses: readonly {
    id: TicketStatusId;
    category: string;
    isDefault: boolean;
  }[],
): ResolvedColumnStatusMapping {
  if (override) {
    return {
      columnId: col.id,
      columnName: col.name,
      columnSlug: col.slug,
      isFinal: col.isFinal,
      postStatusId: override.postStatusId ?? null,
      ticketStatusId: override.ticketStatusId ?? null,
      syncDirection: override.syncDirection,
      multiTaskPolicy: override.multiTaskPolicy,
      reopenOnRegress: override.reopenOnRegress,
      isDefault: false,
    };
  }
  const defaults = resolveDefaultStatusesForColumn(
    col,
    wsPostStatuses,
    wsTicketStatuses,
  );
  return {
    columnId: col.id,
    columnName: col.name,
    columnSlug: col.slug,
    isFinal: col.isFinal,
    postStatusId: defaults.postStatusId,
    ticketStatusId: defaults.ticketStatusId,
    syncDirection: "task_to_quills",
    multiTaskPolicy: "all_final",
    reopenOnRegress: true,
    isDefault: true,
  };
}

/** Merges project columns with stored overrides and `column.is_final` defaults. */
export async function resolveProjectStatusMappings(
  db: Database,
  projectId: string,
  columns: readonly ProjectColumnSummary[],
): Promise<ResolvedColumnStatusMapping[]> {
  const stored = await db
    .select()
    .from(projectStatusMap)
    .where(eq(projectStatusMap.projectId, projectId));
  const wsPostStatuses = await db
    .select({
      id: postStatuses.id,
      category: postStatuses.category,
      name: postStatuses.name,
      slug: postStatuses.slug,
      isDefault: postStatuses.isDefault,
    })
    .from(postStatuses)
    .where(isNull(postStatuses.deletedAt))
    .orderBy(asc(postStatuses.position));
  const wsTicketStatuses = await db
    .select({
      id: ticketStatuses.id,
      category: ticketStatuses.category,
      isDefault: ticketStatuses.isDefault,
    })
    .from(ticketStatuses)
    .where(isNull(ticketStatuses.deletedAt))
    .orderBy(asc(ticketStatuses.position));
  const byColumn = new Map<string, ProjectStatusMapRow>(
    stored.map((row) => [row.columnId, row]),
  );
  return columns.map((col) =>
    mapColumnStatus(
      col,
      byColumn.get(col.id),
      wsPostStatuses,
      wsTicketStatuses,
    ),
  );
}

const mappingEntryInput = z.object({
  columnId: z.string().min(1).max(200),
  postStatusId: flexibleToTypeIdSchema("post_status").nullable().default(null),
  ticketStatusId: flexibleToTypeIdSchema("ticket_status")
    .nullable()
    .default(null),
  syncDirection: z.enum(STATUS_MAP_DIRECTIONS).default("task_to_quills"),
  multiTaskPolicy: z.enum(MULTI_TASK_POLICIES).default("all_final"),
  reopenOnRegress: z.boolean().default(true),
});

const mappingEntryView = z.object({
  columnId: z.string(),
  columnName: z.string(),
  columnSlug: z.string(),
  isFinal: z.boolean(),
  postStatusId: z.string().nullable(),
  ticketStatusId: z.string().nullable(),
  syncDirection: z.enum(STATUS_MAP_DIRECTIONS),
  multiTaskPolicy: z.enum(MULTI_TASK_POLICIES),
  reopenOnRegress: z.boolean(),
  isDefault: z.boolean(),
});

const getProjectStatusMap = defineQuillsRoute({
  method: "get",
  path: "/projects/{projectId}/status-map",
  operationId: "getQuillsProjectStatusMap",
  summary: "Get per-project column <-> post/ticket status map (#297)",
  action: "read",
  native: { project: ["read"] },
  params: z.object({ projectId: z.string().min(1).max(200) }),
  project: ({ params }) => params.projectId,
  load: ({ workspaceId, params }) =>
    readProjectColumns(workspaceId, params.projectId),
  response: z.object({
    projectId: z.string(),
    mappings: z.array(mappingEntryView),
  }),
  responseDescription: "Resolved column status mappings with defaults",
  errors: { 403: "Insufficient permission", 404: "Project not found" },
  handler: async ({ db, params, loaded: columns }) => ({
    projectId: params.projectId,
    mappings: await resolveProjectStatusMappings(db, params.projectId, columns),
  }),
});

async function assertValidWorkspaceStatuses(
  db: Database,
  postStatusIds: readonly PostStatusId[],
  ticketStatusIds: readonly TicketStatusId[],
) {
  const uniquePost = [...new Set(postStatusIds)];
  if (uniquePost.length) {
    const found = await db
      .select({ id: postStatuses.id })
      .from(postStatuses)
      .where(
        and(
          inArray(postStatuses.id, uniquePost),
          isNull(postStatuses.deletedAt),
        ),
      );
    if (found.length !== uniquePost.length) {
      throw new HTTPException(404, { message: "Post status not found" });
    }
  }
  const uniqueTicket = [...new Set(ticketStatusIds)];
  if (uniqueTicket.length) {
    const found = await db
      .select({ id: ticketStatuses.id })
      .from(ticketStatuses)
      .where(
        and(
          inArray(ticketStatuses.id, uniqueTicket),
          isNull(ticketStatuses.deletedAt),
        ),
      );
    if (found.length !== uniqueTicket.length) {
      throw new HTTPException(404, { message: "Ticket status not found" });
    }
  }
}

const putProjectStatusMap = defineQuillsRoute({
  method: "put",
  path: "/projects/{projectId}/status-map",
  operationId: "putQuillsProjectStatusMap",
  summary: "Replace per-project column <-> post/ticket status map (#297)",
  action: "manage_settings",
  native: { project: ["read"] },
  params: z.object({ projectId: z.string().min(1).max(200) }),
  project: ({ params }) => params.projectId,
  body: z.object({
    mappings: z.array(mappingEntryInput).max(200),
  }),
  load: ({ workspaceId, params }) =>
    readProjectColumns(workspaceId, params.projectId),
  response: z.object({
    projectId: z.string(),
    mappings: z.array(mappingEntryView),
  }),
  responseDescription: "Saved per-project column status mappings",
  errors: {
    400: "Column does not belong to project or duplicate column entry",
    403: "Insufficient permission",
    404: "Project or status not found",
  },
  event: ({ params, body }) => ({
    type: "project_status_map.updated",
    entityType: "project_status_map",
    entityId: params.projectId,
    payload: { count: String(body.mappings.length) },
  }),
  handler: async ({ db, params, body, loaded: columns }) => {
    const validColumnIds = new Set(columns.map((c) => c.id));
    const seen = new Set<string>();
    for (const entry of body.mappings) {
      if (!validColumnIds.has(entry.columnId)) {
        throw new HTTPException(400, {
          message: "Column does not belong to this project",
        });
      }
      if (seen.has(entry.columnId)) {
        throw new HTTPException(400, {
          message: "Duplicate columnId in status map",
        });
      }
      seen.add(entry.columnId);
    }

    await assertValidWorkspaceStatuses(
      db,
      body.mappings.flatMap((m) => (m.postStatusId ? [m.postStatusId] : [])),
      body.mappings.flatMap((m) =>
        m.ticketStatusId ? [m.ticketStatusId] : [],
      ),
    );

    await db
      .delete(projectStatusMap)
      .where(eq(projectStatusMap.projectId, params.projectId));

    if (body.mappings.length) {
      const rowsToInsert = body.mappings.map((m) => ({
        projectId: params.projectId,
        columnId: m.columnId,
        postStatusId: m.postStatusId,
        ticketStatusId: m.ticketStatusId,
        syncDirection: m.syncDirection,
        multiTaskPolicy: m.multiTaskPolicy,
        reopenOnRegress: m.reopenOnRegress,
      }));
      await db.insert(projectStatusMap).values(rowsToInsert);
    }

    return {
      projectId: params.projectId,
      mappings: await resolveProjectStatusMappings(
        db,
        params.projectId,
        columns,
      ),
    };
  },
});

export const projectStatusMapRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...getProjectStatusMap)
  .openapi(...putProjectStatusMap);
