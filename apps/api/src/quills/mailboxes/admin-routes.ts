import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, type BaseVariables, z } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { emailMailboxes } from "../../database/quills/schema/email-mailboxes";
import { defineQuillsRoute } from "../framework/define-route";
import { memberUserIds } from "../framework/platform-reads";
import { mailboxParams, offboardingMailboxSchema } from "./schemas";
import { disconnectMailboxInTx } from "./service";

const listOffboarding = defineQuillsRoute({
  method: "get",
  path: "/mailboxes/offboarding",
  operationId: "listQuillsOffboardingMailboxes",
  summary:
    "List sanitized metadata of private mailboxes owned by removed members",
  description:
    "Admin-only offboarding view returning strictly sanitized mailbox metadata (zero threads, messages, or credentials) for departed workspace members.",
  action: "manage_settings",
  response: z.object({ items: z.array(offboardingMailboxSchema) }),
  responseDescription: "Sanitized offboarding mailbox metadata",
  errors: { 403: "Insufficient permission" },
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({ db, loaded }) => {
    const activeMembers = new Set(loaded);
    const rows = await db
      .select({
        id: emailMailboxes.id,
        provider: emailMailboxes.provider,
        emailAddress: emailMailboxes.emailAddress,
        displayName: emailMailboxes.displayName,
        status: emailMailboxes.status,
        ownerPrincipalId: emailMailboxes.ownerPrincipalId,
        ownerDisplayName: principal.displayName,
        ownerKaneoUserId: principal.kaneoUserId,
        lastSyncedAt: emailMailboxes.lastSyncedAt,
        disconnectedAt: emailMailboxes.disconnectedAt,
      })
      .from(emailMailboxes)
      .leftJoin(principal, eq(principal.id, emailMailboxes.ownerPrincipalId))
      .where(eq(emailMailboxes.accountKind, "private"));

    const departed = rows
      .filter(
        (r) => !r.ownerKaneoUserId || !activeMembers.has(r.ownerKaneoUserId),
      )
      .map(({ ownerKaneoUserId: _u, ...meta }) => meta);
    return { items: departed };
  },
});

const adminDisconnect = defineQuillsRoute({
  method: "post",
  path: "/mailboxes/{mailboxId}/admin-disconnect",
  operationId: "adminDisconnectQuillsMailbox",
  summary: "Disconnect a departed member's private mailbox",
  description:
    "Allows a workspace admin to safe-disconnect a private mailbox only when its owner is no longer an active workspace member.",
  action: "manage_settings",
  sessionOnly: true,
  params: mailboxParams,
  response: z.object({ disconnected: z.boolean(), mailboxId: z.string() }),
  responseDescription: "Disconnected offboarding mailbox",
  errors: {
    403: "Cannot disconnect an active member's private mailbox",
    404: "Mailbox not found",
  },
  event: ({ params }) => ({
    type: "mailbox.disconnected",
    entityType: "email_mailbox",
    entityId: params.mailboxId,
    payload: { reason: "admin_offboarding" },
  }),
  load: ({ workspaceId }) => memberUserIds(workspaceId),
  handler: async ({ db, params, loaded }) => {
    const activeMembers = new Set(loaded);
    const [row] = await db
      .select({
        id: emailMailboxes.id,
        accountKind: emailMailboxes.accountKind,
        ownerKaneoUserId: principal.kaneoUserId,
      })
      .from(emailMailboxes)
      .leftJoin(principal, eq(principal.id, emailMailboxes.ownerPrincipalId))
      .where(eq(emailMailboxes.id, params.mailboxId))
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "Mailbox not found" });
    if (
      row.accountKind === "private" &&
      row.ownerKaneoUserId &&
      activeMembers.has(row.ownerKaneoUserId)
    ) {
      throw new HTTPException(403, {
        message:
          "Cannot admin-disconnect an active workspace member's private mailbox.",
      });
    }
    await disconnectMailboxInTx(db, row.id);
    return { disconnected: true, mailboxId: row.id };
  },
});

export const mailboxAdminRouter = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(...listOffboarding)
  .openapi(...adminDisconnect);
