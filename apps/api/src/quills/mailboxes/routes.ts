import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { and, desc, eq, or } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, type BaseVariables, z } from "../../openapi";
import { emailMailboxes } from "../../database/quills/schema/email-mailboxes";
import { defineQuillsRoute } from "../framework/define-route";
import {
  buildGmailAuthUrl,
  buildM365AuthUrl,
  generatePkcePair,
  m365MailboxBasePath,
  validateM365TenantId,
} from "../framework/mailbox-bridge";
import { mintMailboxOAuthState } from "../framework/signed";
import {
  assertEncryptionReady,
  connectImap,
  toMailboxSummary,
} from "./imap-routes";
import {
  emailAddressInput,
  mailboxAccountKinds,
  mailboxOAuthRedirectUri,
  mailboxParams,
  mailboxSummarySchema,
} from "./schemas";
import {
  disconnectMailboxInTx,
  findAuthorizedMailbox,
  type MailboxRow,
} from "./service";

const updateBodySchema = z.object({
  displayName: z.string().trim().min(1).max(160).optional(),
  aliases: z.array(emailAddressInput).max(20).optional(),
  owningTeamId: flexibleToTypeIdSchema("team").nullable().optional(),
  aiEnabled: z.boolean().optional(),
  syncStallAlertMinutes: z
    .number()
    .int()
    .min(15)
    .max(10080)
    .nullable()
    .optional(),
  noInboundAlertMinutes: z
    .number()
    .int()
    .min(30)
    .max(10080)
    .nullable()
    .optional(),
  noInboundRespectOfficeHours: z.boolean().optional(),
});

function buildMailboxPatch(
  existing: MailboxRow,
  body: z.output<typeof updateBodySchema>,
  now: Date,
): Partial<typeof emailMailboxes.$inferInsert> {
  const patch: Partial<typeof emailMailboxes.$inferInsert> = {
    providerConfig:
      body.aliases !== undefined
        ? { ...existing.providerConfig, aliases: body.aliases }
        : existing.providerConfig,
    updatedAt: now,
  };
  if (body.displayName !== undefined) patch.displayName = body.displayName;
  if (existing.accountKind === "shared") {
    if (body.owningTeamId !== undefined) patch.owningTeamId = body.owningTeamId;
    if (body.aiEnabled !== undefined) patch.aiEnabled = body.aiEnabled;
  }
  if (body.syncStallAlertMinutes !== undefined) {
    patch.syncStallAlertMinutes = body.syncStallAlertMinutes;
    patch.syncStallAt = body.syncStallAlertMinutes
      ? new Date(now.getTime() + body.syncStallAlertMinutes * 60_000)
      : null;
  }
  if (body.noInboundAlertMinutes !== undefined) {
    patch.noInboundAlertMinutes = body.noInboundAlertMinutes;
    patch.noInboundAlertAt = body.noInboundAlertMinutes
      ? new Date(now.getTime() + body.noInboundAlertMinutes * 60_000)
      : null;
    patch.noInboundAlertedAt = null;
  }
  if (body.noInboundRespectOfficeHours !== undefined) {
    patch.noInboundRespectOfficeHours = body.noInboundRespectOfficeHours;
  }
  return patch;
}

const listMailboxes = defineQuillsRoute({
  method: "get",
  path: "/mailboxes",
  operationId: "listQuillsMailboxes",
  summary: "List connected shared mailboxes and the caller's private mailboxes",
  description:
    "Returns all workspace shared mailboxes plus the caller's own private mailboxes. Never returns credentials or another teammate's private mailbox.",
  action: "read",
  response: z.object({ items: z.array(mailboxSummarySchema) }),
  responseDescription: "Visible mailboxes for the current user",
  errors: { 403: "Insufficient permission" },
  handler: async ({ db, actor }) => {
    const rows = await db
      .select()
      .from(emailMailboxes)
      .where(
        or(
          eq(emailMailboxes.accountKind, "shared"),
          and(
            eq(emailMailboxes.accountKind, "private"),
            eq(emailMailboxes.ownerPrincipalId, actor.principalId),
          ),
        ),
      )
      .orderBy(desc(emailMailboxes.createdAt));
    return { items: rows.map(toMailboxSummary) };
  },
});

const startOAuth = defineQuillsRoute({
  method: "post",
  path: "/mailboxes/oauth/start",
  operationId: "startQuillsMailboxOAuth",
  summary: "Start Gmail or Microsoft 365 mailbox OAuth connection",
  description:
    "Requires a browser session (no API keys). Shared mailboxes require manage_settings; private mailboxes require update.",
  action: "update",
  callerActions: true,
  sessionOnly: true,
  body: z.object({
    provider: z.enum(["gmail", "microsoft365"]),
    accountKind: z.enum(mailboxAccountKinds),
    tenantId: z.string().trim().max(128).optional(),
    mailboxPath: z.string().trim().max(254).optional(),
  }),
  response: z.object({ authUrl: z.string() }),
  responseDescription: "PKCE-protected OAuth authorization URL",
  errors: {
    403: "Insufficient permission or API key rejected",
    409: "Mailbox encryption key missing",
  },
  event: { none: "Starts an OAuth handshake; mailbox is created on callback" },
  handler: async ({ workspaceId, actor, actions, body }) => {
    assertEncryptionReady();
    if (body.accountKind === "shared" && !actions.has("manage_settings")) {
      throw new HTTPException(403, {
        message:
          "Connecting a shared mailbox requires manage_settings permission.",
      });
    }
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const tenantId =
      body.provider === "microsoft365"
        ? validateM365TenantId(body.tenantId)
        : undefined;
    let mailboxPath: string | undefined;
    if (
      body.provider === "microsoft365" &&
      body.accountKind === "shared" &&
      body.mailboxPath
    ) {
      try {
        m365MailboxBasePath(body.mailboxPath);
        mailboxPath = body.mailboxPath;
      } catch (err) {
        throw new HTTPException(400, {
          message:
            err instanceof Error
              ? err.message
              : "Invalid Microsoft 365 mailbox path.",
        });
      }
    }
    const state = mintMailboxOAuthState({
      workspaceId,
      userId: actor.userId,
      provider: body.provider,
      accountKind: body.accountKind,
      codeVerifier,
      tenantId,
      mailboxPath,
    });
    const redirectUri = mailboxOAuthRedirectUri(body.provider);
    const authUrl =
      body.provider === "gmail"
        ? buildGmailAuthUrl({
            clientId: process.env.GOOGLE_MAILBOX_CLIENT_ID ?? "",
            state,
            codeChallenge,
            redirectUri,
          })
        : buildM365AuthUrl({
            clientId: process.env.MICROSOFT_MAILBOX_CLIENT_ID ?? "",
            state,
            codeChallenge,
            redirectUri,
            tenantId,
            sharedMailbox: body.accountKind === "shared",
          });
    return { authUrl };
  },
});

const updateMailbox = defineQuillsRoute({
  method: "patch",
  path: "/mailboxes/{mailboxId}",
  operationId: "updateQuillsMailbox",
  summary: "Update mailbox display settings, team, AI toggle, or health alerts",
  description:
    "Mailbox accountKind (shared vs private) is immutable and can never be escalated.",
  action: "update",
  callerActions: true,
  sessionOnly: true,
  params: mailboxParams,
  body: updateBodySchema,
  response: z.object({ mailbox: mailboxSummarySchema }),
  responseDescription: "Updated mailbox",
  errors: { 403: "Insufficient permission", 404: "Mailbox not found" },
  event: ({ params }) => ({
    type: "mailbox.updated",
    entityType: "email_mailbox",
    entityId: params.mailboxId,
  }),
  handler: async ({ db, actor, actions, params, body }) => {
    const existing = await findAuthorizedMailbox(
      db,
      params.mailboxId,
      actor.principalId,
      { canManageSettings: actions.has("manage_settings"), forWrite: true },
    );
    const [updated] = await db
      .update(emailMailboxes)
      .set(buildMailboxPatch(existing, body, new Date()))
      .where(eq(emailMailboxes.id, existing.id))
      .returning();
    return { mailbox: toMailboxSummary(updated!) };
  },
});

const triggerSync = defineQuillsRoute({
  method: "post",
  path: "/mailboxes/{mailboxId}/sync",
  operationId: "triggerQuillsMailboxSync",
  summary: "Schedule an immediate bounded sync for a mailbox",
  action: "update",
  callerActions: true,
  params: mailboxParams,
  response: z.object({
    status: z.enum(["queued", "synced", "skipped", "error"]),
    ingested: z.number().int(),
  }),
  responseDescription: "Sync schedule summary",
  errors: { 403: "Insufficient permission", 404: "Mailbox not found" },
  event: {
    none: "Manual sync trigger; ingested messages emit their own events",
  },
  handler: async ({ db, actor, actions, params }) => {
    const existing = await findAuthorizedMailbox(
      db,
      params.mailboxId,
      actor.principalId,
      { canManageSettings: actions.has("manage_settings"), forWrite: true },
    );
    if (existing.status === "disconnected") {
      return { status: "skipped" as const, ingested: 0 };
    }
    const now = new Date();
    const shouldRecover =
      (existing.status === "stalled" || existing.status === "error") &&
      Boolean(existing.encryptedCredentials);
    await db
      .update(emailMailboxes)
      .set({
        nextPollAt: now,
        ...(shouldRecover ? { status: "active" as const } : {}),
        updatedAt: now,
      })
      .where(eq(emailMailboxes.id, existing.id));
    return { status: "queued" as const, ingested: 0 };
  },
});

const reconnectMailbox = defineQuillsRoute({
  method: "post",
  path: "/mailboxes/{mailboxId}/reconnect",
  operationId: "reconnectQuillsMailbox",
  summary:
    "Start OAuth reconnect for an existing Gmail or Microsoft 365 mailbox",
  action: "update",
  callerActions: true,
  sessionOnly: true,
  params: mailboxParams,
  response: z.object({ authUrl: z.string() }),
  responseDescription: "PKCE OAuth reconnect authorization URL",
  errors: {
    400: "IMAP mailboxes reconnect by updating credentials",
    403: "Insufficient permission",
    404: "Mailbox not found",
  },
  event: { none: "Starts OAuth reconnect handshake" },
  handler: async ({ db, workspaceId, actor, actions, params }) => {
    assertEncryptionReady();
    const row = await findAuthorizedMailbox(
      db,
      params.mailboxId,
      actor.principalId,
      { canManageSettings: actions.has("manage_settings"), forWrite: true },
    );
    if (row.provider === "imap") {
      throw new HTTPException(400, {
        message: "Use IMAP credential update to reconnect an IMAP mailbox.",
      });
    }
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const state = mintMailboxOAuthState({
      workspaceId,
      userId: actor.userId,
      provider: row.provider,
      accountKind: row.accountKind,
      codeVerifier,
      reconnectMailboxId: row.id,
      tenantId: row.providerConfig.tenantId,
      mailboxPath: row.providerConfig.mailboxPath,
    });
    const redirectUri = mailboxOAuthRedirectUri(row.provider);
    const authUrl =
      row.provider === "gmail"
        ? buildGmailAuthUrl({
            clientId: process.env.GOOGLE_MAILBOX_CLIENT_ID ?? "",
            state,
            codeChallenge,
            redirectUri,
            loginHint: row.emailAddress,
          })
        : buildM365AuthUrl({
            clientId: process.env.MICROSOFT_MAILBOX_CLIENT_ID ?? "",
            state,
            codeChallenge,
            redirectUri,
            tenantId: row.providerConfig.tenantId,
            sharedMailbox: row.accountKind === "shared",
            loginHint: row.emailAddress,
          });
    return { authUrl };
  },
});

const disconnectMailbox = defineQuillsRoute({
  method: "post",
  path: "/mailboxes/{mailboxId}/disconnect",
  operationId: "disconnectQuillsMailbox",
  summary: "Safe-disconnect a mailbox without deleting any provider emails",
  description:
    "Wipes local encrypted credentials and stops polling. Sends ZERO DELETE, TRASH, or EXPUNGE commands to the mail provider.",
  action: "update",
  callerActions: true,
  sessionOnly: true,
  params: mailboxParams,
  response: z.object({ disconnected: z.boolean(), mailboxId: z.string() }),
  responseDescription: "Disconnected mailbox confirmation",
  errors: { 403: "Insufficient permission", 404: "Mailbox not found" },
  event: ({ params }) => ({
    type: "mailbox.disconnected",
    entityType: "email_mailbox",
    entityId: params.mailboxId,
  }),
  handler: async ({ db, actor, actions, params }) => {
    const row = await findAuthorizedMailbox(
      db,
      params.mailboxId,
      actor.principalId,
      { canManageSettings: actions.has("manage_settings"), forWrite: true },
    );
    await disconnectMailboxInTx(db, row.id);
    return { disconnected: true, mailboxId: row.id };
  },
});

export const mailboxesRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listMailboxes)
  .openapi(...startOAuth)
  .openapi(...connectImap)
  .openapi(...updateMailbox)
  .openapi(...triggerSync)
  .openapi(...reconnectMailbox)
  .openapi(...disconnectMailbox);
