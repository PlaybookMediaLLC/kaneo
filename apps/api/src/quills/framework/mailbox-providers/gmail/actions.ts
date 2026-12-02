import { buildRawMimeMessage } from "@kaneo/email/quills";
import type { MailboxFolderRole } from "../../../../database/quills/types";
import { normalizeMessageId } from "../../../inbound/mime-parser";
import { providerFetchJson } from "../http";
import type {
  MailboxAdapterContext,
  MailboxOAuthCredentials,
  ProviderDraftInput,
  ProviderOutboundMessage,
  ProviderSendResult,
} from "../types";

const GMAIL_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

function jsonHeaders(accessToken: string) {
  return {
    authorization: `Bearer ${accessToken}`,
    "content-type": "application/json",
  };
}

export async function sendGmailMessage(
  ctx: MailboxAdapterContext,
  message: ProviderOutboundMessage,
): Promise<ProviderSendResult> {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  // Gmail requires Bcc header inside the base64url raw payload for its API to deliver BCC recipients,
  // and Gmail strips Bcc before delivering to To/Cc recipients.
  const rawBuf = await buildRawMimeMessage({
    from: message.from,
    fromName: message.fromName,
    to: message.to,
    cc: message.cc,
    bcc: message.bcc,
    includeBccHeaderForDraft: Boolean(message.bcc?.length),
    subject: message.subject,
    text: message.text,
    html: message.html,
    messageId: message.messageId,
    inReplyTo: message.inReplyTo,
    references: message.references,
    attachments: message.attachments,
  });
  const sent = await providerFetchJson<{ id: string; threadId?: string }>({
    provider: "gmail",
    url: `${GMAIL_BASE}/messages/send`,
    method: "POST",
    headers: jsonHeaders(creds.accessToken),
    body: JSON.stringify({
      raw: rawBuf.toString("base64url"),
      ...(message.externalThreadId
        ? { threadId: message.externalThreadId }
        : {}),
    }),
  });

  let rfcMessageId: string | null = null;
  try {
    const meta = await providerFetchJson<{
      payload?: { headers?: Array<{ name?: string; value?: string }> };
    }>({
      provider: "gmail",
      url: `${GMAIL_BASE}/messages/${encodeURIComponent(sent.id)}?format=metadata&metadataHeaders=Message-ID`,
      headers: { authorization: `Bearer ${creds.accessToken}` },
    });
    const hdr = meta.payload?.headers?.find(
      (h) => h.name?.toLowerCase() === "message-id",
    );
    rfcMessageId = normalizeMessageId(hdr?.value);
  } catch {
    rfcMessageId = normalizeMessageId(message.messageId);
  }

  return {
    externalMessageId: sent.id,
    externalThreadId: sent.threadId ?? message.externalThreadId ?? null,
    rfcMessageId,
  };
}

function buildMoveLabels(folderRole: MailboxFolderRole): {
  addLabelIds: string[];
  removeLabelIds: string[];
} {
  if (folderRole === "inbox") {
    return {
      addLabelIds: ["INBOX"],
      removeLabelIds: ["SPAM"],
    };
  }
  if (folderRole === "spam") {
    return { addLabelIds: ["SPAM"], removeLabelIds: ["INBOX"] };
  }
  if (folderRole === "archive") {
    return { addLabelIds: [], removeLabelIds: ["INBOX", "SPAM"] };
  }
  return { addLabelIds: [], removeLabelIds: [] };
}

export async function applyGmailStateAction(
  ctx: MailboxAdapterContext,
  action:
    | {
        kind: "read";
        externalMessageId: string;
        externalThreadId?: string | null;
        read: boolean;
      }
    | {
        kind: "star";
        externalMessageId: string;
        externalThreadId?: string | null;
        starred: boolean;
      }
    | {
        kind: "move";
        externalMessageId: string;
        externalThreadId?: string | null;
        folderRole: MailboxFolderRole;
        fromFolderRole?: MailboxFolderRole | null;
      },
) {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  let body: { addLabelIds: string[]; removeLabelIds: string[] };
  if (action.kind === "read") {
    body = action.read
      ? { addLabelIds: [], removeLabelIds: ["UNREAD"] }
      : { addLabelIds: ["UNREAD"], removeLabelIds: [] };
  } else if (action.kind === "star") {
    body = action.starred
      ? { addLabelIds: ["STARRED"], removeLabelIds: [] }
      : { addLabelIds: [], removeLabelIds: ["STARRED"] };
  } else {
    body = buildMoveLabels(action.folderRole);
  }
  const targetPath = action.externalThreadId
    ? `${GMAIL_BASE}/threads/${encodeURIComponent(action.externalThreadId)}/modify`
    : `${GMAIL_BASE}/messages/${encodeURIComponent(action.externalMessageId)}/modify`;
  await providerFetchJson({
    provider: "gmail",
    url: targetPath,
    method: "POST",
    headers: jsonHeaders(creds.accessToken),
    body: JSON.stringify(body),
  });
  return {};
}

export async function upsertGmailDraft(
  ctx: MailboxAdapterContext,
  draft: ProviderDraftInput,
): Promise<{ providerDraftId: string }> {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  const rawBuf = await buildRawMimeMessage({
    from: draft.from,
    to: draft.to,
    cc: draft.cc,
    bcc: draft.bcc,
    includeBccHeaderForDraft: true,
    subject: draft.subject,
    text: draft.text,
    html: draft.html,
    inReplyTo: draft.inReplyTo,
    references: draft.references,
  });
  const payload = {
    message: {
      raw: rawBuf.toString("base64url"),
      ...(draft.externalThreadId ? { threadId: draft.externalThreadId } : {}),
    },
  };
  const res = draft.providerDraftId
    ? await providerFetchJson<{ id: string }>({
        provider: "gmail",
        url: `${GMAIL_BASE}/drafts/${encodeURIComponent(draft.providerDraftId)}`,
        method: "PUT",
        headers: jsonHeaders(creds.accessToken),
        body: JSON.stringify(payload),
      })
    : await providerFetchJson<{ id: string }>({
        provider: "gmail",
        url: `${GMAIL_BASE}/drafts`,
        method: "POST",
        headers: jsonHeaders(creds.accessToken),
        body: JSON.stringify(payload),
      });
  return { providerDraftId: res.id };
}

export async function deleteGmailDraft(
  ctx: MailboxAdapterContext,
  providerDraftId: string,
) {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  await providerFetchJson({
    provider: "gmail",
    url: `${GMAIL_BASE}/drafts/${encodeURIComponent(providerDraftId)}`,
    method: "DELETE",
    headers: { authorization: `Bearer ${creds.accessToken}` },
  });
  return {};
}
