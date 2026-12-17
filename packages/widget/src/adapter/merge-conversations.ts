import type { Conversation } from "../ui/types.js";
import { mergeMessages } from "./map.js";

/** Keep sends, handoffs and feedback saved while the poll was in flight. */
export function mergeConversations(
  atStart: readonly Conversation[],
  current: readonly Conversation[],
  incoming: readonly Conversation[],
): Conversation[] {
  const previous = new Map(atStart.map((item) => [item.id, item.messages]));
  const remaining = new Map(current.map((item) => [item.id, item]));
  const result = incoming.map((thread) => {
    const local = remaining.get(thread.id);
    if (!local) return thread;
    remaining.delete(thread.id);
    const [older, newer] =
      previous.get(thread.id) === local.messages
        ? [local, thread]
        : [thread, local];
    return {
      ...newer,
      messages: mergeMessages(older.messages, newer.messages),
    };
  });
  // Only the latest page is refreshed. Never keep polling a pending turn that left it.
  for (const thread of remaining.values()) {
    result.push(
      thread.assistantPending && previous.get(thread.id) === thread.messages
        ? { ...thread, assistantPending: false }
        : thread,
    );
  }
  return result;
}
