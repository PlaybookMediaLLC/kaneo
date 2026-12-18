import { eventText } from "../event-text";
import { ThreadActions } from "./thread-actions";
import { ActionProblem } from "../../../ui/inbox/action-problem";
import { useMessageActions } from "../use-message-actions";
import { useRecallScheduledMessage } from "../../../hooks/team/use-recall-scheduled-message";
import { useSendScheduledMessageNow } from "../../../hooks/team/use-send-scheduled-message-now";
import { ScheduledMessageActions } from "./scheduled-message-actions";
import { ConversationMessage } from "./conversation-message";
import { useQueryClient } from "@tanstack/react-query";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { redactConversationMessage } from "../../../ui/upstream";
import type { ListConversationMessagesResponse } from "../../../api/team/list-conversation-messages";
import { useGetConversationTyping } from "../../../hooks/team/use-get-conversation-typing";

import { useTeamRuntime } from "../../../team/runtime";

import { DateSeparator } from "../../../ui/inbox/date-separator";

import { SystemEvent } from "../../../ui/inbox/system-event";
import { arrivedClass, useArrived } from "../../../ui/inbox/use-arrived";

import { cn, ConfirmDialog, toast } from "../../../ui/upstream";
import type { Teammate } from "../../team-conversations/conversation-list";

import { eventIcons } from "../event-icons";

type Message = ListConversationMessagesResponse["items"][number];

export interface MessageListProps {
  workspaceId: string;
  conversationId: string;
  closed?: boolean;
  target?: string;
  /** Newest first, as the API returns them. */
  messages: readonly Message[];
  customerName: string;
  customerAvatarUrl?: string | null;
  /** The teammates, for the avatars of team replies. */
  people: readonly Teammate[];
  myPrincipalId?: string;
  /** Called when a scheduled/undo-send reply is recalled so its text returns to the composer. */
  onRestoreDraft?: (content: string) => void;
}

const day = (iso: string) => new Date(iso).toDateString();

/** The thread (design section 2): day separators, customer messages left, team replies and notes
 * right, events as centered lines and the customer's typing. The newest message scrolls in. */
export function MessageList(props: MessageListProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const actions = useMessageActions();
  const queryClient = useQueryClient();
  const recall = useRecallScheduledMessage(team.viewer);
  const sendNow = useSendScheduledMessageNow(team.viewer);
  const [redactTarget, setRedactTarget] = useState<string | null>(null);
  const [redacting, setRedacting] = useState(false);
  const typing = useGetConversationTyping(
    {
      param: {
        workspaceId: props.workspaceId,
        conversationId: props.closed ? "" : props.conversationId,
      },
    },
    team.viewer,
  );
  const end = useRef<HTMLParagraphElement>(null);
  const target = props.target;
  const anchor = target
    ? props.messages.find((m) => m.id === target)?.id
    : props.messages[0]?.id;
  useEffect(() => {
    if (!anchor) return;
    if (target)
      document.getElementById(target)?.scrollIntoView?.({ block: "center" });
    else end.current?.scrollIntoView?.({ block: "end" });
  }, [anchor, target]);
  const messages = [...props.messages].reverse();
  const arrived = useArrived(
    messages.map((message) => message.id),
    props.conversationId,
  );
  const peopleById = new Map(props.people.map((person) => [person.id, person]));
  const avatar = (id: string | null) =>
    id ? peopleById.get(id)?.avatarUrl : undefined;
  const { myPrincipalId } = props;
  const confirmRedact = async () => {
    if (!redactTarget) return;
    setRedacting(true);
    try {
      await redactConversationMessage(
        props.workspaceId,
        props.conversationId,
        redactTarget,
        { mode: "both", reason: "Sensitive data redacted" },
      );
      setRedactTarget(null);
      await queryClient.invalidateQueries();
      toast.success(t("team-conversations.redacted"));
    } catch {
      toast.error(t("team-conversations.problem.failed"));
    } finally {
      setRedacting(false);
    }
  };
  return (
    <section
      aria-labelledby="conversation-thread"
      className="mx-auto grid w-full max-w-200 gap-3"
    >
      <h2 id="conversation-thread" className="sr-only">
        {t("team-conversations.thread")}
      </h2>
      {messages.length ? null : (
        <p className="text-sm text-muted-foreground">
          {t("team-conversations.noMessages")}
        </p>
      )}
      <ol className="grid gap-3">
        {messages.map((message, index) => (
          <li
            key={message.id}
            id={message.id}
            className={cn(
              "grid gap-3 target:rounded-md target:ring-2 target:ring-ring",
              arrived(message.id) && arrivedClass,
            )}
          >
            {index === 0 ||
            day(messages[index - 1]!.createdAt) !== day(message.createdAt) ? (
              <DateSeparator date={message.createdAt} />
            ) : null}
            {message.senderType === "system" &&
            !(
              message.isInternal && message.systemKind === "assistant_handoff"
            ) ? (
              <SystemEvent
                icon={eventIcons[message.systemKind ?? ""]}
                time={message.createdAt}
              >
                {eventText(message, myPrincipalId, peopleById, t)}
              </SystemEvent>
            ) : (
              <ThreadActions
                actions={actions}
                mine={Boolean(
                  myPrincipalId && myPrincipalId === message.authorPrincipalId,
                )}
                message={message}
              >
                <ConversationMessage
                  message={message}
                  workspaceId={props.workspaceId}
                  conversationId={props.conversationId}
                  customerName={props.customerName}
                  customerAvatarUrl={props.customerAvatarUrl}
                  authorAvatarUrl={avatar(message.authorPrincipalId)}
                  footer={
                    <ScheduledMessageActions
                      message={message}
                      workspaceId={props.workspaceId}
                      myPrincipalId={myPrincipalId}
                      onRestoreDraft={props.onRestoreDraft}
                      recall={recall}
                      sendNow={sendNow}
                    />
                  }
                  onRedact={setRedactTarget}
                />
              </ThreadActions>
            )}
          </li>
        ))}
      </ol>
      <ActionProblem problem={actions.problem} />
      <p
        ref={end}
        role="status"
        className="min-h-5 text-xs text-muted-foreground"
      >
        {typing.data?.visitorTyping
          ? t("team-conversations.typing", { name: props.customerName })
          : null}
      </p>
      <ConfirmDialog
        open={Boolean(redactTarget)}
        onOpenChange={(open) => {
          if (!open) setRedactTarget(null);
        }}
        title={t("team-conversations.redactTitle")}
        description={t("team-conversations.redactText")}
        confirmLabel={t("team-conversations.redactAction")}
        pending={redacting}
        onConfirm={() => void confirmRedact()}
      />
    </section>
  );
}
