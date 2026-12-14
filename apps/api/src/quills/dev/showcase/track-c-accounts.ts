import { createId } from "@kaneo/ids";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import { channelAccounts } from "../../../database/quills/schema/channel-accounts";
import { integrations } from "../../../database/quills/schema/integrations";
import { teams } from "../../../database/quills/schema/teams";
import { DEMO_MESSAGING_ACCOUNTS, DEMO_VOICE_CONFIG } from "./track-c-content";

type AccountId = typeof channelAccounts.$inferSelect.id;
type IntegrationId = typeof integrations.$inferSelect.id;
const HOUR = 3_600_000;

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

async function ensureChannelIntegrations(
  db: Database,
  actor: QuillsActor,
  types: string[],
) {
  const now = new Date();
  const existing = await db
    .select({
      id: integrations.id,
      integrationType: integrations.integrationType,
    })
    .from(integrations)
    .where(inArray(integrations.integrationType, types));
  const intByType = new Map<string, IntegrationId>(
    existing.map((r) => [r.integrationType, r.id]),
  );

  const newInts: Array<typeof integrations.$inferInsert> = [
    ...(!intByType.has("voice")
      ? [
          {
            id: createId("integration"),
            integrationType: "voice",
            status: "active",
            config: DEMO_VOICE_CONFIG,
            secrets: null,
            connectedByPrincipalId: actor.principalId,
            connectedAt: now,
            lastInboundAt: new Date(now.getTime() - HOUR),
          },
        ]
      : []),
    ...DEMO_MESSAGING_ACCOUNTS.filter((a) => !intByType.has(a.channel)).map(
      (a) => ({
        id: createId("integration"),
        integrationType: a.channel,
        status: "active",
        config: {
          enabled: true,
          externalAccountId: a.externalAccountId,
          phoneNumber: a.phoneNumber,
          pageId: a.pageId,
          guildId: a.guildId,
        },
        secrets: null,
        connectedByPrincipalId: actor.principalId,
        connectedAt: now,
        lastInboundAt: new Date(now.getTime() - 2 * HOUR),
      }),
    ),
  ];
  if (newInts.length) {
    const inserted = await db.insert(integrations).values(newInts).returning({
      id: integrations.id,
      integrationType: integrations.integrationType,
    });
    for (const row of inserted) intByType.set(row.integrationType, row.id);
  }
  return intByType;
}

export async function ensureChannelAccounts(db: Database, actor: QuillsActor) {
  const types = ["voice", ...DEMO_MESSAGING_ACCOUNTS.map((a) => a.channel)];
  const [teamId, intByType, existingAccts] = await Promise.all([
    ensureDefaultTeam(db),
    ensureChannelIntegrations(db, actor, types),
    db
      .select({ id: channelAccounts.id, channel: channelAccounts.channel })
      .from(channelAccounts)
      .where(
        and(
          inArray(channelAccounts.channel, types),
          eq(channelAccounts.role, "connection"),
          isNull(channelAccounts.deletedAt),
        ),
      ),
  ]);
  const acctByChannel = new Map<string, AccountId>(
    existingAccts.map((a) => [a.channel, a.id]),
  );
  const newAccts: Array<typeof channelAccounts.$inferInsert> = [
    ...(!acctByChannel.has("voice") && intByType.has("voice")
      ? [
          {
            owningTeamId: teamId,
            channel: "voice",
            role: "connection" as const,
            address: DEMO_VOICE_CONFIG.phoneNumber,
            config: { integrationId: intByType.get("voice")! },
          },
        ]
      : []),
    ...DEMO_MESSAGING_ACCOUNTS.filter(
      (a) => !acctByChannel.has(a.channel) && intByType.has(a.channel),
    ).map((a) => ({
      owningTeamId: teamId,
      channel: a.channel,
      role: "connection" as const,
      address: a.phoneNumber ?? a.pageId ?? a.guildId,
      config: { integrationId: intByType.get(a.channel)! },
    })),
  ];
  if (newAccts.length) {
    const inserted = await db
      .insert(channelAccounts)
      .values(newAccts)
      .returning({ id: channelAccounts.id, channel: channelAccounts.channel });
    for (const row of inserted) acctByChannel.set(row.channel, row.id);
  }
  return { acctByChannel, accountsCreated: newAccts.length };
}
