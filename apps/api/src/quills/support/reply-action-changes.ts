import type { Database, QuillsChange } from "../framework/define-route";
import type { Actions } from "./conversation-action-schema";
import { applyActions, type planActions } from "./conversation-action-plan";
import type { Conversation, PrincipalId } from "./conversation-model";

export async function applyReplyActions(
  db: Database,
  conversation: Conversation,
  author: PrincipalId,
  actions: Actions,
  plan: Awaited<ReturnType<typeof planActions>>,
) {
  const tagged = await applyActions(db, conversation.id, plan);
  const { set } = plan;
  const changes: QuillsChange[] = [];
  const add = (
    type: QuillsChange["type"],
    payload: Record<string, string> = {},
  ) =>
    changes.push({
      type,
      entityType: "conversation",
      entityId: conversation.id,
      payload,
    });
  if (tagged) add("conversation.tags_changed");
  if (set.priority && set.priority !== conversation.priority)
    add("conversation.priority_changed", { priority: set.priority });
  if (set.assignedTeamId && set.assignedTeamId !== conversation.assignedTeamId)
    add("conversation.assigned", { field: "team", cleared: "false" });
  if (
    set.assignedAgentPrincipalId &&
    set.assignedAgentPrincipalId !==
      (conversation.assignedAgentPrincipalId ?? author)
  )
    add("conversation.assigned", { field: "agent", cleared: "false" });
  if (set.status) add("conversation.status_changed", { status: set.status });
  const keys = new Set(
    actions.filter((a) => a.type === "set_attribute").map((a) => a.key),
  );
  for (const key of keys) add("conversation.attribute_changed", { key });
  return changes;
}
