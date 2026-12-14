import { isTypeId } from "@kaneo/ids";
import { MESSAGING_CHANNELS, type MessagingChannel } from "@quills/ai/channels";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../../../database/quills/client";
import { channelAccounts } from "../../../database/quills/schema/channel-accounts";
import { channelThreads } from "../../../database/quills/schema/channel-threads";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import { integrations } from "../../../database/quills/schema/integrations";
import type { ChannelDelivery } from "../../../database/quills/types";
import {
  openCredentials,
  ProviderCallError,
  providerJson,
} from "../../framework/integration-config";
import { claimDelivery, settleDelivery } from "../ledger";
import {
  buildSocialProviderRequest,
  extractExternalId,
  SOCIAL_PROVIDER_HOST_ALLOWLIST,
  type SocialDeliveryTarget,
  type SocialProviderRequest,
} from "./social-delivery-providers";

export {
  buildSocialProviderRequest,
  SOCIAL_PROVIDER_HOST_ALLOWLIST,
  type SocialDeliveryTarget,
  type SocialProviderRequest,
};

type MessageId = (typeof conversationMessages.$inferSelect)["id"];
type ConversationId = (typeof conversations.$inferSelect)["id"];
type IntegrationId = (typeof integrations.$inferSelect)["id"];

export type SocialDeliveryResult =
  | { status: "sent"; externalId: string | null }
  | { status: "already_sent" }
  | { status: "skipped"; reason: string }
  | { status: "failed" | "uncertain"; error: string };

export type ClaimedSocialDelivery = {
  key: string;
  messageId: MessageId;
  target: SocialDeliveryTarget;
  request: SocialProviderRequest;
};

export type PreparedSocialDelivery =
  | { status: "send"; claimed: ClaimedSocialDelivery }
  | SocialDeliveryResult;

export type SocialSendOutcome =
  | { ok: true; response: unknown }
  | { ok: false; error: unknown };

const UNCERTAIN_MESSAGE =
  "Delivery status is uncertain. Check the provider before retrying.";

function isMessagingChannel(value: string): value is MessagingChannel {
  return (MESSAGING_CHANNELS as readonly string[]).includes(value);
}

async function markChannelDelivery(
  db: Database,
  messageId: MessageId,
  channel: MessagingChannel,
  delivery: Pick<ChannelDelivery, "status" | "externalId" | "error">,
) {
  const patch = {
    channelDelivery: { channel, at: new Date().toISOString(), ...delivery },
  };
  await db
    .update(conversationMessages)
    .set({
      metadata: sql`coalesce(${conversationMessages.metadata}, '{}'::jsonb) || ${JSON.stringify(patch)}::jsonb`,
    })
    .where(eq(conversationMessages.id, messageId));
}

async function loadActiveIntegration(
  db: Database,
  integrationId: IntegrationId,
) {
  const [integration] = await db
    .select({
      id: integrations.id,
      config: integrations.config,
      secrets: integrations.secrets,
    })
    .from(integrations)
    .where(
      and(
        eq(integrations.id, integrationId),
        eq(integrations.status, "active"),
      ),
    )
    .limit(1);
  const secrets = openCredentials(integration?.secrets ?? null);
  return integration && secrets ? { ...integration, secrets } : null;
}

async function fetchDeliveryMessageRow(
  db: Database,
  conversationId: ConversationId,
  messageId: MessageId,
) {
  const [row] = await db
    .select({
      content: conversationMessages.content,
      deletedAt: conversationMessages.deletedAt,
      senderType: conversationMessages.senderType,
      isInternal: conversationMessages.isInternal,
      channel: conversations.channel,
      threadKey: channelThreads.externalThreadKey,
      accountConfig: channelAccounts.config,
      accountDeletedAt: channelAccounts.deletedAt,
    })
    .from(conversationMessages)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationMessages.conversationId),
    )
    .leftJoin(
      channelThreads,
      eq(channelThreads.conversationId, conversations.id),
    )
    .leftJoin(
      channelAccounts,
      eq(channelAccounts.id, channelThreads.channelAccountId),
    )
    .where(
      and(
        eq(conversationMessages.id, messageId),
        eq(conversationMessages.conversationId, conversationId),
      ),
    )
    .limit(1);
  return row;
}

async function resolveDeliveryTarget(
  db: Database,
  conversationId: ConversationId,
  messageId: MessageId,
): Promise<
  SocialDeliveryTarget | { error: string; channel: MessagingChannel } | null
> {
  const row = await fetchDeliveryMessageRow(db, conversationId, messageId);
  if (!row || row.deletedAt || row.senderType !== "agent" || row.isInternal)
    return null;
  if (!isMessagingChannel(row.channel)) return null;
  const channel = row.channel;
  if (!row.threadKey) {
    return {
      channel,
      error: "Conversation is not linked to an external thread.",
    };
  }
  const integrationId = row.accountConfig?.integrationId;
  if (
    row.accountDeletedAt ||
    !integrationId ||
    !isTypeId(integrationId, "integration")
  ) {
    return { channel, error: "Messaging channel connection is disabled." };
  }
  const active = await loadActiveIntegration(
    db,
    integrationId as IntegrationId,
  );
  if (!active)
    return { channel, error: "Messaging channel credentials are missing." };
  return {
    channel,
    integrationId: active.id,
    threadKey: row.threadKey,
    content: row.content,
    config: active.config,
    secrets: active.secrets,
  };
}

/** True when an event represents a customer-visible teammate reply on a social messaging channel. */
export async function socialDeliveryDue(
  db: Database,
  event: { type: string; entityId: string },
): Promise<boolean> {
  if (
    event.type !== "message.created" ||
    !isTypeId(event.entityId, "conversation_msg")
  ) {
    return false;
  }
  const [row] = await db
    .select({ id: conversationMessages.id })
    .from(conversationMessages)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationMessages.conversationId),
    )
    .where(
      and(
        eq(conversationMessages.id, event.entityId as MessageId),
        inArray(conversations.channel, [...MESSAGING_CHANNELS]),
        eq(conversationMessages.senderType, "agent"),
        eq(conversationMessages.isInternal, false),
      ),
    )
    .limit(1);
  return Boolean(row);
}

async function settleDeliveryFailure(
  db: Database,
  input: {
    key: string;
    messageId: MessageId;
    target: SocialDeliveryTarget;
    error: unknown;
  },
): Promise<SocialDeliveryResult> {
  if (!(input.error instanceof ProviderCallError)) {
    await settleDelivery(db, input.key, "failed");
    const msg = "Delivery blocked";
    await markChannelDelivery(db, input.messageId, input.target.channel, {
      status: "failed",
      error: msg,
    });
    return { status: "failed", error: msg };
  }
  const uncertain = input.error.status === null || input.error.status >= 500;
  const errText = uncertain
    ? UNCERTAIN_MESSAGE
    : `Provider rejected delivery (${input.error.status}).`;
  await settleDelivery(db, input.key, uncertain ? "uncertain" : "failed");
  await markChannelDelivery(db, input.messageId, input.target.channel, {
    status: "failed",
    error: errText,
  });
  await db
    .update(integrations)
    .set({ lastError: errText, lastErrorAt: new Date() })
    .where(eq(integrations.id, input.target.integrationId));
  return { status: uncertain ? "uncertain" : "failed", error: errText };
}

/** Resolves a message's parent conversation ID when the event payload omitted it. */
export async function resolveConversationIdForMessage(
  db: Database,
  messageId: string,
): Promise<string> {
  if (!isTypeId(messageId, "conversation_msg")) return "";
  const [row] = await db
    .select({ conversationId: conversationMessages.conversationId })
    .from(conversationMessages)
    .where(eq(conversationMessages.id, messageId as MessageId))
    .limit(1);
  return row?.conversationId ?? "";
}

/** Phase 1 (Tx 1): validate target, build provider request, and commit delivery claim. */
export async function prepareAndClaimSocialDelivery(
  db: Database,
  payload: { workspaceId: string; conversationId: string; messageId: string },
): Promise<PreparedSocialDelivery> {
  if (
    !isTypeId(payload.messageId, "conversation_msg") ||
    !isTypeId(payload.conversationId, "conversation")
  ) {
    return { status: "skipped", reason: "invalid_ids" };
  }
  const messageId = payload.messageId as MessageId;
  const resolved = await resolveDeliveryTarget(
    db,
    payload.conversationId as ConversationId,
    messageId,
  );
  if (!resolved) return { status: "skipped", reason: "not_eligible" };
  if ("error" in resolved) {
    await markChannelDelivery(db, messageId, resolved.channel, {
      status: "failed",
      error: resolved.error,
    });
    return { status: "failed", error: resolved.error };
  }
  const request = buildSocialProviderRequest(resolved);
  if ("error" in request) {
    await markChannelDelivery(db, messageId, resolved.channel, {
      status: "failed",
      error: request.error,
    });
    return { status: "failed", error: request.error };
  }
  const key = `social:${resolved.channel}:${messageId}`;
  const claim = await claimDelivery(db, key, `social_${resolved.channel}`);
  if (claim === "completed") return { status: "already_sent" };
  if (claim === "uncertain") {
    await markChannelDelivery(db, messageId, resolved.channel, {
      status: "failed",
      error: UNCERTAIN_MESSAGE,
    });
    return { status: "uncertain", error: UNCERTAIN_MESSAGE };
  }
  return {
    status: "send",
    claimed: { key, messageId, target: resolved, request },
  };
}

/** Phase 2 (no DB tx): execute outbound HTTPS request against the allowlisted provider host. */
export async function performSocialProviderCall(
  request: SocialProviderRequest,
  sendJson: typeof providerJson = providerJson,
): Promise<SocialSendOutcome> {
  try {
    const response = await sendJson(
      request.url,
      request.init,
      request.hostAllowlist,
    );
    return { ok: true, response };
  } catch (error) {
    return { ok: false, error };
  }
}

/** Phase 3 (Tx 2): settle delivery ledger, message metadata, and integration health. */
export async function settleSocialDeliveryOutcome(
  db: Database,
  claimed: ClaimedSocialDelivery,
  outcome: SocialSendOutcome,
): Promise<SocialDeliveryResult> {
  if (!outcome.ok) {
    return settleDeliveryFailure(db, {
      key: claimed.key,
      messageId: claimed.messageId,
      target: claimed.target,
      error: outcome.error,
    });
  }
  const externalId = extractExternalId(
    claimed.target.channel,
    outcome.response,
  );
  await settleDelivery(db, claimed.key, "completed");
  await markChannelDelivery(db, claimed.messageId, claimed.target.channel, {
    status: "sent",
    ...(externalId ? { externalId } : {}),
  });
  await db
    .update(integrations)
    .set({ lastOutboundAt: new Date(), lastError: null, lastErrorAt: null })
    .where(eq(integrations.id, claimed.target.integrationId));
  return { status: "sent", externalId };
}

/** Convenience wrapper running claim, HTTP send, and settlement sequentially. */
export async function deliverSocialChannelReply(
  db: Database,
  payload: { workspaceId: string; conversationId: string; messageId: string },
  options?: { fetchJson?: typeof providerJson },
): Promise<SocialDeliveryResult> {
  const prepared = await prepareAndClaimSocialDelivery(db, payload);
  if (prepared.status !== "send") return prepared;
  const outcome = await performSocialProviderCall(
    prepared.claimed.request,
    options?.fetchJson ?? providerJson,
  );
  return settleSocialDeliveryOutcome(db, prepared.claimed, outcome);
}
