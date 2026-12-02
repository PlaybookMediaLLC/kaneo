// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type { EmailMailboxId, PrincipalId } from "@kaneo/ids";
import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { emailMailboxes } from "../../database/quills/schema/email-mailboxes";
import type { Database } from "../framework/define-route";

export type MailboxRow = typeof emailMailboxes.$inferSelect;

/**
 * Safe Disconnect (#301 / Acceptance #2):
 * Stops polling and permanently wipes local `encrypted_credentials`, sending
 * ZERO `DELETE`, `TRASH`, or `EXPUNGE` requests to the mail provider.
 */
export async function disconnectMailboxInTx(
  db: Database,
  mailboxId: EmailMailboxId,
): Promise<{
  id: EmailMailboxId;
  emailAddress: string;
  accountKind: "shared" | "private";
}> {
  const now = new Date();
  const [updated] = await db
    .update(emailMailboxes)
    .set({
      status: "disconnected",
      encryptedCredentials: null,
      nextPollAt: null,
      syncStallAt: null,
      noInboundAlertAt: null,
      disconnectedAt: now,
      updatedAt: now,
    })
    .where(eq(emailMailboxes.id, mailboxId))
    .returning({
      id: emailMailboxes.id,
      emailAddress: emailMailboxes.emailAddress,
      accountKind: emailMailboxes.accountKind,
    });
  if (!updated) {
    throw new HTTPException(404, { message: "Mailbox not found" });
  }
  return updated;
}

/**
 * Loads a mailbox enforcing strict ownership/permission isolation:
 * - `shared` mailboxes require `canManageSettings` (for writes) or any reader (for reads).
 * - `private` mailboxes are ONLY accessible by `row.ownerPrincipalId === actorPrincipalId`
 *   (admins cannot read/modify/escalate a teammate's private mailbox).
 */
export async function findAuthorizedMailbox(
  db: Database,
  mailboxId: EmailMailboxId,
  actorPrincipalId: PrincipalId,
  opts: { canManageSettings: boolean; forWrite?: boolean },
): Promise<MailboxRow> {
  const [row] = await db
    .select()
    .from(emailMailboxes)
    .where(eq(emailMailboxes.id, mailboxId))
    .limit(1);
  if (!row) throw new HTTPException(404, { message: "Mailbox not found" });

  if (row.accountKind === "private") {
    if (row.ownerPrincipalId !== actorPrincipalId) {
      throw new HTTPException(404, { message: "Mailbox not found" });
    }
    return row;
  }
  if (opts.forWrite && !opts.canManageSettings) {
    throw new HTTPException(403, {
      message: "Managing shared mailboxes requires settings permission",
    });
  }
  return row;
}

/** Returns all active mailbox + alias email addresses in this workspace for own-address loop prevention. */
export async function listWorkspaceMailboxAddresses(
  db: Database,
): Promise<Set<string>> {
  const rows = await db
    .select({
      emailAddress: emailMailboxes.emailAddress,
      providerConfig: emailMailboxes.providerConfig,
    })
    .from(emailMailboxes)
    .where(and(eq(emailMailboxes.status, "active")));
  const set = new Set<string>();
  for (const row of rows) {
    set.add(row.emailAddress.trim().toLowerCase());
    for (const alias of row.providerConfig.aliases ?? []) {
      const norm = alias.trim().toLowerCase();
      if (norm) set.add(norm);
    }
  }
  return set;
}

/** Builds an outbound provider payload from a previously saved conversation message for retry send. */
export function buildRetryOutbound(args: {
  mailboxEmail: string;
  conv: { subject: string | null; visitorEmail: string | null };
  msg: {
    id: string;
    content: string;
    metadata?: {
      to?: string[];
      cc?: string[];
      bcc?: string[];
      htmlBody?: string;
    } | null;
  };
  mintedMessageId: string;
  externalThreadId?: string | null;
}) {
  const meta = args.msg.metadata ?? {};
  const to = meta.to?.length
    ? meta.to
    : args.conv.visitorEmail
      ? [args.conv.visitorEmail]
      : [];
  if (to.length === 0) {
    throw new HTTPException(400, {
      message: "No recipient address on message.",
    });
  }
  const rawSubject = args.conv.subject;
  const subject = rawSubject
    ? rawSubject.startsWith("Re:")
      ? rawSubject
      : `Re: ${rawSubject}`
    : "Re: Support";
  return {
    from: args.mailboxEmail,
    to,
    cc: meta.cc,
    bcc: meta.bcc,
    subject,
    text: args.msg.content,
    html: meta.htmlBody,
    messageId: args.mintedMessageId,
    externalThreadId: args.externalThreadId ?? undefined,
  };
}
