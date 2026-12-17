// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type { FileId } from "@kaneo/ids";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { files } from "../../database/quills/schema/files";
import type { Database } from "../framework/define-route";
import { createDownload } from "../framework/files";
import type { MessageId } from "./message-model";

const QUILLS_FILE_URL_RE = /quills-file:\/\/(file_[0-9a-z]+)/gi;

export interface MessageEmailMediaBatch {
  rawEmlMessageIds: Set<string>;
  inlineUrls: Map<string, string>;
}

function collectInlineFileIds(
  rows: ReadonlyArray<{
    metadata: { htmlBody?: string; quotedHtml?: string } | null;
  }>,
): FileId[] {
  const inlineIds = new Set<FileId>();
  for (const row of rows) {
    for (const html of [row.metadata?.htmlBody, row.metadata?.quotedHtml]) {
      if (!html) continue;
      for (const m of html.matchAll(QUILLS_FILE_URL_RE)) {
        if (m[1]) inlineIds.add(m[1] as FileId);
      }
    }
  }
  return [...inlineIds];
}

/**
 * Loads `hasRawEml` flags and signed download URLs for any `quills-file://<id>`
 * inline CID placeholders across a page of messages in O(1) batched queries (#301).
 */
export async function loadMessageEmailMedia(
  db: Database,
  rows: ReadonlyArray<{
    id: MessageId;
    metadata: { htmlBody?: string; quotedHtml?: string } | null;
  }>,
): Promise<MessageEmailMediaBatch> {
  const messageIds = rows.map((r) => r.id);
  const rawEmlMessageIds = new Set<string>();
  const inlineUrls = new Map<string, string>();
  if (messageIds.length === 0) return { rawEmlMessageIds, inlineUrls };

  const inlineIds = collectInlineFileIds(rows);
  const [rawRows, inlineRows] = await Promise.all([
    db
      .select({ messageId: files.messageId })
      .from(files)
      .where(
        and(
          inArray(files.messageId, messageIds),
          eq(files.kind, "raw_eml"),
          isNull(files.deletedAt),
        ),
      ),
    inlineIds.length > 0
      ? db
          .select({
            id: files.id,
            name: files.name,
            contentType: files.contentType,
            storageKey: files.storageKey,
          })
          .from(files)
          .where(
            and(
              eq(files.kind, "attachment"),
              inArray(files.id, inlineIds),
              inArray(files.messageId, messageIds),
              isNull(files.deletedAt),
            ),
          )
      : Promise.resolve([]),
  ]);

  for (const r of rawRows) {
    if (r.messageId) rawEmlMessageIds.add(r.messageId);
  }
  await Promise.all(
    inlineRows.map(async (file) => {
      try {
        const signed = await createDownload(file);
        inlineUrls.set(file.id, signed.downloadUrl);
      } catch {
        // Storage unconfigured in dev/test; leave placeholder stripped.
      }
    }),
  );
  return { rawEmlMessageIds, inlineUrls };
}

/** Replaces `quills-file://<id>` placeholders with batched signed download URLs marked as trusted first-party inline media. */
export function hydrateInlineFileUrls(
  html: string | undefined,
  inlineUrls: ReadonlyMap<string, string>,
): string | null {
  if (!html) return null;
  return html.replace(
    /src=(["'])quills-file:\/\/([a-z0-9_]+)\1/gi,
    (_full, quote: string, id: string) => {
      const url = inlineUrls.get(id);
      return url
        ? `data-quills-inline="1" src=${quote}${url}${quote}`
        : `src=${quote}${quote}`;
    },
  );
}

/** Projects email header, body, verification, and delivery fields from message metadata. */
export function projectEmailMessageFields(
  messageId: string,
  metadata: {
    to?: string[];
    cc?: string[];
    bcc?: string[];
    htmlBody?: string;
    quotedText?: string;
    quotedHtml?: string;
    unverifiedSender?: boolean;
    channelDelivery?: {
      channel?: string;
      status?: "pending" | "sent" | "failed";
      errorCode?: string;
      error?: string;
      sentAt?: string;
      failedAt?: string;
    };
  } | null,
  media: MessageEmailMediaBatch,
) {
  const delivery = metadata?.channelDelivery;
  return {
    emailTo: metadata?.to ?? null,
    emailCc: metadata?.cc ?? null,
    emailBcc: metadata?.bcc ?? null,
    htmlBody: hydrateInlineFileUrls(metadata?.htmlBody, media.inlineUrls),
    quotedText: metadata?.quotedText ?? null,
    quotedHtml: hydrateInlineFileUrls(metadata?.quotedHtml, media.inlineUrls),
    unverifiedSender: Boolean(metadata?.unverifiedSender),
    hasRawEml: media.rawEmlMessageIds.has(messageId),
    channelDelivery: delivery
      ? {
          channel: delivery.channel ?? "email",
          status: delivery.status ?? "sent",
          errorCode: delivery.errorCode ?? null,
          error: delivery.error ?? null,
          sentAt: delivery.sentAt ?? null,
          failedAt: delivery.failedAt ?? null,
        }
      : null,
  };
}
