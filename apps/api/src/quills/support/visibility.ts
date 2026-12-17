// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type { ConversationId, PrincipalId, TeamId } from "@kaneo/ids";
import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { conversations } from "../../database/quills/schema/conversation";
import { conversationShares } from "../../database/quills/schema/email-mailboxes";
import { teamMembers } from "../../database/quills/schema/teams";
import {
  currentQuillsActor,
  type Database,
  type QuillsActor,
} from "../framework/define-route";

export interface ConversationVisibilityTarget {
  id: ConversationId;
  visibility: "shared" | "private";
  ownerPrincipalId: PrincipalId | null;
}

export interface ConversationAccessResult {
  allowed: boolean;
  canReply: boolean;
  isOwner: boolean;
}

/** SQL filter matching ONLY shared conversations (for exports, DSAR, customer portal, webhooks, AI). */
export const sharedConversationOnly: SQL = eq(
  conversations.visibility,
  "shared",
);

/** SQL filter matching ONLY conversations eligible for AI processing (shared AND not AI-excluded). */
export const aiEligibleConversation: SQL = and(
  eq(conversations.visibility, "shared"),
  eq(conversations.aiExcluded, false),
)!;

/**
 * SQL predicate restricting conversation queries to rows visible to `actorPrincipalId`:
 * - All `shared` conversations, OR
 * - `private` conversations owned by `actorPrincipalId`, OR
 * - `private` conversations explicitly shared with `actorPrincipalId` or one of their teams.
 *
 * Workspace admins do NOT bypass this predicate.
 */
export function conversationVisibilitySql(actorPrincipalId: PrincipalId): SQL {
  const actorParam = sql.param(
    actorPrincipalId,
    conversations.ownerPrincipalId,
  );
  return or(
    eq(conversations.visibility, "shared"),
    eq(conversations.ownerPrincipalId, actorPrincipalId),
    sql`exists (
      select 1
      from ${conversationShares} cs
      where cs.workspace_id = ${conversations.workspaceId}
        and cs.conversation_id = ${conversations.id}
        and (
          cs.shared_with_principal_id = ${actorParam}
          or cs.shared_with_team_id in (
            select tm.team_id
            from ${teamMembers} tm
            where tm.workspace_id = ${conversations.workspaceId}
              and tm.principal_id = ${actorParam}
          )
        )
    )`,
  )!;
}

async function actorTeamIds(
  db: Database,
  actorPrincipalId: PrincipalId,
): Promise<TeamId[]> {
  const rows = await db
    .select({ teamId: teamMembers.teamId })
    .from(teamMembers)
    .where(eq(teamMembers.principalId, actorPrincipalId));
  return rows.map((r) => r.teamId);
}

/**
 * Evaluates whether `actorPrincipalId` can view and/or reply to `conversation`.
 * Workspace admins do NOT bypass private conversation isolation (#301).
 */
export async function canAccessConversation(
  db: Database,
  conversation: ConversationVisibilityTarget,
  actorPrincipalId: PrincipalId,
): Promise<ConversationAccessResult> {
  if (conversation.visibility === "shared") {
    return { allowed: true, canReply: true, isOwner: false };
  }
  if (conversation.ownerPrincipalId === actorPrincipalId) {
    return { allowed: true, canReply: true, isOwner: true };
  }
  const teams = await actorTeamIds(db, actorPrincipalId);
  const shares = await db
    .select({ canReply: conversationShares.canReply })
    .from(conversationShares)
    .where(
      and(
        eq(conversationShares.conversationId, conversation.id),
        teams.length > 0
          ? or(
              eq(conversationShares.sharedWithPrincipalId, actorPrincipalId),
              inArray(conversationShares.sharedWithTeamId, teams),
            )
          : eq(conversationShares.sharedWithPrincipalId, actorPrincipalId),
      ),
    );
  if (shares.length === 0) {
    return { allowed: false, canReply: false, isOwner: false };
  }
  return {
    allowed: true,
    canReply: shares.some((s) => s.canReply),
    isOwner: false,
  };
}

/**
 * Asserts visibility (404 when unshared private) and optional reply permission (403 when read-only share).
 */
export async function assertConversationVisible(
  db: Database,
  conversation: ConversationVisibilityTarget,
  actor: Pick<QuillsActor, "principalId">,
  options?: {
    requireReply?: boolean;
    kind?: "Conversation" | "File" | "Message";
  },
): Promise<ConversationAccessResult> {
  const access = await canAccessConversation(
    db,
    conversation,
    actor.principalId,
  );
  if (!access.allowed) {
    throw new HTTPException(404, {
      message: `${options?.kind ?? "Conversation"} not found`,
    });
  }
  if (options?.requireReply && !access.canReply) {
    throw new HTTPException(403, {
      message: "You have read-only access to this shared conversation",
    });
  }
  return access;
}

/**
 * Automatically enforces conversation visibility whenever executed inside a teammate/app route.
 */
export async function assertCurrentActorCanViewConversation(
  db: Database,
  conversation: ConversationVisibilityTarget,
  kind: "Conversation" | "File" | "Message" = "Conversation",
  requireReply = false,
): Promise<void> {
  const actor = currentQuillsActor();
  if (!actor) return;
  await assertConversationVisible(db, conversation, actor, {
    kind,
    requireReply,
  });
}

/**
 * Throws 403 if a conversation is private or excluded from AI processing (7-point AI firewall).
 */
export function assertAiAllowedOnConversation(conversation: {
  visibility: "shared" | "private";
  aiExcluded: boolean;
}): void {
  if (conversation.visibility !== "shared" || conversation.aiExcluded) {
    throw new HTTPException(403, {
      message: "AI features are disabled for this conversation",
    });
  }
}
