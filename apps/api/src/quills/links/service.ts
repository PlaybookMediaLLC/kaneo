// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  toUuid,
  type BoardId,
  type ConversationId,
  type PostId,
  type PrincipalId,
  type TicketId,
} from "@kaneo/ids";
import { and, eq, isNull, sql, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { boards } from "../../database/quills/schema/boards";
import {
  boardProjects,
  postTasks,
} from "../../database/quills/schema/platform-links";
import { posts } from "../../database/quills/schema/posts";
import { ticketPosts } from "../../database/quills/schema/releases";
import { tickets } from "../../database/quills/schema/tickets";
import {
  workItemLinks,
  type WorkItemLinkRow,
  type WorkItemNodeType,
} from "../../database/quills/schema/work-item-links";
import { findBoard, visiblePost } from "../feedback/visibility";
import type { Database } from "../framework/define-route";
import { withLinkMirrorSuppressed } from "../framework/link-mirror";
import type { TaskSyncSnapshot } from "../framework/platform-reads";
import { findConversation } from "../support/conversation-model";
import { formatNodeId, type CanonicalEndpoints } from "./node-ids";

/**
 * Verifies a Quills-owned endpoint exists and is live/visible to the caller inside the
 * scoped workspace transaction. Native (`task`, `project`) endpoints are verified outside
 * the transaction via `platform-reads.ts`.
 */
export async function assertQuillsNodeAccessible(
  db: Database,
  nodeType: WorkItemNodeType,
  canonicalId: string,
  projects: readonly string[],
): Promise<void> {
  if (nodeType === "board") {
    await findBoard(db, formatNodeId("board", canonicalId) as BoardId, [
      ...projects,
    ]);
    return;
  }
  if (nodeType === "post") {
    const [row] = await db
      .select({ id: posts.id })
      .from(posts)
      .where(
        and(
          eq(posts.id, formatNodeId("post", canonicalId) as PostId),
          visiblePost([...projects]),
        ),
      )
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "Post not found" });
    return;
  }
  if (nodeType === "ticket") {
    const [row] = await db
      .select({ id: tickets.id })
      .from(tickets)
      .where(
        and(
          eq(tickets.id, formatNodeId("ticket", canonicalId) as TicketId),
          isNull(tickets.deletedAt),
        ),
      )
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "Ticket not found" });
    return;
  }
  if (nodeType === "conversation") {
    await findConversation(
      db,
      formatNodeId("conversation", canonicalId) as ConversationId,
      false,
    );
  }
}

async function syncPostTask(
  db: Database,
  postId: PostId,
  taskId: string,
  mode: "insert" | "delete",
): Promise<void> {
  if (mode === "insert") {
    await db
      .insert(postTasks)
      .values({ postId, taskId, source: "manual" })
      .onConflictDoNothing();
    return;
  }
  await db
    .delete(postTasks)
    .where(and(eq(postTasks.postId, postId), eq(postTasks.taskId, taskId)));
}

async function syncBoardProject(
  db: Database,
  boardId: BoardId,
  projectId: string,
  mode: "insert" | "delete",
): Promise<void> {
  if (mode === "insert") {
    await db
      .insert(boardProjects)
      .values({ boardId, projectId })
      .onConflictDoNothing();
    return;
  }
  await db
    .delete(boardProjects)
    .where(
      and(
        eq(boardProjects.boardId, boardId),
        eq(boardProjects.projectId, projectId),
      ),
    );
}

async function syncTicketPost(
  db: Database,
  postId: PostId,
  ticketId: TicketId,
  mode: "insert" | "delete",
  principalId: WorkItemLinkRow["createdByPrincipalId"],
): Promise<void> {
  if (mode === "insert") {
    await db
      .insert(ticketPosts)
      .values({ postId, ticketId, createdByPrincipalId: principalId })
      .onConflictDoNothing();
    return;
  }
  await db
    .delete(ticketPosts)
    .where(
      and(eq(ticketPosts.postId, postId), eq(ticketPosts.ticketId, ticketId)),
    );
}

/**
 * Mirrors legacy compatibility rows (`post_tasks`, `board_projects`, `ticket_posts`) so
 * real PostgreSQL FK cascades and legacy readers stay consistent while skipping the
 * reverse SQL mirror trigger inside this write.
 */
async function syncLegacyPair(
  db: Database,
  endpoints: CanonicalEndpoints,
  mode: "insert" | "delete",
  principalId: WorkItemLinkRow["createdByPrincipalId"],
): Promise<void> {
  const { sourceType, sourceId, targetType, targetId, relation } = endpoints;
  await withLinkMirrorSuppressed(db, async () => {
    if (
      sourceType === "post" &&
      targetType === "task" &&
      relation === "implements"
    ) {
      await syncPostTask(
        db,
        formatNodeId("post", sourceId) as PostId,
        targetId,
        mode,
      );
      return;
    }
    if (
      sourceType === "board" &&
      targetType === "project" &&
      relation === "belongs_to"
    ) {
      await syncBoardProject(
        db,
        formatNodeId("board", sourceId) as BoardId,
        targetId,
        mode,
      );
      return;
    }
    if (
      sourceType === "post" &&
      targetType === "ticket" &&
      relation === "relates_to"
    ) {
      await syncTicketPost(
        db,
        formatNodeId("post", sourceId) as PostId,
        formatNodeId("ticket", targetId) as TicketId,
        mode,
        principalId,
      );
    }
  });
}

export interface InsertWorkItemLinkInput {
  endpoints: CanonicalEndpoints;
  syncMode: WorkItemLinkRow["syncMode"];
  actorPrincipalId: WorkItemLinkRow["createdByPrincipalId"];
  actorType: WorkItemLinkRow["actorType"];
  taskSnapshot?: TaskSyncSnapshot;
  externalState?: string | null;
  externalStateName?: string | null;
  metadata?: WorkItemLinkRow["metadata"];
}

function buildLinkInsertValues(input: InsertWorkItemLinkInput) {
  const { endpoints, taskSnapshot } = input;
  return {
    sourceType: endpoints.sourceType,
    sourceId: endpoints.sourceId,
    targetType: endpoints.targetType,
    targetId: endpoints.targetId,
    relation: endpoints.relation,
    syncMode: input.syncMode,
    externalState: input.externalState ?? null,
    externalStateName:
      input.externalStateName ?? taskSnapshot?.columnName ?? null,
    targetIsFinal: taskSnapshot ? taskSnapshot.isFinal : null,
    targetColumnId: taskSnapshot ? taskSnapshot.columnId : null,
    lastSyncedRevision: taskSnapshot ? taskSnapshot.statusRevision : null,
    syncedAt: taskSnapshot ? new Date() : null,
    createdByPrincipalId: input.actorPrincipalId ?? null,
    actorType: input.actorType,
    metadata: input.metadata ?? {},
  };
}

export async function insertWorkItemLink(
  db: Database,
  input: InsertWorkItemLinkInput,
): Promise<{ row: WorkItemLinkRow; created: boolean }> {
  const { endpoints } = input;
  await syncLegacyPair(db, endpoints, "insert", input.actorPrincipalId ?? null);

  const inserted = await db
    .insert(workItemLinks)
    .values(buildLinkInsertValues(input))
    .onConflictDoNothing()
    .returning();
  if (inserted[0]) return { row: inserted[0], created: true };

  const [existing] = await db
    .select()
    .from(workItemLinks)
    .where(
      and(
        eq(workItemLinks.sourceType, endpoints.sourceType),
        eq(workItemLinks.sourceId, endpoints.sourceId),
        eq(workItemLinks.targetType, endpoints.targetType),
        eq(workItemLinks.targetId, endpoints.targetId),
        eq(workItemLinks.relation, endpoints.relation),
      ),
    )
    .limit(1);
  if (!existing) throw new HTTPException(409, { message: "Link conflict" });
  return { row: existing, created: false };
}

export async function removeWorkItemLink(
  db: Database,
  link: WorkItemLinkRow,
): Promise<void> {
  await syncLegacyPair(
    db,
    {
      sourceType: link.sourceType,
      sourceId: link.sourceId,
      targetType: link.targetType,
      targetId: link.targetId,
      relation: link.relation,
    },
    "delete",
    null,
  );
  await db.delete(workItemLinks).where(eq(workItemLinks.id, link.id));
}

function boardDeniedSql(projects: readonly string[]): SQL {
  if (!projects.length) {
    return sql`EXISTS (
      SELECT 1 FROM ${boardProjects} bp
      WHERE bp.workspace_id = ${workItemLinks.workspaceId}
        AND bp.board_id = b.id
    )`;
  }
  return sql`(
    EXISTS (
      SELECT 1 FROM ${boardProjects} bp
      WHERE bp.workspace_id = ${workItemLinks.workspaceId}
        AND bp.board_id = b.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM ${boardProjects} bp
      WHERE bp.workspace_id = ${workItemLinks.workspaceId}
        AND bp.board_id = b.id
        AND bp.project_id IN (${sql.join(
          projects.map((p) => sql`${p}`),
          sql`, `,
        )})
    )
  )`;
}

function endpointVisibleSql(
  typeCol: typeof workItemLinks.sourceType | typeof workItemLinks.targetType,
  idCol: typeof workItemLinks.sourceId | typeof workItemLinks.targetId,
  actorUuid: string,
  projects: readonly string[],
): SQL {
  const boardDenied = boardDeniedSql(projects);
  return sql`(
    (${typeCol} <> 'conversation' OR EXISTS (
      SELECT 1 FROM quills.conversations c
      WHERE c.workspace_id = ${workItemLinks.workspaceId}
        AND c.id::text = ${idCol}
        AND (
          c.visibility = 'shared'
          OR c.owner_principal_id = ${actorUuid}::uuid
          OR EXISTS (
            SELECT 1 FROM quills.conversation_shares cs
            WHERE cs.workspace_id = c.workspace_id
              AND cs.conversation_id = c.id
              AND (
                cs.shared_with_principal_id = ${actorUuid}::uuid
                OR cs.shared_with_team_id IN (
                  SELECT tm.team_id FROM quills.team_members tm
                  WHERE tm.workspace_id = c.workspace_id
                    AND tm.principal_id = ${actorUuid}::uuid
                )
              )
          )
        )
    ))
    AND (${typeCol} <> 'board' OR EXISTS (
      SELECT 1 FROM ${boards} b
      WHERE b.workspace_id = ${workItemLinks.workspaceId}
        AND b.id::text = ${idCol}
        AND b.deleted_at IS NULL
        AND NOT ${boardDenied}
    ))
    AND (${typeCol} <> 'post' OR EXISTS (
      SELECT 1 FROM ${posts} p
      JOIN ${boards} b ON b.workspace_id = p.workspace_id AND b.id = p.board_id
      WHERE p.workspace_id = ${workItemLinks.workspaceId}
        AND p.id::text = ${idCol}
        AND p.deleted_at IS NULL
        AND b.deleted_at IS NULL
        AND NOT ${boardDenied}
    ))
    AND (${typeCol} <> 'ticket' OR EXISTS (
      SELECT 1 FROM ${tickets} t
      WHERE t.workspace_id = ${workItemLinks.workspaceId}
        AND t.id::text = ${idCol}
        AND t.deleted_at IS NULL
    ))
  )`;
}

/** SQL visibility filter hiding private conversations and restricted boards/posts in work_item_link lists (#297/#301). */
export function workItemLinkQuillsVisibilitySql(
  actorPrincipalId: PrincipalId,
  projects: readonly string[],
): SQL {
  const actorUuid = toUuid(actorPrincipalId);
  return and(
    endpointVisibleSql(
      workItemLinks.sourceType,
      workItemLinks.sourceId,
      actorUuid,
      projects,
    ),
    endpointVisibleSql(
      workItemLinks.targetType,
      workItemLinks.targetId,
      actorUuid,
      projects,
    ),
  )!;
}
