import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "../../openapi";
import { assertConversationAccess } from "../support/team-scope";
import { files } from "../../database/quills/schema/files";
import { defineQuillsRoute } from "../framework/define-route";
import { createDownload } from "../framework/files";
import {
  commitMessageReprocess,
  prepareMessageReprocess,
} from "../framework/mailbox-bridge";
import { findConversation, messageParams } from "../support/conversation-model";
import { findMessage } from "../support/message-model";
import { rawMessageDownloadSchema } from "./schemas";

export const getMessageRawEml = defineQuillsRoute({
  method: "get",
  path: "/conversation-messages/{messageId}/raw",
  operationId: "getQuillsConversationMessageRaw",
  summary: "Get a signed download URL for an inbound email message's raw .eml",
  description:
    "Returns JSON { fileId, downloadUrl, downloadExpiresAt, filename, size } matching getQuillsFile so web and Tauri desktop downloads work consistently. Enforces private visibility.",
  action: "read",
  callerActions: true,
  params: messageParams,
  response: rawMessageDownloadSchema,
  responseDescription: "Signed raw .eml download descriptor",
  errors: { 404: "Message or raw .eml not found" },
  handler: async ({
    db,
    workspaceId,
    actor,
    actions,
    isLimitedCollaborator,
    params,
  }) => {
    const msg = await findMessage(db, params.messageId);
    await assertConversationAccess({
      db,
      workspaceId,
      actor,
      actions,
      isLimitedCollaborator,
      conversationId: msg.conversationId,
      assignedTeamId: msg.assignedTeamId,
    });
    if (
      msg.redactedAt ||
      msg.senderType !== "visitor" ||
      msg.isInternal ||
      msg.sendStatus !== "sent"
    ) {
      throw new HTTPException(404, { message: "Raw email archive not found" });
    }
    const [raw] = await db
      .select({
        id: files.id,
        name: files.name,
        size: files.size,
        contentType: files.contentType,
        storageKey: files.storageKey,
      })
      .from(files)
      .where(
        and(
          eq(files.messageId, msg.id),
          eq(files.kind, "raw_eml"),
          isNull(files.deletedAt),
        ),
      )
      .limit(1);
    if (!raw) {
      throw new HTTPException(404, { message: "Raw email archive not found" });
    }
    const signed = await createDownload(raw);
    return {
      fileId: raw.id,
      filename: raw.name,
      size: raw.size,
      contentType: raw.contentType,
      downloadUrl: signed.downloadUrl,
      downloadExpiresAt: signed.downloadExpiresAt,
    };
  },
});

export const reprocessMessageRawEml = defineQuillsRoute({
  method: "post",
  path: "/conversation-messages/{messageId}/reprocess",
  operationId: "reprocessQuillsConversationMessage",
  summary: "Re-parse a message from its stored raw .eml source",
  description:
    "Owner-only for private conversations; returns 409 if the message has been redacted.",
  action: "update",
  params: messageParams,
  response: z.object({
    reprocessed: z.boolean(),
    attachmentCount: z.number().int(),
  }),
  responseDescription: "Reprocess outcome",
  errors: {
    403: "Only the private conversation owner can reprocess this message",
    404: "Message or raw .eml not found",
    409: "Redacted messages cannot be reprocessed",
  },
  event: ({ params }, _result, raw) => {
    const meta = raw as { conversationId?: string; visibility?: string };
    return {
      type: "conversation.message_reprocessed",
      entityType: "conversation_message",
      entityId: params.messageId,
      payload: {
        ...(meta.conversationId ? { conversationId: meta.conversationId } : {}),
        ...(meta.visibility ? { visibility: meta.visibility } : {}),
      },
    };
  },
  prepare: async ({ db, actor, params }) => {
    const msg = await findMessage(db, params.messageId);
    if (
      msg.visibility === "private" &&
      msg.ownerPrincipalId !== actor.principalId
    ) {
      throw new HTTPException(403, {
        message: "Only the conversation owner can reprocess this message.",
      });
    }
    if (msg.redactedAt) {
      throw new HTTPException(409, {
        message: "Cannot reprocess a redacted message.",
      });
    }
    const existingFiles = await db
      .select({
        kind: files.kind,
        storageKey: files.storageKey,
        sha256: files.sha256,
        name: files.name,
      })
      .from(files)
      .where(and(eq(files.messageId, msg.id), isNull(files.deletedAt)));
    const raw = existingFiles.find((f) => f.kind === "raw_eml");
    if (!raw) {
      throw new HTTPException(404, { message: "Raw email archive not found" });
    }
    return {
      conversationId: msg.conversationId,
      visibility: msg.visibility,
      storageKey: raw.storageKey,
      existingKeys: existingFiles
        .filter((f) => f.kind !== "raw_eml" && f.sha256)
        .map((f) => `${f.sha256}:${f.name}`),
    };
  },
  call: async (prepared, { workspaceId }) => ({
    conversationId: prepared.conversationId,
    visibility: prepared.visibility,
    reprocess: await prepareMessageReprocess({
      workspaceId,
      rawStorageKey: prepared.storageKey,
      existingAttachmentKeys: new Set(prepared.existingKeys),
    }),
  }),
  handler: async ({ db, actor, params, called }) => {
    // Redaction takes the same parent lock. Recheck access after the storage read.
    const parent = await findConversation(db, called.conversationId, true);
    if (
      parent.visibility === "private" &&
      parent.ownerPrincipalId !== actor.principalId
    ) {
      throw new HTTPException(403, {
        message: "Only the conversation owner can reprocess this message.",
      });
    }
    const res = await commitMessageReprocess(
      db,
      params.messageId,
      parent.id,
      called.reprocess,
    );
    return {
      reprocessed: true,
      attachmentCount: res.attachmentCount,
      conversationId: called.conversationId,
      visibility: parent.visibility,
    };
  },
});
