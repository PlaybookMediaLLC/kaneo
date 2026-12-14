import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import type { JobQueueRow } from "../../../database/quills/schema/job-queue";
import type { providerJson } from "../../framework/integration-config";
import { loadEvent } from "../fanout";
import { finishQuillsJob } from "../queue";
import {
  performSocialProviderCall,
  prepareAndClaimSocialDelivery,
  resolveConversationIdForMessage,
  settleSocialDeliveryOutcome,
  type SocialDeliveryResult,
} from "./social-delivery";

/**
 * Executes one queued outbound social/messaging channel delivery job on `quills.webhook`
 * using a strict 3-phase DB/HTTP boundary (ADR-006):
 *   Tx 1: load event, resolve conversation/target, commit claimDelivery
 *   HTTP: call allowlisted provider outside any DB transaction
 *   Tx 2: commit settleDelivery, message metadata, and integration health
 *   Tx 3: commit finishQuillsJob with the job's leaseToken
 */
export async function runSocialDeliveryJob(
  workspaceId: string,
  job: JobQueueRow,
  options?: { fetchJson?: typeof providerJson },
): Promise<void> {
  const payload = job.payload as { eventId?: unknown };
  const eventId = typeof payload.eventId === "string" ? payload.eventId : null;
  if (!eventId) {
    await withQuillsSystemWorkspace(workspaceId, (db) =>
      finishQuillsJob(db, job.id, job.leaseToken!),
    );
    return;
  }

  // Tx 1: load event, resolve target & conversationId, and commit delivery claim.
  const prepared = await withQuillsSystemWorkspace(workspaceId, async (db) => {
    const event = await loadEvent(db, eventId);
    if (!event) return { status: "skipped" as const, reason: "event_missing" };
    const eventPayload = event.payload as { conversationId?: unknown };
    const conversationId =
      typeof eventPayload.conversationId === "string" &&
      eventPayload.conversationId
        ? eventPayload.conversationId
        : await resolveConversationIdForMessage(db, event.entityId);
    if (!conversationId) {
      return { status: "skipped" as const, reason: "conversation_missing" };
    }
    return prepareAndClaimSocialDelivery(db, {
      workspaceId,
      conversationId,
      messageId: event.entityId,
    });
  });

  // Outside any DB transaction: call provider, then settle in Tx 2.
  let result: SocialDeliveryResult;
  if (prepared.status === "send") {
    const outcome = await performSocialProviderCall(
      prepared.claimed.request,
      options?.fetchJson,
    );
    result = await withQuillsSystemWorkspace(workspaceId, (db) =>
      settleSocialDeliveryOutcome(db, prepared.claimed, outcome),
    );
  } else {
    result = prepared;
  }

  // Tx 3: finish job with exact leaseToken; uncertain outcomes fail permanently.
  const error =
    result.status === "failed" || result.status === "uncertain"
      ? result.error
      : undefined;
  const permanent = result.status === "uncertain";
  await withQuillsSystemWorkspace(workspaceId, (db) =>
    finishQuillsJob(db, job.id, job.leaseToken!, error, permanent),
  );
}
