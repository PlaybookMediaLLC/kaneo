import { createHmac, randomUUID } from "node:crypto";
import { createId } from "@kaneo/ids";
import { and, eq, isNull } from "drizzle-orm";
import { principal } from "../../database/quills/schema/auth";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { conversations } from "../../database/quills/schema/conversation";
import { integrations } from "../../database/quills/schema/integrations";
import { teams } from "../../database/quills/schema/teams";
import { voiceCallSessions } from "../../database/quills/schema/voice";
import { encryptSecret } from "../../notification-preferences/secrets";
import {
  fixture,
  type ContractEnv,
  type ContractInput,
} from "../framework/contract";
import type { Database } from "../framework/define-route";

function signTwilio(url: string, raw: string, authToken: string): string {
  const entries = [...new URLSearchParams(raw).entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  let payload = url;
  for (const [k, v] of entries) payload += k + v;
  return createHmac("sha1", authToken).update(payload).digest("base64");
}

async function ensureTeam(db: Database) {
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

async function seedVoiceCall(
  db: Database,
  accountId: (typeof channelAccounts.$inferSelect)["id"],
) {
  const [caller] = await db
    .insert(principal)
    .values({
      role: "user",
      type: "anonymous",
      displayName: "+14155550123",
      createdAt: new Date(),
    })
    .returning({ id: principal.id });
  const [conv] = await db
    .insert(conversations)
    .values({
      visitorPrincipalId: caller!.id,
      channel: "voice",
      source: "voice",
      channelAccountId: accountId,
      subject: "Voice call from +14155550123",
    })
    .returning({ id: conversations.id });
  const [session] = await db
    .insert(voiceCallSessions)
    .values({
      conversationId: conv!.id,
      channelAccountId: accountId,
      provider: "twilio",
      externalCallId: `CA${randomUUID().replace(/-/g, "").slice(0, 24)}`,
      direction: "inbound",
      fromNumber: "+14155550123",
      toNumber: "+14155550199",
      status: "in_progress",
    })
    .returning({ id: voiceCallSessions.id });
  return { sessionId: session!.id, conversationId: conv!.id };
}

async function seedVoiceWorkspace(env: ContractEnv, workspaceId: string) {
  const authToken = `twilio-auth-${workspaceId}-${randomUUID()}`;
  return env.scoped(workspaceId, async (db, actor) => {
    await db
      .delete(integrations)
      .where(eq(integrations.integrationType, "voice"));
    const [integration] = await db
      .insert(integrations)
      .values({
        integrationType: "voice",
        status: "active",
        secrets: encryptSecret(JSON.stringify({ authToken }))!,
        config: {
          provider: "twilio",
          enabled: true,
          phoneNumber: "+14155550199",
          greetingText: "Welcome to contract voice support.",
          handoffNumber: "+14155550100",
        },
        connectedByPrincipalId: actor.principalId,
        connectedAt: new Date(),
      })
      .returning({ id: integrations.id });
    const owningTeamId = await ensureTeam(db);
    await db
      .update(channelAccounts)
      .set({ deletedAt: new Date() })
      .where(
        and(
          eq(channelAccounts.channel, "voice"),
          isNull(channelAccounts.deletedAt),
        ),
      );
    const [account] = await db
      .insert(channelAccounts)
      .values({
        owningTeamId,
        channel: "voice",
        role: "connection",
        address: "+14155550199",
        config: { integrationId: integration!.id },
      })
      .returning({ id: channelAccounts.id });
    const call = await seedVoiceCall(db, account!.id);
    return { integrationId: integration!.id, authToken, ...call };
  });
}

type VoiceSeed = Awaited<ReturnType<typeof seedVoiceWorkspace>>;

const seedBoth = async (env: ContractEnv) => ({
  a: await seedVoiceWorkspace(env, env.a),
  b: await seedVoiceWorkspace(env, env.b),
});

export const getQuillsVoiceConfig = fixture({
  seed: seedBoth,
  valid: () => ({}),
  hidden: ({ a, b }) => [a.authToken, b.authToken],
});

export const updateQuillsVoiceConfig = fixture({
  seed: seedBoth,
  valid: () => ({
    body: {
      provider: "twilio" as const,
      enabled: true,
      phoneNumber: "+14155550188",
      greetingText: "Hello from updated voice AI.",
      authToken: "contract-rotated-twilio-token",
    },
  }),
  hidden: ({ a, b }) => [
    a.authToken,
    b.authToken,
    "contract-rotated-twilio-token",
  ],
});

export const listQuillsVoiceSessions = fixture({
  seed: seedBoth,
  valid: () => ({ query: { limit: "20" } }),
});

export const getQuillsVoiceSession = fixture({
  seed: seedBoth,
  valid: ({ a }) => ({ params: { sessionId: a.sessionId } }),
  foreign: ({ b }) => ({ sessionId: b.sessionId }),
});

export const handoffQuillsVoiceSession = fixture({
  seed: seedBoth,
  valid: ({ a }) => ({
    params: { sessionId: a.sessionId },
    body: { reason: "Needs specialist review" },
  }),
  foreign: ({ b }) => ({ sessionId: b.sessionId }),
});

export const createQuillsVoiceWebrtcToken = fixture({
  seed: async () => ({}),
  valid: () => ({ body: { roomLabel: "smoke" } }),
});

function twilioDelivery(
  target: VoiceSeed,
  secret = target.authToken,
  integrationId = target.integrationId,
  rawOverride?: string,
) {
  const callSid = `CA${randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const raw =
    rawOverride ??
    new URLSearchParams({
      CallSid: callSid,
      From: "+14155550123",
      To: "+14155550199",
      CallStatus: "ringing",
    }).toString();
  const url = `http://localhost/quills-public/signed/channels/voice/${integrationId}/twilio`;
  return {
    params: { integrationId },
    raw,
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": signTwilio(url, raw, secret),
    },
  };
}

export const receiveQuillsTwilioVoiceWebhook = fixture({
  seed: seedBoth,
  valid: ({ a }) => twilioDelivery(a),
  forged: ({ a, b }): ContractInput[] => {
    const good = twilioDelivery(a);
    return [
      {
        ...good,
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "x-twilio-signature": "AAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        },
      },
      {
        ...good,
        headers: { "content-type": "application/x-www-form-urlencoded" },
      },
      twilioDelivery(a, a.authToken, createId("integration")),
      twilioDelivery(a, b.authToken),
    ];
  },
  crossed: ({ a, b }) => [twilioDelivery(a, b.authToken), twilioDelivery(b)],
  invalid: ({ a }) => [
    twilioDelivery(
      a,
      a.authToken,
      a.integrationId,
      new URLSearchParams({
        From: "+14155550123",
        CallStatus: "ringing",
      }).toString(),
    ),
    twilioDelivery(
      a,
      a.authToken,
      a.integrationId,
      new URLSearchParams({ CallSid: "C".repeat(121) }).toString(),
    ),
  ],
  hidden: ({ a, b }) => [a.authToken, b.authToken],
});
