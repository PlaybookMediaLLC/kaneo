import type { MailboxProviderAdapter } from "../types";
import {
  applyImapStateAction,
  deleteImapDraft,
  sendImapSmtpMessage,
  upsertImapDraft,
} from "./actions";
import { discoverImapFolders, syncImapDelta } from "./sync";

export {
  openImapSession,
  setImapSessionFactoryForTest,
  validateMailHost,
  type ImapSession,
} from "./auth";

export const imapAdapter: MailboxProviderAdapter = {
  provider: "imap",
  trustedAuthIds: [],
  allowAuthservLess: true,
  discoverFolders: discoverImapFolders,
  syncDelta: syncImapDelta,
  sendMessage: sendImapSmtpMessage,
  applyStateAction: applyImapStateAction,
  upsertDraft: upsertImapDraft,
  deleteDraft: deleteImapDraft,
};
