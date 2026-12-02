import { and, asc, eq, gt, inArray } from "drizzle-orm";
import type { Database } from "../../database/quills/client";
import {
  projectStatusMap,
  type ProjectStatusMapRow,
} from "../../database/quills/schema/project-status-map";
import {
  workItemLinks,
  type WorkItemLinkRow,
} from "../../database/quills/schema/work-item-links";
import { recordQuillsChanges, type QuillsChange } from "../events";
import type { TaskSyncSnapshot } from "../framework/platform-reads";
import { enqueueQuillsJob } from "../jobs/queue";
import { formatNodeId } from "./node-ids";
import { applyPostTransitions, type TaskStage } from "./post-status-flow";
import { recordSyncHops } from "./sync-ledger";
import { applyTicketTransitions } from "./ticket-status-flow";

export type { TaskStage };

const LINK_BATCH_SIZE = 100;

export interface TaskStatusFlowInput {
  jobId: string;
  taskId: string;
  snapshot: TaskSyncSnapshot;
  stage: TaskStage | null;
  origin: string;
  cursorLinkId?: string;
}

const IN_PROGRESS_SLUGS = new Set([
  "in-progress",
  "in_progress",
  "doing",
  "in-review",
  "in_review",
]);
const PLANNED_SLUGS = new Set(["planned", "to-do", "todo"]);

function classifyStage(snapshot: TaskSyncSnapshot): TaskStage | null {
  if (snapshot.isFinal) return "done";
  const slug = (snapshot.columnSlug ?? snapshot.status).toLowerCase();
  if (IN_PROGRESS_SLUGS.has(slug)) return "in_progress";
  if (PLANNED_SLUGS.has(slug)) return "planned";
  return null;
}

async function lockTaskLinksBatch(
  db: Database,
  taskId: string,
  cursorLinkId?: string,
): Promise<{ links: WorkItemLinkRow[]; hasMore: boolean }> {
  const rows = await db
    .select()
    .from(workItemLinks)
    .where(
      and(
        eq(workItemLinks.targetType, "task"),
        eq(workItemLinks.targetId, taskId),
        inArray(workItemLinks.syncMode, ["pull", "both"]),
        inArray(workItemLinks.sourceType, ["post", "ticket"]),
        ...(cursorLinkId ? [gt(workItemLinks.id, cursorLinkId as never)] : []),
      ),
    )
    .orderBy(asc(workItemLinks.id))
    .limit(LINK_BATCH_SIZE + 1)
    .for("update");
  return {
    links: rows.slice(0, LINK_BATCH_SIZE),
    hasMore: rows.length > LINK_BATCH_SIZE,
  };
}

async function stampTaskLinks(
  db: Database,
  links: readonly WorkItemLinkRow[],
  snapshot: TaskSyncSnapshot,
  nextExternalState: "open" | "closed",
): Promise<void> {
  const now = new Date();
  await db
    .update(workItemLinks)
    .set({
      targetIsFinal: snapshot.isFinal,
      targetColumnId: snapshot.columnId,
      externalState: nextExternalState,
      externalStateName: snapshot.columnName ?? snapshot.status,
      lastSyncedRevision: snapshot.statusRevision,
      syncedAt: now,
      updatedAt: now,
    })
    .where(
      inArray(
        workItemLinks.id,
        links.map((l) => l.id),
      ),
    );
}

function buildLinkStateEvents(
  links: readonly WorkItemLinkRow[],
  nextExternalState: "open" | "closed",
  origin: string,
): QuillsChange[] {
  return links
    .filter((l) => l.externalState !== nextExternalState)
    .map((l) => ({
      type: "link.state_changed",
      entityType: "work_item_link",
      entityId: l.id,
      payload: {
        sourceType: l.sourceType,
        sourceId: formatNodeId(l.sourceType, l.sourceId),
        targetType: l.targetType,
        targetId: l.targetId,
        relation: l.relation,
        externalState: nextExternalState,
      },
      context: { origin, depth: 0 },
    }));
}

async function loadColumnMapping(db: Database, snapshot: TaskSyncSnapshot) {
  if (!snapshot.columnId) return undefined;
  const [mapping] = await db
    .select()
    .from(projectStatusMap)
    .where(
      and(
        eq(projectStatusMap.projectId, snapshot.projectId),
        eq(projectStatusMap.columnId, snapshot.columnId),
      ),
    )
    .limit(1);
  return mapping;
}

function partitionFlowLinks(
  links: readonly WorkItemLinkRow[],
  mapping: ProjectStatusMapRow | undefined,
) {
  const allow =
    !mapping ||
    mapping.syncDirection === "task_to_quills" ||
    mapping.syncDirection === "both";
  if (!allow) return { postLinks: [], ticketLinks: [] };
  return {
    postLinks: links.filter((l) => l.sourceType === "post"),
    ticketLinks: links.filter((l) => l.sourceType === "ticket"),
  };
}

async function enqueueContinuation(
  db: Database,
  input: TaskStatusFlowInput,
  stage: TaskStage | null,
  lastId: string,
) {
  const { taskId, origin, snapshot } = input;
  await enqueueQuillsJob(
    db,
    "quills.workflow",
    { taskId, ...(stage ? { stage } : {}), origin, cursorLinkId: lastId },
    `task-sync:${taskId}:v${snapshot.statusRevision.toString()}:after:${lastId}`,
    3,
  );
}

async function runEntityTransitions(
  db: Database,
  params: {
    jobId: string;
    origin: string;
    snapshot: TaskSyncSnapshot;
    stage: TaskStage | null;
    mapping: ProjectStatusMapRow | undefined;
    freshLinks: readonly WorkItemLinkRow[];
  },
): Promise<QuillsChange[]> {
  const { postLinks, ticketLinks } = partitionFlowLinks(
    params.freshLinks,
    params.mapping,
  );
  const postResult = await applyPostTransitions(db, {
    ...params,
    links: postLinks,
  });
  if (postResult.hops.length) await recordSyncHops(db, postResult.hops);
  const ticketResult = await applyTicketTransitions(db, {
    ...params,
    links: ticketLinks,
  });
  return [...postResult.events, ...ticketResult.events];
}

/**
 * Applies a single atomic Task → Post + Ticket status sync batch inside `db`
 * using strict lock ordering: `work_item_link -> posts -> lockTickets(true)`.
 */
export async function applyTaskStatusFlow(
  db: Database,
  input: TaskStatusFlowInput,
): Promise<{ updatedLinks: number; emittedEvents: number }> {
  const { snapshot, taskId, jobId, origin } = input;
  const stage = input.stage ?? classifyStage(snapshot);
  const { links, hasMore } = await lockTaskLinksBatch(
    db,
    taskId,
    input.cursorLinkId,
  );
  if (!links.length) return { updatedLinks: 0, emittedEvents: 0 };
  if (hasMore) await enqueueContinuation(db, input, stage, links.at(-1)!.id);

  const freshLinks = links.filter(
    (l) =>
      l.lastSyncedRevision === null ||
      snapshot.statusRevision >= l.lastSyncedRevision,
  );
  if (!freshLinks.length) return { updatedLinks: 0, emittedEvents: 0 };

  const nextState = snapshot.isFinal ? "closed" : "open";
  await stampTaskLinks(db, freshLinks, snapshot, nextState);
  const mapping = await loadColumnMapping(db, snapshot);
  const entityEvents = await runEntityTransitions(db, {
    jobId,
    origin,
    snapshot,
    stage,
    mapping,
    freshLinks,
  });
  const allEvents = [
    ...entityEvents,
    ...buildLinkStateEvents(freshLinks, nextState, origin),
  ];
  if (allEvents.length) await recordQuillsChanges(db, null, allEvents);
  return { updatedLinks: freshLinks.length, emittedEvents: allEvents.length };
}
