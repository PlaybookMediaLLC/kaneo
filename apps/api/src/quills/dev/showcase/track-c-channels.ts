import { createId, type TypeId } from "@kaneo/ids";
import { inArray } from "drizzle-orm";
import type { Database, QuillsActor } from "../../../database/quills/client";
import type { channelAccounts } from "../../../database/quills/schema/channel-accounts";
import { channelIdentities } from "../../../database/quills/schema/channel-identities";
import { channelThreads } from "../../../database/quills/schema/channel-threads";
import {
  conversationMessages,
  conversations,
} from "../../../database/quills/schema/conversation";
import { voiceCallSessions } from "../../../database/quills/schema/voice";
import { ensureChannelAccounts } from "./track-c-accounts";
import { DEMO_VOICE_CALLS, type VoiceCallSeed } from "./track-c-content";
import {
  OMNI_CHANNEL_CONVERSATIONS,
  type OmniConversationSeed,
} from "./track-c-omni-data";

type PrincipalId = QuillsActor["principalId"];
type AccountId = typeof channelAccounts.$inferSelect.id;
type ConvId = TypeId<"conversation">;
const HOUR = 3_600_000;
const MIN = 60_000;

function buildVoiceConvRow(
  convId: ConvId,
  call: VoiceCallSeed,
  customer: PrincipalId,
  actorId: PrincipalId,
  opts: { accountId: AccountId | null; startedAt: Date; endedAt: Date | null },
): typeof conversations.$inferInsert {
  const closed = call.status === "completed" || call.status === "no_answer";
  const lastTurn = call.turns[call.turns.length - 1]!;
  return {
    id: convId,
    visitorPrincipalId: customer,
    assignedAgentPrincipalId: closed ? null : actorId,
    status: closed ? "closed" : "open",
    priority: call.status === "handed_off" ? "urgent" : "medium",
    channel: "voice",
    source: "voice",
    channelAccountId: opts.accountId,
    subject: call.subject,
    lastMessagePreview: lastTurn.text.slice(0, 180),
    lastMessageAt: opts.endedAt ?? opts.startedAt,
    resolvedAt: call.status === "completed" ? opts.endedAt : null,
    endReason: call.status === "completed" ? "resolved" : null,
    createdAt: opts.startedAt,
    updatedAt: opts.endedAt ?? opts.startedAt,
  };
}

function buildVoiceSessionRow(
  convId: ConvId,
  call: VoiceCallSeed,
  accountId: AccountId | null,
  startedAt: Date,
  endedAt: Date | null,
): typeof voiceCallSessions.$inferInsert {
  return {
    conversationId: convId,
    channelAccountId: accountId,
    provider: call.provider,
    externalCallId: call.externalCallId,
    direction: call.direction,
    fromNumber: call.fromNumber,
    toNumber: call.toNumber,
    status: call.status,
    durationSecs: call.durationSecs,
    handoffReason: call.handoffReason,
    metadata: {
      summary: call.summary,
      aiHandled: call.status !== "handed_off",
    },
    startedAt,
    endedAt,
    createdAt: startedAt,
    updatedAt: endedAt ?? startedAt,
  };
}

function buildVoiceCallEntry(
  call: VoiceCallSeed,
  customer: PrincipalId,
  actorId: PrincipalId,
  voiceAccountId: AccountId | undefined,
  now: number,
) {
  const convId = createId("conversation");
  const startedAt = new Date(now - call.hoursAgo * HOUR);
  const endedAt =
    call.status === "in_progress"
      ? null
      : new Date(startedAt.getTime() + call.durationSecs * 1000);
  const accountId = voiceAccountId ?? null;
  const conv = buildVoiceConvRow(convId, call, customer, actorId, {
    accountId,
    startedAt,
    endedAt,
  });
  const msgs: Array<typeof conversationMessages.$inferInsert> = call.turns.map(
    (turn, tIdx) => ({
      conversationId: convId,
      principalId: turn.sender === "visitor" ? customer : actorId,
      senderType: turn.sender,
      content: turn.text,
      isInternal: Boolean(turn.isInternal),
      metadata:
        turn.sender === "system"
          ? { systemEvent: { kind: "assistant_handoff" } }
          : null,
      createdAt: new Date(startedAt.getTime() + (tIdx + 1) * 20_000),
    }),
  );
  const session = buildVoiceSessionRow(
    convId,
    call,
    accountId,
    startedAt,
    endedAt,
  );
  const identity =
    call.direction === "inbound"
      ? {
          channel: "voice",
          externalId: call.fromNumber,
          principalId: customer,
          verified: true,
        }
      : null;
  return { conv, msgs, session, identity };
}

async function seedVoiceSessions(
  db: Database,
  actor: QuillsActor,
  customerIds: PrincipalId[],
  voiceAccountId: AccountId | undefined,
) {
  const existing = await db
    .select({ externalCallId: voiceCallSessions.externalCallId })
    .from(voiceCallSessions);
  const existingCalls = new Set(existing.map((r) => r.externalCallId));
  const pending = DEMO_VOICE_CALLS.filter(
    (c) => !existingCalls.has(c.externalCallId),
  );
  if (!pending.length) return 0;

  const now = Date.now();
  const entries = pending.map((call, idx) =>
    buildVoiceCallEntry(
      call,
      customerIds[(idx * 5 + 2) % customerIds.length]!,
      actor.principalId,
      voiceAccountId,
      now,
    ),
  );
  await db.insert(conversations).values(entries.map((e) => e.conv));
  await db.insert(conversationMessages).values(entries.flatMap((e) => e.msgs));
  await db
    .insert(voiceCallSessions)
    .values(entries.map((e) => e.session))
    .onConflictDoNothing();
  const identities = entries
    .map((e) => e.identity)
    .filter((id): id is NonNullable<typeof id> => Boolean(id));
  if (identities.length) {
    await db.insert(channelIdentities).values(identities).onConflictDoNothing();
  }
  return entries.length;
}

function buildOmniConvRow(
  convId: ConvId,
  seed: OmniConversationSeed,
  customer: PrincipalId,
  actorId: PrincipalId,
  opts: {
    accountId: AccountId | null;
    startedAt: Date;
    lastAt: Date;
    now: number;
  },
): typeof conversations.$inferInsert {
  const lastTurn = seed.turns[seed.turns.length - 1]!;
  const waiting = seed.status === "open" && lastTurn.sender === "visitor";
  return {
    id: convId,
    visitorPrincipalId: customer,
    assignedAgentPrincipalId: seed.assigned ? actorId : null,
    status: seed.status,
    priority: seed.priority,
    channel: seed.channel,
    source: seed.source,
    channelAccountId: opts.accountId,
    subject: seed.subject,
    snoozedUntil:
      seed.status === "snoozed" ? new Date(opts.now + 48 * HOUR) : null,
    waitingSince: waiting ? opts.lastAt : null,
    firstResponseAt:
      seed.turns.length > 1
        ? new Date(opts.startedAt.getTime() + 12 * MIN)
        : null,
    lastMessagePreview: lastTurn.text.slice(0, 180),
    lastMessageAt: opts.lastAt,
    agentLastReadAt: waiting ? null : opts.lastAt,
    resolvedAt: seed.status === "closed" ? opts.lastAt : null,
    endReason: seed.status === "closed" ? "resolved" : null,
    createdAt: opts.startedAt,
    updatedAt: opts.lastAt,
  };
}

function buildOmniEntry(
  seed: OmniConversationSeed,
  customer: PrincipalId,
  actorId: PrincipalId,
  accountId: AccountId | null,
  now: number,
) {
  const convId = createId("conversation");
  const startedAt = new Date(now - seed.hoursAgo * HOUR);
  const lastAt = new Date(startedAt.getTime() + seed.turns.length * 12 * MIN);
  const conv = buildOmniConvRow(convId, seed, customer, actorId, {
    accountId,
    startedAt,
    lastAt,
    now,
  });
  const msgs: Array<typeof conversationMessages.$inferInsert> = seed.turns.map(
    (turn, tIdx) => ({
      conversationId: convId,
      principalId: turn.sender === "visitor" ? customer : actorId,
      senderType: turn.sender,
      content: turn.text,
      createdAt: new Date(startedAt.getTime() + (tIdx + 1) * 12 * MIN),
    }),
  );
  const identity = seed.externalSenderId
    ? {
        channel: seed.channel,
        externalId: seed.externalSenderId,
        principalId: customer,
        verified: true,
      }
    : null;
  const thread =
    accountId && seed.externalThreadKey
      ? {
          channelAccountId: accountId,
          externalThreadKey: seed.externalThreadKey,
          conversationId: convId,
        }
      : null;
  return { conv, msgs, identity, thread };
}

async function seedOmniConversations(
  db: Database,
  actor: QuillsActor,
  customerIds: PrincipalId[],
  acctByChannel: Map<string, AccountId>,
) {
  const existing = await db
    .select({ subject: conversations.subject })
    .from(conversations)
    .where(
      inArray(
        conversations.subject,
        OMNI_CHANNEL_CONVERSATIONS.map((c) => c.subject),
      ),
    );
  const existingSubjects = new Set(existing.map((r) => r.subject ?? ""));
  const pending = OMNI_CHANNEL_CONVERSATIONS.filter(
    (c) => !existingSubjects.has(c.subject),
  );
  if (!pending.length) return 0;

  const now = Date.now();
  const entries = pending.map((seed, idx) =>
    buildOmniEntry(
      seed,
      customerIds[(idx * 3 + 11) % customerIds.length]!,
      actor.principalId,
      acctByChannel.get(seed.channel) ?? null,
      now,
    ),
  );
  await db.insert(conversations).values(entries.map((e) => e.conv));
  await db.insert(conversationMessages).values(entries.flatMap((e) => e.msgs));
  const identities = entries
    .map((e) => e.identity)
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  const threads = entries
    .map((e) => e.thread)
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  if (identities.length) {
    await db.insert(channelIdentities).values(identities).onConflictDoNothing();
  }
  if (threads.length) {
    await db.insert(channelThreads).values(threads).onConflictDoNothing();
  }
  return entries.length;
}

export async function seedVoiceAndSocialChannels(
  db: Database,
  actor: QuillsActor,
  customerIds: PrincipalId[],
): Promise<Record<string, number>> {
  const { acctByChannel, accountsCreated } = await ensureChannelAccounts(
    db,
    actor,
  );
  const voiceCalls = await seedVoiceSessions(
    db,
    actor,
    customerIds,
    acctByChannel.get("voice"),
  );
  const omniConversations = await seedOmniConversations(
    db,
    actor,
    customerIds,
    acctByChannel,
  );
  return {
    channelAccountsConfigured: accountsCreated,
    voiceCallSessions: voiceCalls,
    omniChannelConversations: omniConversations,
  };
}
