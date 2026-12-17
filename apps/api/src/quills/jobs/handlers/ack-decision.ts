import { isTypeId } from "@kaneo/ids";
import { metrics } from "@opentelemetry/api";
import { emitOtelLog } from "../../../otel";
import type { DeliveryEvent } from "../fanout";

type Reason =
  | "sent"
  | "disabled"
  | "not_first"
  | "automated"
  | "bulk"
  | "blocked"
  | "spam"
  | "agent_replied"
  | "office_hours"
  | "no_reply_address"
  | "cooldown"
  | "already_sent"
  | "fast_replies"
  | "ineligible"
  | "provider_skipped";

export function recordAckDecision(
  workspaceId: string | undefined,
  conversationId: unknown,
  reason: Reason,
) {
  const decision = reason === "sent" ? "sent" : "skipped";
  // Only validated internal IDs belong in the log. Metric labels are bounded.
  emitOtelLog("info", "quills.auto_ack.decision", {
    workspace_id: workspaceId,
    conversation_id:
      typeof conversationId === "string" &&
      isTypeId(conversationId, "conversation")
        ? conversationId
        : undefined,
    decision,
    reason,
  });
  metrics
    .getMeter("albus-api")
    .createCounter("quills_auto_ack_total")
    .add(1, { decision, reason });
}

export function skipAck(
  event: DeliveryEvent,
  reason: Exclude<Reason, "sent">,
  conversationId?: string,
) {
  if (event.type === "conversation.email_received") {
    const payload = event.payload as Record<string, unknown>;
    recordAckDecision(
      event.workspaceId,
      conversationId ??
        event.resolvedConversationId ??
        (event.entityType === "conversation"
          ? event.entityId
          : payload.conversationId),
      reason,
    );
  }
  return undefined;
}
