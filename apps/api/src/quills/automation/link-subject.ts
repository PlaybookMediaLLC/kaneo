import { isTypeId, type TypeId } from "@kaneo/ids";
import { and, eq, isNull, or } from "drizzle-orm";
import type { Database } from "../../database/quills/client";
import { principal } from "../../database/quills/schema/auth";
import type { EventRow } from "../../database/quills/schema/events";
import { ticketConversations } from "../../database/quills/schema/tickets";
import { workItemLinks } from "../../database/quills/schema/work-item-links";
import { workflows } from "../../database/quills/schema/workflows";
import { formatNodeId, normalizeNodeId } from "../links/node-ids";
import { actingPrincipal } from "./model";

export const LINK_TRIGGERS = new Set([
  "link.created",
  "link.deleted",
  "link.state_changed",
]);

export const MAX_WORKFLOW_DEPTH = 5;

export type LinkTriggerEvent = Pick<
  EventRow,
  "eventId" | "type" | "entityType" | "entityId" | "payload"
> & { context?: EventRow["context"] };

export function linkContextOf(event: LinkTriggerEvent) {
  if (!LINK_TRIGGERS.has(event.type)) return null;
  const p = event.payload as Record<string, string | undefined>;
  return {
    relation: p.relation ?? null,
    sourceType: p.sourceType ?? null,
    targetType: p.targetType ?? null,
    externalState: p.externalState ?? null,
    syncMode: p.syncMode ?? null,
  };
}

function directConversationFromPayload(
  p: Record<string, string | undefined>,
): TypeId<"conversation"> | undefined {
  if (
    p.sourceType === "conversation" &&
    p.sourceId &&
    isTypeId(p.sourceId, "conversation")
  ) {
    return p.sourceId;
  }
  if (
    p.targetType === "conversation" &&
    p.targetId &&
    isTypeId(p.targetId, "conversation")
  ) {
    return p.targetId;
  }
  return undefined;
}

function ticketIdFromPayload(
  p: Record<string, string | undefined>,
): TypeId<"ticket"> | undefined {
  if (
    p.sourceType === "ticket" &&
    p.sourceId &&
    isTypeId(p.sourceId, "ticket")
  ) {
    return p.sourceId;
  }
  if (
    p.targetType === "ticket" &&
    p.targetId &&
    isTypeId(p.targetId, "ticket")
  ) {
    return p.targetId;
  }
  return undefined;
}

async function lookupConversationByWorkItemLink(
  db: Database,
  nodeType: "post" | "ticket",
  rawNodeId: string,
): Promise<TypeId<"conversation"> | undefined> {
  const nodeId = normalizeNodeId(nodeType, rawNodeId);
  const [convLink] = await db
    .select({
      sourceType: workItemLinks.sourceType,
      sourceId: workItemLinks.sourceId,
      targetId: workItemLinks.targetId,
    })
    .from(workItemLinks)
    .where(
      or(
        and(
          eq(workItemLinks.sourceType, "conversation"),
          eq(workItemLinks.targetType, nodeType),
          eq(workItemLinks.targetId, nodeId),
        ),
        and(
          eq(workItemLinks.sourceType, nodeType),
          eq(workItemLinks.sourceId, nodeId),
          eq(workItemLinks.targetType, "conversation"),
        ),
      ),
    )
    .limit(1);
  if (!convLink) return undefined;
  const rawConv =
    convLink.sourceType === "conversation"
      ? formatNodeId("conversation", convLink.sourceId)
      : formatNodeId("conversation", convLink.targetId);
  return isTypeId(rawConv, "conversation") ? rawConv : undefined;
}

/** Resolves a conversation linked to a `link.*` event (directly, via ticket pair, or via work_item_link). */
export async function resolveConversationForLink(
  db: Database,
  event: LinkTriggerEvent,
): Promise<TypeId<"conversation"> | undefined> {
  const p = event.payload as Record<string, string | undefined>;
  const direct = directConversationFromPayload(p);
  if (direct) return direct;

  const ticketId = ticketIdFromPayload(p);
  if (ticketId) {
    const [pair] = await db
      .select({ conversationId: ticketConversations.conversationId })
      .from(ticketConversations)
      .where(eq(ticketConversations.ticketId, ticketId))
      .limit(1);
    if (pair) return pair.conversationId;
  }

  const nodeType =
    p.sourceType === "post" || p.sourceType === "ticket"
      ? p.sourceType
      : undefined;
  if (!nodeType || !p.sourceId) return undefined;
  return lookupConversationByWorkItemLink(db, nodeType, p.sourceId);
}

/** Resolves the acting teammate, workflow trigger match, and target conversation for a workflow run. */
export async function resolveWorkflowRunTarget(
  db: Database,
  workflowId: TypeId<"workflow">,
  event: LinkTriggerEvent,
  initialConversationId: TypeId<"conversation"> | undefined,
  isLinkEvent: boolean,
) {
  const conversationId =
    initialConversationId ??
    (isLinkEvent ? await resolveConversationForLink(db, event) : undefined);
  const [workflow] = await db
    .select({
      id: workflows.id,
      triggerType: workflows.triggerType,
      graph: workflows.graph,
    })
    .from(workflows)
    .where(
      and(
        eq(workflows.id, workflowId),
        eq(workflows.status, "live"),
        isNull(workflows.deletedAt),
      ),
    );
  const triggerMatches =
    workflow &&
    (event.type === "workflow.run_requested" ||
      workflow.triggerType === event.type);
  if (!triggerMatches || !conversationId) return undefined;
  const principalId = await actingPrincipal(db, workflow.id);
  const [teammate] = principalId
    ? await db
        .select({ userId: principal.kaneoUserId })
        .from(principal)
        .where(eq(principal.id, principalId))
    : [];
  return {
    conversationId,
    principalId,
    userId: teammate?.userId ?? null,
    assigns: JSON.stringify(workflow.graph).includes('"assign_agent"'),
  };
}
