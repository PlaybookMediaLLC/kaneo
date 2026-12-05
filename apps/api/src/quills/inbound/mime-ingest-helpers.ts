import type { EmailMailboxId, FileId, PrincipalId, TeamId } from "@kaneo/ids";
import { and, eq, or, sql } from "drizzle-orm";
import type { Database } from "../../database/quills/client";
import { principal, user as customer } from "../../database/quills/schema/auth";
import { contactIdentities } from "../../database/quills/schema/contact-identities";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { files } from "../../database/quills/schema/files";
import type {
  ConversationAttachment as ConversationMessageAttachment,
  MailboxFolderRole,
  MailboxProviderConfig,
} from "../../database/quills/types";
import type { StoredRawEml } from "../framework/files";
import type { StoredInboundFile } from "../framework/signed";
import type { detectAutomatedEmail } from "./automated";
import type { evaluateProviderEmailAuth } from "./email-auth";
import { rewriteCidToQuillsFiles } from "./html-media";
import type { ParsedEmailMessage } from "./mime-parser";

export const LIVE_AUTO_ACK_WINDOW_MS = 15 * 60_000;

export interface MailboxIngestTarget {
  id: EmailMailboxId;
  workspaceId: string;
  accountKind: "shared" | "private";
  ownerPrincipalId: PrincipalId | null;
  owningTeamId: TeamId | null;
  emailAddress: string;
  aiEnabled: boolean;
  providerConfig: MailboxProviderConfig;
}

export function fileFamily(type: string) {
  if (type.startsWith("image/")) return "image" as const;
  if (type.startsWith("video/")) return "video" as const;
  if (type.startsWith("audio/")) return "audio" as const;
  if (type === "application/pdf") return "pdf" as const;
  if (type === "text/csv") return "csv" as const;
  if (type.startsWith("text/")) return "text" as const;
  return "other" as const;
}

export function buildOwnAddressSet(mailbox: MailboxIngestTarget): Set<string> {
  const own = new Set<string>();
  own.add(mailbox.emailAddress.trim().toLowerCase());
  for (const alias of mailbox.providerConfig.aliases ?? []) {
    const norm = alias.trim().toLowerCase();
    if (norm) own.add(norm);
  }
  return own;
}

export async function findExistingSyncedMessage(
  db: Database,
  mailboxId: EmailMailboxId,
  externalMessageId: string,
  rfcMessageId: string | null,
) {
  const [existing] = await db
    .select({
      id: conversationMessages.id,
      conversationId: conversationMessages.conversationId,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.mailboxId, mailboxId),
        or(
          eq(conversationMessages.externalMessageId, externalMessageId),
          rfcMessageId
            ? eq(conversationMessages.rfcMessageId, rfcMessageId)
            : undefined,
        ),
      ),
    )
    .limit(1);
  return existing ?? null;
}

export async function resolveOrCreateContactPrincipal(
  db: Database,
  address: string,
  name: string,
): Promise<PrincipalId> {
  const lower = address.trim().toLowerCase();
  const [linked] = await db
    .select({ principalId: contactIdentities.principalId })
    .from(contactIdentities)
    .where(
      and(
        eq(contactIdentities.kind, "email"),
        sql`lower(${contactIdentities.value}) = ${lower}`,
      ),
    )
    .limit(1);
  if (linked) return linked.principalId;

  const findCustomer = async () =>
    (
      await db
        .select({ id: customer.id })
        .from(customer)
        .where(sql`lower(${customer.email}) = ${lower}`)
        .limit(1)
    )[0];

  if (!(await findCustomer())) {
    await db
      .insert(customer)
      .values({ name: name.slice(0, 200), email: lower, emailVerified: false })
      .onConflictDoNothing();
  }
  const cust = (await findCustomer())!;
  await db
    .insert(principal)
    .values({
      userId: cust.id,
      role: "user",
      type: "user",
      displayName: name.slice(0, 200),
      createdAt: new Date(),
    })
    .onConflictDoNothing();
  const [row] = await db
    .select({ id: principal.id })
    .from(principal)
    .where(eq(principal.userId, cust.id))
    .limit(1);
  return row!.id;
}

export function initialConversationState(
  folderRole: MailboxFolderRole,
  isSnoozed: boolean,
  now: Date,
) {
  if (folderRole === "spam") {
    return {
      status: "closed" as const,
      endReason: "spam" as const,
      spamReason: "provider_folder",
      resolvedAt: now,
      archivedAt: null,
      snoozedUntil: null,
    };
  }
  if (isSnoozed) {
    return {
      status: "snoozed" as const,
      endReason: null,
      spamReason: null,
      resolvedAt: null,
      archivedAt: null,
      snoozedUntil: null,
    };
  }
  return {
    status: "open" as const,
    endReason: null,
    spamReason: null,
    resolvedAt: null,
    archivedAt: folderRole === "archive" ? now : null,
    snoozedUntil: null,
  };
}

export async function insertBatchedInboundFiles(
  db: Database,
  input: {
    storedRawEml: StoredRawEml | null;
    storedFiles: readonly StoredInboundFile[];
    uploadedById: PrincipalId | null;
    now: Date;
  },
) {
  const values: (typeof files.$inferInsert)[] = [];
  if (input.storedRawEml) {
    values.push({
      storageKey: input.storedRawEml.storageKey,
      name: "message.eml",
      contentType: "message/rfc822",
      declaredType: "message/rfc822",
      family: "other",
      size: input.storedRawEml.size,
      sha256: input.storedRawEml.sha256,
      source: "email",
      kind: "raw_eml",
      uploadedById: input.uploadedById,
      previewStatus: "none",
      attachedAt: input.now,
    });
  }
  for (const stored of input.storedFiles) {
    values.push({
      storageKey: stored.storageKey,
      name: stored.name,
      contentType: stored.contentType,
      declaredType: stored.contentType,
      family: fileFamily(stored.contentType),
      size: stored.size,
      sha256: stored.sha256,
      source: "email",
      kind: "attachment",
      uploadedById: input.uploadedById,
      previewStatus: "none",
      attachedAt: input.now,
    });
  }
  if (values.length === 0) return [];
  return db.insert(files).values(values).onConflictDoNothing().returning({
    id: files.id,
    storageKey: files.storageKey,
    kind: files.kind,
  });
}

export function buildResolvedHtmlAndAttachments(
  htmlWithPlaceholders: string | null,
  storedFiles: readonly StoredInboundFile[],
  insertedRows: readonly { id: FileId; storageKey: string; kind: string }[],
): { htmlBody: string | null; attachments: ConversationMessageAttachment[] } {
  const byKey = new Map(insertedRows.map((r) => [r.storageKey, r.id]));
  const cidToFileId = new Map<string, string>();
  const attachments: ConversationMessageAttachment[] = [];

  for (const stored of storedFiles) {
    const fileId = byKey.get(stored.storageKey);
    if (!fileId) continue;
    if (stored.contentId) cidToFileId.set(stored.contentId, fileId);
    attachments.push({
      url: `quills-file://${fileId}`,
      name: stored.name,
      contentType: stored.contentType,
      size: stored.size,
      fileId,
      family: fileFamily(stored.contentType),
      ...(stored.inline ? { inline: true } : {}),
      ...(stored.contentId ? { contentId: stored.contentId } : {}),
    });
  }

  let htmlBody = htmlWithPlaceholders;
  if (htmlBody) {
    if (cidToFileId.size > 0) {
      htmlBody = rewriteCidToQuillsFiles(htmlBody, cidToFileId).html;
    }
    for (const stored of storedFiles) {
      const fid = byKey.get(stored.storageKey);
      if (fid && stored.placeholder) {
        htmlBody = htmlBody.replaceAll(
          stored.placeholder,
          `quills-file://${fid}`,
        );
      }
    }
  }
  return {
    htmlBody: htmlBody ? htmlBody.slice(0, 100_000) : null,
    attachments,
  };
}

export function buildSyncedMessageMetadata(input: {
  parsed: ParsedEmailMessage;
  folderRole: MailboxFolderRole;
  ownAddresses: ReadonlySet<string>;
  htmlBody: string | null;
  emailAuth: ReturnType<typeof evaluateProviderEmailAuth>;
  automated: ReturnType<typeof detectAutomatedEmail>;
  unverifiedSender: boolean;
}) {
  const { parsed } = input;
  const cleanCc = parsed.cc.filter((addr) => !input.ownAddresses.has(addr));
  return {
    source: "email" as const,
    syncedFromProvider: true,
    mailboxFolder: input.folderRole,
    ...(parsed.rfcMessageId && { emailMessageId: `<${parsed.rfcMessageId}>` }),
    ...(input.emailAuth && { emailAuth: input.emailAuth }),
    ...(parsed.to.length > 0 && { to: parsed.to }),
    ...(cleanCc.length > 0 && { cc: cleanCc }),
    ...(parsed.bcc.length > 0 && { bcc: parsed.bcc }),
    ...(input.htmlBody && { htmlBody: input.htmlBody }),
    ...(parsed.quotedText && {
      quotedText: parsed.quotedText.slice(0, 50_000),
    }),
    ...(parsed.quotedHtml && {
      quotedHtml: parsed.quotedHtml.slice(0, 50_000),
    }),
    ...(input.unverifiedSender && { unverifiedSender: true }),
    ...((input.automated.isAutomated || input.automated.suppressAutoAck) && {
      automated: true,
      automatedReason: input.automated.reason,
    }),
  };
}

export function isLiveAutoAckEligible(input: {
  mailbox: MailboxIngestTarget;
  folderRole: MailboxFolderRole;
  isSent: boolean;
  isAutomated: boolean;
  date: Date | null;
  now: Date;
}): boolean {
  if (input.isSent || input.folderRole === "spam" || input.isAutomated) {
    return false;
  }
  if (input.mailbox.accountKind !== "shared" || !input.date) return false;
  return input.now.getTime() - input.date.getTime() <= LIVE_AUTO_ACK_WINDOW_MS;
}
