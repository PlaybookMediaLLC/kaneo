import type { ListConversationMessagesResponse } from "../../api/team/list-conversation-messages";
type MessageItem = ListConversationMessagesResponse["items"][number];
export function emailState(message: MessageItem) {
  const hasRecipients = Boolean(
    message.emailTo?.length ||
    message.emailCc?.length ||
    message.emailBcc?.length,
  );
  const failed = message.channelDelivery?.status === "failed";
  const inbound =
    message.senderType === "visitor" &&
    !message.isInternal &&
    message.sendStatus === "sent" &&
    Boolean(
      message.hasRawEml ||
      hasRecipients ||
      message.emailAuth ||
      message.unverifiedSender,
    );
  return { inbound, hasRecipients, failed };
}
