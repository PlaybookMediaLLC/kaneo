// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { isTypeId, type TicketStatusId } from "@kaneo/ids";
import { and, asc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import {
  postExternalLinks,
  ticketExternalLinks,
} from "../../database/quills/schema/external-links";
import { posts } from "../../database/quills/schema/posts";
import { postStatuses } from "../../database/quills/schema/statuses";
import { ticketStatuses } from "../../database/quills/schema/tickets";
import type { Database } from "../framework/define-route";
import {
  isEchoOfLastWrite,
  recordSyncHops,
  type SyncHopInput,
} from "../links/sync-ledger";
import { changeStatus, lockTickets } from "../support/ticket-lifecycle";

export interface InboundStatusChange {
  providerType: "github" | "gitlab";
  integrationId: string;
  externalId: string;
  status: string;
  at: Date;
  config: Record<string, unknown>;
}

async function resolvePostTarget(
  db: Database,
  config: Record<string, unknown>,
  statusName: string,
) {
  const mapped = (
    config.statusMappings as Record<string, unknown> | undefined
  )?.[statusName];
  if (typeof mapped !== "string" || !isTypeId(mapped, "post_status")) {
    return undefined;
  }
  const [row] = await db
    .select({ id: postStatuses.id })
    .from(postStatuses)
    .where(and(eq(postStatuses.id, mapped), isNull(postStatuses.deletedAt)));
  return row;
}

async function resolveTicketTarget(
  db: Database,
  config: Record<string, unknown>,
  statusName: string,
) {
  const mapped = (
    config.ticketStatusMappings as Record<string, unknown> | undefined
  )?.[statusName];
  if (typeof mapped === "string" && isTypeId(mapped, "ticket_status")) {
    const [row] = await db
      .select()
      .from(ticketStatuses)
      .where(
        and(
          eq(ticketStatuses.id, mapped as TicketStatusId),
          isNull(ticketStatuses.deletedAt),
        ),
      );
    if (row) return row;
  }
  const closing = statusName.toLowerCase() === "closed";
  const all = await db
    .select()
    .from(ticketStatuses)
    .where(isNull(ticketStatuses.deletedAt))
    .orderBy(asc(ticketStatuses.position));
  return closing
    ? all.find((s) => s.category === "closed")
    : (all.find((s) => s.category === "open" && s.isDefault) ??
        all.find((s) => s.category === "open"));
}

async function applyInboundPostLinks(
  db: Database,
  input: InboundStatusChange,
  postTarget: { id: (typeof postStatuses.$inferSelect)["id"] } | undefined,
): Promise<{ postId: string; statusId: string }[]> {
  const postLinks = await db
    .select({
      id: postExternalLinks.id,
      postId: postExternalLinks.postId,
      remoteStateAt: postExternalLinks.remoteStateAt,
    })
    .from(postExternalLinks)
    .where(
      and(
        eq(postExternalLinks.integrationId, input.integrationId as never),
        eq(postExternalLinks.externalId, input.externalId),
        eq(postExternalLinks.status, "active"),
      ),
    )
    .limit(50)
    .for("update");
  const fresh = postLinks.filter(
    (link) => !link.remoteStateAt || link.remoteStateAt < input.at,
  );
  if (!fresh.length) return [];

  await db
    .update(postExternalLinks)
    .set({ remoteState: input.status, remoteStateAt: input.at })
    .where(
      inArray(
        postExternalLinks.id,
        fresh.map((l) => l.id),
      ),
    );
  if (!postTarget) return [];

  const updated = await db
    .update(posts)
    .set({ statusId: postTarget.id, updatedAt: new Date() })
    .where(
      and(
        inArray(
          posts.id,
          fresh.map((l) => l.postId),
        ),
        isNull(posts.deletedAt),
        or(isNull(posts.statusId), ne(posts.statusId, postTarget.id)),
      ),
    )
    .returning({ id: posts.id });
  return updated.map((p) => ({ postId: p.id, statusId: postTarget.id }));
}

async function applyInboundTicketLinks(
  db: Database,
  input: InboundStatusChange,
  ticketTarget: typeof ticketStatuses.$inferSelect | undefined,
): Promise<{ ticketId: string; statusId: string }[]> {
  const ticketLinks = await db
    .select({
      id: ticketExternalLinks.id,
      ticketId: ticketExternalLinks.ticketId,
    })
    .from(ticketExternalLinks)
    .where(
      and(
        eq(ticketExternalLinks.integrationId, input.integrationId as never),
        eq(ticketExternalLinks.externalId, input.externalId),
      ),
    )
    .limit(50)
    .for("update");
  if (!ticketLinks.length || !ticketTarget) return [];

  const locked = await lockTickets(
    db,
    ticketLinks.map((l) => l.ticketId),
    true,
  );
  const changedTickets: { ticketId: string; statusId: string }[] = [];
  for (const ticket of locked) {
    if (ticket.statusId === ticketTarget.id) continue;
    await changeStatus(db, null, ticket, ticketTarget, true);
    changedTickets.push({ ticketId: ticket.id, statusId: ticketTarget.id });
  }
  await db
    .update(ticketExternalLinks)
    .set({ remoteState: input.status })
    .where(
      inArray(
        ticketExternalLinks.id,
        ticketLinks.map((l) => l.id),
      ),
    );
  return changedTickets;
}

function buildInboundHops(
  input: InboundStatusChange,
  providerRef: string,
  changed: readonly { postId: string; statusId: string }[],
  changedTickets: readonly { ticketId: string; statusId: string }[],
): SyncHopInput[] {
  const ver = input.at.toISOString();
  return [
    ...changed.map((c) => ({
      hopKey: `inbound:${providerRef}:post:${c.postId}:${ver}`,
      eventId: `${providerRef}:${ver}`,
      entityType: "post",
      entityId: c.postId,
      entityVersion: ver,
      origin: providerRef,
      providerRef,
      direction: "inbound" as const,
      status: "applied" as const,
      details: { toStatus: c.statusId, source: input.providerType },
    })),
    ...changedTickets.map((c) => ({
      hopKey: `inbound:${providerRef}:ticket:${c.ticketId}:${ver}`,
      eventId: `${providerRef}:${ver}`,
      entityType: "ticket",
      entityId: c.ticketId,
      entityVersion: ver,
      origin: providerRef,
      providerRef,
      direction: "inbound" as const,
      status: "applied" as const,
      details: { toStatus: c.statusId, source: input.providerType },
    })),
  ];
}

/**
 * Applies an inbound GitHub/GitLab close/reopen webhook to both linked posts and linked
 * tickets while suppressing echo loops via canonical `sync_ledger.provider_ref` (#297).
 */
export async function applyInboundExternalStatus(
  db: Database,
  input: InboundStatusChange,
): Promise<{
  changed: { postId: string; statusId: string }[];
  changedTickets: { ticketId: string; statusId: string }[];
}> {
  const providerRef = `${input.providerType}:${input.externalId}`;
  const ver = input.at.toISOString();
  const isEcho = await isEchoOfLastWrite(db, {
    entityType: input.providerType === "github" ? "gh_issue" : "external",
    entityId: input.externalId,
    incomingOrigin: providerRef,
    incomingVersion: ver,
    providerRef,
  });
  if (isEcho) {
    await recordSyncHops(db, [
      {
        hopKey: `dropped-echo:${providerRef}:${ver}`,
        eventId: `${providerRef}:${ver}`,
        entityType: input.providerType === "github" ? "gh_issue" : "external",
        entityId: input.externalId,
        entityVersion: ver,
        origin: providerRef,
        providerRef,
        direction: "inbound",
        status: "dropped_echo",
        details: { source: input.providerType, reason: "echo_of_last_write" },
      },
    ]);
    return { changed: [], changedTickets: [] };
  }

  const postTarget = await resolvePostTarget(db, input.config, input.status);
  const ticketTarget = await resolveTicketTarget(
    db,
    input.config,
    input.status,
  );
  const changed = await applyInboundPostLinks(db, input, postTarget);
  const changedTickets = await applyInboundTicketLinks(db, input, ticketTarget);
  const hops = buildInboundHops(input, providerRef, changed, changedTickets);
  if (hops.length) await recordSyncHops(db, hops);
  return { changed, changedTickets };
}
