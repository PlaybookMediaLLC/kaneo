import { useTranslation } from "react-i18next";
import type { ListConversationMessagesResponse } from "../../../api/team/list-conversation-messages";
import type { useRecallScheduledMessage } from "../../../hooks/team/use-recall-scheduled-message";
import type { useSendScheduledMessageNow } from "../../../hooks/team/use-send-scheduled-message-now";
import { useTeamRuntime } from "../../../team/runtime";
import { ScheduledSendFooter } from "../../../ui/inbox/scheduled-send-footer";
export interface ScheduledMessageActionsProps {
  message: ListConversationMessagesResponse["items"][number];
  workspaceId: string;
  recall: ReturnType<typeof useRecallScheduledMessage>;
  sendNow: ReturnType<typeof useSendScheduledMessageNow>;
  myPrincipalId?: string;
  onRestoreDraft?: (content: string) => void;
}
export function ScheduledMessageActions({
  message,
  workspaceId,
  myPrincipalId,
  onRestoreDraft,
  recall,
  sendNow,
}: ScheduledMessageActionsProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  return message.sendStatus === "scheduled" && message.scheduledSendAt ? (
    <ScheduledSendFooter
      scheduledSendAt={message.scheduledSendAt}
      recalling={
        recall.isPending && recall.variables?.param.messageId === message.id
      }
      sendingNow={
        sendNow.isPending && sendNow.variables?.param.messageId === message.id
      }
      canManage={
        team.permissions.update &&
        (message.authorPrincipalId === myPrincipalId ||
          team.permissions.manageSettings)
      }
      error={
        (recall.error && recall.variables?.param.messageId === message.id) ||
        (sendNow.error && sendNow.variables?.param.messageId === message.id)
          ? t("core.problem.failed")
          : null
      }
      onUndo={() => {
        recall.reset();
        sendNow.reset();
        recall.mutate(
          {
            param: {
              workspaceId: workspaceId,
              messageId: message.id,
            },
          },
          {
            onSuccess: (res) => onRestoreDraft?.(res.content),
          },
        );
      }}
      onSendNow={() => {
        recall.reset();
        sendNow.reset();
        sendNow.mutate({
          param: {
            workspaceId: workspaceId,
            messageId: message.id,
          },
        });
      }}
    />
  ) : null;
}
