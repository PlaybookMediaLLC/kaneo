// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "../../openapi";
import { emailMailboxes } from "../../database/quills/schema/email-mailboxes";
import { defineQuillsRoute } from "../framework/define-route";
import {
  hasMailboxEncryptionKey,
  sealMailboxCredentials,
  verifyAndDiscoverImapMailbox,
} from "../framework/mailbox-bridge";
import {
  emailAddressInput,
  mailboxAccountKinds,
  mailboxSummarySchema,
} from "./schemas";
import type { MailboxRow } from "./service";

export function toMailboxSummary(row: MailboxRow) {
  return {
    id: row.id,
    provider: row.provider,
    accountKind: row.accountKind,
    ownerPrincipalId: row.ownerPrincipalId,
    owningTeamId: row.owningTeamId,
    emailAddress: row.emailAddress,
    displayName: row.displayName,
    aliases: row.providerConfig.aliases ?? [],
    status: row.status,
    aiEnabled: row.aiEnabled,
    lastSyncedAt: row.lastSyncedAt,
    lastInboundAt: row.lastInboundAt,
    nextPollAt: row.nextPollAt,
    syncStallAlertMinutes: row.syncStallAlertMinutes,
    noInboundAlertMinutes: row.noInboundAlertMinutes,
    noInboundRespectOfficeHours: row.noInboundRespectOfficeHours,
    lastErrorCode: row.lastErrorCode,
    consecutiveFailures: row.consecutiveFailures,
    disconnectedAt: row.disconnectedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function assertEncryptionReady() {
  if (!hasMailboxEncryptionKey()) {
    throw new HTTPException(409, {
      message:
        "Set MAILBOX_CREDENTIAL_ENCRYPTION_KEY before connecting mailboxes.",
    });
  }
}

const imapBodySchema = z.object({
  accountKind: z.enum(mailboxAccountKinds),
  emailAddress: emailAddressInput,
  displayName: z.string().trim().min(1).max(160),
  imapHost: z.string().trim().min(1).max(253),
  imapPort: z.number().int().min(1).max(65535).default(993),
  imapTls: z.boolean().default(true),
  smtpHost: z.string().trim().min(1).max(253).optional(),
  smtpPort: z.number().int().min(1).max(65535).default(465),
  smtpTls: z.boolean().default(true),
  username: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(500),
  smtpUsername: z.string().trim().min(1).max(254).optional(),
  smtpPassword: z.string().min(1).max(500).optional(),
  appendToSent: z.boolean().default(true),
  owningTeamId: flexibleToTypeIdSchema("team").nullable().optional(),
});

export const connectImap = defineQuillsRoute({
  method: "post",
  path: "/mailboxes/imap",
  operationId: "connectQuillsImapMailbox",
  summary: "Connect an IMAP/SMTP mailbox",
  description:
    "Validates IMAP/SMTP hosts against SSRF, verifies connectivity outside any DB transaction, and seals credentials bound to (workspaceId, mailboxId).",
  action: "update",
  callerActions: true,
  sessionOnly: true,
  body: imapBodySchema,
  response: z.object({ mailbox: mailboxSummarySchema }),
  responseDescription: "Connected IMAP mailbox",
  errors: {
    400: "Invalid IMAP/SMTP host or credentials",
    403: "Insufficient permission",
    409: "Mailbox encryption key missing or duplicate email",
  },
  event: (_input, result) => ({
    type: "mailbox.connected",
    entityType: "email_mailbox",
    entityId: result.mailbox.id,
  }),
  prepare: async ({ actions, body }) => {
    assertEncryptionReady();
    if (body.accountKind === "shared" && !actions.has("manage_settings")) {
      throw new HTTPException(403, {
        message:
          "Connecting a shared mailbox requires manage_settings permission.",
      });
    }
    return { ok: true as const };
  },
  call: async (_prepared, { workspaceId, body }) => {
    const providerConfig = {
      imapHost: body.imapHost,
      imapPort: body.imapPort,
      imapTls: body.imapTls,
      smtpHost: body.smtpHost ?? body.imapHost,
      smtpPort: body.smtpPort,
      smtpTls: body.smtpTls,
      appendToSent: body.appendToSent,
    };
    const folders = await verifyAndDiscoverImapMailbox({
      workspaceId,
      emailAddress: body.emailAddress,
      credentials: {
        kind: "imap",
        username: body.username,
        password: body.password,
        smtpUsername: body.smtpUsername,
        smtpPassword: body.smtpPassword,
      },
      providerConfig,
    });
    return { providerConfig: { ...providerConfig, folderOverrides: folders } };
  },
  handler: async ({ db, workspaceId, actor, body, called }) => {
    const now = new Date();
    let created: MailboxRow | undefined;
    try {
      [created] = await db
        .insert(emailMailboxes)
        .values({
          provider: "imap",
          accountKind: body.accountKind,
          ownerPrincipalId:
            body.accountKind === "private" ? actor.principalId : null,
          owningTeamId:
            body.accountKind === "shared" ? (body.owningTeamId ?? null) : null,
          emailAddress: body.emailAddress,
          displayName: body.displayName,
          status: "active",
          aiEnabled: false,
          providerConfig: called.providerConfig,
          nextPollAt: now,
          syncStallAt: new Date(now.getTime() + 60 * 60_000),
          createdAt: now,
          updatedAt: now,
        })
        .returning();
    } catch (error) {
      const code =
        (error as { code?: string; cause?: { code?: string } })?.code ??
        (error as { cause?: { code?: string } })?.cause?.code;
      if (code === "23505") {
        throw new HTTPException(409, {
          message: "This mailbox is already connected.",
        });
      }
      throw error;
    }
    const sealed = sealMailboxCredentials(
      { workspaceId, mailboxId: created!.id },
      {
        kind: "imap",
        username: body.username,
        password: body.password,
        ...(body.smtpUsername ? { smtpUsername: body.smtpUsername } : {}),
        ...(body.smtpPassword ? { smtpPassword: body.smtpPassword } : {}),
      },
    );
    const [updated] = await db
      .update(emailMailboxes)
      .set({ encryptedCredentials: sealed })
      .where(eq(emailMailboxes.id, created!.id))
      .returning();
    return { mailbox: toMailboxSummary(updated!) };
  },
});
