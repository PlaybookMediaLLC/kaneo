import type { MailboxProviderAdapter } from "../types";
import {
  applyM365StateAction,
  deleteM365Draft,
  sendM365Message,
  upsertM365Draft,
} from "./actions";
import { discoverM365Folders, syncM365Delta } from "./sync";

export {
  buildM365AuthUrl,
  exchangeM365Code,
  m365MailboxBasePath,
  refreshM365Token,
  validateM365TenantId,
} from "./auth";

export const microsoft365Adapter: MailboxProviderAdapter = {
  provider: "microsoft365",
  trustedAuthIds: ["protection.outlook.com", "mail.protection.outlook.com"],
  // Exchange Online often omits authserv-id before leading `spf=pass` (#301).
  allowAuthservLess: true,
  discoverFolders: discoverM365Folders,
  syncDelta: syncM365Delta,
  sendMessage: sendM365Message,
  applyStateAction: applyM365StateAction,
  upsertDraft: upsertM365Draft,
  deleteDraft: deleteM365Draft,
};
