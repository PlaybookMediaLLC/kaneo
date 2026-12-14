import {
  MESSAGING_CHANNELS,
  normalizeDiscordInteractionPayload,
  normalizeMetaWebhookPayload,
  normalizeTwilioSmsPayload,
} from "@quills/ai/channels";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { integrations } from "../../database/quills/schema/integrations";
import { apiRouter, type BaseVariables } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import {
  discordWebhook,
  metaWebhook,
  twilioSmsWebhook,
} from "../framework/signed";
import {
  buildChannelView,
  resolveMetaProvider,
  saveChannelAccount,
  saveChannelIntegration,
  type StoredChannelConfig,
} from "./social-config";
import {
  ingestSocialMessage,
  toIngestedEvents,
  type SocialIngestResult,
} from "./social-ingest";
import {
  deleteMessagingChannelResponseSchema,
  discordInteractionBodySchema,
  discordInteractionResponseSchema,
  messagingChannelItemSchema,
  messagingChannelListResponseSchema,
  messagingChannelParamSchema,
  metaWebhookBodySchema,
  socialIntegrationParamsSchema,
  socialWebhookAckSchema,
  twilioSmsWebhookBodySchema,
  upsertMessagingChannelBodySchema,
} from "./social-schema";

const listMessagingChannels = defineQuillsRoute({
  method: "get",
  path: "/channels/messaging",
  operationId: "listQuillsMessagingChannels",
  summary: "List social and messaging channel configurations",
  action: "read",
  response: messagingChannelListResponseSchema,
  responseDescription: "Configured state of all 5 messaging channels",
  handler: async ({ db }) => {
    const [intRows, acctRows] = await Promise.all([
      db
        .select({
          id: integrations.id,
          integrationType: integrations.integrationType,
          status: integrations.status,
          config: integrations.config,
          secrets: integrations.secrets,
          updatedAt: integrations.updatedAt,
        })
        .from(integrations)
        .where(inArray(integrations.integrationType, [...MESSAGING_CHANNELS]))
        .limit(10),
      db
        .select({
          id: channelAccounts.id,
          channel: channelAccounts.channel,
          config: channelAccounts.config,
        })
        .from(channelAccounts)
        .where(
          and(
            inArray(channelAccounts.channel, [...MESSAGING_CHANNELS]),
            eq(channelAccounts.role, "connection"),
            isNull(channelAccounts.deletedAt),
          ),
        )
        .limit(10),
    ]);
    const intByType = new Map(intRows.map((r) => [r.integrationType, r]));
    const acctByChannel = new Map(acctRows.map((r) => [r.channel, r]));
    return {
      items: MESSAGING_CHANNELS.map((ch) =>
        buildChannelView(ch, intByType.get(ch), acctByChannel.get(ch)),
      ),
    };
  },
});

const upsertMessagingChannel = defineQuillsRoute({
  method: "put",
  path: "/channels/messaging/{channel}",
  operationId: "upsertQuillsMessagingChannel",
  summary: "Configure a social or messaging channel",
  action: "manage_settings",
  params: messagingChannelParamSchema,
  body: upsertMessagingChannelBodySchema,
  response: messagingChannelItemSchema,
  responseDescription: "Updated messaging channel configuration",
  errors: { 409: "Encryption key is not configured" },
  event: ({ params }, result) => ({
    type: "channel_account.updated",
    entityType: "channel_account",
    entityId: result.accountId!,
    payload: { channel: params.channel, enabled: String(result.enabled) },
  }),
  handler: async ({ db, actor, params, body }) => {
    const { savedInt, nextConfig, now } = await saveChannelIntegration(
      db,
      params.channel,
      actor.principalId,
      body,
    );
    const savedAcct = await saveChannelAccount(
      db,
      params.channel,
      savedInt.id,
      nextConfig,
      now,
    );
    return {
      ...buildChannelView(
        params.channel,
        savedInt,
        body.enabled ? savedAcct : undefined,
      ),
      accountId: savedAcct.id,
    };
  },
});

const deleteMessagingChannel = defineQuillsRoute({
  method: "delete",
  path: "/channels/messaging/{channel}",
  operationId: "deleteQuillsMessagingChannel",
  summary: "Disconnect a social or messaging channel",
  action: "manage_settings",
  params: messagingChannelParamSchema,
  response: deleteMessagingChannelResponseSchema,
  responseDescription: "Channel disconnect status",
  event: ({ params }, result) =>
    result.deleted && result.accountId
      ? {
          type: "channel_account.updated",
          entityType: "channel_account",
          entityId: result.accountId,
          payload: { channel: params.channel, enabled: "false" },
        }
      : false,
  handler: async ({ db, params }) => {
    const now = new Date();
    const [existingInt] = await db
      .select({
        id: integrations.id,
        status: integrations.status,
        config: integrations.config,
      })
      .from(integrations)
      .where(eq(integrations.integrationType, params.channel))
      .limit(1);
    const [disabledAcct] = await db
      .update(channelAccounts)
      .set({ deletedAt: now, updatedAt: now })
      .where(
        and(
          eq(channelAccounts.channel, params.channel),
          eq(channelAccounts.role, "connection"),
          isNull(channelAccounts.deletedAt),
        ),
      )
      .returning({ id: channelAccounts.id });
    const wasConfigured = Boolean(
      existingInt && existingInt.status !== "disabled",
    );
    if (existingInt && wasConfigured) {
      await db
        .update(integrations)
        .set({
          status: "disabled",
          secrets: null,
          config: {
            ...(existingInt.config as StoredChannelConfig),
            enabled: false,
          },
          updatedAt: now,
        })
        .where(eq(integrations.id, existingInt.id));
    }
    return {
      channel: params.channel,
      deleted: Boolean(wasConfigured || disabledAcct),
      accountId: disabledAcct?.id ?? existingInt?.id ?? null,
    };
  },
});

function ingestedWebhookEvents(messageIds: readonly string[], raw: unknown) {
  const results = (raw as { results?: SocialIngestResult[] } | null)?.results;
  if (results) return toIngestedEvents(results);
  return messageIds.map((entityId) => ({
    type: "message.created" as const,
    entityType: "conversation_message" as const,
    entityId,
  }));
}

const receiveMetaWebhook = defineQuillsRoute({
  method: "post",
  path: "/channels/meta/{integrationId}/webhook",
  operationId: "receiveQuillsMetaWebhook",
  summary: "Receive a signed Meta messaging webhook",
  audience: "signed",
  verifier: metaWebhook,
  replay: { received: true, ingested: 0, messageIds: [] },
  action: "update",
  params: socialIntegrationParamsSchema,
  body: metaWebhookBodySchema,
  response: socialWebhookAckSchema,
  responseDescription: "Meta webhook ingestion summary",
  event: (_input, result, raw) => ingestedWebhookEvents(result.messageIds, raw),
  handler: async ({ db, credential, body }) => {
    const provider = resolveMetaProvider(credential.type, body.object);
    const normalized = normalizeMetaWebhookPayload(provider, body).slice(0, 25);
    const settled = await Promise.all(
      normalized.map((message) =>
        ingestSocialMessage(db, {
          integrationId: credential.integrationId,
          message,
        }),
      ),
    );
    const results = settled.filter(
      (item): item is SocialIngestResult => item !== null,
    );
    return {
      received: true,
      ingested: results.length,
      messageIds: results.map((r) => r.messageId),
      results,
    };
  },
});

const receiveTwilioSmsWebhook = defineQuillsRoute({
  method: "post",
  path: "/channels/twilio-sms/{integrationId}/webhook",
  operationId: "receiveQuillsTwilioSmsWebhook",
  summary: "Receive a signed Twilio SMS webhook",
  audience: "signed",
  verifier: twilioSmsWebhook,
  formBody: true,
  replay: { received: true, ingested: 0, messageIds: [] },
  action: "update",
  params: socialIntegrationParamsSchema,
  body: twilioSmsWebhookBodySchema,
  response: socialWebhookAckSchema,
  responseDescription: "Twilio SMS webhook ingestion summary",
  event: (_input, result, raw) => ingestedWebhookEvents(result.messageIds, raw),
  handler: async ({ db, credential, body }) => {
    const form = Object.fromEntries(
      Object.entries(body).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
    const normalized = normalizeTwilioSmsPayload(
      form,
      new Date().toISOString(),
    );
    if (!normalized)
      return { received: true, ingested: 0, messageIds: [], results: [] };
    const result = await ingestSocialMessage(db, {
      integrationId: credential.integrationId,
      message: normalized,
    });
    const results = result ? [result] : [];
    return {
      received: true,
      ingested: results.length,
      messageIds: results.map((r) => r.messageId),
      results,
    };
  },
});

const receiveDiscordWebhook = defineQuillsRoute({
  method: "post",
  path: "/channels/discord/{integrationId}/interactions",
  operationId: "receiveQuillsDiscordWebhook",
  summary: "Receive a signed Discord HTTP interaction",
  audience: "signed",
  verifier: discordWebhook,
  replay: { type: 4, data: { content: "Message already received." } },
  action: "update",
  params: socialIntegrationParamsSchema,
  body: discordInteractionBodySchema,
  response: discordInteractionResponseSchema,
  responseDescription: "Discord interaction acknowledgement",
  event: (_input, result, raw) =>
    ingestedWebhookEvents(result.messageId ? [result.messageId] : [], raw),
  handler: async ({ db, credential, body }) => {
    const normalized = normalizeDiscordInteractionPayload(body);
    if (normalized.kind === "ping") return { type: 1, results: [] };
    if (normalized.kind === "unsupported") {
      return {
        type: 4,
        data: { content: "Unsupported interaction type." },
        results: [],
      };
    }
    const result = await ingestSocialMessage(db, {
      integrationId: credential.integrationId,
      message: {
        provider: "discord",
        externalMessageId: normalized.externalMessageId,
        externalThreadId: normalized.channelId,
        senderExternalId: normalized.authorId,
        senderName: normalized.authorName,
        body: normalized.content,
        timestampIso: new Date().toISOString(),
        mediaUrls: [],
      },
    });
    return {
      type: 4,
      data: { content: "Thanks! Your message has been received by support." },
      ...(result ? { messageId: result.messageId } : {}),
      results: result ? [result] : [],
    };
  },
});

export const socialChannelsRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listMessagingChannels)
  .openapi(...upsertMessagingChannel)
  .openapi(...deleteMessagingChannel);

export const socialPublicRouter = apiRouter<BaseVariables>()
  .openapi(...receiveMetaWebhook)
  .openapi(...receiveTwilioSmsWebhook)
  .openapi(...receiveDiscordWebhook);

export default socialChannelsRouter;
