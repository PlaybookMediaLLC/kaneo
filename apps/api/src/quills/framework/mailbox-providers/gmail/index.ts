import type { MailboxProviderAdapter } from "../types";
import {
  applyGmailStateAction,
  deleteGmailDraft,
  sendGmailMessage,
  upsertGmailDraft,
} from "./actions";
import { syncGmailDelta } from "./sync";

export {
  buildGmailAuthUrl,
  exchangeGmailCode,
  refreshGmailToken,
} from "./auth";

export const gmailAdapter: MailboxProviderAdapter = {
  provider: "gmail",
  trustedAuthIds: ["mx.google.com"],
  allowAuthservLess: false,
  syncDelta: syncGmailDelta,
  sendMessage: sendGmailMessage,
  applyStateAction: applyGmailStateAction,
  upsertDraft: upsertGmailDraft,
  deleteDraft: deleteGmailDraft,
};
