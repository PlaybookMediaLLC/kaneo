import { createId } from "@kaneo/ids";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { voiceCallSessions } from "../../database/quills/schema/voice";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import { twilioVoiceWebhook } from "../framework/signed";
import {
  EMPTY_TWIML,
  processTwilioWebhookTurn,
  readVoiceConfig,
  saveVoiceAccount,
  saveVoiceIntegration,
} from "./voice-config";
import {
  mapTwilioCallStatus,
  mintVoiceWebrtcToken,
  twilioVoiceParamsSchema,
  twilioVoiceWebhookBodySchema,
  voiceConfigResponseSchema,
  voiceConfigUpdateBodySchema,
  voiceHandoffBodySchema,
  voiceSessionDetailSchema,
  voiceSessionItemSchema,
  voiceSessionListQuerySchema,
  voiceSessionListResponseSchema,
  voiceSessionParamsSchema,
  voiceWebrtcTokenBodySchema,
  voiceWebrtcTokenResponseSchema,
  type StoredVoiceConfig,
} from "./voice-schema";

const DEFAULT_ICE_SERVERS = [{ urls: ["stun:stun.l.google.com:19302"] }];

const voiceSessionColumns = {
  id: voiceCallSessions.id,
  conversationId: voiceCallSessions.conversationId,
  channelAccountId: voiceCallSessions.channelAccountId,
  provider: voiceCallSessions.provider,
  externalCallId: voiceCallSessions.externalCallId,
  direction: voiceCallSessions.direction,
  fromNumber: voiceCallSessions.fromNumber,
  toNumber: voiceCallSessions.toNumber,
  status: voiceCallSessions.status,
  durationSecs: voiceCallSessions.durationSecs,
  recordingUrl: voiceCallSessions.recordingUrl,
  handoffReason: voiceCallSessions.handoffReason,
  startedAt: voiceCallSessions.startedAt,
  endedAt: voiceCallSessions.endedAt,
  createdAt: voiceCallSessions.createdAt,
  updatedAt: voiceCallSessions.updatedAt,
};

const getVoiceConfig = defineQuillsRoute({
  method: "get",
  path: "/channels/voice/config",
  operationId: "getQuillsVoiceConfig",
  summary: "Get voice AI channel configuration",
  action: "read",
  response: voiceConfigResponseSchema,
  responseDescription: "Voice channel configuration",
  handler: async ({ db }) => (await readVoiceConfig(db)).view,
});

const updateVoiceConfig = defineQuillsRoute({
  method: "put",
  path: "/channels/voice/config",
  operationId: "updateQuillsVoiceConfig",
  summary: "Configure the voice AI channel",
  action: "manage_settings",
  body: voiceConfigUpdateBodySchema,
  response: voiceConfigResponseSchema,
  responseDescription: "Updated voice channel configuration",
  errors: { 409: "Encryption key is not configured" },
  event: (_input, _result, raw) => {
    const meta = raw as {
      accountId: string;
      provider: string;
      enabled: boolean;
    };
    return {
      type: "channel_account.updated",
      entityType: "channel_account",
      entityId: meta.accountId,
      payload: {
        channel: "voice",
        provider: meta.provider,
        enabled: String(meta.enabled),
      },
    };
  },
  handler: async ({ db, actor, body }) => {
    const existing = await readVoiceConfig(db);
    const { integrationId, nextConfig, now } = await saveVoiceIntegration(
      db,
      existing,
      actor.principalId,
      body,
    );
    const accountId = await saveVoiceAccount(
      db,
      existing.account?.id,
      integrationId,
      nextConfig,
      now,
    );
    return { ...(await readVoiceConfig(db)).view, accountId };
  },
});

const listVoiceSessions = defineQuillsRoute({
  method: "get",
  path: "/channels/voice/sessions",
  operationId: "listQuillsVoiceSessions",
  summary: "List voice call sessions",
  action: "read",
  query: voiceSessionListQuerySchema,
  response: voiceSessionListResponseSchema,
  responseDescription: "Voice call sessions",
  handler: async ({ db, query }) => ({
    items: await db
      .select(voiceSessionColumns)
      .from(voiceCallSessions)
      .where(
        query.status ? eq(voiceCallSessions.status, query.status) : undefined,
      )
      .orderBy(desc(voiceCallSessions.startedAt), desc(voiceCallSessions.id))
      .limit(query.limit),
  }),
});

const getVoiceSession = defineQuillsRoute({
  method: "get",
  path: "/channels/voice/sessions/{sessionId}",
  operationId: "getQuillsVoiceSession",
  summary: "Get a voice call session with transcript",
  action: "read",
  params: voiceSessionParamsSchema,
  response: voiceSessionDetailSchema,
  responseDescription: "Voice call session with transcript messages",
  errors: { 404: "Voice call session not found" },
  handler: async ({ db, params }) => {
    const [session] = await db
      .select(voiceSessionColumns)
      .from(voiceCallSessions)
      .where(eq(voiceCallSessions.id, params.sessionId))
      .limit(1);
    if (!session)
      throw new HTTPException(404, { message: "Voice call session not found" });
    const messages = await db
      .select({
        id: conversationMessages.id,
        senderType: conversationMessages.senderType,
        content: conversationMessages.content,
        isInternal: conversationMessages.isInternal,
        createdAt: conversationMessages.createdAt,
      })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.conversationId, session.conversationId),
          isNull(conversationMessages.deletedAt),
        ),
      )
      .orderBy(
        asc(conversationMessages.createdAt),
        asc(conversationMessages.id),
      )
      .limit(200);
    return { ...session, messages };
  },
});

const handoffVoiceSession = defineQuillsRoute({
  method: "post",
  path: "/channels/voice/sessions/{sessionId}/handoff",
  operationId: "handoffQuillsVoiceSession",
  summary: "Hand off a voice call session to a human teammate",
  action: "update",
  params: voiceSessionParamsSchema,
  body: voiceHandoffBodySchema,
  response: voiceSessionItemSchema,
  responseDescription: "Updated voice call session",
  errors: { 404: "Voice call session not found" },
  event: ({ params, body }, result) => ({
    type: "voice_call.updated",
    entityType: "voice_call",
    entityId: params.sessionId,
    payload: {
      status: result.status,
      conversationId: result.conversationId,
      ...(body.reason ? { reason: body.reason } : {}),
    },
  }),
  handler: async ({ db, actor, params, body }) => {
    const reason = body.reason ?? "Manual teammate handoff";
    const [updated] = await db
      .update(voiceCallSessions)
      .set({
        status: "handed_off",
        handoffReason: reason,
        updatedAt: new Date(),
      })
      .where(eq(voiceCallSessions.id, params.sessionId))
      .returning(voiceSessionColumns);
    if (!updated)
      throw new HTTPException(404, { message: "Voice call session not found" });
    await db.insert(conversationMessages).values({
      conversationId: updated.conversationId,
      principalId: actor.principalId,
      senderType: "system",
      content: `Voice call handed off to a human teammate. Reason: ${reason}`,
      isInternal: true,
      metadata: { systemEvent: { kind: "assistant_handoff" } },
    });
    return updated;
  },
});

const createVoiceWebrtcToken = defineQuillsRoute({
  method: "post",
  path: "/channels/voice/webrtc-token",
  operationId: "createQuillsVoiceWebrtcToken",
  summary: "Create an ephemeral WebRTC session token",
  action: "create",
  body: voiceWebrtcTokenBodySchema,
  response: voiceWebrtcTokenResponseSchema,
  responseDescription: "Ephemeral signed WebRTC room token and ICE servers",
  allowKeys: ["token"],
  event: {
    none: "Mints a short-lived signed WebRTC test token without mutating domain records",
  },
  handler: async ({ workspaceId, actor, body }) => {
    const suffix = body.roomLabel
      ? body.roomLabel.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32)
      : "";
    const base = `voice_${createId("voice_call_session")}`;
    const roomName = suffix ? `${base}_${suffix}` : base;
    const minted = mintVoiceWebrtcToken({
      workspaceId,
      principalId: actor.principalId,
      roomName,
    });
    return {
      roomName,
      token: minted.token,
      expiresAt: minted.expiresAt,
      iceServers: DEFAULT_ICE_SERVERS,
    };
  },
});

const receiveTwilioVoiceWebhook = defineQuillsRoute({
  method: "post",
  path: "/channels/voice/{integrationId}/twilio",
  operationId: "receiveQuillsTwilioVoiceWebhook",
  summary: "Receive a signed Twilio Voice webhook",
  audience: "signed",
  verifier: twilioVoiceWebhook,
  formBody: true,
  raw: "application/xml",
  replay: EMPTY_TWIML,
  action: "update",
  params: twilioVoiceParamsSchema,
  body: twilioVoiceWebhookBodySchema,
  response: z.string(),
  responseDescription: "TwiML XML response",
  event: ({ params, body }) => ({
    type:
      mapTwilioCallStatus(body.CallStatus ?? "in-progress") === "completed"
        ? "voice_call.ended"
        : "voice_call.updated",
    entityType: "voice_call",
    entityId: body.CallSid,
    payload: {
      integrationId: params.integrationId,
      status: body.CallStatus ?? "in-progress",
    },
  }),
  handler: ({ db, workspaceId, credential, body }) =>
    processTwilioWebhookTurn(db, {
      workspaceId,
      integrationId: credential.integrationId,
      config: credential.config as StoredVoiceConfig,
      body,
    }),
});

export const voiceRouter = apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getVoiceConfig)
  .openapi(...updateVoiceConfig)
  .openapi(...listVoiceSessions)
  .openapi(...getVoiceSession)
  .openapi(...handoffVoiceSession)
  .openapi(...createVoiceWebrtcToken);

export const voicePublicRouter = apiRouter<BaseVariables>().openapi(
  ...receiveTwilioVoiceWebhook,
);

export default voiceRouter;
