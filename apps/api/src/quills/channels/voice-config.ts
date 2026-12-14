// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  buildTwimlGatherXml,
  normalizeTwilioVoicePayload,
} from "@quills/ai/channels";
import { and, asc, eq, isNull } from "drizzle-orm";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { conversations } from "../../database/quills/schema/conversation";
import { integrations } from "../../database/quills/schema/integrations";
import { teams } from "../../database/quills/schema/teams";
import type { z } from "../../openapi";
import type { Database } from "../framework/define-route";
import {
  openCredentials,
  sealCredentials,
} from "../framework/integration-config";
import { deliverySeen, recordDelivery } from "../framework/signed";
import {
  buildNextVoiceConfig,
  DEFAULT_VOICE_GREETING,
  formatVoiceConfigView,
  isTerminalVoiceStatus,
  mapTwilioCallStatus,
  type StoredVoiceConfig,
  type twilioVoiceWebhookBodySchema,
  type voiceConfigUpdateBodySchema,
} from "./voice-schema";
import { handleVoiceSpeechTurn, upsertTwilioCallSession } from "./voice-turn";

const VOICE_INTEGRATION_TYPE = "voice";
export const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response/>';

async function ensureDefaultTeam(db: Database) {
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

export async function readVoiceConfig(db: Database) {
  const [row] = await db
    .select({
      id: integrations.id,
      status: integrations.status,
      config: integrations.config,
      secrets: integrations.secrets,
      updatedAt: integrations.updatedAt,
    })
    .from(integrations)
    .where(eq(integrations.integrationType, VOICE_INTEGRATION_TYPE))
    .limit(1);
  const [account] = await db
    .select({ id: channelAccounts.id, config: channelAccounts.config })
    .from(channelAccounts)
    .where(
      and(
        eq(channelAccounts.channel, "voice"),
        eq(channelAccounts.role, "connection"),
        isNull(channelAccounts.deletedAt),
      ),
    )
    .limit(1);
  const creds = openCredentials(row?.secrets ?? null);
  return {
    row,
    account,
    creds,
    view: formatVoiceConfigView(row, account, creds),
  };
}

export async function saveVoiceIntegration(
  db: Database,
  existing: Awaited<ReturnType<typeof readVoiceConfig>>,
  principalId: (typeof integrations.$inferInsert)["connectedByPrincipalId"],
  body: z.output<typeof voiceConfigUpdateBodySchema>,
) {
  const secrets: Record<string, string> = { ...existing.creds };
  if (body.authToken) secrets.authToken = body.authToken;
  if (body.apiKey) secrets.apiKey = body.apiKey;
  const sealed =
    Object.keys(secrets).length > 0
      ? sealCredentials(secrets)
      : (existing.row?.secrets ?? null);
  const nextConfig = buildNextVoiceConfig(
    (existing.row?.config ?? {}) as StoredVoiceConfig,
    body,
  );
  const now = new Date();
  const status = body.enabled ? "active" : "paused";
  const [saved] = existing.row
    ? await db
        .update(integrations)
        .set({ status, config: nextConfig, secrets: sealed, updatedAt: now })
        .where(eq(integrations.id, existing.row.id))
        .returning({ id: integrations.id })
    : await db
        .insert(integrations)
        .values({
          integrationType: VOICE_INTEGRATION_TYPE,
          status,
          config: nextConfig,
          secrets: sealed,
          connectedByPrincipalId: principalId,
          connectedAt: now,
        })
        .returning({ id: integrations.id });
  return { integrationId: saved!.id, nextConfig, now };
}

export async function saveVoiceAccount(
  db: Database,
  existingAccountId: (typeof channelAccounts.$inferSelect)["id"] | undefined,
  integrationId: string,
  nextConfig: StoredVoiceConfig,
  now: Date,
) {
  let targetId = existingAccountId;
  if (!targetId) {
    const [softDeleted] = await db
      .select({ id: channelAccounts.id })
      .from(channelAccounts)
      .where(
        and(
          eq(channelAccounts.channel, "voice"),
          eq(channelAccounts.role, "connection"),
        ),
      )
      .orderBy(asc(channelAccounts.createdAt), asc(channelAccounts.id))
      .limit(1);
    targetId = softDeleted?.id;
  }
  const teamId = await ensureDefaultTeam(db);
  const address = nextConfig.phoneNumber ?? null;
  const config = { integrationId };
  const deletedAt = nextConfig.enabled ? null : now;
  const [account] = targetId
    ? await db
        .update(channelAccounts)
        .set({ address, config, deletedAt, updatedAt: now })
        .where(eq(channelAccounts.id, targetId))
        .returning({ id: channelAccounts.id })
    : await db
        .insert(channelAccounts)
        .values({
          owningTeamId: teamId,
          channel: "voice",
          role: "connection",
          address,
          config,
          deletedAt,
        })
        .returning({ id: channelAccounts.id });
  return account!.id;
}

async function resolveActiveVoiceAccountId(
  db: Database,
  integrationId: string,
) {
  const [account] = await db
    .select({ id: channelAccounts.id, config: channelAccounts.config })
    .from(channelAccounts)
    .where(
      and(
        eq(channelAccounts.channel, "voice"),
        eq(channelAccounts.role, "connection"),
        isNull(channelAccounts.deletedAt),
      ),
    )
    .limit(1);
  return account?.config.integrationId === integrationId ? account.id : null;
}

async function replyToVoiceTurn(
  db: Database,
  input: {
    workspaceId: string;
    integrationId: (typeof integrations.$inferSelect)["id"];
    config: StoredVoiceConfig;
    sessionId: Awaited<
      ReturnType<typeof upsertTwilioCallSession>
    >["session"]["id"];
    conversationId: (typeof conversations.$inferSelect)["id"];
    created: boolean;
    speechResult: string | null;
  },
): Promise<string> {
  const actionUrl = `/quills-public/signed/channels/voice/${input.integrationId}/twilio`;
  if (input.speechResult) {
    const [conv] = await db
      .select({ visitorPrincipalId: conversations.visitorPrincipalId })
      .from(conversations)
      .where(eq(conversations.id, input.conversationId))
      .limit(1);
    return handleVoiceSpeechTurn(db, {
      workspaceId: input.workspaceId,
      sessionId: input.sessionId,
      conversationId: input.conversationId,
      callerPrincipalId: conv!.visitorPrincipalId,
      speechResult: input.speechResult,
      handoffNumber: input.config.handoffNumber ?? null,
      actionUrl,
    });
  }
  const greeting = input.config.greetingText?.trim() || DEFAULT_VOICE_GREETING;
  return buildTwimlGatherXml({
    sayText: input.created ? greeting : "How else can I help you today?",
    actionUrl,
  });
}

export async function processTwilioWebhookTurn(
  db: Database,
  input: {
    workspaceId: string;
    integrationId: (typeof integrations.$inferSelect)["id"];
    config: StoredVoiceConfig;
    body: z.output<typeof twilioVoiceWebhookBodySchema>;
  },
): Promise<string> {
  const form = Object.fromEntries(
    Object.entries(input.body).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  const turn = normalizeTwilioVoicePayload(form);
  if (!turn) return EMPTY_TWIML;
  const accountId = await resolveActiveVoiceAccountId(db, input.integrationId);
  if (!accountId) return EMPTY_TWIML;
  const mappedStatus = mapTwilioCallStatus(turn.callStatus);
  if (isTerminalVoiceStatus(mappedStatus)) {
    const terminalKey = `${turn.callSid}:${mappedStatus}`;
    if (
      (await deliverySeen(db, "twilio-voice-terminal", terminalKey)) ||
      !(await recordDelivery(db, "twilio-voice-terminal", terminalKey))
    ) {
      return EMPTY_TWIML;
    }
  }
  const { session, created } = await upsertTwilioCallSession(
    db,
    accountId,
    turn,
    mappedStatus,
  );
  await db
    .update(integrations)
    .set({ lastInboundAt: new Date() })
    .where(eq(integrations.id, input.integrationId));
  if (isTerminalVoiceStatus(mappedStatus)) {
    return buildTwimlGatherXml({ hangup: true });
  }
  return replyToVoiceTurn(db, {
    workspaceId: input.workspaceId,
    integrationId: input.integrationId,
    config: input.config,
    sessionId: session.id,
    conversationId: session.conversationId,
    created,
    speechResult: turn.speechResult,
  });
}
