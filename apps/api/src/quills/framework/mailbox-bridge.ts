import { createHash, randomBytes } from "node:crypto";
import type {
  ConversationId,
  ConversationMessageId,
  EmailMailboxId,
} from "@kaneo/ids";
import type {
  MailboxFolderRole,
  MailboxProviderConfig,
} from "../../database/quills/types";
import {
  commitMessageReprocess,
  prepareMessageReprocess,
} from "../inbound/mime-reprocess";
import {
  dispatchProviderSendOnly,
  recordDeliveryStatusInTx,
} from "../jobs/handlers/mailbox-outbound";
import {
  deleteDraftAtProvider,
  type MailboxStateSyncRequest,
  syncDraftToProvider,
  syncLocalStateToProvider,
} from "../jobs/handlers/mailbox-state-sync";
import { runMailboxSyncForMailbox } from "../jobs/handlers/mailbox-sync";
import { enqueueQuillsJob } from "../jobs/queue";
import {
  hasMailboxEncryptionKey,
  openMailboxCredentials,
  sealMailboxCredentials,
} from "./mailbox-crypto";
import {
  buildGmailAuthUrl,
  exchangeGmailCode,
} from "./mailbox-providers/gmail/auth";
import { discoverImapFolders } from "./mailbox-providers/imap/sync";
import { validateMailHost } from "./mailbox-providers/imap/auth";
import {
  buildM365AuthUrl,
  exchangeM365Code,
  m365MailboxBasePath,
  validateM365TenantId,
} from "./mailbox-providers/microsoft365/auth";
import { discoverM365Folders } from "./mailbox-providers/microsoft365/sync";
import type {
  MailboxImapCredentials,
  ProviderDraftInput,
} from "./mailbox-providers/types";

export {
  buildGmailAuthUrl,
  buildM365AuthUrl,
  commitMessageReprocess,
  deleteDraftAtProvider,
  discoverImapFolders,
  discoverM365Folders,
  dispatchProviderSendOnly,
  exchangeGmailCode,
  exchangeM365Code,
  hasMailboxEncryptionKey,
  m365MailboxBasePath,
  openMailboxCredentials,
  prepareMessageReprocess,
  recordDeliveryStatusInTx,
  runMailboxSyncForMailbox,
  sealMailboxCredentials,
  syncDraftToProvider,
  syncLocalStateToProvider,
  validateM365TenantId,
  validateMailHost,
};

/** Generates a PKCE S256 verifier + challenge pair for mailbox OAuth (#301). */
export function generatePkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

/** Tests IMAP/SMTP connectivity and discovers well-known folders outside any DB transaction. */
export async function verifyAndDiscoverImapMailbox(args: {
  workspaceId: string;
  emailAddress: string;
  credentials: MailboxImapCredentials;
  providerConfig: MailboxProviderConfig;
}): Promise<Partial<Record<MailboxFolderRole, string>>> {
  await validateMailHost(
    args.providerConfig.imapHost,
    args.providerConfig.imapPort,
    "imap",
  );
  if (args.providerConfig.smtpHost) {
    await validateMailHost(
      args.providerConfig.smtpHost,
      args.providerConfig.smtpPort,
      "smtp",
    );
  }
  return discoverImapFolders({
    workspaceId: args.workspaceId,
    mailboxId: "mbx_00000000000000000000000000" as EmailMailboxId,
    provider: "imap",
    emailAddress: args.emailAddress,
    credentials: args.credentials,
    providerConfig: args.providerConfig,
    cursor: {},
    maxMessages: 1,
  });
}

/** Transactionally enqueues two-way mailbox state sync on quills.mail (#301). */
export async function queueMailboxStateSync(
  db: Parameters<typeof enqueueQuillsJob>[0],
  mailboxId: EmailMailboxId | null | undefined,
  action: MailboxStateSyncRequest,
) {
  if (!mailboxId) return;
  const dedupe = `mbx-state:${mailboxId}:${action.kind}:${action.conversationId ?? action.externalMessageId ?? "msg"}:${Date.now()}`;
  await enqueueQuillsJob(
    db,
    "quills.mail",
    {
      mailboxStateSync: "1",
      mailboxId,
      actionJson: JSON.stringify(action),
    },
    dedupe,
    3,
  );
}

/** Transactionally enqueues deletion of a synced provider draft after reply send (#301). */
export async function queueMailboxDraftDelete(
  db: Parameters<typeof enqueueQuillsJob>[0],
  mailboxId: EmailMailboxId | null | undefined,
  providerDraftId: string | null | undefined,
) {
  if (!mailboxId || !providerDraftId) return;
  await enqueueQuillsJob(
    db,
    "quills.mail",
    {
      mailboxDraftDelete: "1",
      mailboxId,
      providerDraftId,
    },
    `mbx-draft-del:${mailboxId}:${providerDraftId}`,
    3,
  );
}

/** Best-effort draft sync to the provider returning `providerDraftId`. */
export async function pushMailboxDraftBestEffort(args: {
  workspaceId: string;
  mailboxId: EmailMailboxId;
  draft: ProviderDraftInput;
}): Promise<string | null> {
  try {
    return await syncDraftToProvider(
      args.workspaceId,
      args.mailboxId,
      args.draft,
    );
  } catch {
    return null;
  }
}

export type { ConversationId, ConversationMessageId, EmailMailboxId };
