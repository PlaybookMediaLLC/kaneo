import { createHash } from "node:crypto";
import type {
  ConversationId,
  ConversationMessageId,
  FileId,
  PrincipalId,
} from "@kaneo/ids";
import { and, eq, isNull } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { Database } from "../../database/quills/client";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { files } from "../../database/quills/schema/files";
import type {
  ConversationAttachment as ConversationMessageAttachment,
  ConversationMessageMetadata,
} from "../../database/quills/types";
import { readObject } from "../framework/files";
import {
  type StoredInboundFile,
  storeInboundEmailAttachments,
} from "../framework/signed";
import { rewriteCidToQuillsFiles } from "./html-media";
import { fileFamily } from "./mime-ingest-helpers";
import {
  MAX_RAW_EML_BYTES,
  type ParsedEmailMessage,
  parseRawRfc822,
} from "./mime-parser";

export interface ReprocessPrepared {
  parsed: ParsedEmailMessage;
  htmlWithPlaceholders: string | null;
  storedNewFiles: StoredInboundFile[];
}

/**
 * Loads the archived raw `.eml` bytes outside a DB transaction and parses them.
 * Missing attachments and inline data-URI images (deduped by `(sha256, name)`) are uploaded outside the tx.
 */
export async function prepareMessageReprocess(input: {
  workspaceId: string;
  rawStorageKey: string;
  existingAttachmentKeys: ReadonlySet<string>;
}): Promise<ReprocessPrepared> {
  const rawBytes = await readObject(input.rawStorageKey, MAX_RAW_EML_BYTES);
  const parsed = await parseRawRfc822(new Uint8Array(rawBytes));
  const htmlWithPlaceholders = parsed.htmlBody;

  const missingAttachments = parsed.attachments
    .filter(
      (att) =>
        !input.existingAttachmentKeys.has(`${att.sha256}:${att.filename}`),
    )
    .map((att) => ({
      filename: att.filename,
      contentType: att.contentType,
      bytes: att.bytes,
      contentId: att.contentId,
      inline: att.disposition === "inline",
      placeholder: null,
    }));
  const missingInlineImages = parsed.extractedDataImages
    .filter((img) => {
      const sha = createHash("sha256").update(img.bytes).digest("hex");
      return !input.existingAttachmentKeys.has(`${sha}:${img.filename}`);
    })
    .map((img) => ({
      filename: img.filename,
      contentType: img.contentType,
      bytes: img.bytes,
      contentId: null,
      inline: true,
      placeholder: img.placeholder,
    }));
  const storedNewFiles = await storeInboundEmailAttachments(input.workspaceId, [
    ...missingAttachments,
    ...missingInlineImages,
  ]);
  return { parsed, htmlWithPlaceholders, storedNewFiles };
}

async function mergeMessageAttachments(
  db: Database,
  messageId: ConversationMessageId,
  uploadedById: PrincipalId | null,
  prepared: ReprocessPrepared,
) {
  const existingFiles = await db
    .select({ id: files.id, name: files.name, sha256: files.sha256 })
    .from(files)
    .where(
      and(
        eq(files.messageId, messageId),
        eq(files.kind, "attachment"),
        isNull(files.deletedAt),
      ),
    );
  const now = new Date();
  const inserted =
    prepared.storedNewFiles.length > 0
      ? await db
          .insert(files)
          .values(
            prepared.storedNewFiles.map((s) => ({
              storageKey: s.storageKey,
              name: s.name,
              contentType: s.contentType,
              declaredType: s.contentType,
              family: fileFamily(s.contentType),
              size: s.size,
              sha256: s.sha256,
              source: "email" as const,
              kind: "attachment" as const,
              messageId,
              uploadedById,
              previewStatus: "none" as const,
              attachedAt: now,
            })),
          )
          .onConflictDoNothing()
          .returning({ id: files.id, name: files.name, sha256: files.sha256 })
      : [];

  const fileIdByKey = new Map<string, FileId>();
  for (const row of [...existingFiles, ...inserted]) {
    fileIdByKey.set(`${row.sha256}:${row.name}`, row.id);
  }
  return buildAttachmentsAndHtml(prepared, fileIdByKey);
}

function buildAttachmentsAndHtml(
  prepared: ReprocessPrepared,
  fileIdByKey: ReadonlyMap<string, FileId>,
) {
  const cidToFileId = new Map<string, string>();
  const rebuiltAttachments: ConversationMessageAttachment[] = [];
  for (const att of prepared.parsed.attachments) {
    const fileId = fileIdByKey.get(`${att.sha256}:${att.filename}`);
    if (!fileId) continue;
    if (att.contentId) cidToFileId.set(att.contentId, fileId);
    rebuiltAttachments.push({
      url: `quills-file://${fileId}`,
      name: att.filename,
      contentType: att.contentType,
      size: att.bytes.byteLength,
      fileId,
      family: fileFamily(att.contentType),
      ...(att.disposition === "inline" ? { inline: true } : {}),
      ...(att.contentId ? { contentId: att.contentId } : {}),
    });
  }
  let htmlBody = prepared.htmlWithPlaceholders;
  if (htmlBody && cidToFileId.size > 0) {
    htmlBody = rewriteCidToQuillsFiles(htmlBody, cidToFileId).html;
  }
  for (const img of prepared.parsed.extractedDataImages) {
    const sha = createHash("sha256").update(img.bytes).digest("hex");
    const fileId = fileIdByKey.get(`${sha}:${img.filename}`);
    if (!fileId) continue;
    rebuiltAttachments.push({
      url: `quills-file://${fileId}`,
      name: img.filename,
      contentType: img.contentType,
      size: img.bytes.byteLength,
      fileId,
      family: fileFamily(img.contentType),
      inline: true,
    });
    if (htmlBody) {
      htmlBody = htmlBody.replaceAll(
        img.placeholder,
        `quills-file://${fileId}`,
      );
    }
  }
  return { rebuiltAttachments, htmlBody };
}

function mergeReprocessedMetadata(
  prev: ConversationMessageMetadata | null,
  parsed: ParsedEmailMessage,
  htmlBody: string | null,
): ConversationMessageMetadata {
  return {
    ...prev,
    ...(parsed.to.length > 0 ? { to: parsed.to } : {}),
    ...(parsed.cc.length > 0 ? { cc: parsed.cc } : {}),
    ...(parsed.bcc.length > 0 ? { bcc: parsed.bcc } : {}),
    ...(htmlBody ? { htmlBody: htmlBody.slice(0, 100_000) } : {}),
    ...(parsed.quotedText
      ? { quotedText: parsed.quotedText.slice(0, 50_000) }
      : {}),
    ...(parsed.quotedHtml
      ? { quotedHtml: parsed.quotedHtml.slice(0, 50_000) }
      : {}),
  };
}

/**
 * Commits a re-parsed raw `.eml` onto its message without triggering auto-ack,
 * workflows, or duplicate attachment rows (#301).
 * Throws `409 Conflict` if the message has been redacted.
 */
export async function commitMessageReprocess(
  db: Database,
  messageId: ConversationMessageId,
  conversationId: ConversationId,
  prepared: ReprocessPrepared,
) {
  const [msg] = await db
    .select({
      id: conversationMessages.id,
      redactedAt: conversationMessages.redactedAt,
      metadata: conversationMessages.metadata,
      attachments: conversationMessages.attachments,
      principalId: conversationMessages.principalId,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.id, messageId),
        eq(conversationMessages.conversationId, conversationId),
        isNull(conversationMessages.deletedAt),
        eq(conversationMessages.sendStatus, "sent"),
      ),
    )
    .limit(1)
    .for("update");
  if (!msg) throw new HTTPException(404, { message: "Message not found" });
  if (msg.redactedAt) {
    throw new HTTPException(409, {
      message: "Redacted messages cannot be reprocessed",
    });
  }

  const { rebuiltAttachments, htmlBody } = await mergeMessageAttachments(
    db,
    messageId,
    msg.principalId,
    prepared,
  );
  await db
    .update(conversationMessages)
    .set({
      content: prepared.parsed.bodyText || "(Empty message)",
      attachments:
        rebuiltAttachments.length > 0 ? rebuiltAttachments : msg.attachments,
      metadata: mergeReprocessedMetadata(
        msg.metadata,
        prepared.parsed,
        htmlBody,
      ),
    })
    .where(eq(conversationMessages.id, messageId));

  return { messageId, attachmentCount: rebuiltAttachments.length };
}
