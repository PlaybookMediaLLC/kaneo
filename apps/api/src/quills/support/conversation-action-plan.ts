import { eq } from "drizzle-orm";
import {
  conversations,
  conversationTagAssignments,
} from "../../database/quills/schema/conversation";
import type { Database } from "../framework/define-route";
import type { Actions } from "./conversation-action-schema";
import { loadActionTargets } from "./conversation-action-targets";
import type { Conversation, ConversationId } from "./conversation-model";
import { requireClosable } from "./conversation-ops";

/** 09:00 UTC on the day after `from`, plus `extraDays`. */
const nineAm = (from: Date, extraDays: number) => {
  const at = new Date(from);
  at.setUTCDate(at.getUTCDate() + 1 + extraDays);
  at.setUTCHours(9, 0, 0, 0);
  return at;
};

export async function planActions(
  db: Database,
  members: readonly string[],
  actions: Actions,
  mode: "macro" | "followUp",
  conversation: Conversation,
) {
  const targets = await loadActionTargets(db, members, actions, mode);

  const applied: string[] = [];
  const set: Partial<typeof conversations.$inferInsert> = {};
  const tags = new Set<
    (typeof conversationTagAssignments.$inferInsert)["conversationTagId"]
  >();

  const now = new Date();
  const attributes = new Map(Object.entries(conversation.customAttributes));
  for (const action of actions) {
    const label = planAction(action, targets, set, tags, now);
    if (label) applied.push(label);
    if (action.type !== "set_attribute") continue;
    const value = targets.attributes.get(action);
    if (mode === "macro") attributes.set(action.key, action.value);
    else if (value === null) attributes.delete(action.key);
    else
      attributes.set(action.key, {
        v: value,
        src: "teammate",
        at: now.toISOString(),
      });
    applied.push("Set " + action.key);
  }
  if (actions.some((a) => a.type === "set_attribute"))
    set.customAttributes = Object.fromEntries(attributes);
  if (mode === "followUp" && set.status === "closed")
    await requireClosable(db, {
      ...conversation,
      customAttributes: set.customAttributes ?? conversation.customAttributes,
    });
  return { set, tags, applied };
}

function planAction(
  action: Actions[number],
  targets: Awaited<ReturnType<typeof loadActionTargets>>,
  set: Partial<typeof conversations.$inferInsert>,
  tags: Set<typeof conversationTagAssignments.$inferSelect.conversationTagId>,
  now: Date,
) {
  switch (action.type) {
    case "assign_agent":
      if (targets.agents.has(action.principalId)) {
        set.assignedAgentPrincipalId = action.principalId;
        return "Assigned to " + targets.agents.get(action.principalId);
      }
      break;
    case "assign_team":
      if (targets.teams.has(action.teamId)) {
        set.assignedTeamId = action.teamId;
        return "Assigned to team " + targets.teams.get(action.teamId);
      }
      break;
    case "add_tag":
      if (targets.tags.has(action.tagId)) {
        tags.add(action.tagId);
        return "Tagged " + targets.tags.get(action.tagId);
      }
      break;
    case "set_priority":
      set.priority = action.priority;
      return "Priority set to " + action.priority;
    case "snooze":
      set.status = "snoozed";
      set.resolvedAt = null;
      set.snoozedUntil =
        action.preset === "until_reply"
          ? null
          : nineAm(now, action.preset === "next_week" ? 6 : 0);
      return "Snoozed";
    case "close":
      set.status = "closed";
      set.snoozedUntil = null;
      set.resolvedAt = now;
      return "Closed";
  }
}

export async function applyActions(
  db: Database,
  conversationId: ConversationId,
  { set, tags }: Awaited<ReturnType<typeof planActions>>,
) {
  const added = tags.size
    ? await db
        .insert(conversationTagAssignments)
        .values(
          Array.from(tags, (conversationTagId) => ({
            conversationId,
            conversationTagId,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: conversationTagAssignments.conversationTagId })
    : [];
  if (Object.keys(set).length)
    await db
      .update(conversations)
      .set({ ...set, updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
  return added.length > 0;
}
