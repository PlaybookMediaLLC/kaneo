// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type { MessagingChannel, MetaProvider } from "@quills/ai/channels";
import { and, eq, isNull } from "drizzle-orm";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { integrations } from "../../database/quills/schema/integrations";
import { teams } from "../../database/quills/schema/teams";
import type { Database } from "../framework/define-route";
import {
  openCredentials,
  sealCredentials,
} from "../framework/integration-config";

export type StoredChannelConfig = {
  enabled?: boolean;
  externalAccountId?: string | null;
  phoneNumber?: string | null;
  pageId?: string | null;
  guildId?: string | null;
};

export function buildNextChannelConfig(
  prev: StoredChannelConfig,
  body: {
    enabled: boolean;
    externalAccountId?: string | null;
    phoneNumber?: string | null;
    pageId?: string | null;
    guildId?: string | null;
  },
): StoredChannelConfig {
  const pick = (
    val: string | null | undefined,
    fb: string | null | undefined,
  ) => (val !== undefined ? val : (fb ?? null));
  return {
    enabled: body.enabled,
    externalAccountId: pick(body.externalAccountId, prev.externalAccountId),
    phoneNumber: pick(body.phoneNumber, prev.phoneNumber),
    pageId: pick(body.pageId, prev.pageId),
    guildId: pick(body.guildId, prev.guildId),
  };
}

export function webhookPathFor(
  channel: MessagingChannel,
  integrationId: string,
): string {
  if (channel === "sms") {
    return `/quills-public/signed/channels/twilio-sms/${integrationId}/webhook`;
  }
  if (channel === "discord") {
    return `/quills-public/signed/channels/discord/${integrationId}/interactions`;
  }
  return `/quills-public/signed/channels/meta/${integrationId}/webhook`;
}

export async function ensureDefaultTeam(db: Database) {
  const [team] = await db
    .select({ id: teams.id })
    .from(teams)
    .where(and(eq(teams.isDefault, true), isNull(teams.deletedAt)))
    .limit(1);
  if (team) return team.id;
  const [created] = await db
    .insert(teams)
    .values({ name: "Support", isDefault: true })
    .returning({ id: teams.id });
  return created!.id;
}

function isChannelLinkedActive(
  row:
    | { id: string; status: string; config: Record<string, unknown> }
    | undefined,
  account: { config: { integrationId?: string } } | undefined,
): boolean {
  if (!row || !account || row.status !== "active") return false;
  const cfg = row.config as StoredChannelConfig;
  return cfg.enabled !== false && account.config.integrationId === row.id;
}

export function buildChannelView(
  channel: MessagingChannel,
  row:
    | {
        id: string;
        status: string;
        config: Record<string, unknown>;
        secrets: string | null;
        updatedAt: Date;
      }
    | undefined,
  account: { id: string; config: { integrationId?: string } } | undefined,
) {
  if (!row || row.status === "disabled") {
    return {
      accountId: null,
      channel,
      configured: false,
      enabled: false,
      externalAccountId: null,
      phoneNumber: null,
      pageId: null,
      guildId: null,
      webhookUrl: null,
      hasCredentials: false,
      updatedAt: null,
    };
  }
  const cfg = row.config as StoredChannelConfig;
  const creds = openCredentials(row.secrets);
  return {
    accountId: account?.id ?? null,
    channel,
    configured: true,
    enabled: isChannelLinkedActive(row, account),
    externalAccountId: cfg.externalAccountId ?? null,
    phoneNumber: cfg.phoneNumber ?? null,
    pageId: cfg.pageId ?? null,
    guildId: cfg.guildId ?? null,
    webhookUrl: webhookPathFor(channel, row.id),
    hasCredentials: Object.keys(creds ?? {}).length > 0,
    updatedAt: row.updatedAt,
  };
}

export function mergeMessagingSecrets(
  existing: Record<string, string> | undefined,
  body: {
    accessToken?: string;
    appSecret?: string;
    authToken?: string;
    botToken?: string;
    publicKey?: string;
  },
): Record<string, string> {
  const next: Record<string, string> = { ...existing };
  if (body.accessToken) next.accessToken = body.accessToken;
  if (body.appSecret) next.appSecret = body.appSecret;
  if (body.authToken) next.authToken = body.authToken;
  if (body.botToken) next.botToken = body.botToken;
  if (body.publicKey) next.publicKey = body.publicKey.toLowerCase();
  return next;
}

export function resolveMetaProvider(
  credentialType: string,
  payloadObject: string | undefined,
): MetaProvider {
  if (
    credentialType === "whatsapp" ||
    credentialType === "instagram" ||
    credentialType === "facebook_messenger"
  ) {
    return credentialType;
  }
  const obj = (payloadObject ?? "").toLowerCase();
  if (obj.includes("whatsapp")) return "whatsapp";
  return obj.includes("instagram") ? "instagram" : "facebook_messenger";
}

export async function saveChannelIntegration(
  db: Database,
  channel: MessagingChannel,
  principalId: (typeof integrations.$inferInsert)["connectedByPrincipalId"],
  body: Parameters<typeof mergeMessagingSecrets>[1] & {
    enabled: boolean;
    externalAccountId?: string | null;
    phoneNumber?: string | null;
    pageId?: string | null;
    guildId?: string | null;
  },
) {
  const [existing] = await db
    .select()
    .from(integrations)
    .where(eq(integrations.integrationType, channel))
    .limit(1);
  const secrets = mergeMessagingSecrets(
    openCredentials(existing?.secrets ?? null),
    body,
  );
  const sealed =
    Object.keys(secrets).length > 0
      ? sealCredentials(secrets)
      : (existing?.secrets ?? null);
  const nextConfig = buildNextChannelConfig(
    existing && existing.status !== "disabled"
      ? (existing.config as StoredChannelConfig)
      : {},
    body,
  );
  const now = new Date();
  const status = body.enabled ? "active" : "paused";
  const [savedInt] = existing
    ? await db
        .update(integrations)
        .set({ status, config: nextConfig, secrets: sealed, updatedAt: now })
        .where(eq(integrations.id, existing.id))
        .returning()
    : await db
        .insert(integrations)
        .values({
          integrationType: channel,
          status,
          config: nextConfig,
          secrets: sealed,
          connectedByPrincipalId: principalId,
          connectedAt: now,
        })
        .returning();
  return { savedInt: savedInt!, nextConfig, now };
}

export async function saveChannelAccount(
  db: Database,
  channel: MessagingChannel,
  integrationId: string,
  nextConfig: StoredChannelConfig,
  now: Date,
) {
  const [existingAcct] = await db
    .select()
    .from(channelAccounts)
    .where(
      and(
        eq(channelAccounts.channel, channel),
        eq(channelAccounts.role, "connection"),
      ),
    )
    .limit(1);
  const teamId = await ensureDefaultTeam(db);
  const address =
    nextConfig.phoneNumber ?? nextConfig.pageId ?? nextConfig.guildId ?? null;
  const acctConfig = { integrationId };
  const deletedAt = nextConfig.enabled ? null : now;
  const [savedAcct] = existingAcct
    ? await db
        .update(channelAccounts)
        .set({ address, config: acctConfig, deletedAt, updatedAt: now })
        .where(eq(channelAccounts.id, existingAcct.id))
        .returning()
    : await db
        .insert(channelAccounts)
        .values({
          owningTeamId: teamId,
          channel,
          role: "connection",
          address,
          config: acctConfig,
          deletedAt,
        })
        .returning();
  return savedAcct!;
}
