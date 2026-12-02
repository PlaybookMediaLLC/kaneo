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
import { m365MailboxBasePath } from "./auth";
import { m365Headers } from "./sync";

const GRAPH_ORIGIN = "https://graph.microsoft.com";

const ROLE_TO_WELL_KNOWN: Record<MailboxFolderRole, string> = {
  inbox: "inbox",
  sent: "sentitems",
  archive: "archive",
  spam: "junkemail",
  drafts: "drafts",
};

function toGraphRecipients(emails: readonly string[] | undefined) {
  return (emails ?? []).map((address) => ({ emailAddress: { address } }));
}

async function uploadM365DraftAttachment(
  basePath: string,
  accessToken: string,
  draftId: string,
  att: NonNullable<ProviderOutboundMessage["attachments"]>[number],
) {
  const bytes = Buffer.from(att.content);
  if (bytes.byteLength <= 3 * 1024 * 1024) {
    await providerFetchJson({
      provider: "microsoft365",
      url: `${GRAPH_ORIGIN}${basePath}/messages/${encodeURIComponent(draftId)}/attachments`,
      method: "POST",
      headers: m365Headers(accessToken, { "content-type": "application/json" }),
      body: JSON.stringify({
        "@odata.type": "#microsoft.graph.fileAttachment",
        name: att.filename,
        contentType: att.contentType,
        contentBytes: bytes.toString("base64"),
      }),
    });
    return;
  }
  const session = await providerFetchJson<{ uploadUrl: string }>({
    provider: "microsoft365",
    url: `${GRAPH_ORIGIN}${basePath}/messages/${encodeURIComponent(draftId)}/attachments/createUploadSession`,
    method: "POST",
    headers: m365Headers(accessToken, { "content-type": "application/json" }),
    body: JSON.stringify({
      AttachmentItem: {
        attachmentType: "file",
        name: att.filename,
        size: bytes.byteLength,
        contentType: att.contentType,
      },
    }),
  });
  const chunkBytes = 3 * 1024 * 1024;
  for (let offset = 0; offset < bytes.byteLength; offset += chunkBytes) {
    const end = Math.min(offset + chunkBytes, bytes.byteLength);
    const slice = bytes.subarray(offset, end);
    await providerFetchJson({
      provider: "microsoft365",
      url: session.uploadUrl,
      method: "PUT",
      headers: {
        "content-type": "application/octet-stream",
        "content-length": String(slice.byteLength),
        "content-range": `bytes ${offset}-${end - 1}/${bytes.byteLength}`,
      },
      body: slice,
    });
  }
}

async function sendLargeM365Message(
  basePath: string,
  accessToken: string,
  message: ProviderOutboundMessage,
): Promise<ProviderSendResult> {
  const internetMessageHeaders: Array<{ name: string; value: string }> = [];
  if (message.inReplyTo) {
    internetMessageHeaders.push({
      name: "In-Reply-To",
      value: message.inReplyTo,
    });
  }
  if (message.references?.length) {
    internetMessageHeaders.push({
      name: "References",
      value: message.references.join(" "),
    });
  }
  const draft = await providerFetchJson<{ id: string }>({
    provider: "microsoft365",
    url: `${GRAPH_ORIGIN}${basePath}/messages`,
    method: "POST",
    headers: m365Headers(accessToken, { "content-type": "application/json" }),
    body: JSON.stringify({
      subject: message.subject,
      body: {
        contentType: message.html ? "HTML" : "Text",
        content: message.html ?? message.text,
      },
      toRecipients: toGraphRecipients(message.to),
      ccRecipients: toGraphRecipients(message.cc),
      bccRecipients: toGraphRecipients(message.bcc),
      internetMessageId: message.messageId,
      ...(internetMessageHeaders.length ? { internetMessageHeaders } : {}),
    }),
  });
  for (const att of message.attachments ?? []) {
    await uploadM365DraftAttachment(basePath, accessToken, draft.id, att);
  }
  await providerFetchJson({
    provider: "microsoft365",
    url: `${GRAPH_ORIGIN}${basePath}/messages/${encodeURIComponent(draft.id)}/send`,
    method: "POST",
    headers: m365Headers(accessToken),
  });
  return {
    externalMessageId: draft.id,
    externalThreadId: message.externalThreadId ?? null,
    rfcMessageId: normalizeMessageId(message.messageId),
  };
}

export async function sendM365Message(
  ctx: MailboxAdapterContext,
  message: ProviderOutboundMessage,
): Promise<ProviderSendResult> {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  const basePath = m365MailboxBasePath(ctx.providerConfig.mailboxPath);
  const rawBuf = await buildRawMimeMessage({
    ...message,
    includeBccHeaderForDraft: Boolean(message.bcc?.length),
  });
  if (rawBuf.byteLength > 3 * 1024 * 1024) {
    return sendLargeM365Message(basePath, creds.accessToken, message);
  }
  await providerFetchJson({
    provider: "microsoft365",
    url: `${GRAPH_ORIGIN}${basePath}/sendMail`,
    method: "POST",
    headers: m365Headers(creds.accessToken, { "content-type": "text/plain" }),
    body: rawBuf.toString("base64"),
  });
  return {
    externalMessageId: message.messageId,
    externalThreadId: message.externalThreadId ?? null,
    rfcMessageId: normalizeMessageId(message.messageId),
  };
}

type M365StateAction =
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
    };

export async function applyM365StateAction(
  ctx: MailboxAdapterContext,
  action: M365StateAction,
) {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  const basePath = m365MailboxBasePath(ctx.providerConfig.mailboxPath);
  const msgPath = `${GRAPH_ORIGIN}${basePath}/messages/${encodeURIComponent(action.externalMessageId)}`;
  const headers = m365Headers(creds.accessToken, {
    "content-type": "application/json",
  });

  if (action.kind === "read") {
    await providerFetchJson({
      provider: "microsoft365",
      url: msgPath,
      method: "PATCH",
      headers,
      body: JSON.stringify({ isRead: action.read }),
    });
  } else if (action.kind === "star") {
    await providerFetchJson({
      provider: "microsoft365",
      url: msgPath,
      method: "PATCH",
      headers,
      body: JSON.stringify({
        flag: { flagStatus: action.starred ? "flagged" : "notFlagged" },
      }),
    });
  } else {
    const dest =
      ctx.providerConfig.folderOverrides?.[action.folderRole] ??
      ROLE_TO_WELL_KNOWN[action.folderRole];
    await providerFetchJson({
      provider: "microsoft365",
      url: `${msgPath}/move`,
      method: "POST",
      headers,
      body: JSON.stringify({ destinationId: dest }),
    });
  }
  return {};
}

export async function upsertM365Draft(
  ctx: MailboxAdapterContext,
  draft: ProviderDraftInput,
): Promise<{ providerDraftId: string }> {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  const basePath = m365MailboxBasePath(ctx.providerConfig.mailboxPath);
  const headers = m365Headers(creds.accessToken, {
    "content-type": "application/json",
  });
  const payload = {
    subject: draft.subject,
    body: {
      contentType: draft.html ? "HTML" : "Text",
      content: draft.html ?? draft.text,
    },
    toRecipients: toGraphRecipients(draft.to),
    ccRecipients: toGraphRecipients(draft.cc),
    bccRecipients: toGraphRecipients(draft.bcc),
  };
  const res = draft.providerDraftId
    ? await providerFetchJson<{ id: string }>({
        provider: "microsoft365",
        url: `${GRAPH_ORIGIN}${basePath}/messages/${encodeURIComponent(draft.providerDraftId)}`,
        method: "PATCH",
        headers,
        body: JSON.stringify(payload),
      })
    : await providerFetchJson<{ id: string }>({
        provider: "microsoft365",
        url: `${GRAPH_ORIGIN}${basePath}/messages`,
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
  return { providerDraftId: res.id };
}

export async function deleteM365Draft(
  ctx: MailboxAdapterContext,
  providerDraftId: string,
) {
  const creds = ctx.credentials as MailboxOAuthCredentials;
  const basePath = m365MailboxBasePath(ctx.providerConfig.mailboxPath);
  await providerFetchJson({
    provider: "microsoft365",
    url: `${GRAPH_ORIGIN}${basePath}/messages/${encodeURIComponent(providerDraftId)}`,
    method: "DELETE",
    headers: m365Headers(creds.accessToken),
  });
  return {};
}
