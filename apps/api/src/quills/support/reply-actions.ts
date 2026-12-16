import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { conversationMessages } from "../../database/quills/schema/conversation";
import { principal } from "../../database/quills/schema/auth";
import { pendingReplyActions } from "../../database/quills/schema/reply-follow-ups";
import type { Database, QuillsActor } from "../framework/define-route";
import { memberUserIds, teammateMayAct } from "../framework/platform-reads";
import { actionsInput, type Actions } from "./conversation-action-schema";
import { applyReplyActions } from "./reply-action-changes";
import { planActions } from "./conversation-action-plan";
import type { Conversation, PrincipalId } from "./conversation-model";
import { readFollowUps } from "./reply-follow-ups";
import { canAccessConversation } from "./visibility";

export async function prepareReplyActions(
  db: Database,
  actor: QuillsActor,
  conversation: Conversation,
  members: readonly string[],
  selection?: Actions,
) {
  let requested = selection;
  if (!requested) {
    const { presets, defaultName } = await readFollowUps(db, actor);
    requested = actionsInput.parse(
      presets.find((p) => p.name === defaultName)?.actions ?? [],
    );
  }
  if (!requested.length) return null;
  const plan = await planActions(
    db,
    members,
    requested,
    "followUp",
    conversation,
  );
  return { actions: requested, plan };
}

export async function pendingSender(
  db: Database,
  messageId: TypeId<"conversation_msg">,
) {
  const [row] = await db
    .select({
      userId: principal.kaneoUserId,
      actions: pendingReplyActions.actions,
    })
    .from(pendingReplyActions)
    .innerJoin(
      conversationMessages,
      eq(conversationMessages.id, pendingReplyActions.messageId),
    )
    .innerJoin(principal, eq(principal.id, conversationMessages.principalId))
    .where(eq(pendingReplyActions.messageId, messageId))
    .limit(1);
  if (!row?.userId) return;
  return {
    userId: row.userId,
    needsRoster: row.actions.some((a) => a.type === "assign_agent"),
  };
}

export async function loadReleasePermissions(
  sender: Awaited<ReturnType<typeof pendingSender>>,
  { workspaceId }: { workspaceId: string },
) {
  if (!sender || !(await teammateMayAct(workspaceId, sender.userId, "update")))
    return;
  return {
    userId: sender.userId,
    members: sender.needsRoster ? await memberUserIds(workspaceId) : [],
  };
}

export async function releaseReplyActions(
  db: Database,
  messageId: TypeId<"conversation_msg">,
  author: PrincipalId | null,
  conversation: Conversation,
  access?: Awaited<ReturnType<typeof loadReleasePermissions>>,
) {
  const [pending] = await db
    .delete(pendingReplyActions)
    .where(eq(pendingReplyActions.messageId, messageId))
    .returning({ actions: pendingReplyActions.actions });
  if (!pending) return;
  if (!author || !access) return { status: "skipped", changes: [] };
  const [sender] = await db
    .select({ id: principal.kaneoUserId })
    .from(principal)
    .where(eq(principal.id, author))
    .limit(1);
  if (
    !sender?.id ||
    access.userId !== sender.id ||
    !(await canAccessConversation(db, conversation, author)).canReply
  )
    return { status: "skipped", changes: [] };
  // A retired target must not strand a scheduled customer reply or apply a partial batch.
  const actions = actionsInput.parse(pending.actions);
  const plan = await planActions(
    db,
    access.members,
    actions,
    "followUp",
    conversation,
  ).catch((error: unknown) => {
    if (
      error instanceof HTTPException &&
      [400, 404, 409].includes(error.status)
    )
      return null;
    throw error;
  });
  if (!plan) return { status: "skipped", changes: [] };
  return {
    status: "applied",
    changes: await applyReplyActions(db, conversation, author, actions, plan),
  };
}
