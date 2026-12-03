import {
  isTypeId,
  type ConversationId,
  type ConversationMessageId,
  type EmailMailboxId,
  type PrincipalId,
  type TeamId,
} from "@kaneo/ids";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import {
  withQuillsSystemWorkspace,
  type Database,
} from "../../database/quills/client";
import { principal } from "../../database/quills/schema/auth";
import {
  conversationMessages,
  conversations,
} from "../../database/quills/schema/conversation";
import {
  conversationShares,
  emailMailboxes,
} from "../../database/quills/schema/email-mailboxes";
import { events } from "../../database/quills/schema/events";
import { teamMembers } from "../../database/quills/schema/teams";

export type PrivateEventRecipients =
  | { kind: "shared" }
  | {
      kind: "private";
      authorizedUserIds: Set<string>;
      revokedUserIds: Set<string>;
    };

async function principalsToUserIds(
  tx: Database,
  principalIds: ReadonlySet<PrincipalId>,
): Promise<Set<string>> {
  if (principalIds.size === 0) return new Set();
  const users = await tx
    .select({ userId: principal.kaneoUserId })
    .from(principal)
    .where(
      and(
        inArray(principal.id, [...principalIds]),
        isNotNull(principal.kaneoUserId),
      ),
    );
  return new Set(
    users.map((u) => u.userId).filter((id): id is string => Boolean(id)),
  );
}

async function resolveRevokedUserIds(
  tx: Database,
  payload: Record<string, unknown>,
  authorizedUserIds: ReadonlySet<string>,
): Promise<Set<string>> {
  const revokedPrincipals = new Set<PrincipalId>();
  if (
    typeof payload.revokedPrincipalId === "string" &&
    isTypeId(payload.revokedPrincipalId, "principal")
  ) {
    revokedPrincipals.add(payload.revokedPrincipalId as PrincipalId);
  }
  if (
    typeof payload.revokedTeamId === "string" &&
    isTypeId(payload.revokedTeamId, "team")
  ) {
    const members = await tx
      .select({ principalId: teamMembers.principalId })
      .from(teamMembers)
      .where(eq(teamMembers.teamId, payload.revokedTeamId as TeamId));
    for (const row of members) revokedPrincipals.add(row.principalId);
  }
  const revokedUsers = await principalsToUserIds(tx, revokedPrincipals);
  for (const uid of authorizedUserIds) revokedUsers.delete(uid);
  return revokedUsers;
}

async function resolveEventConversationId(
  tx: Database,
  ev: { entityType: string; entityId: string; payload: unknown },
): Promise<ConversationId | null> {
  const payload = (ev.payload ?? {}) as Record<string, unknown>;
  const raw =
    ev.entityType === "conversation"
      ? ev.entityId
      : typeof payload.conversationId === "string"
        ? payload.conversationId
        : null;
  if (raw && isTypeId(raw, "conversation")) return raw as ConversationId;
  if (
    ev.entityType === "conversation_message" &&
    isTypeId(ev.entityId, "conversation_msg")
  ) {
    const [msg] = await tx
      .select({ conversationId: conversationMessages.conversationId })
      .from(conversationMessages)
      .where(eq(conversationMessages.id, ev.entityId as ConversationMessageId))
      .limit(1);
    return msg?.conversationId ?? null;
  }
  return null;
}

async function resolvePrivateMailboxTarget(
  tx: Database,
  entityId: string,
): Promise<PrivateEventRecipients | null> {
  if (!isTypeId(entityId, "mbx")) return null;
  const [mbx] = await tx
    .select({
      accountKind: emailMailboxes.accountKind,
      ownerPrincipalId: emailMailboxes.ownerPrincipalId,
    })
    .from(emailMailboxes)
    .where(eq(emailMailboxes.id, entityId as EmailMailboxId))
    .limit(1);
  if (!mbx || mbx.accountKind !== "private") return null;
  const set = mbx.ownerPrincipalId
    ? await principalsToUserIds(tx, new Set([mbx.ownerPrincipalId]))
    : new Set<string>();
  return { kind: "private", authorizedUserIds: set, revokedUserIds: new Set() };
}

async function collectAuthorizedUserIds(
  tx: Database,
  conversationId: ConversationId,
  ownerPrincipalId: PrincipalId | null,
): Promise<Set<string>> {
  const shares = await tx
    .select({
      principalId: conversationShares.sharedWithPrincipalId,
      teamId: conversationShares.sharedWithTeamId,
    })
    .from(conversationShares)
    .where(eq(conversationShares.conversationId, conversationId));

  const allowedPrincipals = new Set<PrincipalId>();
  if (ownerPrincipalId) allowedPrincipals.add(ownerPrincipalId);
  const sharedTeamIds: NonNullable<(typeof shares)[number]["teamId"]>[] = [];
  for (const s of shares) {
    if (s.principalId) allowedPrincipals.add(s.principalId);
    if (s.teamId) sharedTeamIds.push(s.teamId);
  }
  if (sharedTeamIds.length > 0) {
    const teamPrincipals = await tx
      .select({ principalId: teamMembers.principalId })
      .from(teamMembers)
      .where(inArray(teamMembers.teamId, sharedTeamIds));
    for (const row of teamPrincipals) allowedPrincipals.add(row.principalId);
  }
  return principalsToUserIds(tx, allowedPrincipals);
}

function failClosedOrShared(markedPrivate: boolean): PrivateEventRecipients {
  return markedPrivate
    ? {
        kind: "private",
        authorizedUserIds: new Set(),
        revokedUserIds: new Set(),
      }
    : { kind: "shared" };
}

async function resolveConversationTarget(
  tx: Database,
  ev: { type: string; entityType: string; entityId: string; payload: unknown },
  markedPrivate: boolean,
): Promise<PrivateEventRecipients> {
  const convId = await resolveEventConversationId(tx, ev);
  if (!convId) return failClosedOrShared(markedPrivate);
  const [conv] = await tx
    .select({
      id: conversations.id,
      visibility: conversations.visibility,
      ownerPrincipalId: conversations.ownerPrincipalId,
    })
    .from(conversations)
    .where(eq(conversations.id, convId))
    .limit(1);
  if (!conv) return failClosedOrShared(markedPrivate);
  if (conv.visibility !== "private" && !markedPrivate) {
    return { kind: "shared" };
  }
  const authorizedUserIds = await collectAuthorizedUserIds(
    tx,
    conv.id,
    conv.ownerPrincipalId,
  );
  const payload = (ev.payload ?? {}) as Record<string, unknown>;
  const revokedUserIds =
    ev.type === "conversation.share_revoked"
      ? await resolveRevokedUserIds(tx, payload, authorizedUserIds)
      : new Set<string>();
  return { kind: "private", authorizedUserIds, revokedUserIds };
}

/**
 * Checks whether an outbox event pertains to a `private` conversation or personal mailbox.
 * For `conversation.share_revoked`, returns `revokedUserIds` separately so only revoked users
 * receive the eviction event while authorized users keep their open thread and drafts (#301).
 */
export async function resolvePrivateEventRecipients(
  workspaceId: string,
  eventId: string,
): Promise<PrivateEventRecipients> {
  return withQuillsSystemWorkspace(workspaceId, async (tx) => {
    const [ev] = await tx
      .select({
        type: events.type,
        entityType: events.entityType,
        entityId: events.entityId,
        payload: events.payload,
        context: events.context,
      })
      .from(events)
      .where(eq(events.eventId, eventId))
      .limit(1);
    if (!ev) return { kind: "shared" };
    const payload = (ev.payload ?? {}) as Record<string, unknown>;
    const context = (ev.context ?? {}) as Record<string, unknown>;
    const markedPrivate =
      context.private === true || payload.visibility === "private";
    if (ev.entityType === "email_mailbox") {
      return (
        (await resolvePrivateMailboxTarget(tx, ev.entityId)) ??
        failClosedOrShared(markedPrivate)
      );
    }
    return resolveConversationTarget(tx, ev, markedPrivate);
  });
}
