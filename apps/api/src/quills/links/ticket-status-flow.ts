import type { TicketId, TicketStatusId } from "@kaneo/ids";
import { asc, isNull } from "drizzle-orm";
import type { Database } from "../../database/quills/client";
import type { ProjectStatusMapRow } from "../../database/quills/schema/project-status-map";
import { ticketStatuses } from "../../database/quills/schema/tickets";
import type { WorkItemLinkRow } from "../../database/quills/schema/work-item-links";
import type { QuillsChange } from "../events";
import type { TaskSyncSnapshot } from "../framework/platform-reads";
import { readReopenPolicy } from "../support/support-settings";
import { changeStatus, lockTickets } from "../support/ticket-lifecycle";
import { formatNodeId } from "./node-ids";
import {
  computeSiblingFinality,
  finalityPasses,
  type FinalityGroup,
} from "./post-status-flow";
import { recordSyncHops } from "./sync-ledger";

type LockedTicket = Awaited<ReturnType<typeof lockTickets>>[number];
type TicketStatusRow = typeof ticketStatuses.$inferSelect;

async function resolveDefaultTicketTarget(
  db: Database,
  snapshot: TaskSyncSnapshot,
  mapping: ProjectStatusMapRow | undefined,
) {
  const allStatuses = await db
    .select()
    .from(ticketStatuses)
    .where(isNull(ticketStatuses.deletedAt))
    .orderBy(asc(ticketStatuses.position));
  const byId = new Map(allStatuses.map((s) => [s.id, s]));
  if (mapping) {
    return {
      target: mapping.ticketStatusId
        ? (byId.get(mapping.ticketStatusId) ?? null)
        : null,
      byId,
    };
  }
  const target = snapshot.isFinal
    ? (allStatuses.find((s) => s.category === "closed") ?? null)
    : (allStatuses.find((s) => s.category === "open" && s.isDefault) ??
      allStatuses.find((s) => s.category === "open") ??
      null);
  return { target, byId };
}

function shouldTransitionTicket(params: {
  ticket: { statusId: TicketStatusId };
  target: { id: TicketStatusId; category: string };
  currentCategory: string | undefined;
  mapping: ProjectStatusMapRow | undefined;
  snapshot: TaskSyncSnapshot;
  allowReopen: boolean;
}): boolean {
  const { ticket, target, currentCategory, mapping, snapshot, allowReopen } =
    params;
  if (ticket.statusId === target.id) return false;
  const isRegressReopen =
    currentCategory === "closed" && target.category !== "closed";
  if (isRegressReopen && !allowReopen) return false;
  if (!mapping && !snapshot.isFinal && !isRegressReopen) return false;
  return true;
}

function selectEligibleTickets(params: {
  ticketIds: readonly TicketId[];
  locked: readonly LockedTicket[];
  links: readonly WorkItemLinkRow[];
  target: TicketStatusRow;
  byId: ReadonlyMap<TicketStatusId, TicketStatusRow>;
  mapping: ProjectStatusMapRow | undefined;
  snapshot: TaskSyncSnapshot;
  finality: ReadonlyMap<string, FinalityGroup>;
  allowReopen: boolean;
}): { ticket: LockedTicket; link: WorkItemLinkRow }[] {
  const lockedMap = new Map(params.locked.map((t) => [t.id, t]));
  const linkByTicketId = new Map(
    params.links.map((l) => [formatNodeId("ticket", l.sourceId), l]),
  );
  const policy = params.mapping?.multiTaskPolicy ?? "all_final";
  const result: { ticket: LockedTicket; link: WorkItemLinkRow }[] = [];
  for (const tid of params.ticketIds) {
    const ticket = lockedMap.get(tid);
    const link = linkByTicketId.get(tid);
    if (!ticket || !link) continue;
    if (
      !finalityPasses(
        params.snapshot,
        policy,
        params.finality.get(link.sourceId),
      )
    ) {
      continue;
    }
    const eligible = shouldTransitionTicket({
      ticket,
      target: params.target,
      currentCategory: params.byId.get(ticket.statusId)?.category,
      mapping: params.mapping,
      snapshot: params.snapshot,
      allowReopen: params.allowReopen,
    });
    if (eligible) result.push({ ticket, link });
  }
  return result;
}

async function commitTicketTransitions(
  db: Database,
  params: {
    jobId: string;
    origin: string;
    snapshot: TaskSyncSnapshot;
    target: TicketStatusRow;
    toApply: readonly { ticket: LockedTicket; link: WorkItemLinkRow }[];
  },
): Promise<QuillsChange[]> {
  const { jobId, origin, snapshot, target, toApply } = params;
  const rev = snapshot.statusRevision.toString();
  const claimed = await recordSyncHops(
    db,
    toApply.map(({ ticket, link }) => ({
      hopKey: `auto:internal:${jobId}:ticket:${ticket.id}:v${rev}`,
      eventId: jobId,
      linkId: link.id,
      entityType: "ticket",
      entityId: ticket.id,
      entityVersion: rev,
      origin,
      direction: "internal",
      status: "applied",
      details: {
        fromStatus: ticket.statusId,
        toStatus: target.id,
        columnId: snapshot.columnId ?? undefined,
        source: "task",
      },
    })),
  );
  const events: QuillsChange[] = [];
  for (const { ticket } of toApply) {
    if (!claimed.has(`auto:internal:${jobId}:ticket:${ticket.id}:v${rev}`)) {
      continue;
    }
    await changeStatus(db, null, ticket, target, true);
    events.push({
      type: "ticket.status_changed",
      entityType: "ticket",
      entityId: ticket.id,
      payload: { statusId: target.id, source: "task" },
    });
  }
  return events;
}

/** Locks linked tickets (`lockTickets(true)`) and applies automated status transitions. */
export async function applyTicketTransitions(
  db: Database,
  input: {
    jobId: string;
    origin: string;
    snapshot: TaskSyncSnapshot;
    mapping: ProjectStatusMapRow | undefined;
    links: readonly WorkItemLinkRow[];
  },
): Promise<{ events: QuillsChange[] }> {
  const { links, mapping, snapshot, jobId, origin } = input;
  if (!links.length) return { events: [] };
  const { target, byId } = await resolveDefaultTicketTarget(
    db,
    snapshot,
    mapping,
  );
  if (!target) return { events: [] };
  const ticketIds = [
    ...new Set(
      links.map((l) => formatNodeId("ticket", l.sourceId) as TicketId),
    ),
  ].sort();
  const locked = await lockTickets(db, ticketIds, true);
  // Read sibling task finality AFTER acquiring FOR UPDATE locks on parent tickets so
  // concurrent final-task transitions cannot both observe the other sibling as non-final.
  const finality = await computeSiblingFinality(
    db,
    "ticket",
    links.map((l) => l.sourceId),
  );
  const reopenPolicy = await readReopenPolicy(db);
  const allowReopen =
    (mapping?.reopenOnRegress ?? true) &&
    reopenPolicy.mode !== "never_link_new";
  const toApply = selectEligibleTickets({
    ticketIds,
    locked,
    links,
    target,
    byId,
    mapping,
    snapshot,
    finality,
    allowReopen,
  });
  if (!toApply.length) return { events: [] };
  const events = await commitTicketTransitions(db, {
    jobId,
    origin,
    snapshot,
    target,
    toApply,
  });
  return { events };
}
