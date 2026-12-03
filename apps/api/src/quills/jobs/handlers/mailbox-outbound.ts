import type { EmailAttachment, EmailResult } from "@kaneo/email/quills";
import type {
  ConversationId,
  ConversationMessageId,
  EmailMailboxId,
} from "@kaneo/ids";
import { and, desc, eq, isNull } from "drizzle-orm";
import { withQuillsSystemWorkspace } from "../../../database/quills/client";
import { conversationMessages } from "../../../database/quills/schema/conversation";
import { emailMailboxes } from "../../../database/quills/schema/email-mailboxes";
import { openMailboxCredentials } from "../../framework/mailbox-crypto";
import {
  getMailboxAdapter,
  withFreshMailboxAuth,
} from "../../framework/mailbox-providers";
import {
  type MailboxCredentials,
  MailboxProviderError,
  type ProviderOutboundMessage,
} from "../../framework/mailbox-providers/types";
import { normalizeMessageId } from "../../inbound/mime-parser";
import {
  recordDeliveryStatus,
  recordDeliveryStatusInTx,
} from "./mailbox-outbound-delivery";

export { recordDeliveryStatusInTx };

export interface SendMailboxReplyInput {
  workspaceId: string;
  mailboxId: EmailMailboxId;
  conversationId: ConversationId;
  messageId: ConversationMessageId;
  fromName?: string;
  to: readonly string[];
  cc?: readonly string[];
  bcc?: readonly string[];
  subject: string;
  text: string;
  html?: string;
  mintedMessageId: string;
  inReplyTo?: string;
  references?: readonly string[];
  attachments?: readonly EmailAttachment[];
}

function toProviderAttachments(
  attachments: readonly EmailAttachment[] | undefined,
): ProviderOutboundMessage["attachments"] {
  if (!attachments?.length) return undefined;
  return attachments.map((att) => ({
    filename: att.filename,
    content: Buffer.isBuffer(att.content)
      ? att.content
      : Buffer.from(att.content),
    contentType: att.contentType,
    cid: att.contentId,
  }));
}

async function resolveExternalThreadId(
  workspaceId: string,
  conversationId: ConversationId,
  mailboxId: EmailMailboxId,
): Promise<string | null> {
  const [row] = await withQuillsSystemWorkspace(workspaceId, (tx) =>
    tx
      .select({ externalThreadId: conversationMessages.externalThreadId })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.conversationId, conversationId),
          eq(conversationMessages.mailboxId, mailboxId),
          isNull(conversationMessages.deletedAt),
        ),
      )
      .orderBy(desc(conversationMessages.createdAt))
      .limit(1),
  );
  return row?.externalThreadId ?? null;
}

/** Sends a single outbound message via the provider adapter without mutating the database. */
export async function dispatchProviderSendOnly(args: {
  workspaceId: string;
  mailbox: typeof emailMailboxes.$inferSelect;
  outbound: ProviderOutboundMessage;
}): Promise<{
  rfcMessageId: string | null;
  externalMessageId: string;
  externalThreadId: string | null;
}> {
  if (
    args.mailbox.status === "disconnected" ||
    !args.mailbox.encryptedCredentials
  ) {
    throw new MailboxProviderError("Connected mailbox is disconnected", {
      code: "bad_request",
      recoverable: false,
    });
  }
  const opened = openMailboxCredentials<MailboxCredentials>(
    { workspaceId: args.workspaceId, mailboxId: args.mailbox.id },
    args.mailbox.encryptedCredentials,
  );
  if (!opened) {
    throw new MailboxProviderError("Unable to decrypt mailbox credentials", {
      code: "invalid_grant",
      recoverable: false,
    });
  }
  const adapter = getMailboxAdapter(args.mailbox.provider);
  const ctx = {
    workspaceId: args.workspaceId,
    mailboxId: args.mailbox.id,
    provider: args.mailbox.provider,
    emailAddress: args.mailbox.emailAddress,
    credentials: opened.credentials,
    providerConfig: args.mailbox.providerConfig ?? {},
    cursor: args.mailbox.syncCursor ?? {},
    maxMessages: 1,
  };
  const sent = await withFreshMailboxAuth(ctx, (fresh) =>
    adapter.sendMessage(fresh, args.outbound),
  );
  return {
    rfcMessageId: normalizeMessageId(
      sent.rfcMessageId || args.outbound.messageId,
    ),
    externalMessageId: sent.externalMessageId,
    externalThreadId: sent.externalThreadId ?? null,
  };
}

async function loadConnectedMailboxForSend(input: SendMailboxReplyInput) {
  const [mailbox] = await withQuillsSystemWorkspace(input.workspaceId, (tx) =>
    tx
      .select()
      .from(emailMailboxes)
      .where(eq(emailMailboxes.id, input.mailboxId))
      .limit(1),
  );
  if (
    !mailbox ||
    mailbox.status === "disconnected" ||
    !mailbox.encryptedCredentials
  ) {
    await recordDeliveryStatus({
      workspaceId: input.workspaceId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      mailboxId: input.mailboxId,
      status: "failed",
      errorCode: "mailbox_disconnected",
      error: "Connected mailbox is disconnected",
    });
    throw new MailboxProviderError("Connected mailbox is disconnected", {
      code: "invalid_grant",
      recoverable: false,
    });
  }
  const opened = openMailboxCredentials<MailboxCredentials>(
    { workspaceId: input.workspaceId, mailboxId: mailbox.id },
    mailbox.encryptedCredentials,
  );
  if (!opened) {
    throw new MailboxProviderError(
      "Mailbox credentials could not be decrypted",
      {
        code: "invalid_grant",
        recoverable: false,
      },
    );
  }
  return { mailbox, credentials: opened.credentials };
}

function buildOutboundMessage(
  mailbox: { emailAddress: string; displayName: string | null },
  input: SendMailboxReplyInput,
  externalThreadId: string | null,
): ProviderOutboundMessage {
  return {
    from: mailbox.emailAddress,
    fromName: input.fromName ?? mailbox.displayName ?? undefined,
    to: [...input.to],
    cc: input.cc ? [...input.cc] : undefined,
    bcc: input.bcc ? [...input.bcc] : undefined,
    subject: input.subject,
    text: input.text,
    html: input.html,
    messageId: input.mintedMessageId,
    inReplyTo: input.inReplyTo,
    references: input.references ? [...input.references] : undefined,
    externalThreadId,
    attachments: toProviderAttachments(input.attachments),
  };
}

/**
 * Sends a conversation reply through the conversation's connected Gmail, Microsoft 365,
 * or IMAP/SMTP mailbox instead of the platform email provider (#301).
 */
export async function sendViaConnectedMailbox(
  input: SendMailboxReplyInput,
): Promise<EmailResult> {
  const { mailbox, credentials } = await loadConnectedMailboxForSend(input);
  const externalThreadId = await resolveExternalThreadId(
    input.workspaceId,
    input.conversationId,
    mailbox.id,
  );
  const adapter = getMailboxAdapter(mailbox.provider);
  const outbound = buildOutboundMessage(mailbox, input, externalThreadId);
  try {
    const sent = await withFreshMailboxAuth(
      {
        workspaceId: input.workspaceId,
        mailboxId: mailbox.id,
        provider: mailbox.provider,
        emailAddress: mailbox.emailAddress,
        credentials,
        providerConfig: mailbox.providerConfig,
        cursor: mailbox.syncCursor,
        maxMessages: 1,
      },
      (freshCtx) => adapter.sendMessage(freshCtx, outbound),
    );
    const normalizedRfc =
      sent.rfcMessageId ?? normalizeMessageId(input.mintedMessageId);
    await recordDeliveryStatus({
      workspaceId: input.workspaceId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      mailboxId: mailbox.id,
      status: "sent",
      rfcMessageId: normalizedRfc,
      externalMessageId: sent.externalMessageId,
      externalThreadId: sent.externalThreadId ?? externalThreadId,
    });
    return {
      sent: true,
      messageId: normalizedRfc ? `<${normalizedRfc}>` : input.mintedMessageId,
    };
  } catch (error) {
    await recordDeliveryStatus({
      workspaceId: input.workspaceId,
      conversationId: input.conversationId,
      messageId: input.messageId,
      mailboxId: mailbox.id,
      status: "failed",
      errorCode:
        error instanceof MailboxProviderError ? error.code : "send_failed",
      error:
        error instanceof Error ? error.message.slice(0, 240) : "Send failed",
    });
    throw error;
  }
}
