import { useTeamRuntime } from "../../team/runtime";
import { useUpdateConversationMessage } from "../../hooks/team/use-update-conversation-message";
import { useDeleteConversationMessage } from "../../hooks/team/use-delete-conversation-message";
import { useSetMessageFlag } from "../../hooks/team/use-set-message-flag";
import { useRemoveMessageFlag } from "../../hooks/team/use-remove-message-flag";
import { useSetMessageReaction } from "../../hooks/team/use-set-message-reaction";
import { useRemoveMessageReaction } from "../../hooks/team/use-remove-message-reaction";
import type { ListConversationMessagesResponse } from "../../api/team/list-conversation-messages";

export type ThreadMessage = ListConversationMessagesResponse["items"][number];
export const reactionChoices = ["👍", "❤️", "🎉", "😄", "🤔", "👀"] as const;
export type MessageActions = ReturnType<typeof useMessageActions>;

// One set of mutation observers per thread, independent of page size.
export function useMessageActions() {
  const { viewer, workspaceId } = useTeamRuntime();
  const update = useUpdateConversationMessage(viewer);
  const remove = useDeleteConversationMessage(viewer);
  const save = useSetMessageFlag(viewer);
  const unsave = useRemoveMessageFlag(viewer);
  const react = useSetMessageReaction(viewer);
  const unreact = useRemoveMessageReaction(viewer);
  const mutations = [update, remove, save, unsave, react, unreact];
  const param = (messageId: string) => ({ workspaceId, messageId });
  const clear = () => mutations.forEach((m) => m.reset());
  return {
    pending: mutations.some((m) => m.isPending),
    problem: mutations.find((m) => m.isError)?.error ?? null,
    clear,
    update(messageId: string, content: string, onSuccess: () => void) {
      clear();
      update.mutate(
        { param: param(messageId), json: { content } },
        { onSuccess },
      );
    },
    remove(messageId: string, onSuccess: () => void) {
      clear();
      remove.mutate({ param: param(messageId) }, { onSuccess });
    },
    save(message: ThreadMessage) {
      clear();
      (message.flaggedAt ? unsave : save).mutate({ param: param(message.id) });
    },
    react(message: ThreadMessage, emoji: (typeof reactionChoices)[number]) {
      clear();
      const active = message.reactions.some(
        (r) => r.emoji === emoji && r.reacted,
      );
      (active ? unreact : react).mutate({
        param: param(message.id),
        query: { emoji },
      });
    },
  };
}
