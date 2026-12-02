import type { EmailMailboxId } from "@kaneo/ids";
import type {
  MailboxFolderRole,
  MailboxProvider,
  MailboxProviderConfig,
  MailboxSyncCursor,
} from "../../../database/quills/types";

export interface MailboxOAuthCredentials {
  kind: "oauth";
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  scope?: string;
}

export interface MailboxImapCredentials {
  kind: "imap";
  username: string;
  password: string;
  smtpUsername?: string;
  smtpPassword?: string;
}

export type MailboxCredentials =
  | MailboxOAuthCredentials
  | MailboxImapCredentials;

export interface ProviderMessageEnvelope {
  externalMessageId: string;
  externalThreadId?: string | null;
  folderRole: MailboxFolderRole;
  isRead: boolean;
  isStarred: boolean;
  isSnoozed: boolean;
  rawBytes?: Uint8Array;
  sizeBytes?: number;
  /** True when the message is already gone (404) or permanently unparseable. */
  skipReason?: "not_found" | "oversize" | "draft";
}

export interface ProviderStateDelta {
  externalMessageId?: string;
  externalThreadId?: string;
  folderRole?: MailboxFolderRole;
  isRead?: boolean;
  isStarred?: boolean;
  isSnoozed?: boolean;
}

export interface ProviderSyncBatch {
  messages: ProviderMessageEnvelope[];
  stateDeltas: ProviderStateDelta[];
  nextCursor: MailboxSyncCursor;
  hasMore: boolean;
  /** Updated credentials if an OAuth token was refreshed during sync. */
  refreshedCredentials?: MailboxCredentials;
  /** Non-fatal poison messages skipped without blocking cursor advance. */
  poisonMessages?: Array<{
    externalMessageId: string;
    errorCode: string;
  }>;
}

export interface ProviderOutboundMessage {
  from: string;
  fromName?: string | null;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  text: string;
  html?: string | null;
  messageId: string;
  inReplyTo?: string | null;
  references?: string[];
  externalThreadId?: string | null;
  replyToExternalMessageId?: string | null;
  attachments?: Array<{
    filename: string;
    contentType: string;
    content: Uint8Array;
    contentId?: string | null;
    disposition?: "inline" | "attachment";
  }>;
}

export interface ProviderSendResult {
  externalMessageId: string;
  externalThreadId?: string | null;
  /** Provider-assigned RFC 5322 Message-ID if rewritten (e.g. Gmail). */
  rfcMessageId?: string | null;
  refreshedCredentials?: MailboxCredentials;
}

export interface ProviderDraftInput {
  providerDraftId?: string | null;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  text: string;
  html?: string | null;
  inReplyTo?: string | null;
  references?: string[];
  externalThreadId?: string | null;
}

export interface MailboxAdapterContext {
  workspaceId: string;
  mailboxId: EmailMailboxId;
  provider: MailboxProvider;
  emailAddress: string;
  credentials: MailboxCredentials;
  providerConfig: MailboxProviderConfig;
  cursor: MailboxSyncCursor;
  maxMessages: number;
  now?: Date;
}

export interface MailboxProviderAdapter {
  readonly provider: MailboxProvider;
  readonly trustedAuthIds: readonly string[];
  readonly allowAuthservLess: boolean;
  discoverFolders?(
    ctx: MailboxAdapterContext,
  ): Promise<Partial<Record<MailboxFolderRole, string>>>;
  syncDelta(ctx: MailboxAdapterContext): Promise<ProviderSyncBatch>;
  sendMessage(
    ctx: MailboxAdapterContext,
    message: ProviderOutboundMessage,
  ): Promise<ProviderSendResult>;
  applyStateAction(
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
  ): Promise<{ refreshedCredentials?: MailboxCredentials }>;
  upsertDraft(
    ctx: MailboxAdapterContext,
    draft: ProviderDraftInput,
  ): Promise<{
    providerDraftId: string;
    refreshedCredentials?: MailboxCredentials;
  }>;
  deleteDraft(
    ctx: MailboxAdapterContext,
    providerDraftId: string,
  ): Promise<{ refreshedCredentials?: MailboxCredentials }>;
}

export class MailboxProviderError extends Error {
  readonly code:
    | "auth_expired"
    | "invalid_grant"
    | "missing_scope"
    | "rate_limited"
    | "cursor_expired"
    | "network"
    | "not_found"
    | "bad_request"
    | "tls_error"
    | "ssrf_blocked";
  readonly status?: number;
  readonly retryAfterSeconds?: number;
  readonly recoverable: boolean;

  constructor(
    message: string,
    opts: {
      code: MailboxProviderError["code"];
      status?: number;
      retryAfterSeconds?: number;
      recoverable?: boolean;
    },
  ) {
    super(message);
    this.name = "MailboxProviderError";
    this.code = opts.code;
    this.status = opts.status;
    this.retryAfterSeconds = opts.retryAfterSeconds;
    this.recoverable =
      opts.recoverable ??
      (opts.code !== "invalid_grant" &&
        opts.code !== "missing_scope" &&
        opts.code !== "ssrf_blocked");
  }
}
