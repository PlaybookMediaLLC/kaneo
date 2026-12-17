import type { Conversation } from "./types.js";

export function conversationActivity(conversation: Conversation) {
  const handedOff =
    conversation.handedOff ??
    conversation.messages.some((message) => message.assistantHandoff);
  const lastReply = conversation.messages.reduce(
    (last, message, index) => (message.system ? last : index),
    -1,
  );
  // A reply can arrive in the incremental message page before the summary refreshes.
  const assistantTyping =
    conversation.assistantPending &&
    !handedOff &&
    conversation.messages[lastReply]?.fromVisitor;
  return { handedOff, lastReply, assistantTyping };
}
