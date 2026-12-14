// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type {
  MessagingChannel,
  NormalizedChannelMessage,
} from "@quills/ai/channels";
import { and, eq, isNull, sql } from "drizzle-orm";
import { principal } from "../../database/quills/schema/auth";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { channelIdentities } from "../../database/quills/schema/channel-identities";
import { channelThreads } from "../../database/quills/schema/channel-threads";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import { integrations } from "../../database/quills/schema/integrations";
import type { Database } from "../framework/define-route";
import { deliverySeen, recordDelivery } from "../framework/signed";
import { preview } from "../support/conversation-model";

export {
  buildChannelView,
  buildNextChannelConfig,
  ensureDefaultTeam,
  mergeMessagingSecrets,
  resolveMetaProvider,
  webhookPathFor,
  type StoredChannelConfig,
} from "./social-config";

export type SocialIngestResult = {
  conversationId: string;
  messageId: string;
  createdConversation: boolean;
  channel: MessagingChannel;
};

export function toIngestedEvents(results: readonly SocialIngestResult[]) {
  return results.map((r) => ({
    type: "message.created" as const,
    entityType: "conversation_message" as const,
    entityId: r.messageId,
    payload: { conversationId: r.conversationId, channel: r.channel },
  }));
}

async function resolveChannelSender(
  db: Database,
  channel: MessagingChannel,
  externalId: string,
  displayName: string | null,
) {
  const normalized = externalId.trim();
  const [existing] = await db
    .select({ id: channelIdentities.principalId })
    .from(channelIdentities)
    .where(
      and(
        eq(channelIdentities.channel, channel),
        eq(channelIdentities.externalId, normalized),
      ),
    )
    .limit(1);
  if (existing) return existing.id;

  const [lead] = await db
    .insert(principal)
    .values({
      role: "user",
      type: "anonymous",
      displayName: (displayName?.trim() || normalized).slice(0, 200),
      createdAt: new Date(),
    })
    .returning({ id: principal.id });
  const inserted = await db
    .insert(channelIdentities)
    .values({
      channel,
      externalId: normalized,
      principalId: lead!.id,
      verified: false,
    })
    .onConflictDoNothing()
    .returning({ id: channelIdentities.principalId });
  if (inserted.length > 0) return lead!.id;
  await db.delete(principal).where(eq(principal.id, lead!.id));
  const [raced] = await db
    .select({ id: channelIdentities.principalId })
    .from(channelIdentities)
    .where(
      and(
        eq(channelIdentities.channel, channel),
        eq(channelIdentities.externalId, normalized),
      ),
    )
    .limit(1);
  return raced!.id;
}

async function findChannelThread(
  db: Database,
  accountId: (typeof channelAccounts.$inferSelect)["id"],
  threadKey: string,
) {
  const [row] = await db
    .select({ conversationId: channelThreads.conversationId })
    .from(channelThreads)
    .where(
      and(
        eq(channelThreads.channelAccountId, accountId),
        eq(channelThreads.externalThreadKey, threadKey),
      ),
    )
    .limit(1);
  return row;
}

async function resolveOrCreateThread(
  db: Database,
  input: {
    accountId: (typeof channelAccounts.$inferSelect)["id"];
    channel: MessagingChannel;
    threadKey: string;
    senderPrincipalId: (typeof principal.$inferSelect)["id"];
    firstBody: string;
  },
) {
  const existing = await findChannelThread(
    db,
    input.accountId,
    input.threadKey,
  );
  if (existing) {
    return { conversationId: existing.conversationId, created: false };
  }

  const now = new Date();
  const [conv] = await db
    .insert(conversations)
    .values({
      visitorPrincipalId: input.senderPrincipalId,
      channel: input.channel,
      source: input.channel,
      channelAccountId: input.accountId,
      subject: preview(input.firstBody) || `${input.channel} conversation`,
      lastMessagePreview: preview(input.firstBody),
      lastMessageAt: now,
      waitingSince: now,
    })
    .returning({ id: conversations.id });
  const thread = await db
    .insert(channelThreads)
    .values({
      channelAccountId: input.accountId,
      externalThreadKey: input.threadKey,
      conversationId: conv!.id,
    })
    .onConflictDoNothing()
    .returning({ conversationId: channelThreads.conversationId });
  if (thread.length > 0) return { conversationId: conv!.id, created: true };

  await db.delete(conversations).where(eq(conversations.id, conv!.id));
  const raced = await findChannelThread(db, input.accountId, input.threadKey);
  return { conversationId: raced!.conversationId, created: false };
}

function buildMessageBody(msg: NormalizedChannelMessage): string {
  const text = msg.body.trim();
  if (text) return text.slice(0, 10_000);
  return msg.mediaUrls.length > 0
    ? `[Attachment: ${msg.mediaUrls[0]}]`.slice(0, 10_000)
    : `(${msg.provider} message)`;
}

async function appendInboundSocialMessage(
  db: Database,
  input: {
    integrationId: (typeof integrations.$inferSelect)["id"];
    conversationId: (typeof conversations.$inferSelect)["id"];
    senderId: (typeof principal.$inferSelect)["id"];
    content: string;
    message: NormalizedChannelMessage;
  },
) {
  const [inserted] = await db
    .insert(conversationMessages)
    .values({
      conversationId: input.conversationId,
      principalId: input.senderId,
      senderType: "visitor",
      content: input.content,
      externalMessageId: input.message.externalMessageId,
      externalThreadId: input.message.externalThreadId,
    })
    .returning({
      id: conversationMessages.id,
      createdAt: conversationMessages.createdAt,
    });
  if (!inserted) return null;
  await db
    .update(conversations)
    .set({
      lastMessageAt: inserted.createdAt,
      lastMessagePreview: preview(input.content),
      waitingSince: sql`case when ${conversations.status} = 'closed' then ${conversations.waitingSince} else coalesce(${conversations.waitingSince}, now()) end`,
      archivedAt: null,
      updatedAt: inserted.createdAt,
    })
    .where(eq(conversations.id, input.conversationId));
  await db
    .update(integrations)
    .set({ lastInboundAt: new Date() })
    .where(eq(integrations.id, input.integrationId));
  return inserted.id;
}

/**
 * Ingests one normalized inbound social/messaging turn inside the caller's signed workspace
 * transaction: deduplicates by externalMessageId, resolves identity & thread, and appends the message.
 */
export async function ingestSocialMessage(
  db: Database,
  input: {
    integrationId: (typeof integrations.$inferSelect)["id"];
    message: NormalizedChannelMessage;
  },
): Promise<SocialIngestResult | null> {
  const { message, integrationId } = input;
  const dedupeKey = `social-msg:${message.provider}`;
  if (
    (await deliverySeen(db, dedupeKey, message.externalMessageId)) ||
    !(await recordDelivery(db, dedupeKey, message.externalMessageId))
  ) {
    return null;
  }
  const [account] = await db
    .select({ id: channelAccounts.id, config: channelAccounts.config })
    .from(channelAccounts)
    .where(
      and(
        eq(channelAccounts.channel, message.provider),
        eq(channelAccounts.role, "connection"),
        isNull(channelAccounts.deletedAt),
      ),
    )
    .limit(1);
  if (!account || account.config.integrationId !== integrationId) return null;

  const content = buildMessageBody(message);
  const senderId = await resolveChannelSender(
    db,
    message.provider,
    message.senderExternalId,
    message.senderName,
  );
  const { conversationId, created } = await resolveOrCreateThread(db, {
    accountId: account.id,
    channel: message.provider,
    threadKey: message.externalThreadId,
    senderPrincipalId: senderId,
    firstBody: content,
  });
  const messageId = await appendInboundSocialMessage(db, {
    integrationId,
    conversationId,
    senderId,
    content,
    message,
  });
  if (!messageId) return null;
  return {
    conversationId,
    messageId,
    createdConversation: created,
    channel: message.provider,
  };
}
