import {
  createHmac,
  generateKeyPairSync,
  randomUUID,
  sign,
  type KeyObject,
} from "node:crypto";
import { createId } from "@kaneo/ids";
import { and, eq, isNull } from "drizzle-orm";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { integrations } from "../../database/quills/schema/integrations";
import { teams } from "../../database/quills/schema/teams";
import { encryptSecret } from "../../notification-preferences/secrets";
import {
  fixture,
  type ContractEnv,
  type ContractInput,
} from "../framework/contract";
import type { Database } from "../framework/define-route";

function signMeta(raw: string, appSecret: string): string {
  return `sha256=${createHmac("sha256", appSecret).update(raw).digest("hex")}`;
}

function signTwilio(url: string, raw: string, authToken: string): string {
  const entries = [...new URLSearchParams(raw).entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  let payload = url;
  for (const [k, v] of entries) payload += k + v;
  return createHmac("sha1", authToken).update(payload).digest("base64");
}

function createDiscordKeyPair() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const spkiDer = publicKey.export({ format: "der", type: "spki" });
  const rawPubHex = Buffer.from(spkiDer).subarray(-32).toString("hex");
  return { rawPubHex, privateKey };
}

function signDiscord(raw: string, privateKey: KeyObject) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const sig = sign(
    null,
    Buffer.from(`${timestamp}${raw}`, "utf8"),
    privateKey,
  ).toString("hex");
  return { timestamp, sig };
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

async function seedChannel(
  env: ContractEnv,
  workspaceId: string,
  channel: "whatsapp" | "sms" | "discord",
  secrets: Record<string, string>,
  config: Record<string, unknown>,
) {
  return env.scoped(workspaceId, async (db, actor) => {
    await db
      .delete(integrations)
      .where(eq(integrations.integrationType, channel));
    const [row] = await db
      .insert(integrations)
      .values({
        integrationType: channel,
        status: "active",
        secrets: encryptSecret(JSON.stringify(secrets))!,
        config: { enabled: true, ...config },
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
          eq(channelAccounts.channel, channel),
          isNull(channelAccounts.deletedAt),
        ),
      );
    await db.insert(channelAccounts).values({
      owningTeamId,
      channel,
      role: "connection",
      config: { integrationId: row!.id },
    });
    return row!.id;
  });
}

async function seedSocialWorkspace(env: ContractEnv, workspaceId: string) {
  const appSecret = `meta-secret-${workspaceId}-${randomUUID()}`;
  const accessToken = `meta-token-${workspaceId}-${randomUUID()}`;
  const authToken = `twilio-sms-${workspaceId}-${randomUUID()}`;
  const botToken = `discord-bot-${workspaceId}-${randomUUID()}`;
  const discordKeys = createDiscordKeyPair();

  const whatsappId = await seedChannel(
    env,
    workspaceId,
    "whatsapp",
    { appSecret, accessToken },
    { externalAccountId: "1029384756", phoneNumber: "+14155550199" },
  );
  const smsId = await seedChannel(
    env,
    workspaceId,
    "sms",
    { authToken },
    {
      externalAccountId: "AC00000000000000000000000000000000",
      phoneNumber: "+14155550198",
    },
  );
  const discordId = await seedChannel(
    env,
    workspaceId,
    "discord",
    { botToken, publicKey: discordKeys.rawPubHex },
    { guildId: "123456789012345678" },
  );

  return {
    whatsappId,
    smsId,
    discordId,
    appSecret,
    accessToken,
    authToken,
    botToken,
    discordKeys,
  };
}

type SocialSeed = Awaited<ReturnType<typeof seedSocialWorkspace>>;

const seedBoth = async (env: ContractEnv) => ({
  a: await seedSocialWorkspace(env, env.a),
  b: await seedSocialWorkspace(env, env.b),
});

export const listQuillsMessagingChannels = fixture({
  seed: seedBoth,
  valid: () => ({}),
  hidden: ({ a, b }) => [
    a.appSecret,
    a.accessToken,
    a.authToken,
    a.botToken,
    b.appSecret,
    b.accessToken,
  ],
});

export const upsertQuillsMessagingChannel = fixture({
  seed: seedBoth,
  valid: () => ({
    params: { channel: "whatsapp" as const },
    body: {
      enabled: true,
      externalAccountId: "1029384756",
      phoneNumber: "+14155550199",
      accessToken: "contract-rotated-meta-token",
      appSecret: "contract-rotated-meta-secret",
    },
  }),
  sharedParams: ["channel", "externalAccountId"],
  hidden: () => ["contract-rotated-meta-token", "contract-rotated-meta-secret"],
});

export const deleteQuillsMessagingChannel = fixture({
  seed: seedBoth,
  valid: () => ({ params: { channel: "sms" as const } }),
  sharedParams: ["channel"],
});

function metaDelivery(
  target: SocialSeed,
  secret = target.appSecret,
  integrationId = target.whatsappId,
  rawOverride?: string,
) {
  const raw =
    rawOverride ??
    JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_1",
          changes: [
            {
              field: "messages",
              value: {
                contacts: [{ wa_id: "14155550123", profile: { name: "Alex" } }],
                messages: [
                  {
                    id: `wamid.${randomUUID()}`,
                    from: "14155550123",
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    type: "text",
                    text: { body: "Hello via WhatsApp" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
  return {
    params: { integrationId },
    raw,
    headers: {
      "content-type": "application/json",
      "x-hub-signature-256": signMeta(raw, secret),
    },
  };
}

export const receiveQuillsMetaWebhook = fixture({
  seed: seedBoth,
  valid: ({ a }) => metaDelivery(a),
  forged: ({ a, b }): ContractInput[] => {
    const good = metaDelivery(a);
    return [
      {
        ...good,
        headers: {
          "content-type": "application/json",
          "x-hub-signature-256": `sha256=${"0".repeat(64)}`,
        },
      },
      { ...good, headers: { "content-type": "application/json" } },
      metaDelivery(a, a.appSecret, createId("integration")),
      metaDelivery(a, b.appSecret),
    ];
  },
  crossed: ({ a, b }) => [metaDelivery(a, b.appSecret), metaDelivery(b)],
  invalid: ({ a }) =>
    ["not json", JSON.stringify({ object: 42, entry: "bad" })].map((raw) =>
      metaDelivery(a, a.appSecret, a.whatsappId, raw),
    ),
  hidden: ({ a, b }) => [
    a.appSecret,
    b.appSecret,
    a.accessToken,
    b.accessToken,
  ],
});

function twilioSmsDelivery(
  target: SocialSeed,
  secret = target.authToken,
  integrationId = target.smsId,
  rawOverride?: string,
) {
  const raw =
    rawOverride ??
    new URLSearchParams({
      MessageSid: `SM${randomUUID().replace(/-/g, "").slice(0, 24)}`,
      From: "+14155550124",
      To: "+14155550198",
      Body: "Hello via SMS",
    }).toString();
  const url = `http://localhost/quills-public/signed/channels/twilio-sms/${integrationId}/webhook`;
  return {
    params: { integrationId },
    raw,
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": signTwilio(url, raw, secret),
    },
  };
}

export const receiveQuillsTwilioSmsWebhook = fixture({
  seed: seedBoth,
  valid: ({ a }) => twilioSmsDelivery(a),
  forged: ({ a, b }): ContractInput[] => {
    const good = twilioSmsDelivery(a);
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
      twilioSmsDelivery(a, a.authToken, createId("integration")),
      twilioSmsDelivery(a, b.authToken),
    ];
  },
  crossed: ({ a, b }) => [
    twilioSmsDelivery(a, b.authToken),
    twilioSmsDelivery(b),
  ],
  invalid: ({ a }) =>
    [
      new URLSearchParams({ MessageSid: "S".repeat(121) }).toString(),
      new URLSearchParams({ NumMedia: "1".repeat(20) }).toString(),
    ].map((raw) => twilioSmsDelivery(a, a.authToken, a.smsId, raw)),
  hidden: ({ a, b }) => [a.authToken, b.authToken],
});

function discordDelivery(
  target: SocialSeed,
  privateKey = target.discordKeys.privateKey,
  integrationId = target.discordId,
  rawOverride?: string,
) {
  const raw =
    rawOverride ??
    JSON.stringify({
      type: 2,
      id: `999${Math.floor(Math.random() * 1_000_000_000)}`,
      channel_id: "888888888888888888",
      member: { user: { id: "777777777777777777", username: "discord_user" } },
      data: {
        name: "support",
        options: [{ name: "message", value: "Need help" }],
      },
    });
  const { timestamp, sig } = signDiscord(raw, privateKey);
  return {
    params: { integrationId },
    raw,
    headers: {
      "content-type": "application/json",
      "x-signature-timestamp": timestamp,
      "x-signature-ed25519": sig,
    },
  };
}

export const receiveQuillsDiscordWebhook = fixture({
  seed: seedBoth,
  valid: ({ a }) => discordDelivery(a),
  forged: ({ a, b }): ContractInput[] => {
    const good = discordDelivery(a);
    return [
      {
        ...good,
        headers: {
          ...good.headers,
          "x-signature-ed25519": "0".repeat(128),
        },
      },
      { ...good, headers: { "content-type": "application/json" } },
      discordDelivery(a, a.discordKeys.privateKey, createId("integration")),
      discordDelivery(a, b.discordKeys.privateKey),
    ];
  },
  crossed: ({ a, b }) => [
    discordDelivery(a, b.discordKeys.privateKey),
    discordDelivery(b),
  ],
  invalid: ({ a }) =>
    ["not json", JSON.stringify({ type: "bad" })].map((raw) =>
      discordDelivery(a, a.discordKeys.privateKey, a.discordId, raw),
    ),
  hidden: ({ a, b }) => [a.botToken, b.botToken],
});
