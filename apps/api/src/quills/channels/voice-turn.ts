// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  buildTwimlGatherXml,
  type NormalizedVoiceTurn,
} from "@quills/ai/channels";
import { and, eq } from "drizzle-orm";
import { principal } from "../../database/quills/schema/auth";
import { channelAccounts } from "../../database/quills/schema/channel-accounts";
import { channelIdentities } from "../../database/quills/schema/channel-identities";
import { channelThreads } from "../../database/quills/schema/channel-threads";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import {
  voiceCallSessions,
  type VoiceCallStatus,
} from "../../database/quills/schema/voice";
import type { Database } from "../framework/define-route";
import { preview } from "../support/conversation-model";
import {
  evaluateVoiceTurn,
  type VoiceTurnCitation,
  type VoiceTurnDecision,
} from "./voice-retrieval";
import { isTerminalVoiceStatus } from "./voice-schema";

export {
  mapTwilioCallStatus,
  mintVoiceWebrtcToken,
  verifyVoiceWebrtcToken,
  type VoiceWebrtcTokenClaims,
} from "./voice-schema";

export { evaluateVoiceTurn, type VoiceTurnCitation, type VoiceTurnDecision };

async function resolveVoiceCaller(db: Database, fromNumber: string) {
  const externalId = fromNumber.trim() || "unknown-caller";
  const [existing] = await db
    .select({ id: channelIdentities.principalId })
    .from(channelIdentities)
    .where(
      and(
        eq(channelIdentities.channel, "voice"),
        eq(channelIdentities.externalId, externalId),
      ),
    )
    .limit(1);
  if (existing) return existing.id;
  const [lead] = await db
    .insert(principal)
    .values({
      role: "user",
      type: "anonymous",
      displayName: externalId.slice(0, 200),
      createdAt: new Date(),
    })
    .returning({ id: principal.id });
  const inserted = await db
    .insert(channelIdentities)
    .values({
      channel: "voice",
      externalId,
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
        eq(channelIdentities.channel, "voice"),
        eq(channelIdentities.externalId, externalId),
      ),
    )
    .limit(1);
  return raced!.id;
}

async function updateExistingSession(
  db: Database,
  existing: typeof voiceCallSessions.$inferSelect,
  turn: NormalizedVoiceTurn,
  status: VoiceCallStatus,
) {
  const now = new Date();
  const terminal = isTerminalVoiceStatus(status);
  const nextStatus =
    existing.status === "handed_off" && !terminal ? "handed_off" : status;
  const [updated] = await db
    .update(voiceCallSessions)
    .set({
      status: nextStatus,
      ...(turn.callDurationSecs !== null
        ? { durationSecs: turn.callDurationSecs }
        : {}),
      ...(turn.recordingUrl ? { recordingUrl: turn.recordingUrl } : {}),
      ...(terminal ? { endedAt: now } : {}),
      updatedAt: now,
    })
    .where(eq(voiceCallSessions.id, existing.id))
    .returning();
  return { session: updated!, created: false };
}

async function createTwilioCallSession(
  db: Database,
  accountId: (typeof channelAccounts.$inferSelect)["id"] | null,
  turn: NormalizedVoiceTurn,
  status: VoiceCallStatus,
) {
  const now = new Date();
  const callerId = await resolveVoiceCaller(db, turn.from);
  const [conv] = await db
    .insert(conversations)
    .values({
      visitorPrincipalId: callerId,
      channel: "voice",
      source: "voice",
      channelAccountId: accountId,
      subject: `Voice call from ${turn.from || "caller"}`.slice(0, 500),
      lastMessagePreview: preview(`Voice call (${status})`),
      lastMessageAt: now,
      waitingSince: now,
    })
    .returning({ id: conversations.id });
  if (accountId) {
    await db
      .insert(channelThreads)
      .values({
        channelAccountId: accountId,
        externalThreadKey: turn.callSid,
        conversationId: conv!.id,
      })
      .onConflictDoNothing();
  }
  const [created] = await db
    .insert(voiceCallSessions)
    .values({
      conversationId: conv!.id,
      channelAccountId: accountId,
      provider: "twilio",
      externalCallId: turn.callSid,
      direction: "inbound",
      fromNumber: turn.from || "unknown",
      toNumber: turn.to || "unknown",
      status,
      durationSecs: turn.callDurationSecs ?? 0,
      recordingUrl: turn.recordingUrl,
      startedAt: now,
      ...(isTerminalVoiceStatus(status) ? { endedAt: now } : {}),
    })
    .returning();
  return { session: created!, created: true };
}

export async function upsertTwilioCallSession(
  db: Database,
  accountId: (typeof channelAccounts.$inferSelect)["id"] | null,
  turn: NormalizedVoiceTurn,
  status: VoiceCallStatus,
) {
  const [existing] = await db
    .select()
    .from(voiceCallSessions)
    .where(
      and(
        eq(voiceCallSessions.provider, "twilio"),
        eq(voiceCallSessions.externalCallId, turn.callSid),
      ),
    )
    .limit(1);
  if (existing) return updateExistingSession(db, existing, turn, status);
  return createTwilioCallSession(db, accountId, turn, status);
}

async function applyVoiceHandoff(
  db: Database,
  input: {
    sessionId: (typeof voiceCallSessions.$inferSelect)["id"];
    conversationId: (typeof conversations.$inferSelect)["id"];
    speechResult: string;
    handoffNumber: string | null;
    decision: Extract<VoiceTurnDecision, { action: "handoff" }>;
  },
): Promise<string> {
  const now = new Date();
  await db
    .update(voiceCallSessions)
    .set({
      status: "handed_off",
      handoffReason: input.decision.handoffReason,
      updatedAt: now,
    })
    .where(eq(voiceCallSessions.id, input.sessionId));
  await db.insert(conversationMessages).values({
    conversationId: input.conversationId,
    principalId: null,
    senderType: "system",
    content: input.decision.handoffNote,
    isInternal: true,
    metadata: { systemEvent: { kind: "assistant_handoff" } },
  });
  await db
    .update(conversations)
    .set({
      lastMessagePreview: preview(input.speechResult),
      lastMessageAt: now,
      waitingSince: now,
      updatedAt: now,
    })
    .where(eq(conversations.id, input.conversationId));
  return buildTwimlGatherXml({
    sayText: input.decision.spokenText,
    handoffNumber: input.handoffNumber ?? undefined,
    hangup: !input.handoffNumber,
  });
}

export async function handleVoiceSpeechTurn(
  db: Database,
  input: {
    workspaceId: string;
    sessionId: (typeof voiceCallSessions.$inferSelect)["id"];
    conversationId: (typeof conversations.$inferSelect)["id"];
    callerPrincipalId: (typeof principal.$inferSelect)["id"];
    speechResult: string;
    handoffNumber: string | null;
    actionUrl: string;
  },
): Promise<string> {
  await db.insert(conversationMessages).values({
    conversationId: input.conversationId,
    principalId: input.callerPrincipalId,
    senderType: "visitor",
    content: input.speechResult.slice(0, 10_000),
  });
  const decision = await evaluateVoiceTurn(db, {
    workspaceId: input.workspaceId,
    conversationId: input.conversationId,
    transcript: input.speechResult,
  });
  if (decision.action === "handoff")
    return applyVoiceHandoff(db, { ...input, decision });
  const now = new Date();
  await db.insert(conversationMessages).values({
    conversationId: input.conversationId,
    principalId: null,
    senderType: "agent",
    content: decision.replyText,
    citations: decision.citations,
    metadata: { assistantReply: true },
  });
  await db
    .update(conversations)
    .set({
      lastMessagePreview: preview(decision.replyText),
      lastMessageAt: now,
      waitingSince: null,
      updatedAt: now,
    })
    .where(eq(conversations.id, input.conversationId));
  return buildTwimlGatherXml({
    sayText: decision.replyText,
    actionUrl: input.actionUrl,
  });
}
