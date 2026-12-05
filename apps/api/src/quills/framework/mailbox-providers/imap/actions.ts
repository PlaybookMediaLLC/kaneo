import { buildRawMimeMessage, sendPerMailboxSmtp } from "@kaneo/email/quills";
import type { MailboxFolderRole } from "../../../../database/quills/types";
import { normalizeMessageId } from "../../../inbound/mime-parser";
import type {
  MailboxAdapterContext,
  MailboxImapCredentials,
  ProviderDraftInput,
  ProviderOutboundMessage,
  ProviderSendResult,
} from "../types";
import { mailSocketLookup, openImapSession, validateMailHost } from "./auth";
import { mapImapFolders } from "./sync";

function parseImapExternalId(
  externalMessageId: string,
): { folderPath: string; uid: number } | null {
  const parts = externalMessageId.split(":");
  if (parts.length < 3) return null;
  const uid = Number(parts.at(-1));
  if (!Number.isSafeInteger(uid) || uid <= 0) return null;
  const folderPath = parts.slice(0, -2).join(":");
  return folderPath ? { folderPath, uid } : null;
}

async function appendSentCopy(
  ctx: MailboxAdapterContext,
  message: ProviderOutboundMessage,
) {
  const session = await openImapSession(ctx);
  try {
    const mapped = mapImapFolders(
      await session.list(),
      ctx.providerConfig.folderOverrides,
    );
    if (!mapped.sent) return;
    const raw = await buildRawMimeMessage({
      ...message,
      includeBccHeaderForDraft: false,
    });
    await session.append(mapped.sent, new Uint8Array(raw), ["\\Seen"]);
  } finally {
    await session.close();
  }
}

export async function sendImapSmtpMessage(
  ctx: MailboxAdapterContext,
  message: ProviderOutboundMessage,
): Promise<ProviderSendResult> {
  const creds = ctx.credentials as MailboxImapCredentials;
  const cfg = ctx.providerConfig;
  const { host, port } = await validateMailHost(
    cfg.smtpHost ?? cfg.imapHost,
    cfg.smtpPort,
    "smtp",
  );
  const sent = await sendPerMailboxSmtp(
    {
      host,
      port,
      secure: cfg.smtpTls ?? port === 465,
      username: creds.smtpUsername ?? creds.username,
      password: creds.smtpPassword ?? creds.password,
      lookup: mailSocketLookup(),
    },
    { ...message, includeBccHeaderForDraft: false },
  );
  if (cfg.appendToSent) await appendSentCopy(ctx, message);
  return {
    externalMessageId: sent.messageId || message.messageId,
    externalThreadId: null,
    rfcMessageId: normalizeMessageId(sent.messageId || message.messageId),
  };
}

export async function applyImapStateAction(
  ctx: MailboxAdapterContext,
  action:
    | { kind: "read"; externalMessageId: string; read: boolean }
    | { kind: "star"; externalMessageId: string; starred: boolean }
    | {
        kind: "move";
        externalMessageId: string;
        folderRole: MailboxFolderRole;
      },
) {
  const parsed = parseImapExternalId(action.externalMessageId);
  if (!parsed) return {};
  const session = await openImapSession(ctx);
  try {
    if (action.kind === "read") {
      await session.setFlags(
        parsed.folderPath,
        parsed.uid,
        ["\\Seen"],
        action.read ? "add" : "remove",
      );
    } else if (action.kind === "star") {
      await session.setFlags(
        parsed.folderPath,
        parsed.uid,
        ["\\Flagged"],
        action.starred ? "add" : "remove",
      );
    } else {
      const mapped = mapImapFolders(
        await session.list(),
        ctx.providerConfig.folderOverrides,
      );
      const target = mapped[action.folderRole];
      if (target && target !== parsed.folderPath) {
        await session.moveMessage(parsed.folderPath, parsed.uid, target);
      }
    }
    return {};
  } finally {
    await session.close();
  }
}

export async function upsertImapDraft(
  ctx: MailboxAdapterContext,
  draft: ProviderDraftInput,
): Promise<{ providerDraftId: string }> {
  const session = await openImapSession(ctx);
  try {
    const mapped = mapImapFolders(
      await session.list(),
      ctx.providerConfig.folderOverrides,
    );
    const draftsPath = mapped.drafts ?? "Drafts";
    const raw = await buildRawMimeMessage({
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
    const uid = await session.append(draftsPath, new Uint8Array(raw), [
      "\\Draft",
      "\\Seen",
    ]);
    return { providerDraftId: `${draftsPath}:0:${uid}` };
  } finally {
    await session.close();
  }
}

export async function deleteImapDraft(
  _ctx: MailboxAdapterContext,
  _providerDraftId: string,
) {
  // Never call blanket EXPUNGE on IMAP folders (#301); local draft row deletion suffices.
  return {};
}
