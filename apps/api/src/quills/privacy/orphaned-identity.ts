import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { Database, QuillsActor } from "../framework/define-route";
import { principal, user } from "../../database/quills/schema/auth";
import { emailLog } from "../../database/quills/schema/email-log";
import { kvStore } from "../../database/quills/schema/kv";
import { portalInvites } from "../../database/quills/schema/portal-invites";
import {
  privacyRequests,
  type PrivacyRequestSummary,
} from "../../database/quills/schema/privacy";
import { portalLinkKey } from "../widget/portal-link";
import { scrubCustomerMailboxData } from "./erase-mailbox-data";
import { hashSubjectEmail } from "./tombstone";

type OrphanedIdentity = Pick<
  typeof user.$inferSelect,
  "id" | "email" | "kaneoUserId"
>;

export async function isTeammateAccount(
  tx: Database,
  kaneoUserId: string | null,
) {
  if (!kaneoUserId) return false;
  const [member] = await tx
    .select({ id: principal.id })
    .from(principal)
    .where(eq(principal.kaneoUserId, kaneoUserId))
    .limit(1);
  return Boolean(member);
}

/** Deletes portal invites, email logs, and the portal link kv entry for an email; returns email logs deleted. */
async function scrubEmailPii(tx: Database, normalizedEmail: string | null) {
  if (!normalizedEmail) return 0;
  await tx
    .delete(portalInvites)
    .where(sql`lower(${portalInvites.email}) = ${normalizedEmail}`);
  const delEmails = await tx
    .delete(emailLog)
    .where(sql`lower(${emailLog.address}) = ${normalizedEmail}`)
    .returning({ id: emailLog.id });
  await tx
    .delete(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, portalLinkKey(normalizedEmail)),
      ),
    );
  await scrubCustomerMailboxData(tx, [], [normalizedEmail]);
  return delEmails.length;
}

/** An orphaned identity owns no content, so only email logs can be non-zero. */
function orphanSummary(
  mode: "anonymize" | "delete",
  emailLogs: number,
): PrivacyRequestSummary {
  return {
    mode,
    conversations: 0,
    messages: 0,
    files: 0,
    posts: 0,
    comments: 0,
    votes: 0,
    tickets: 0,
    surveyResponses: 0,
    aiLogs: 0,
    emailLogs,
    subscriptions: 0,
  };
}

/**
 * Erases a customer_identity row that has no principal yet: enforces the teammate guard,
 * scrubs email PII, deletes the identity, and records a non-PII receipt. Caller holds the
 * identify advisory locks and the identity row lock.
 */
export async function eraseOrphanedCustomerIdentity(
  tx: Database,
  matchedUser: OrphanedIdentity,
  options: {
    mode: "anonymize" | "delete";
    actor: Pick<QuillsActor, "principalId"> | null;
  },
) {
  if (await isTeammateAccount(tx, matchedUser.kaneoUserId)) {
    throw new HTTPException(409, {
      message:
        "Teammates, service accounts, and system tombstones cannot be erased through customer erasure",
    });
  }

  const normalizedEmail = matchedUser.email?.trim().toLowerCase() ?? null;
  const emailHash = hashSubjectEmail(normalizedEmail);
  const emailLogsCount = await scrubEmailPii(tx, normalizedEmail);

  await tx.delete(user).where(eq(user.id, matchedUser.id));

  const summary = orphanSummary(options.mode, emailLogsCount);
  const completedAt = new Date();
  const [receipt] = await tx
    .insert(privacyRequests)
    .values({
      type: "erasure",
      mode: options.mode,
      subjectPrincipalId: null,
      subjectEmailHash: emailHash,
      status: "completed",
      requestedByPrincipalId: options.actor?.principalId ?? null,
      summary,
      completedAt,
    })
    .returning({
      id: privacyRequests.id,
      createdAt: privacyRequests.createdAt,
    });

  if (!receipt) throw new Error("Failed to record erasure receipt");

  return {
    requestId: receipt.id,
    mode: options.mode,
    subjectDigest: emailHash,
    status: "completed" as const,
    summary,
    completedAt,
    createdAt: receipt.createdAt,
  };
}
