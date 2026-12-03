// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";

export const mailboxProviders = ["gmail", "microsoft365", "imap"] as const;
export const mailboxAccountKinds = ["shared", "private"] as const;
export const mailboxStatuses = [
  "active",
  "degraded",
  "stalled",
  "error",
  "disconnected",
] as const;
export const mailboxFolderRoles = [
  "inbox",
  "sent",
  "archive",
  "spam",
  "drafts",
] as const;

export const mailboxParams = z.object({
  mailboxId: flexibleToTypeIdSchema("mbx"),
});

export const emailAddressInput = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());

export const mailboxSummarySchema = z
  .object({
    id: z.string(),
    provider: z.enum(mailboxProviders),
    accountKind: z.enum(mailboxAccountKinds),
    ownerPrincipalId: z.string().nullable(),
    owningTeamId: z.string().nullable(),
    emailAddress: z.string(),
    displayName: z.string().nullable(),
    aliases: z.array(z.string()),
    status: z.enum(mailboxStatuses),
    aiEnabled: z.boolean(),
    lastSyncedAt: nullableResponseTimestamp,
    lastInboundAt: nullableResponseTimestamp,
    nextPollAt: nullableResponseTimestamp,
    syncStallAlertMinutes: z.number().int().nullable(),
    noInboundAlertMinutes: z.number().int().nullable(),
    noInboundRespectOfficeHours: z.boolean(),
    lastErrorCode: z.string().nullable(),
    consecutiveFailures: z.number().int(),
    disconnectedAt: nullableResponseTimestamp,
    createdAt: responseTimestamp,
    updatedAt: responseTimestamp,
  })
  .openapi("QuillsEmailMailbox");

export const offboardingMailboxSchema = z
  .object({
    id: z.string(),
    provider: z.enum(mailboxProviders),
    emailAddress: z.string(),
    displayName: z.string().nullable(),
    status: z.enum(mailboxStatuses),
    ownerPrincipalId: z.string().nullable(),
    ownerDisplayName: z.string().nullable(),
    lastSyncedAt: nullableResponseTimestamp,
    disconnectedAt: nullableResponseTimestamp,
  })
  .openapi("QuillsOffboardingMailbox");

export const conversationShareSchema = z
  .object({
    id: z.string(),
    conversationId: z.string(),
    principalId: z.string().nullable(),
    teamId: z.string().nullable(),
    canReply: z.boolean(),
    sharedByPrincipalId: z.string().nullable(),
    createdAt: responseTimestamp,
  })
  .openapi("QuillsConversationShare");

export const conversationDraftSchema = z
  .object({
    id: z.string(),
    conversationId: z.string(),
    mailboxId: z.string().nullable(),
    authorPrincipalId: z.string(),
    to: z.array(z.string()),
    cc: z.array(z.string()),
    bcc: z.array(z.string()),
    body: z.string(),
    attachmentFileIds: z.array(z.string()),
    providerDraftId: z.string().nullable(),
    updatedAt: responseTimestamp,
  })
  .openapi("QuillsConversationDraft");

export const rawMessageDownloadSchema = z
  .object({
    fileId: z.string(),
    filename: z.string(),
    size: z.number().int(),
    contentType: z.string(),
    downloadUrl: z.string(),
    downloadExpiresAt: responseTimestamp,
  })
  .openapi("QuillsRawEmailDownload");

export function mailboxOAuthRedirectUri(
  provider: "gmail" | "microsoft365",
): string {
  const base =
    process.env.KANEO_API_URL || process.env.API_URL || "http://localhost:1337";
  return `${base.replace(/\/$/, "")}/quills-public/signed/mailboxes/${provider}/callback`;
}
