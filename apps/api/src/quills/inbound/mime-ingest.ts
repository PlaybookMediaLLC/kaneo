import { dropBlockedEmail } from "../support/email-domain-policy";
import type {
  ConversationId,
  ConversationMessageId,
  PrincipalId,
} from "@kaneo/ids";
import type { Database } from "../../database/quills/client";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import type { MailboxFolderRole } from "../../database/quills/types";
import { type StoredRawEml, storeInboundRawEml } from "../framework/files";
import {
  type StoredInboundFile,
  storeInboundEmailAttachments,
} from "../framework/signed";
import { preview } from "../support/conversation-model";
import { detectAutomatedEmail } from "./automated";
import { evaluateProviderEmailAuth } from "./email-auth";
import {
  buildOwnAddressSet,
  buildResolvedHtmlAndAttachments,
  buildSyncedMessageMetadata,
  findExistingSyncedMessage,
  initialConversationState,
  insertBatchedInboundFiles,
  type MailboxIngestTarget,
  resolveOrCreateContactPrincipal,
} from "./mime-ingest-helpers";
import {
  attachMessageFiles,
  finalizeSyncedConversation,
} from "./mime-ingest-thread";
import { type ParsedEmailMessage, parseRawRfc822 } from "./mime-parser";
import { resolveMailboxThread } from "./threading";

export { buildOwnAddressSet, type MailboxIngestTarget };

export interface PreparedMailboxEmail {
  parsed: ParsedEmailMessage;
  htmlWithPlaceholders: string | null;
  storedRawEml: StoredRawEml | null;
  storedFiles: StoredInboundFile[];
}

export interface CommitMailboxEmailInput {
  mailbox: MailboxIngestTarget;
  prepared: PreparedMailboxEmail;
  externalMessageId: string;
  externalThreadId?: string | null;
  folderRole: MailboxFolderRole;
  isStarred?: boolean;
  isSnoozed?: boolean;
  trustedAuthIds: readonly string[];
  allowAuthservLess?: boolean;
  now?: Date;
}

type BlockedMailboxEmail = {
  status: "blocked";
  conversationId: null;
  messageId: null;
  createdConversation: false;
};
export interface MailboxIngestResult {
  status: "ingested" | "duplicate";
  conversationId: ConversationId;
  messageId: ConversationMessageId;
  createdConversation: boolean;
}

/**
 * Step 1 (OUTSIDE any DB transaction): parses raw RFC 5322 bytes and stores the
 * immutable `.eml` archive + attachments with 5-minute verification leases.
 */
export async function prepareMailboxRawEmail(
  workspaceId: string,
  rawBytes: Uint8Array,
): Promise<PreparedMailboxEmail> {
  const parsed = await parseRawRfc822(rawBytes);
  const htmlWithPlaceholders = parsed.htmlBody;
  const storedRawEml = await storeInboundRawEml(workspaceId, rawBytes);
  const attachmentInputs = [
    ...parsed.attachments.map((att) => ({
      filename: att.filename,
      contentType: att.contentType,
      bytes: att.bytes,
      contentId: att.contentId,
      inline: att.disposition === "inline",
      placeholder: null,
    })),
    ...parsed.extractedDataImages.map((img) => ({
      filename: img.filename,
      contentType: img.contentType,
      bytes: img.bytes,
      contentId: null,
      inline: true,
      placeholder: img.placeholder,
    })),
  ];
  const storedFiles = await storeInboundEmailAttachments(
    workspaceId,
    attachmentInputs,
  );
  return { parsed, htmlWithPlaceholders, storedRawEml, storedFiles };
}

async function createOrResolveConversation(
  db: Database,
  args: {
    input: CommitMailboxEmailInput;
    resolvedId: ConversationId | null;
    visitorPrincipalId: PrincipalId;
    contactAddress: string;
    isSent: boolean;
    now: Date;
  },
): Promise<{ conversationId: ConversationId; createdConversation: boolean }> {
  if (args.resolvedId) {
    return { conversationId: args.resolvedId, createdConversation: false };
  }
  const { input, now } = args;
  const { parsed } = input.prepared;
  const [created] = await db
    .insert(conversations)
    .values({
      visitorPrincipalId: args.visitorPrincipalId,
      visitorEmail: args.contactAddress,
      channel: "email",
      source: "email",
      subject: parsed.subject.slice(0, 500),
      assignedTeamId: input.mailbox.owningTeamId,
      mailboxId: input.mailbox.id,
      visibility: input.mailbox.accountKind,
      ownerPrincipalId: input.mailbox.ownerPrincipalId,
      aiExcluded:
        input.mailbox.accountKind === "private" ||
        !input.mailbox.aiEnabled ||
        input.folderRole === "spam",
      isStarred: Boolean(input.isStarred),
      mailboxFolderRole: input.folderRole,
      waitingSince: args.isSent ? null : now,
      lastMessageAt: parsed.date ?? now,
      lastMessagePreview: preview(parsed.bodyText || parsed.subject),
      ...initialConversationState(
        input.folderRole,
        Boolean(input.isSnoozed),
        now,
      ),
    })
    .returning({ id: conversations.id });
  return { conversationId: created!.id, createdConversation: true };
}

function resolveContactInfo(
  parsed: ParsedEmailMessage,
  ownAddresses: ReadonlySet<string>,
  fromAddress: string,
  isSent: boolean,
) {
  const contactAddress = isSent
    ? (parsed.to.find((addr) => !ownAddresses.has(addr)) ?? fromAddress)
    : fromAddress;
  const fallbackName = contactAddress.split("@")[0] ?? "Contact";
  const contactName = isSent
    ? fallbackName
    : (parsed.from?.name ?? fallbackName);
  return { contactAddress, contactName };
}

function classifyMessageContext(input: CommitMailboxEmailInput) {
  const { parsed } = input.prepared;
  const ownAddresses = buildOwnAddressSet(input.mailbox);
  const fromAddress =
    parsed.from?.address ?? input.mailbox.emailAddress.trim().toLowerCase();
  // Never trust an unauthenticated inbox/spam email spoofing our own mailbox address as agent-sent.
  const isSent = input.folderRole === "sent";
  const emailAuth = evaluateProviderEmailAuth({
    authHeaders: parsed.authHeaders,
    arcAuthHeaders: parsed.arcAuthHeaders,
    trustedIds: input.trustedAuthIds,
    allowAuthservLess: input.allowAuthservLess,
  });
  const automated = detectAutomatedEmail({
    from: fromAddress,
    subject: parsed.subject,
    body: parsed.bodyText,
    headers: Object.fromEntries(
      [
        ["auto-submitted", parsed.autoSubmitted],
        ["precedence", parsed.precedence],
        ["list-unsubscribe", parsed.listUnsubscribe],
        ["list-id", parsed.listId],
      ].filter((e): e is [string, string] => Boolean(e[1])),
    ),
  });
  const { contactAddress, contactName } = resolveContactInfo(
    parsed,
    ownAddresses,
    fromAddress,
    isSent,
  );
  return {
    ownAddresses,
    fromAddress,
    isSent,
    emailAuth,
    automated,
    contactAddress,
    contactName,
  };
}

async function persistMessageAndFiles(
  db: Database,
  args: {
    input: CommitMailboxEmailInput;
    conversationId: ConversationId;
    senderPrincipalId: PrincipalId | null;
    ctx: ReturnType<typeof classifyMessageContext>;
    unverifiedSender: boolean;
    now: Date;
  },
) {
  const { input, ctx, now } = args;
  const { parsed } = input.prepared;
  const insertedFiles = await insertBatchedInboundFiles(db, {
    storedRawEml: input.prepared.storedRawEml,
    storedFiles: input.prepared.storedFiles,
    uploadedById: args.senderPrincipalId,
    now,
  });
  const { htmlBody, attachments } = buildResolvedHtmlAndAttachments(
    input.prepared.htmlWithPlaceholders,
    input.prepared.storedFiles,
    insertedFiles,
  );
  const metadata = buildSyncedMessageMetadata({
    parsed,
    folderRole: input.folderRole,
    ownAddresses: ctx.ownAddresses,
    htmlBody,
    emailAuth: ctx.emailAuth,
    automated: ctx.automated,
    unverifiedSender: args.unverifiedSender,
  });
  const [message] = await db
    .insert(conversationMessages)
    .values({
      conversationId: args.conversationId,
      principalId: args.senderPrincipalId,
      senderType: ctx.isSent ? "agent" : "visitor",
      isInternal: false,
      content: parsed.bodyText || "(Empty message)",
      attachments,
      mailboxId: input.mailbox.id,
      rfcMessageId: parsed.rfcMessageId,
      externalMessageId: input.externalMessageId,
      externalThreadId: input.externalThreadId ?? null,
      createdAt: parsed.date ?? now,
      metadata,
    })
    .returning({
      id: conversationMessages.id,
      createdAt: conversationMessages.createdAt,
    });

  await attachMessageFiles(db, message!.id, message!.createdAt, insertedFiles);
  return message!;
}

async function resolveIngestParticipants(
  db: Database,
  input: CommitMailboxEmailInput,
  ctx: ReturnType<typeof classifyMessageContext>,
) {
  const { parsed } = input.prepared;
  const resolved = await resolveMailboxThread(db, {
    mailboxId: input.mailbox.id,
    inReplyTo: parsed.inReplyTo,
    references: parsed.references,
    senderEmail: ctx.fromAddress,
    emailAuth: ctx.emailAuth,
    ownAddresses: ctx.ownAddresses,
    isSent: ctx.isSent,
  });
  const visitorPrincipalId = await resolveOrCreateContactPrincipal(
    db,
    ctx.contactAddress,
    ctx.contactName,
  );
  const senderPrincipalId = ctx.isSent
    ? input.mailbox.ownerPrincipalId
    : visitorPrincipalId;
  return { resolved, visitorPrincipalId, senderPrincipalId };
}

async function persistAndFinalizeEmail(
  db: Database,
  input: CommitMailboxEmailInput,
  ctx: ReturnType<typeof classifyMessageContext>,
  state: {
    conversationId: ConversationId;
    createdConversation: boolean;
    senderPrincipalId: PrincipalId | null;
    unverifiedSender: boolean;
    now: Date;
  },
) {
  const { parsed } = input.prepared;
  const message = await persistMessageAndFiles(db, {
    input,
    conversationId: state.conversationId,
    senderPrincipalId: state.senderPrincipalId,
    ctx,
    unverifiedSender: state.unverifiedSender,
    now: state.now,
  });
  await finalizeSyncedConversation(db, {
    mailbox: input.mailbox,
    folderRole: input.folderRole,
    isSnoozed: Boolean(input.isSnoozed),
    isStarred: Boolean(input.isStarred),
    isSent: ctx.isSent,
    automated: ctx.automated,
    date: parsed.date,
    bodyPreviewSource: parsed.bodyText || parsed.subject,
    conversationId: state.conversationId,
    createdConversation: state.createdConversation,
    message,
    now: state.now,
  });
  return message;
}

/**
 * Step 2 (INSIDE a short DB transaction): commits one parsed provider email,
 * linking its raw `.eml` + attachments, threading strictly by RFC 5322 headers,
 * preserving To/CC/BCC, enforcing spam/snooze/visibility/AI-exclusion defaults,
 * and preventing Sent-folder outbound echoes.
 */
export async function commitMailboxRawEmail(
  db: Database,
  input: CommitMailboxEmailInput,
): Promise<MailboxIngestResult | BlockedMailboxEmail> {
  const now = input.now ?? new Date();
  const { parsed } = input.prepared;
  const dup = await findExistingSyncedMessage(
    db,
    input.mailbox.id,
    input.externalMessageId,
    parsed.rfcMessageId,
  );
  if (dup?.conversationId) {
    return {
      status: "duplicate",
      conversationId: dup.conversationId,
      messageId: dup.id,
      createdConversation: false,
    };
  }
  const ctx = classifyMessageContext(input);
  if (!ctx.isSent && (await dropBlockedEmail(db, ctx.fromAddress, "mailbox")))
    return {
      status: "blocked",
      conversationId: null,
      messageId: null,
      createdConversation: false,
    };
  const { resolved, visitorPrincipalId, senderPrincipalId } =
    await resolveIngestParticipants(db, input, ctx);
  const { conversationId, createdConversation } =
    await createOrResolveConversation(db, {
      input,
      resolvedId: resolved?.conversationId ?? null,
      visitorPrincipalId,
      contactAddress: ctx.contactAddress,
      isSent: ctx.isSent,
      now,
    });
  const message = await persistAndFinalizeEmail(db, input, ctx, {
    conversationId,
    createdConversation,
    senderPrincipalId,
    unverifiedSender: Boolean(resolved?.unverifiedSender),
    now,
  });
  return {
    status: "ingested",
    conversationId,
    messageId: message.id,
    createdConversation,
  };
}
